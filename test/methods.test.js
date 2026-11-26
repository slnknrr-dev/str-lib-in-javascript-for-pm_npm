//Behavioral tests of the public API, §1-14: every wrapper against the engine's documented
//behavior, every composition against its definition. node --test, no external dependencies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ez from '../src/str-ez.js';

const enc = (x) => new TextEncoder().encode(x);

//=== §1 slices ===
test('after / afterLast / before / beforeLast / between', () => {
	assert.equal(ez.after('a=1;b=2', '=', 1), '1');
	assert.equal(ez.after('hello', 'he'), 'llo'); //length absent — to the end
	assert.equal(ez.afterLast('a.b.c', '.'), 'c');
	assert.equal(ez.before('user@host', '@'), 'user');
	assert.equal(ez.beforeLast('a.b.c', '.'), 'a.b');
	assert.equal(ez.after('abcdef', 2, 3), 'cde'); //a numeric target is a position
	assert.equal(ez.between('key[idx]', '[', ']'), 'idx');
	assert.equal(ez.between('a(b(c)d)e', '(', ')'), 'b(c'); //first open, next close — not nesting-aware
	assert.equal(ez.between('()', '(', ')'), '');
});

//=== §2 predicates ===
test('startsWith / endsWith / includes', () => {
	assert.equal(ez.startsWith('hello', 'he'), true);
	assert.equal(ez.endsWith('hello', 'lo'), true);
	assert.equal(ez.endsWith('hello', 'he'), false);
	assert.equal(ez.includes('hello', 'ell'), true);
	assert.equal(ez.includes('hello', 'xyz'), false);
	//numeric target — length comparison, as in the engine
	assert.equal(ez.startsWith('abc', 3), true);
	assert.equal(ez.startsWith('abc', 2), true);
	assert.equal(ez.startsWith('abc', 5), false);
});

//=== §3 counters ===
test('charCount / astralCount / uniqueCount / byteLength / graphemeCount / displayWidth', () => {
	assert.equal(ez.charCount('héllo\u{1f600}'), 6);
	assert.equal(ez.charCount(enc('héllo\u{1f600}')), 6); //utf-8 buffer
	assert.equal(ez.charCount([104, 233, 0x1f600]), 3); //code points
	assert.equal(ez.astralCount('a\u{1f600}b'), 1);
	assert.equal(ez.uniqueCount('aabbc'), 3);
	assert.equal(ez.byteLength('a\u{1f600}'), 5);
	assert.equal(ez.byteLength('héllo'), 6);
	assert.equal(ez.graphemeCount('éx'), 2);
	assert.equal(ez.graphemeCount('\u{1f468}‍\u{1f469}‍\u{1f467}'), 1); //ZWJ family
	assert.equal(ez.displayWidth('世a'), 3);
});

//=== §4 dropping ===
test('remove / removedIndices / keptChars', () => {
	assert.equal(ez.remove('a-b-c', '-'), 'abc');
	assert.equal(ez.remove('foobarbaz', ['bar', 'baz']), 'foo');
	assert.deepEqual(ez.removedIndices('a,b,c', ','), [1, 3]);
	assert.deepEqual(ez.keptChars('a,b,c', ','), ['a', 'b', 'c']);
	assert.deepEqual(ez.keptChars('x\u{1f600},y', ','), ['x', '\u{1f600}', 'y']); //one element per code point
});

