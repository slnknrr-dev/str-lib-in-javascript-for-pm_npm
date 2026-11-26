//Mutable string (point 13): one buffer, shrink-only edits in place, one string at the end.
//Every edit is checked against the engine's read-only method on the same input, then the
//strategy itself: no growth, fail fast before the first write, the object stays a source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import s, { _strim, Mut, NotFound } from '../src/str-im.js';

const enc = (x) => new TextEncoder().encode(x);
const dec = (b) => new TextDecoder().decode(b);
const A = (it) => [...it];

//=== construction and shape ===
test('mut: a string or a utf-8 buffer; anything else is a TypeError', () => {
	assert.ok(s.mut('x') instanceof Mut);
	assert.ok(s.mut(enc('x')) instanceof Mut);
	assert.ok(s.mut(Buffer.from('x')) instanceof Mut); //Buffer is a Uint8Array
	assert.throws(() => s.mut([1, 2]), TypeError);
	assert.throws(() => s.mut(123), TypeError);
	assert.throws(() => s.mut(null), TypeError);
});
test('mut: length is in units; the object is a source for every reading method', () => {
	const m = s.mut('héllo😀');
	assert.equal(m.length, 7); //utf-16 units
	assert.equal(s.len(m), 6);
	assert.equal(s.blen(m), 10);
	assert.equal(s.glen(m), 6);
	assert.equal(A(s.wchar(m)).join(''), 'hélo😀'); //unique characters, as always
	assert.deepEqual(A(s.find(m, 'l')), [2, 3]);
	const u = s.mut(enc('héllo😀'));
	assert.equal(u.length, 10); //utf-8 bytes
	assert.equal(s.len(u), 6);
	assert.deepEqual(A(s.find(u, 'é')), [1]);
});
test('mut: toString / value / toPrimitive / toJSON', () => {
	const m = s.mut('abc');
	assert.equal(m.toString(), 'abc');
	assert.equal(m.value(), 'abc');
	assert.equal(`${m}`, 'abc');
	assert.equal(JSON.stringify({ m }), '{"m":"abc"}');
	assert.equal(Object.prototype.toString.call(m), '[object Mut]');
	const u = s.mut(enc('abc'));
	assert.equal(u.toString(), 'abc');
	assert.ok(u.value() instanceof Uint8Array);
	assert.equal(dec(u.value()), 'abc');
	assert.equal(s.mut('').toString(), '');
	assert.equal(s.mut('a\ud800b').toString(), 'a\ud800b'); //a lone surrogate survives the round-trip
	const big = 'x'.repeat(20000) + 'é' + '😀'.repeat(3000);
	assert.equal(s.mut(big).toString(), big); //chunked materialization
});
test('mut: a utf-8 buffer is edited IN PLACE — the caller\'s bytes, no copy', () => {
	const buf = enc('  héllo  ');
	const u = s.mut(buf);
	u.trim();
	assert.equal(u.length, 6);
	assert.equal(u.value().buffer, buf.buffer); //a view of the same memory
	assert.equal(u.value().byteOffset, 0);
	assert.equal(dec(buf.subarray(0, 6)), 'héllo'); //the original buffer now holds the result
});
test('mut: the object stays usable after value()', () => {
	const m = s.mut('  ab  ');
	assert.equal(m.trim().value(), 'ab');
	assert.equal(m.cut(1).value(), 'a');
});

