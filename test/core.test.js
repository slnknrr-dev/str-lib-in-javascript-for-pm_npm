//Core: source adapters, the configuration factory, priming (synchronous validation),
//error classes, and the shape of the exports.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import singleton, { strim, _strim, UNICODE, NotFound } from '../src/str-im.js';

const A = (it) => [...it];

//=== exports ===
test('exports: singleton, class, factory, metadata', () => {
	assert.ok(singleton instanceof strim); //default is a ready instance
	assert.equal(typeof strim, 'function');
	assert.equal(typeof _strim, 'function');
	assert.equal(typeof UNICODE, 'string');
	assert.ok(/^\d+\.\d+$/.test(UNICODE));
	assert.ok(new NotFound('x') instanceof Error);
	assert.equal(new NotFound('x').name, 'NotFound');
});

//=== source adapters (point 4) ===
test('built-in sources: string / Uint8Array(utf-8) / Array<number>', () => {
	assert.equal(singleton.len('héllo\u{1f600}'), 6);
	assert.equal(singleton.len(new TextEncoder().encode('héllo\u{1f600}')), 6);
	assert.equal(singleton.len([104, 233, 0x1f600]), 3);
});
test('registering a custom type via use()', () => {
	class Rope { constructor(str) { this.str = str; } }
	const ret = strim.use(Rope, { size: (r) => r.str.length, at: (r, i) => r.str.charCodeAt(i), dec: 0 });
	assert.equal(ret, Rope); //use returns the constructor
	assert.equal(singleton.len(new Rope('hello')), 5);
	assert.equal([...singleton.char(new Rope('aabbc'))].join(''), 'abc');
});
test('use() rejects a broken adapter', () => {
	assert.throws(() => strim.use(42, {}), TypeError);
	assert.throws(() => strim.use(class X {}, { size: 1 }), TypeError);
	assert.throws(() => strim.use(class X {}, { size: () => 0, at: () => 0, dec: 9 }), RangeError);
});
test('unsupported source — TypeError', () => {
	assert.throws(() => singleton.len(123), TypeError);
	assert.throws(() => singleton.len(null), TypeError);
});

//=== alphabets (point 0.5) ===
test('alphabet: the default exists, a custom one can be registered', () => {
	assert.equal([...singleton.vchar('hello')].join(''), 'eo');
	strim.alphabet('mine', 'xy', 'z');
	const a = strim.alphabet('mine');
	assert.ok(a.v.has('x'.codePointAt(0)) && a.c.has('z'.codePointAt(0)));
	assert.throws(() => strim.alphabet('nope-not-registered'), NotFound);
});

//=== priming: validation is SYNCHRONOUS, before the first next() (point 6) ===
test('priming: errors fly from the call, not during iteration', () => {
	assert.throws(() => singleton.char('x', 0), RangeError); //max < 1
	assert.throws(() => singleton.char('x', NaN), TypeError);
	assert.throws(() => singleton.find(123, 'x'), TypeError); //broken source
	assert.throws(() => singleton.omit('x', ''), TypeError); //empty needle
	assert.throws(() => singleton.split('x', 'y', { limit: 0 }), RangeError);
});
test('NotFound / RangeError at target boundaries', () => {
	assert.throws(() => singleton.substr('abc', 'z'), NotFound);
	assert.throws(() => singleton.substr('abc', 'a', -1), RangeError);
	assert.throws(() => singleton.substr('abc', 5.5), TypeError);
	assert.throws(() => singleton.pair('abc', 0), RangeError); //not an opening bracket
});

//=== laziness: max stops traversal before the end of the source (point 7) ===
test('lazy early-exit does not read the whole source', () => {
	let reads = 0;
	class Counted { constructor(str) { this.str = str; } }
	strim.use(Counted, { size: (r) => r.str.length, at: (r, i) => { reads++; return r.str.charCodeAt(i); }, dec: 0 });
	A(singleton.char(new Counted('aaaaaaaaaaabcdef'), 2)); //want 2 unique: a and b
	assert.ok(reads <= 12, `read ${reads}, expected <= 12`);
});

//=== the _strim factory (points 11-12) ===
test('_strim: no argument — the same singleton, for free', () => {
	assert.equal(_strim(), singleton);
	assert.equal(_strim({}), singleton);
});
test('_strim: overrides replaces a method, super reaches the original', () => {
	const seen = [];
	const traced = _strim({ len(b) { seen.push(b); return super.len(b); } });
	assert.equal(traced.len('abcd'), 4);
	assert.deepEqual(seen, ['abcd']);
	assert.ok(traced instanceof strim); //the prototype chain is preserved
	assert.equal([...traced.char('aabb')].join(''), 'ab'); //the non-overridden still works
});
test('_strim: the same overrides object -> the same class', () => {
	const ov = { ulen() { return 999; } };
	assert.equal(_strim(ov), _strim(ov)); //cached by the object (WeakMap)
	assert.equal(_strim(ov).ulen('xyz'), 999);
});
test('_strim: an unknown name / a non-function — we throw (point 6)', () => {
	assert.throws(() => _strim({ bogusMethodName() {} }), TypeError);
	assert.throws(() => _strim({ len: 5 }), TypeError);
});

//=== needles follow the SOURCE's units (1.1.0) ===
test('needles are spelled in the source\'s own units: utf-8 bytes, code points', () => {
	const enc = (x) => new TextEncoder().encode(x);
	assert.deepEqual(A(singleton.find(enc('héllo'), 'é')), [1]); //utf-8 bytes: é is C3 A9 at 1
	assert.deepEqual(A(singleton.find(enc('a😀b😀'), '😀')), [1, 6]);
	assert.deepEqual(A(singleton.find([0x1f600, 0x61, 0x1f600], '😀')), [0, 2]); //code points, not surrogates
	assert.deepEqual(A(singleton.split(enc('a,ö'), ',')).map((b) => new TextDecoder().decode(b)), ['a', 'ö']); //split works on a buffer, yields sub-buffers
	assert.equal(singleton.clear('héllo', 'é'), 'hllo'); //strings: unchanged
});
test('the automaton cache key is injective: ["a","b"] is not "a b"', () => {
	assert.deepEqual(A(singleton.find('a b a', 'a b')), [0]);
	assert.deepEqual(A(singleton.find('a b a', ['a', 'b'])), [0, 2, 4]); //used to inherit the "a b" automaton
	assert.deepEqual(A(singleton.find('a,b', 'a,b')), [0]);
	assert.deepEqual(A(singleton.find('a,b', ['a', ',b'])), [0, 1]); //same characters, different set, different automaton
});
