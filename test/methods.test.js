//Behavioral tests of the public API, §1-13. node --test, no external dependencies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import s from '../src/str-im.js';

const A = (it) => [...it];
const J = (it) => [...it].join('');
const enc = (x) => new TextEncoder().encode(x);

//=== §1 slices ===
test('substr / lsubstr / substrb / lsubstrb', () => {
	assert.equal(s.substr('a=1;b=2', '=', 1), '1');
	assert.equal(s.substr('hello', 'he'), 'llo'); //offset=Infinity — to the end
	assert.equal(s.lsubstr('a.b.c', '.'), 'c');
	assert.equal(s.substrb('user@host', '@'), 'user');
	assert.equal(s.lsubstrb('a.b.c', '.'), 'a.b');
	assert.equal(s.substr('abcdef', 2, 3), 'cde'); //a numeric target is a position
});

//=== §2 predicates: 0 / 1 / -1 ===
test('starts / ends / contains (codes 0/1/-1)', () => {
	assert.equal(s.starts('hello', 'he'), 1);
	assert.equal(s.starts('hi', 'hi'), -1); //full match
	assert.equal(s.starts('hi', 'x'), 0);
	assert.equal(s.ends('hello', 'lo'), 1);
	assert.equal(s.contains('hello', 'ell'), 1);
	assert.equal(s.contains('hi', 'hi'), -1);
	//numeric target — length comparison
	assert.equal(s.starts('abc', 3), -1);
	assert.equal(s.starts('abc', 2), 1);
	assert.equal(s.starts('abc', 5), 0);
});

//=== §3 counters ===
test('len / wlen / ulen / blen / glen / dlen', () => {
	assert.equal(s.len('héllo\u{1f600}'), 6);
	assert.equal(s.len(enc('héllo\u{1f600}')), 6); //utf-8 buffer is decoded
	assert.equal(s.len([104, 233, 0x1f600]), 3); //array of code points
	assert.equal(s.wlen('a\u{1f600}b'), 1);
	assert.equal(s.ulen('aabbc'), 3);
	assert.equal(s.blen('a\u{1f600}'), 5);
	assert.equal(s.blen('héllo'), 6);
	assert.equal(s.glen('éx'), 2); //é(base+combining) + x
	assert.equal(s.glen('\u{1f468}‍\u{1f469}‍\u{1f467}'), 1); //ZWJ family — one cluster
	assert.equal(s.dlen('世a'), 3); //世(2)+a(1)
	assert.equal(s.dlen('\u{1f468}‍\u{1f469}‍\u{1f467}'), 2);
});

test('GB11: ZWJ joins a pictograph only to another pictograph (agrees with Intl.Segmenter)', () => {
	const seg = new Intl.Segmenter();
	for (const x of ['\u{1f600}‍ⱥ', 'a‍\u{1f600}', '\u{1f600}́‍\u{1f600}', '\u{1f3f3}️‍\u{1f308}', '\u{1f600}‍‍x'])
		assert.deepEqual([...s.gchar(x)], [...new Set([...seg.segment(x)].map((g) => g.segment))], JSON.stringify(x));
	assert.equal(s.glen('\u{1f600}‍ⱥ'), 2); //emoji+ZWJ, then ⱥ on its own
	assert.equal(s.wcut('\u{1f600}‍ab', 1), '\u{1f600}‍');
});

test('dlen: VS16 and flag pairs are two columns; wrap measures clusters, not code points', () => {
	assert.equal(s.dlen('☺'), 1);
	assert.equal(s.dlen('☺️'), 2); //emoji presentation
	assert.equal(s.dlen('\u{1f3f3}️‍\u{1f308}'), 2); //rainbow flag
	assert.equal(s.dlen('\u{1f1f7}\u{1f1fa}'), 2); //RU flag
	assert.equal(s.dlen(enc('世a\u{1f468}‍\u{1f469}‍\u{1f467}')), 5);
	const fam = '\u{1f468}‍\u{1f469}‍\u{1f467}';
	assert.deepEqual([...s.wrap(`${fam} ab cd`, 5)], [`${fam} ab`, 'cd']); //2 + 1 + 2 = 5 columns
	assert.equal(s.mut(`${fam} ab cd`).wrap(5).toString(), `${fam} ab\ncd`);
	assert.equal(s.mut(enc(`${fam} ab cd`)).wrap(5).toString(), `${fam} ab\ncd`);
});