//=== §5 unique ===
test('unique* family', () => {
	assert.deepEqual(ez.uniqueChars('aabbcc'), ['a', 'b', 'c']);
	assert.deepEqual(ez.uniqueChars('a\u{1f600}a\u{1f600}b'), ['a', '\u{1f600}', 'b']);
	assert.equal(ez.uniqueCodeUnits('a\u{1f600}').length, 3); //a + two surrogates
	assert.deepEqual(ez.uniqueCodeUnitsFromEnd('abca'), ['a', 'c', 'b']);
	assert.deepEqual(ez.uniqueCharsIgnoreCase('AaBbAa'), ['a', 'b']);
	assert.deepEqual(ez.uniqueUppercase('aBcD'), ['B', 'D']);
	assert.deepEqual(ez.uniqueLowercase('aBcD'), ['a', 'c']);
	assert.deepEqual(ez.uniqueDigits('a1b2c1'), ['1', '2']);
	assert.deepEqual(ez.uniquePunctuation('a,b.c,'), [',', '.']);
	assert.deepEqual(ez.uniqueSymbols('a+b=c+'), ['+', '=']);
	assert.deepEqual(ez.uniqueVowels('hello world'), ['e', 'o']);
	assert.deepEqual(ez.uniqueConsonants('hello'), ['h', 'l']);
	assert.equal(ez.uniqueMarks('éb́').length, 1);
	assert.equal(ez.uniqueInvisibles('a​b‮').length, 2); //ZWSP + RLO
	assert.deepEqual(ez.uniqueGraphemes('ééxé'), ['é', 'x']);
	assert.deepEqual(ez.uniqueChars('abcdef', 3), ['a', 'b', 'c']);
});
test('hasDistinct — at least n distinct, early exit', () => {
	assert.equal(ez.hasDistinct('mississippi', 4), true);
	assert.equal(ez.hasDistinct('mississippi', 5), false);
	assert.equal(ez.hasDistinct('', 1), false);
	assert.equal(ez.hasDistinct('a', 1), true);
});

//=== §6 runs ===
test('leadingRun / trailingRun / runChars / runLengths / uniqueRunChars / squeeze', () => {
	assert.equal(ez.leadingRun('aaabb'), 3);
	assert.equal(ez.trailingRun('aabbb'), 3);
	assert.deepEqual(ez.runChars('aaabbc'), ['a', 'b', 'c']);
	assert.deepEqual(ez.runCharsFromEnd('aaabbc'), ['c', 'b', 'a']);
	assert.deepEqual(ez.runLengths('aaabbc'), [3, 2, 1]);
	assert.deepEqual(ez.runLengthsFromEnd('aabbbc'), [1, 3, 2]);
	assert.deepEqual(ez.uniqueRunChars('aabbaa'), ['a', 'b']);
	assert.deepEqual(ez.uniqueRunCharsFromEnd('aabbaa'), ['a', 'b']);
	assert.equal(ez.squeeze('привееет'), 'привет');
	assert.equal(ez.squeeze('!!!!!', null, 2), '!!');
	assert.equal(ez.squeeze('a  b   c', ' '), 'a b c');
});
test('runs / hasRun', () => {
	assert.deepEqual(ez.runs('aaabbc'), [{ char: 'a', length: 3 }, { char: 'b', length: 2 }, { char: 'c', length: 1 }]);
	assert.deepEqual(ez.runs(''), []);
	assert.deepEqual(ez.runs('\u{1f600}\u{1f600}'), [{ char: '\u{1f600}', length: 2 }]);
	assert.equal(ez.hasRun('password111', 3), true);
	assert.equal(ez.hasRun('password11', 3), false);
	assert.equal(ez.hasRun('', 1), false);
});

//=== §7 access ===
test('charAt / unitAt', () => {
	assert.equal(ez.charAt('a\u{1f600}b', 1), '\u{1f600}');
	assert.equal(ez.charAt('a\u{1f600}b', -1), 'b');
	assert.equal(ez.charAt('a\u{1f600}b', -2), '\u{1f600}');
	assert.equal(ez.charAt('hi', 9), undefined);
	assert.equal(ez.unitAt('hello', 1), 'e');
	assert.equal(ez.unitAt('hello', -1), 'o');
	assert.equal(ez.unitAt('a\u{1f600}', 1), '\ud83d'); //a lone high surrogate — units, not characters
});

