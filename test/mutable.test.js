//The mutable string: the engine's Mut behind familiar names. The engine's own suite proves
//the edits; here we prove the shell — names, chaining, getters, the no-op boundary rule, and
//that the strategy (in place, shrink-only, fail fast) shows through unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ez, { mutable, MutableString, byteLength } from '../src/str-ez.js';
import { Mut } from '@slnknrr/str-im';

const enc = (x) => new TextEncoder().encode(x);
const dec = (b) => new TextDecoder().decode(b);

test('mutable: construction, instanceof, tag, raw', () => {
	const m = mutable('abc');
	assert.ok(m instanceof MutableString);
	assert.ok(new MutableString('abc') instanceof MutableString);
	assert.ok(m.raw instanceof Mut);
	assert.equal(Object.prototype.toString.call(m), '[object MutableString]');
	assert.equal(ez.mutable, mutable);
	assert.equal(ez.MutableString, MutableString);
	assert.throws(() => mutable([1, 2]), TypeError);
	assert.throws(() => mutable(42), TypeError);
});
test('mutable: getters answer without leaving the object', () => {
	const m = mutable('héllo😀');
	assert.equal(m.length, 7); //utf-16 units
	assert.equal(m.charCount, 6);
	assert.equal(m.byteLength, 10);
	assert.equal(m.graphemeCount, 6);
	assert.equal(m.displayWidth, 7); //😀 is 2 columns
	const u = mutable(enc('héllo😀'));
	assert.equal(u.length, 10); //bytes
	assert.equal(u.charCount, 6);
	assert.equal(byteLength(u.raw), 10); //raw is a source for the plain functions
});
test('mutable: every edit returns this and chains', () => {
	const m = mutable('  Héllo,,  wörld!!  ');
	assert.equal(m.trim(), m);
	assert.equal(m.trim().squeeze(',! ').remove('l').foldCase().toString(), 'héo, wörd!');
	assert.equal(mutable('hello world').truncate(5, '…').toString(), 'hell…');
	assert.equal(mutable('héllo').truncateBytes(4).toString(), 'hél');
	assert.equal(mutable('a😀b́c').truncateGraphemes(3).toString(), 'a😀b́');
	assert.equal(mutable('    a\n      b\n    c').dedent().toString(), 'a\n  b\nc');
	assert.equal(mutable('a\,b').unescape().toString(), 'a,b');
	assert.equal(mutable('  hi  ').trimStart().toString(), 'hi  ');
	assert.equal(mutable('  hi  ').trimEnd().toString(), '  hi');
	assert.equal(mutable('__hi__').trim('_').toString(), 'hi');
	assert.equal(mutable('abcdef').slice(2, 4).toString(), 'cd');
	assert.equal(mutable('abcdef').slice(2).toString(), 'cdef');
	assert.equal(mutable('the quick brown fox jumps').wrap(10).toString(), 'the quick\nbrown fox\njumps');
	assert.equal(mutable('ΑΒΓ').foldCase().toString(), 'αβγ');
});
test('mutable: after / before keep a piece; a missing target is a no-op, not an exception', () => {
	assert.equal(mutable('a=1;b=2').after('=', 1).toString(), '1');
	assert.equal(mutable('a.b.c').afterLast('.').toString(), 'c');
	assert.equal(mutable('user@host').before('@').toString(), 'user');
	assert.equal(mutable('a.b.c').beforeLast('.').toString(), 'a.b');
	assert.equal(mutable('abcdef').after(2, 3).toString(), 'cde'); //numeric target = position
	const m = mutable('abc');
	assert.equal(m.after('z'), m); //no-op, chain continues
	assert.equal(m.after('z').before('z').afterLast('z').beforeLast('z').toString(), 'abc');
	assert.throws(() => m.after('a', -1), RangeError); //only NotFound is swallowed
	assert.throws(() => m.after(9), RangeError);
	assert.throws(() => m.after(1.5), TypeError);
});
test('mutable: materialization — toString / value / template / JSON', () => {
	const m = mutable('  ab  ').trim();
	assert.equal(m.toString(), 'ab');
	assert.equal(m.value(), 'ab');
	assert.equal(`${m}`, 'ab');
	assert.equal(JSON.stringify({ m }), '{"m":"ab"}');
	assert.equal(m.truncate(1).value(), 'a'); //still usable after value()
});
test('mutable: a utf-8 buffer is edited in place; value() is a zero-copy view', () => {
	const buf = enc('  héllo  ');
	const u = mutable(buf).trim();
	assert.ok(u.value() instanceof Uint8Array);
	assert.equal(u.value().buffer, buf.buffer);
	assert.equal(u.value().byteOffset, 0);
	assert.equal(dec(buf.subarray(0, u.length)), 'héllo');
	assert.equal(u.remove('l').toString(), 'héo');
	assert.equal(mutable(enc('KELVIN K')).foldCase().toString(), 'kelvin k'); //U+212A, 3 bytes -> 1
});
test('mutable: the strategy shows through — never grows, fails before it writes', () => {
	const m = mutable('世');
	assert.throws(() => m.truncateBytes(2, 'ab'), RangeError);
	assert.equal(m.toString(), '世'); //untouched
	const u = mutable(enc('aȺb'));
	assert.throws(() => u.foldCase(), RangeError); //Ⱥ widens in utf-8
	assert.equal(u.toString(), 'aȺb');
	assert.throws(() => mutable('abc').truncate(0), RangeError);
	assert.throws(() => mutable('abc').remove(''), TypeError);
	assert.throws(() => mutable('abc').wrap(0), RangeError);
	assert.throws(() => mutable('abc').slice(0, 9), RangeError);
});
test('mutable: length only ever goes down', () => {
	const m = mutable('  aaa bbb  ');
	let prev = m.length;
	for (const step of [() => m.trim(), () => m.squeeze(), () => m.remove('b'), () => m.truncate(1)]) {
		step();
		assert.ok(m.length <= prev);
		prev = m.length;
	}
	assert.equal(m.toString(), 'a');
});