//=== §4 dropping ===
test('omit / omitn / clear', () => {
	assert.equal(J(s.omit('a,b,c', ',')), 'abc');
	assert.deepEqual(A(s.omitn('a,b,c', ',')), [1, 3]);
	assert.equal(s.clear('a-b-c', '-'), 'abc');
	assert.equal(J(s.omit('foobarbaz', ['bar', 'baz'])), 'foo');
	const same = 'abc';
	assert.equal(s.clear(same, 'z'), same); //no match — the same reference
});

//=== §5 *char — unique characters ===
test('*char family', () => {
	assert.equal(J(s.char('aabbcc')), 'abc');
	assert.equal(J(s.wchar('a\u{1f600}a\u{1f600}b')), 'a\u{1f600}b');
	assert.equal(J(s.rchar('abca')), 'acb');
	assert.equal(J(s.ichar('AaBbAa')), 'ab'); //case folding before dedup
	assert.equal(J(s.uchar('aBcD')), 'BD');
	assert.equal(J(s.lchar('aBcD')), 'ac');
	assert.equal(J(s.nchar('a1b2c1')), '12');
	assert.equal(J(s.pchar('a,b.c,')), ',.');
	assert.equal(J(s.schar('a+b=c+')), '+=');
	assert.equal(J(s.vchar('hello world')), 'eo');
	assert.equal(J(s.cchar('hello')), 'hl');
	assert.equal(A(s.mchar('éb́')).length, 1); //a unique combining mark
	assert.equal(A(s.zchar('a​b‮')).length, 2); //ZWSP + RLO
	assert.equal(J(s.gchar('ééxé')), 'éx'); //unique clusters
	assert.equal(J(s.char('abcdef', 3)), 'abc'); //max
});

//=== §6 *cons — consecutive ===
test('*cons family and flat', () => {
	assert.equal(s.consc('aaabb'), 3);
	assert.equal(s.rconsc('aabbb'), 3);
	assert.equal(s.consc('aaaa', 2), Infinity); //saturation
	assert.equal(J(s.cons('aaabbc')), 'abc');
	assert.deepEqual(A(s.consg('aaabbc')), [3, 2, 1]);
	assert.equal(J(s.ucons('aabbaa')), 'ab');
	assert.equal(J(s.rcons('aaabbc')), 'cba');
	assert.deepEqual(A(s.rconsg('aabbbc')), [1, 3, 2]);
	assert.equal(J(s.urcons('aabbaa')), 'ab');
	assert.equal(s.flat('привееет'), 'привет'); //collapse runs
	assert.equal(s.flat('!!!!!', null, 2), '!!');
	assert.equal(s.flat('a  b   c', ' '), 'a b c');
	const same = 'abc';
	assert.equal(s.flat(same), same);
});

//=== §7 access ===
test('has / whas', () => {
	assert.equal(s.has('hello', 1), 'e');
	assert.equal(s.has('hello', -1), 'o');
	assert.equal(s.has('hi', 9), undefined);
	assert.equal(s.has('hi', 'h'), 'h');
	assert.equal(s.has('hi', 'z'), undefined);
	assert.equal(s.whas('a\u{1f600}b', 1), '\u{1f600}');
	assert.equal(s.whas('a\u{1f600}b', -1), 'b');
	assert.equal(s.whas('a\u{1f600}b', -2), '\u{1f600}');
});