//=== §8 bytes and boundaries ===
test('invalidUtf8At / isValidUtf8 / bomLength / hasBom', () => {
	assert.equal(ez.invalidUtf8At(enc('héllo\u{1f600}')), -1);
	assert.equal(ez.invalidUtf8At(new Uint8Array([0x61, 0xff, 0x62])), 1);
	assert.equal(ez.isValidUtf8(enc('héllo')), true);
	assert.equal(ez.isValidUtf8(new Uint8Array([0x61, 0xe2, 0x82])), false); //truncated sequence
	assert.equal(ez.bomLength(enc('hi')), 0);
	assert.equal(ez.bomLength(new Uint8Array([0xef, 0xbb, 0xbf, 0x61])), 3);
	assert.equal(ez.bomLength('﻿hi'), 1);
	assert.equal(ez.hasBom(new Uint8Array([0xff, 0xfe, 0x61])), true);
	assert.equal(ez.hasBom('hi'), false);
});
test('truncate / truncateBytes / truncateGraphemes', () => {
	assert.equal(ez.truncate('héllo\u{1f600}', 3), 'hél');
	assert.equal(ez.truncate('hello world', 5, '…'), 'hell…');
	assert.equal(ez.truncate('hi', 5), 'hi');
	assert.equal(ez.truncateBytes('héllo', 4), 'hél'); //h(1)+é(2)+l(1)
	assert.equal(ez.truncateBytes('a\u{1f600}b', 3), 'a'); //the emoji needs 4 bytes
	assert.equal(ez.truncateGraphemes('a\u{1f600}b́c', 3), 'a\u{1f600}b́');
	const u = ez.truncateBytes(enc('héllo'), 4); //buffer in, buffer out
	assert.ok(u instanceof Uint8Array);
	assert.equal(new TextDecoder().decode(u), 'hél');
});
test('fitsChars / fitsBytes / fitsGraphemes', () => {
	assert.equal(ez.fitsChars('héllo', 5), true);
	assert.equal(ez.fitsChars('héllo', 4), false);
	assert.equal(ez.fitsBytes('héllo', 6), true);
	assert.equal(ez.fitsBytes('héllo', 5), false);
	assert.equal(ez.fitsBytes(enc('héllo'), 6), true);
	assert.equal(ez.fitsGraphemes('a\u{1f600}b́', 3), true);
	assert.equal(ez.fitsGraphemes('a\u{1f600}b́', 2), false);
	assert.equal(ez.fitsBytes('', 0), true); //max 0 — the one value the engine rejects
	assert.equal(ez.fitsBytes('a', 0), false);
	assert.throws(() => ez.fitsBytes('a', -1), RangeError);
});

//=== §9 search ===
test('indexOfAll / lastIndexOfAll / indexOfAllIgnoreCase', () => {
	assert.deepEqual(ez.indexOfAll('abcabc', 'bc'), [1, 4]);
	assert.deepEqual(ez.indexOfAll('foobar', ['oo', 'bar']), [1, 3]);
	assert.deepEqual(ez.indexOfAll('aaaa', 'aa'), [0, 2]); //non-overlapping
	assert.deepEqual(ez.indexOfAll('aaaa', 'aa', { overlapping: true }), [0, 1, 2]);
	assert.deepEqual(ez.indexOfAll('aaaa', 'aa', { overlapping: false }), [0, 2]);
	assert.deepEqual(ez.lastIndexOfAll('abcabc', 'bc'), [4, 1]);
	assert.deepEqual(ez.indexOfAllIgnoreCase('AbcABC', 'abc'), [0, 3]);
});
test('indexOfAny / lastIndexOfAny / includesAny / countOf', () => {
	assert.equal(ez.indexOfAny('foobar', ['bar', 'oo']), 1);
	assert.equal(ez.indexOfAny('foobar', 'zzz'), -1);
	assert.equal(ez.lastIndexOfAny('abcabc', 'bc'), 4);
	assert.equal(ez.lastIndexOfAny('abcabc', 'zz'), -1);
	assert.equal(ez.includesAny('foobar', ['x', 'bar']), true);
	assert.equal(ez.includesAny('foobar', ['x', 'y']), false);
	assert.equal(ez.countOf('aaaa', 'aa'), 2);
	assert.equal(ez.countOf('a,b;c', [',', ';']), 2);
	assert.equal(ez.countOf('abc', 'z'), 0);
});
test('distance / isSimilar', () => {
	assert.equal(ez.distance('kitten', 'sitting'), 3);
	assert.equal(ez.distance('kitten', 'sitting', 5), 3);
	assert.equal(ez.distance('ab', 'ba', 1, { damerau: true }), 1);
	assert.equal(ez.distance('ab', 'ba', 1), Infinity);
	assert.equal(ez.isSimilar('kitten', 'sitting', 3), true);
	assert.equal(ez.isSimilar('kitten', 'sitting', 2), false);
	assert.equal(ez.isSimilar('ab', 'ba', 1, { damerau: true }), true);
});
test('commonPrefix / commonSuffix and their lengths', () => {
	assert.equal(ez.commonPrefixLength('foobar', 'foobaz'), 5);
	assert.equal(ez.commonPrefixLength('prefix', ['pre', 'pretty', 'present']), 3);
	assert.equal(ez.commonSuffixLength('running', 'walking'), 3);
	assert.equal(ez.commonPrefix('foobar', 'foobaz'), 'fooba');
	assert.equal(ez.commonPrefix('prefix', ['pre', 'pretty', 'present']), 'pre');
	assert.equal(ez.commonPrefix('abc', 'xyz'), '');
	assert.equal(ez.commonPrefix('abc', 'abc'), 'abc');
	assert.equal(ez.commonPrefix('\u{1f600}a', '\u{1f600}b'), '\u{1f600}'); //a pair is one character
	assert.equal(ez.commonSuffix('running', 'walking'), 'ing');
	assert.equal(ez.commonSuffix('abc', 'xyz'), '');
	assert.equal(ez.commonSuffix('a\u{1f600}', 'b\u{1f600}'), '\u{1f600}');
	assert.equal(ez.commonSuffix('x\u{1f600}y', 'z\u{1f600}y'), '\u{1f600}y');
	assert.equal(ez.commonSuffix('abc', 'abc'), 'abc');
});

