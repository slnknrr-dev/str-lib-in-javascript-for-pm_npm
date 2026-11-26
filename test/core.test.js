//Core: the shape of the exports and the boundary conventions — booleans, arrays, '' for a
//missing target, Infinity kept, engine errors passed through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ez, * as named from '../src/str-ez.js';
import { NotFound } from '@slnknrr/str-im';

//=== exports ===
test('default export: a frozen object holding every named export', () => {
	assert.ok(Object.isFrozen(ez));
	const names = Object.keys(named).filter((k) => k !== 'default');
	assert.equal(names.length, 98); //97 functions + the MutableString class
	for (const k of names) assert.equal(ez[k], named[k], `ez.${k} is the named export`);
	assert.equal(Object.keys(ez).length, names.length);
});
test('every export is a function', () => {
	for (const [k, v] of Object.entries(ez)) assert.equal(typeof v, 'function', k);
});

//=== predicates are booleans, never 0 / 1 / -1 ===
test('predicates: -1 (matched in full) and 1 are both true, 0 is false', () => {
	assert.equal(ez.startsWith('hi', 'hi'), true); //engine says -1
	assert.equal(ez.startsWith('hi', 'h'), true); //engine says 1
	assert.equal(ez.startsWith('hi', 'x'), false); //engine says 0
	assert.equal(ez.isMixedScript('123'), false); //engine says -1 (no scripts): not mixed
	for (const v of [ez.endsWith('a', 'a'), ez.includes('a', 'a'), ez.isSimilar('a', 'b', 1), ez.looksLike('a', 'a'), ez.isBlank(''), ez.isAscii('')]) {
		assert.equal(typeof v, 'boolean');
	}
});

//=== a missing target is '' — not an exception ===
test('slices: NotFound becomes an empty string', () => {
	assert.equal(ez.after('abc', 'z'), '');
	assert.equal(ez.afterLast('abc', 'z'), '');
	assert.equal(ez.before('abc', 'z'), '');
	assert.equal(ez.beforeLast('abc', 'z'), '');
	assert.equal(ez.between('abc', '(', ')'), '');
	assert.equal(ez.between('a(bc', '(', ')'), ''); //open found, close absent
	assert.doesNotThrow(() => ez.after('abc', 'z'));
	assert.ok(new NotFound('x') instanceof Error); //the class the wrappers catch is the engine's own
});
test('slices: only NotFound is swallowed — TypeError / RangeError still fly', () => {
	assert.throws(() => ez.after(123, 'a'), TypeError);
	assert.throws(() => ez.after('abc', 'a', -1), RangeError);
	assert.throws(() => ez.before('abc', 5.5), TypeError);
});

//=== iterators become arrays ===
test('arrays, not iterators; limit is honoured', () => {
	assert.ok(Array.isArray(ez.uniqueChars('aab')));
	assert.ok(Array.isArray(ez.indexOfAll('aa', 'a')));
	assert.ok(Array.isArray(ez.split('a,b', ',')));
	assert.deepEqual(ez.uniqueChars('abcdef', 2), ['a', 'b']);
	assert.deepEqual(ez.runChars('aabbcc', 1), ['a']);
	assert.deepEqual(ez.scripts('abвг', 1), ['Latin']);
});
test('limit < 1 is the engine\'s RangeError, unchanged', () => {
	assert.throws(() => ez.uniqueChars('a', 0), RangeError);
	assert.throws(() => ez.uniqueChars('a', NaN), TypeError);
});

//=== saturation stays Infinity ===
test('Infinity is preserved where the engine saturates', () => {
	assert.equal(ez.leadingRun('aaaa', 2), Infinity);
	assert.equal(ez.trailingRun('aaaa', 2), Infinity);
	assert.equal(ez.distance('kitten', 'sitting', 2), Infinity);
	assert.equal(ez.leadingRun('aab', 5), 2); //below the limit — the real count
});

//=== the engine's validation reaches the caller synchronously ===
test('errors fly from the call, not later', () => {
	assert.throws(() => ez.charCount(123), TypeError); //unsupported source
	assert.throws(() => ez.remove('x', ''), TypeError); //empty needle
	assert.throws(() => ez.split('x', 'y', { limit: 0 }), RangeError);
	assert.throws(() => ez.closingBracket('abc', 0), RangeError); //not an opening bracket
	assert.throws(() => ez.hasRun('abc', 0), RangeError);
	assert.throws(() => ez.hasRun('abc', 'x'), TypeError);
	assert.throws(() => ez.isSimilar('a', 'b'), TypeError); //max is required
	assert.throws(() => ez.isAscii(123), TypeError);
});

//=== inputs are never mutated; identity is kept where the engine keeps it ===
test('same string back when nothing changed', () => {
	const same = 'abc';
	assert.equal(ez.remove(same, 'z'), same);
	assert.equal(ez.squeeze(same), same);
	assert.equal(ez.trim(same), same);
	assert.equal(ez.truncate(same, 10), same);
	assert.equal(ez.trimStart(same), same);
});