//=== §8 bytes and boundaries ===
test('badn / bom', () => {
	assert.equal(s.badn(enc('héllo\u{1f600}')), -1);
	assert.equal(s.badn(new Uint8Array([0x61, 0xff, 0x62])), 1);
	assert.equal(s.badn(new Uint8Array([0x61, 0xe2, 0x82])), 1); //truncated 3-byte sequence
	assert.equal(s.bom(enc('hi')), 0);
	assert.equal(s.bom(new Uint8Array([0xef, 0xbb, 0xbf, 0x61])), 3);
	assert.equal(s.bom(new Uint8Array([0xff, 0xfe, 0x61])), 2);
	assert.equal(s.bom('﻿hi'), 1);
});
test('cut / bcut / wcut', () => {
	assert.equal(s.cut('héllo\u{1f600}', 3), 'hél');
	assert.equal(s.cut('hello world', 5, '…'), 'hell…');
	assert.equal(s.cut('hi', 5), 'hi'); //everything fit — the source
	assert.equal(s.bcut('héllo', 4), 'hél'); //h(1)+é(2)+l(1)
	assert.equal(s.bcut('a\u{1f600}b', 3), 'a'); //😀=4 bytes, doesn't fit
	assert.equal(s.wcut('a\u{1f600}b́c', 3), 'a\u{1f600}b́'); //3 clusters
	const u = s.bcut(enc('héllo'), 4); //buffer -> buffer
	assert.ok(u instanceof Uint8Array);
	assert.equal(new TextDecoder().decode(u), 'hél');
});

//=== §9 search ===
test('find / lfind / ifind', () => {
	assert.deepEqual(A(s.find('abcabc', 'bc')), [1, 4]);
	assert.deepEqual(A(s.find('foobar', ['oo', 'bar'])), [1, 3]);
	assert.deepEqual(A(s.find('aaaa', 'aa')), [0, 2]); //non-nested
	assert.deepEqual(A(s.find('aaaa', 'aa', { all: true })), [0, 1, 2]); //all
	assert.deepEqual(A(s.lfind('abcabc', 'bc')), [4, 1]); //right to left
	assert.deepEqual(A(s.ifind('AbcABC', 'abc')), [0, 3]); //case-insensitive
});
test('near / com / comb', () => {
	assert.equal(s.near('kitten', 'sitting', 5), 3);
	assert.equal(s.near('kitten', 'sitting', 2), Infinity); //beyond the band
	assert.equal(s.near('ab', 'ba', 1, { damerau: true }), 1); //transposition
	assert.equal(s.near('ab', 'ba', 1), Infinity); //without Damerau it needs 2
	assert.equal(s.com('foobar', 'foobaz'), 5);
	assert.equal(s.com('prefix', ['pre', 'pretty', 'present']), 3);
	assert.equal(s.comb('running', 'walking'), 3);
});