//=== every edit against the engine's read-only twin, on a string and on utf-8 in place ===
const cases = [
	['trim', (m) => m.trim(), (x) => s.trim(x), '  a b  '],
	['trim set', (m) => m.trim('_'), (x) => s.trim(x, '_'), '__a_b__'],
	['ltrim', (m) => m.ltrim(), (x) => s.ltrim(x), '  a b  '],
	['rtrim', (m) => m.rtrim(), (x) => s.rtrim(x), '  a b  '],
	['trim astral', (m) => m.trim('😀'), (x) => s.trim(x, '😀'), '😀😀a😀b😀'],
	['trim all', (m) => m.trim(), (x) => s.trim(x), '   '],
	['trim nothing', (m) => m.trim(), (x) => s.trim(x), 'ab'],
	['drop', (m) => m.drop('l'), (x) => s.clear(x, 'l'), 'hello world'],
	['drop many', (m) => m.drop(['bar', 'baz']), (x) => s.clear(x, ['bar', 'baz']), 'foobarbaz'],
	['drop astral', (m) => m.drop('😀'), (x) => s.clear(x, '😀'), 'a😀b😀c'],
	['drop none', (m) => m.drop('z'), (x) => s.clear(x, 'z'), 'abc'],
	['flat', (m) => m.flat(), (x) => s.flat(x), 'привееет!!!'],
	['flat set keep', (m) => m.flat('!', 2), (x) => s.flat(x, '!', 2), 'aaa!!!!'],
	['flat astral', (m) => m.flat(), (x) => s.flat(x), '😀😀😀b'],
	['cut', (m) => m.cut(3), (x) => s.cut(x, 3), 'héllo😀'],
	['cut ell', (m) => m.cut(5, '…'), (x) => s.cut(x, 5, '…'), 'hello world'],
	['cut fits', (m) => m.cut(9), (x) => s.cut(x, 9), 'hi'],
	['bcut', (m) => m.bcut(4), (x) => s.bcut(x, 4), 'héllo'],
	['bcut astral', (m) => m.bcut(3), (x) => s.bcut(x, 3), 'a😀b'],
	['wcut', (m) => m.wcut(3), (x) => s.wcut(x, 3), 'a😀b́c'],
	['dedent', (m) => m.dedent(), (x) => s.dedent(x), '    a\n      b\n    c'],
	['dedent blank lines', (m) => m.dedent(), (x) => s.dedent(x), '  a\n\n  b\n'],
	['dedent none', (m) => m.dedent(), (x) => s.dedent(x), 'a\n  b'],
	['dedent tabs', (m) => m.dedent(), (x) => s.dedent(x), '\t\ta\n\t\t\tb'],
	['dedent short ws line', (m) => m.dedent(), (x) => s.dedent(x), '    a\n  \n    b'],
	['unesc', (m) => m.unesc(), (x) => s.unesc(x), 'a\\,b\\;c\\\\d\\'],
	['unesc custom', (m) => m.unesc({ esc: '^' }), (x) => s.unesc(x, { esc: '^' }), 'a^,b'],
	['substr', (m) => m.substr('=', 1), (x) => s.substr(x, '=', 1), 'a=1;b=2'],
	['substr inf', (m) => m.substr('he'), (x) => s.substr(x, 'he'), 'hello'],
	['substr pos', (m) => m.substr(2, 3), (x) => s.substr(x, 2, 3), 'abcdef'],
	['substr empty', (m) => m.substr(''), (x) => s.substr(x, ''), 'abc'],
	['lsubstr', (m) => m.lsubstr('.'), (x) => s.lsubstr(x, '.'), 'a.b.c'],
	['lsubstr empty', (m) => m.lsubstr(''), (x) => s.lsubstr(x, ''), 'abc'],
	['substrb', (m) => m.substrb('@'), (x) => s.substrb(x, '@'), 'user@host'],
	['substrb off', (m) => m.substrb('@', 2), (x) => s.substrb(x, '@', 2), 'user@host'],
	['lsubstrb', (m) => m.lsubstrb('.'), (x) => s.lsubstrb(x, '.'), 'a.b.c'],
	['wrap', (m) => m.wrap(10), (x) => A(s.wrap(x, 10)).join('\n'), 'the quick brown fox jumps'],
	['wrap cjk', (m) => m.wrap(6), (x) => A(s.wrap(x, 6)).join('\n'), '世界 hello 世界'],
	['wrap paras', (m) => m.wrap(4), (x) => A(s.wrap(x, 4)).join('\n'), 'ab cd ef\n\ngh ij'],
	['wrap spaces', (m) => m.wrap(3), (x) => A(s.wrap(x, 3)).join('\n'), 'a  b   c '],
	['wrap ansi', (m) => m.wrap(5), (x) => A(s.wrap(x, 5)).join('\n'), '\x1b[31mred\x1b[0m word here'],
	['wrap long', (m) => m.wrap(2), (x) => A(s.wrap(x, 2)).join('\n'), 'abcdef gh'],
];
for (const [name, edit, twin, input] of cases) {
	test(`mut ${name} == engine (string)`, () => {
		assert.equal(edit(s.mut(input)).toString(), twin(input));
	});
	test(`mut ${name} == engine (utf-8, in place)`, () => {
		const u = edit(s.mut(enc(input)));
		assert.equal(u.toString(), twin(input));
		assert.equal(s.badn(u.value()), -1); //still valid utf-8
	});
}
test('mut slice', () => {
	assert.equal(s.mut('abcdef').slice(2, 4).toString(), 'cd');
	assert.equal(s.mut('abcdef').slice(2).toString(), 'cdef');
	assert.equal(s.mut('abcdef').slice(0, 0).toString(), '');
	assert.equal(dec(s.mut(enc('héllo')).slice(1, 3).value()), 'é'); //bytes 1..3 = C3 A9
	assert.throws(() => s.mut('abc').slice(-1), RangeError);
	assert.throws(() => s.mut('abc').slice(2, 1), RangeError);
	assert.throws(() => s.mut('abc').slice(0, 4), RangeError);
	assert.throws(() => s.mut('abc').slice(1.5), TypeError);
});
test('mut fold', () => {
	assert.equal(s.mut('HeLLo Wörld ẞ').fold().toString(), 'hello wörld ß');
	assert.equal(s.mut('ΑΒΓ Σ').fold().toString(), 'αβγ σ');
	assert.equal(s.mut('𐐀𐐁').fold().toString(), '𐐨𐐩'); //Deseret: astral to astral
	assert.equal(s.mut('abc').fold().toString(), 'abc'); //nothing to fold
	const u = s.mut(enc('KELVIN K')); //U+212A KELVIN SIGN, 3 bytes -> k, 1 byte
	assert.equal(u.fold().toString(), 'kelvin k');
	assert.equal(u.length, 8);
	assert.equal(s.badn(u.value()), -1);
});
test('mut chains', () => {
	assert.equal(s.mut('  Héllo,,  wörld!!  ').trim().flat(',! ').drop('l').fold().toString(), 'héo, wörd!');
	assert.equal(s.mut(enc('  Héllo,,  wörld!!  ')).trim().flat(',! ').drop('l').fold().toString(), 'héo, wörd!');
});