//=== §10 segmentation ===
test('split / lines / splitRanges', () => {
	assert.deepEqual(ez.split('a,b,c', ','), ['a', 'b', 'c']);
	assert.deepEqual(ez.split('a\r\nb\nc\rd'), ['a', 'b', 'c', 'd']); //sep absent — line breaks
	assert.deepEqual(ez.split('a,,b', ','), ['a', '', 'b']);
	assert.deepEqual(ez.split('a,b,c,d', ',', { limit: 2 }), ['a', 'b,c,d']);
	assert.deepEqual(ez.split('a,"b,c",d', ',', { quote: true }), ['a', '"b,c"', 'd']);
	assert.deepEqual(ez.lines('a\r\nb\nc'), ['a', 'b', 'c']);
	assert.deepEqual(ez.lines(''), ['']);
	assert.deepEqual(ez.splitRanges('ab,cd,ef', ','), [[0, 2], [3, 5], [6, 8]]);
	assert.deepEqual(ez.splitRanges('ab', ','), [[0, 2]]);
});
test('closingBracket / openingBracket', () => {
	assert.equal(ez.closingBracket('a(b(c)d)e', 1), 7);
	assert.equal(ez.closingBracket('a(b(c)d)e', 3), 5);
	assert.equal(ez.closingBracket('(a', 0), -1);
	assert.equal(ez.openingBracket('a(b(c)d)e', 7), 1);
	assert.equal(ez.closingBracket('(a")"b)', 0, { quote: true }), 6);
	assert.equal(ez.closingBracket('«a»', 0, { pairs: { '«': '»' } }), 2);
});
test('indentation / dedent', () => {
	assert.deepEqual(ez.indentation('  a\n    b\n  c'), { char: ' ', size: 2, min: 2, mixed: false });
	assert.equal(ez.dedent('    a\n      b\n    c'), 'a\n  b\nc');
});
test('escape / unescape', () => {
	assert.equal(ez.escape('a,b;c', ',;'), 'a\\,b\\;c');
	assert.equal(ez.unescape(ez.escape('a,b;c', ',;')), 'a,b;c');
	assert.equal(ez.escape('a,b', ',', { esc: '^' }), 'a^,b');
});
test('trim / trimEnd / trimStart', () => {
	assert.equal(ez.trim('  hi  '), 'hi');
	assert.equal(ez.trimEnd('  hi  '), '  hi');
	assert.equal(ez.trimStart('  hi  '), 'hi  ');
	assert.equal(ez.trim('__hi__', '_'), 'hi');
	assert.equal(ez.trimStart('__hi__', '_'), 'hi__');
	assert.equal(ez.trimStart('   '), '');
	assert.equal(ez.trimStart(''), '');
	assert.equal(ez.trimStart('hi  '), 'hi  ');
	assert.equal(ez.trimStart('  hi'), 'hi');
	assert.equal(ez.trimStart('　hi　'), 'hi　'); //ideographic space is White_Space
	assert.equal(ez.trimStart('  \u{1f600}  '), '\u{1f600}  ');
});