//=== §10 segmentation ===
test('split / splitn', () => {
	assert.deepEqual(A(s.split('a,b,c', ',')), ['a', 'b', 'c']);
	assert.deepEqual(A(s.split('a\r\nb\nc\rd')), ['a', 'b', 'c', 'd']); //\r\n — one boundary
	assert.deepEqual(A(s.split('a,,b', ',')), ['a', '', 'b']);
	assert.deepEqual(A(s.split('a,b,c,d', ',', { limit: 2 })), ['a', 'b,c,d']);
	assert.deepEqual(A(s.split('a,"b,c",d', ',', { quote: true })), ['a', '"b,c"', 'd']);
	assert.deepEqual(A(s.splitn('ab,cd,ef', ',')), [0, 2, 3, 5, 6, 8]);
});
test('pair / pairb', () => {
	assert.equal(s.pair('a(b(c)d)e', 1), 7);
	assert.equal(s.pair('a(b(c)d)e', 3), 5);
	assert.equal(s.pairb('a(b(c)d)e', 7), 1);
	assert.equal(s.pair('(a")"b)', 0, { quote: true }), 6); //quotes are respected
});
test('ind / dedent', () => {
	assert.deepEqual(s.ind('  a\n    b\n  c'), { char: ' ', size: 2, min: 2, mixed: false });
	assert.equal(s.dedent('    a\n      b\n    c'), 'a\n  b\nc');
});
test('esc / unesc', () => {
	assert.equal(s.esc('a,b;c', ',;'), 'a\\,b\\;c');
	assert.equal(s.unesc(s.esc('a,b;c', ',;')), 'a,b;c');
	const same = 'plain';
	assert.equal(s.unesc(same), same);
});
test('trim / ltrim / rtrim', () => {
	assert.equal(s.trim('  hi  '), 'hi');
	assert.equal(s.ltrim('  hi  '), 'hi  ');
	assert.equal(s.rtrim('  hi  '), '  hi');
	assert.equal(s.ltrim('__hi__', '_'), 'hi__');
	assert.equal(s.ltrim('   '), '');
	assert.equal(s.trim('__hi__', '_'), 'hi');
	const same = 'hi';
	assert.equal(s.trim(same), same);
});

//=== §11 unicode analysis ===
test('scr / mix / skel / deburr', () => {
	assert.deepEqual(A(s.scr('abвг123')), ['Latin', 'Cyrillic', 'Common']);
	assert.equal(s.mix('hello'), 0);
	assert.equal(s.mix('pауpal'), 1); //Latin + Cyrillic homoglyphs
	assert.equal(s.mix('123.,'), -1);
	assert.equal(s.skel('pауpal'), s.skel('paypal')); //identical skeleton
	assert.equal(s.skel('ＡＢС'), 'abc'); //fullwidth + Cyrillic С
	assert.equal(s.deburr('café'), 'cafe');
});

//=== §12 metrics ===
test('ent / gram / wgram / hash', () => {
	assert.equal(s.ent('aaaa'), 0);
	assert.equal(s.ent('a7Xq2Zp9'), 3); //8 distinct of 8 -> log2(8)=3 bits
	assert.ok(Math.abs(s.ent('deadbeef') - 2.1556) < 0.001);
	assert.deepEqual(A(s.gram('abcd', 2)), [0, 1, 2]);
	assert.deepEqual(A(s.wgram('a\u{1f600}bc', 2)), [0, 1, 3]); //indices in source units
	const h = A(s.hash('abcabc', 3));
	assert.equal(h[0], h[3]); //the repeated 'abc' -> the same hash
});

//=== §13 second tier ===
test('glob', () => {
	assert.equal(s.glob('foobar.js', '*.js'), true);
	assert.equal(s.glob('foobar.ts', '*.js'), false);
	assert.equal(s.glob('cat', 'c?t'), true);
	assert.equal(s.glob('cat', 'c[au]t'), true);
	assert.equal(s.glob('cbt', 'c[!au]t'), true);
	assert.equal(s.glob('cmt', 'c[a-z]t'), true); //m is in a-z
	assert.equal(s.glob('c-t', 'c[a-z]t'), false); //'-' is not a letter — out of range
	assert.equal(s.glob('HELLO', 'hello', { nocase: true }), true);
});
test('style', () => {
	assert.equal(s.style('myVar'), 'camel');
	assert.equal(s.style('MyVar'), 'pascal');
	assert.equal(s.style('my_var'), 'snake');
	assert.equal(s.style('MY_VAR'), 'screaming');
	assert.equal(s.style('my-var'), 'kebab');
	assert.equal(s.style('my.var'), 'dot');
	assert.equal(s.style('my_var-x'), 'mixed');
});
test('wrap', () => {
	assert.deepEqual(A(s.wrap('the quick brown fox jumps', 10)), ['the quick', 'brown fox', 'jumps']);
	assert.deepEqual(A(s.wrap('世界 hello 世界', 6)), ['世界', 'hello', '世界']);
});