//=== the strategy: never grows, fails before it writes ===
test('mut never grows: an ellipsis that does not fit is a RangeError before any write', () => {
	const m = s.mut('世'); //1 unit, 3 utf-8 bytes
	assert.throws(() => m.bcut(2, 'ab'), RangeError); //everything is cut, then 2 units would not fit in 1
	assert.equal(m.toString(), '世'); //untouched
	assert.equal(s.mut('hello world').cut(5, '…').toString(), 'hell…'); //fits: the cut region absorbs it
	const u = s.mut(enc('héllo wörld'));
	assert.equal(dec(u.bcut(6, enc('..')).value()), 'hél..'); //a byte ellipsis on a byte buffer: 4 bytes of text + 2
});
test('mut never grows: a fold that widens utf-8 is a RangeError before any write', () => {
	const u = s.mut(enc('aȺb')); //Ⱥ U+023A (2 bytes) folds to ⱥ U+2C65 (3 bytes)
	assert.throws(() => u.fold(), RangeError);
	assert.equal(u.toString(), 'aȺb'); //untouched: pass one rejected it
	assert.equal(s.mut('aȺb').fold().toString(), 'aⱥb'); //utf-16: same width, fine
});
test('mut fail fast: bad arguments throw before touching the buffer', () => {
	const m = s.mut('abc');
	assert.throws(() => m.cut(0), RangeError);
	assert.throws(() => m.flat(null, 0), RangeError);
	assert.throws(() => m.wrap(0), RangeError);
	assert.throws(() => m.drop(''), TypeError); //empty needle
	assert.throws(() => m.drop(), TypeError);
	assert.throws(() => m.substr('z'), NotFound);
	assert.throws(() => m.substr(9), RangeError);
	assert.throws(() => m.substr('a', -1), RangeError);
	assert.throws(() => m.substr(1.5), TypeError);
	assert.equal(m.toString(), 'abc');
});
test('mut: length only ever goes down; the buffer is never replaced', () => {
	const m = s.mut('  aaa bbb  ');
	const buf = m.buf;
	let prev = m.length;
	for (const step of [() => m.trim(), () => m.flat(), () => m.drop('b'), () => m.cut(1)]) {
		step();
		assert.ok(m.length <= prev);
		prev = m.length;
	}
	assert.equal(m.buf, buf);
	assert.equal(m.toString(), 'a');
});
test('mut: a configured engine edits with its own overrides (point 11)', () => {
	const shouty = _strim({ _fold(cp) { return cp >= 97 && cp <= 122 ? cp - 32 : cp; } }); //fold = upper-case, for the test
	assert.equal(shouty.mut('abc').fold().toString(), 'ABC');
	assert.equal(s.mut('ABC').fold().toString(), 'abc'); //the singleton is untouched
	assert.ok(shouty.mut('x') instanceof Mut);
});