//=== §11 unicode analysis ===
test('scripts / isMixedScript / skeleton / looksLike / deburr', () => {
	assert.deepEqual(ez.scripts('abвг123'), ['Latin', 'Cyrillic', 'Common']);
	assert.equal(ez.isMixedScript('hello'), false);
	assert.equal(ez.isMixedScript('pауpal'), true); //Latin + Cyrillic look-alikes
	assert.equal(ez.isMixedScript('123.,'), false);
	assert.equal(ez.skeleton('ＡＢС'), 'abc'); //fullwidth + Cyrillic С
	assert.equal(ez.looksLike('pауpal', 'paypal'), true);
	assert.equal(ez.looksLike('paypal', 'paypa1'), false);
	assert.equal(ez.deburr('café'), 'cafe');
});

//=== §12 metrics ===
test('entropy / ngramIndices / ngramUnitIndices / rollingHashes / ngrams', () => {
	assert.equal(ez.entropy('aaaa'), 0);
	assert.equal(ez.entropy('a7Xq2Zp9'), 3); //8 distinct of 8 -> log2(8)
	assert.deepEqual(ez.ngramUnitIndices('abcd', 2), [0, 1, 2]);
	assert.deepEqual(ez.ngramIndices('a\u{1f600}bc', 2), [0, 1, 3]); //indices in units, windows by code points
	const h = ez.rollingHashes('abcabc', 3);
	assert.equal(h.length, 4);
	assert.equal(h[0], h[3]); //the repeated 'abc' -> the same hash
	assert.deepEqual(ez.ngrams('abcd', 2), ['ab', 'bc', 'cd']);
	assert.deepEqual(ez.ngrams('abcd'), ['ab', 'bc', 'cd']); //n defaults to 2
	assert.deepEqual(ez.ngrams('a\u{1f600}bc', 2), ['a\u{1f600}', '\u{1f600}b', 'bc']);
	assert.deepEqual(ez.ngrams('abc', 3), ['abc']);
	assert.deepEqual(ez.ngrams('ab', 3), []);
	assert.deepEqual(ez.ngrams('', 1), []);
	assert.deepEqual(ez.ngrams('abc', 1), ['a', 'b', 'c']);
});

//=== §13 second tier ===
test('matchesGlob / namingStyle / wrapLines / wrap', () => {
	assert.equal(ez.matchesGlob('foobar.js', '*.js'), true);
	assert.equal(ez.matchesGlob('foobar.ts', '*.js'), false);
	assert.equal(ez.matchesGlob('cbt', 'c[!au]t'), true);
	assert.equal(ez.matchesGlob('HELLO', 'hello', { nocase: true }), true);
	assert.equal(ez.namingStyle('myVar'), 'camel');
	assert.equal(ez.namingStyle('my_var'), 'snake');
	assert.equal(ez.namingStyle('my-var'), 'kebab');
	assert.deepEqual(ez.wrapLines('the quick brown fox jumps', 10), ['the quick', 'brown fox', 'jumps']);
	assert.deepEqual(ez.wrapLines('世界 hello 世界', 6), ['世界', 'hello', '世界']);
	assert.equal(ez.wrap('the quick brown fox jumps', 10), 'the quick\nbrown fox\njumps');
});

//=== §14 everyday questions ===
test('isBlank / isAscii', () => {
	assert.equal(ez.isBlank(''), true);
	assert.equal(ez.isBlank('   '), true);
	assert.equal(ez.isBlank(' \t\n 　'), true); //Unicode White_Space, not just ASCII
	assert.equal(ez.isBlank(' x '), false);
	assert.equal(ez.isAscii(''), true);
	assert.equal(ez.isAscii('hello, world!\n'), true);
	assert.equal(ez.isAscii('café'), false);
	assert.equal(ez.isAscii(''), true); //DEL is still below 0x80
	assert.equal(ez.isAscii(''), false);
	assert.equal(ez.isAscii('\u{1f600}'), false);
});
