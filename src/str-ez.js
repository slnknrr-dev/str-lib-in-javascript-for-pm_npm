//=== CONVENTIONS ===
//
//1. WHAT THIS IS. str-ez is the friendly face of str-im: the same engine, no logic of its
//   own. Every function here is one call into the str-im singleton plus a translation of the
//   result into what a JavaScript programmer expects from a string utility library. The
//   engine keeps its contract — numbers in the core, strings at the boundary. This file IS
//   the boundary.
//
//2. WHAT CHANGES AT THE BOUNDARY.
//   - predicates return a plain boolean. str-im's 0 / 1 / -1 collapses: -1 ("matched in
//     full") is a yes. Anything else would make the "ez" in the name a lie.
//   - lazy iterators become arrays. Where str-im takes `max`, we take `limit` in the same
//     position, so the early exit is still available: uniqueChars(str, 8) reads the source
//     only until the 8th distinct character.
//   - NotFound becomes ''. A missing target is a routine outcome, not a bug at the call
//     site; the slice family returns the empty string, as lodash and friends do.
//   - saturation stays Infinity. leadingRun('aaaa', 2) is Infinity — "at least 2" — and the
//     boolean companions (hasRun, hasDistinct, isSimilar) answer the yes/no form directly.
//   - TypeError / RangeError pass through untouched. They mean the CALLER is wrong, and
//     hiding that is the opposite of easy.
//
//3. NO STATE, NO CONFIGURATION. Everything goes through the default str-im instance. A
//   configured engine (_strim(overrides)) is a str-im concern: import str-im directly.
//
//4. COMPOSITIONS. Functions marked "composition" are built from str-im primitives only and
//   contain no traversal of their own. Where one needs a second pass, its comment says so.
//   Argument validation stays in the engine wherever the engine already does it; the few
//   checks here guard arguments the engine never sees.
//
//5. ONE ARGUMENT SHAPE. Optional arguments are forwarded as-is (undefined included), so the
//   engine's own defaults apply and there is exactly one place where a default is defined.
//
//6. THE MUTABLE STRING is the engine's Mut behind the same familiar names (§15). It keeps the
//   engine's strategy untouched — one buffer, shrink-only, fail fast before a write — and
//   changes exactly one thing at the boundary: a missing target in after / before is a no-op,
//   the chain's counterpart of ''.

import s, { NotFound } from '@slnknrr/str-im';

//find options: str-im says { all }, which says nothing; we say { overlapping }.
const findOpts = (opts) => opts == null ? undefined : { all: opts.overlapping === true };


//=========================================================================
//=== 1. SLICES RELATIVE TO A TARGET. NotFound -> ''.
//=== Written out per function, not through a closure helper, so each stays one
//=== monomorphic call into the engine.
//=========================================================================

//the piece after the first `target`, at most `length` code units. '' if `target` is absent.
export function after(str, target, length) {
	try { return s.substr(str, target, length); }
	catch (e) { if (e instanceof NotFound) return ''; throw e; }
}
//after the last `target`
export function afterLast(str, target, length) {
	try { return s.lsubstr(str, target, length); }
	catch (e) { if (e instanceof NotFound) return ''; throw e; }
}
//before the first `target`
export function before(str, target, length) {
	try { return s.substrb(str, target, length); }
	catch (e) { if (e instanceof NotFound) return ''; throw e; }
}
//before the last `target`
export function beforeLast(str, target, length) {
	try { return s.lsubstrb(str, target, length); }
	catch (e) { if (e instanceof NotFound) return ''; throw e; }
}
//composition: between the first `open` and the next `close` after it. '' if either is absent.
export function between(str, open, close) {
	const rest = after(str, open);
	return rest === '' ? '' : before(rest, close);
}


//=========================================================================
//=== 2. PREDICATES. 0 -> false, 1 and -1 -> true.
//=== A numeric target compares length, as in str-im: startsWith('abc', 2) is "at least 2 long".
//=========================================================================

export function startsWith(str, target) { return s.starts(str, target) !== 0; }
export function endsWith(str, target) { return s.ends(str, target) !== 0; }
export function includes(str, target) { return s.contains(str, target) !== 0; }


//=========================================================================
//=== 3. COUNTERS. Numbers, accept any str-im source (string / utf-8 Uint8Array / number[]).
//=========================================================================

//characters as code points — the honest length, correct for a utf-8 buffer too
export function charCount(src) { return s.len(src); }
//code points >= U+10000: those that take a surrogate pair in utf-16
export function astralCount(src) { return s.wlen(src); }
//distinct characters
export function uniqueCount(src) { return s.ulen(src); }
//utf-8 byte length, computed without encoding
export function byteLength(src) { return s.blen(src); }
//grapheme clusters (UAX #29)
export function graphemeCount(src) { return s.glen(src); }
//display width in terminal columns
export function displayWidth(src) { return s.dlen(src); }


//=========================================================================
//=== 4. DROPPING SUBSTRINGS. `needles` — a string, a code point, or an iterable of them.
//=========================================================================

//a new string without the needles; the same string if nothing matched
export function remove(str, needles) { return s.clear(str, needles); }
//indices (code units) of the characters that `remove` would drop
export function removedIndices(str, needles) { return Array.from(s.omitn(str, needles)); }
//the characters that `remove` would keep, one per element
export function keptChars(str, needles) { return Array.from(s.omit(str, needles)); }


//=========================================================================
//=== 5. UNIQUE CHARACTERS. Each character once, in order of first appearance.
//=== `limit` stops reading the source once that many distinct ones have been seen.
//=========================================================================

//by code point — "character" in the honest sense; an emoji is one element
export function uniqueChars(str, limit) { return Array.from(s.wchar(str, limit)); }
//by utf-16 code unit; a surrogate pair yields two elements
export function uniqueCodeUnits(str, limit) { return Array.from(s.char(str, limit)); }
//code units, read from the end
export function uniqueCodeUnitsFromEnd(str, limit) { return Array.from(s.rchar(str, limit)); }
//case-folded before deduplication: 'A' and 'a' are one element
export function uniqueCharsIgnoreCase(str, limit) { return Array.from(s.ichar(str, limit)); }
//vowels / consonants of the active str-im alphabet (Latin + Cyrillic by default)
export function uniqueVowels(str, limit) { return Array.from(s.vchar(str, limit)); }
export function uniqueConsonants(str, limit) { return Array.from(s.cchar(str, limit)); }
//Unicode classes: \p{Lu} \p{Ll} \p{Nd} \p{P} \p{S} \p{M} \p{Cc}∪\p{Cf}
export function uniqueUppercase(str, limit) { return Array.from(s.uchar(str, limit)); }
export function uniqueLowercase(str, limit) { return Array.from(s.lchar(str, limit)); }
export function uniqueDigits(str, limit) { return Array.from(s.nchar(str, limit)); }
export function uniquePunctuation(str, limit) { return Array.from(s.pchar(str, limit)); }
export function uniqueSymbols(str, limit) { return Array.from(s.schar(str, limit)); }
export function uniqueMarks(str, limit) { return Array.from(s.mchar(str, limit)); }
export function uniqueInvisibles(str, limit) { return Array.from(s.zchar(str, limit)); }
//grapheme clusters, deduplicated by content
export function uniqueGraphemes(str, limit) { return Array.from(s.gchar(str, limit)); }

//composition: at least `n` distinct characters? Stops reading at the n-th one.
export function hasDistinct(str, n) {
	let seen = 0;
	for (const _ of s.wchar(str, n)) seen++;
	return seen >= n;
}


//=========================================================================
//=== 6. RUNS — consecutive repeats. 'aaabb' is two runs: a×3, b×2.
//=========================================================================

//length of the first run; Infinity once `limit` is reached ("at least that many")
export function leadingRun(str, limit) { return s.consc(str, limit); }
//length of the last run
export function trailingRun(str, limit) { return s.rconsc(str, limit); }
//the character of each run
export function runChars(str, limit) { return Array.from(s.cons(str, limit)); }
export function runCharsFromEnd(str, limit) { return Array.from(s.rcons(str, limit)); }
//the length of each run
export function runLengths(str, limit) { return Array.from(s.consg(str, limit)); }
export function runLengthsFromEnd(str, limit) { return Array.from(s.rconsg(str, limit)); }
//run characters, skipping a character already seen in an earlier run
export function uniqueRunChars(str, limit) { return Array.from(s.ucons(str, limit)); }
export function uniqueRunCharsFromEnd(str, limit) { return Array.from(s.urcons(str, limit)); }
//collapse repeats: squeeze('привееет') -> 'привет'. `chars` restricts to a set, `keep` is how
//many to leave (default 1). The same string if nothing changed. The name is Ruby's.
export function squeeze(str, chars, keep) { return s.flat(str, chars, keep); }

//composition: run-length encoding as [{ char, length }]. Two lazy passes in lockstep.
export function runs(str) {
	const lengths = s.consg(str);
	const out = [];
	for (const char of s.cons(str)) out.push({ char, length: lengths.next().value });
	return out;
}
//composition: is there a run of at least `n`? Stops at the first one. The engine never sees
//`n`, so it is checked here, in the engine's own terms.
export function hasRun(str, n) {
	if (typeof n !== 'number' || Number.isNaN(n)) throw new TypeError('str-ez: n must be a number');
	if (n < 1) throw new RangeError(`str-ez: n must be >= 1, got ${n}`);
	for (const len of s.consg(str)) if (len >= n) return true;
	return false;
}


//=========================================================================
//=== 7. ACCESS BY INDEX. A negative index counts from the end. Out of range -> undefined.
//=========================================================================

//by code point: charAt('a😀b', 1) is '😀'
export function charAt(str, index) { return s.whas(str, index); }
//by utf-16 code unit, like str.at(index)
export function unitAt(str, index) { return s.has(str, index); }


//=========================================================================
//=== 8. BYTES AND BOUNDARIES. utf-8 without materializing a string.
//=========================================================================

//index of the first invalid utf-8 byte, or -1 when the buffer is valid
export function invalidUtf8At(buf) { return s.badn(buf); }
//composition
export function isValidUtf8(buf) { return s.badn(buf) === -1; }
//byte length of a leading BOM (utf-8 / utf-16 / utf-32), 0 when none; 1 for a string with U+FEFF
export function bomLength(src) { return s.bom(src); }
//composition
export function hasBom(src) { return s.bom(src) > 0; }
//truncate to `max` code points / utf-8 bytes / grapheme clusters, never splitting a pair or a
//cluster. `ellipsis` is charged against the same budget. Returns the source's own type, and
//the source itself when it already fits.
export function truncate(src, max, ellipsis) { return s.cut(src, max, ellipsis); }
export function truncateBytes(src, max, ellipsis) { return s.bcut(src, max, ellipsis); }
export function truncateGraphemes(src, max, ellipsis) { return s.wcut(src, max, ellipsis); }

//compositions: does it fit? The engine returns the source by reference when it does, so the
//check is one identity comparison and reads only up to the limit. `max` of 0 is the one value
//the engine rejects and the question still has an honest answer to.
export function fitsChars(src, max) { return max === 0 ? s.len(src) === 0 : s.cut(src, max) === src; }
export function fitsBytes(src, max) { return max === 0 ? s.len(src) === 0 : s.bcut(src, max) === src; }
export function fitsGraphemes(src, max) { return max === 0 ? s.len(src) === 0 : s.wcut(src, max) === src; }


//=========================================================================
//=== 9. SEARCH AND COMPARE. `needles` — a string or an iterable of strings; many needles
//=== are searched in one pass (Aho-Corasick). Indices are in code units.
//=========================================================================

//every match, left to right, non-overlapping unless { overlapping: true }
export function indexOfAll(str, needles, opts) { return Array.from(s.find(str, needles, findOpts(opts))); }
//every match, right to left
export function lastIndexOfAll(str, needles, opts) { return Array.from(s.lfind(str, needles, findOpts(opts))); }
//case-insensitive (simple case folding)
export function indexOfAllIgnoreCase(str, needles, opts) { return Array.from(s.ifind(str, needles, findOpts(opts))); }

//compositions: first / last match only, reading no further than needed. -1 when none.
export function indexOfAny(str, needles) { const r = s.find(str, needles).next(); return r.done ? -1 : r.value; }
export function lastIndexOfAny(str, needles) { const r = s.lfind(str, needles).next(); return r.done ? -1 : r.value; }
export function includesAny(str, needles) { return !s.find(str, needles).next().done; }
//composition: number of non-overlapping matches
export function countOf(str, needles) { let n = 0; for (const _ of s.find(str, needles)) n++; return n; }

//edit distance (Levenshtein; { damerau: true } counts an adjacent transposition as one edit).
//With `max`, Infinity means "more than max" and the work is bounded by max, not by the lengths.
export function distance(a, b, max, opts) { return s.near(a, b, max, opts); }
//composition: within `max` edits? `max` is required — without it the answer is always yes.
export function isSimilar(a, b, max, opts) {
	if (typeof max !== 'number') throw new TypeError('str-ez: isSimilar(a, b, max) — max is required');
	return s.near(a, b, max, opts) !== Infinity;
}

//length of the common prefix / suffix in code points. `b` — one string or many: the answer is
//what ALL of them share, and reading stops at the first divergence.
export function commonPrefixLength(a, b) { return s.com(a, b); }
export function commonSuffixLength(a, b) { return s.comb(a, b); }
//compositions: the shared text itself
export function commonPrefix(a, b) {
	const n = s.com(a, b);
	return n === 0 ? '' : s.cut(a, n);
}
export function commonSuffix(a, b) {
	const n = s.comb(a, b);
	if (n === 0) return '';
	//the last n code points of `a`, in code units: walk back, gluing surrogate pairs exactly as
	//the engine's right-to-left decoder does
	let i = a.length;
	for (let k = 0; k < n; k++) {
		i--;
		const u = a.charCodeAt(i);
		if (u >= 0xdc00 && u <= 0xdfff && i > 0) {
			const h = a.charCodeAt(i - 1);
			if (h >= 0xd800 && h <= 0xdbff) i--;
		}
	}
	return a.slice(i);
}


//=========================================================================
//=== 10. SEGMENTATION AND PARSING
//=========================================================================

//pieces. `sep` — a string, an iterable of strings, or absent: split on line breaks, with
//\r\n as one boundary. opts: { limit, quote, quotes, esc, nest } — quote-aware splitting.
export function split(str, sep, opts) { return Array.from(s.split(str, sep, opts)); }
//composition: split on line breaks
export function lines(str) { return Array.from(s.split(str)); }
//[start, end) of each piece instead of the pieces — parsing without slicing
export function splitRanges(str, sep, opts) {
	const it = s.splitn(str, sep, opts);
	const out = [];
	for (let a = it.next(); !a.done; a = it.next()) out.push([a.value, it.next().value]);
	return out;
}
//index of the bracket matching the one at `i`, nesting- and (with opts) quote-aware. -1 if none.
//opts: { pairs, quote, quotes, esc, nest }. Default pairs: () [] {} <>.
export function closingBracket(str, i, opts) { return s.pair(str, i, opts); }
export function openingBracket(str, i, opts) { return s.pairb(str, i, opts); }
//{ char, size, min, mixed } — dominant indent character, step, smallest indent, tabs+spaces mixed
export function indentation(str) { return s.ind(str); }
//strip the indent common to all non-empty lines
export function dedent(str) { return s.dedent(str); }
//escape `chars` (and the escape character itself) with opts.esc, '\' by default
export function escape(str, chars, opts) { return s.esc(str, chars, opts); }
//drop the escape character, keep what follows it literally
export function unescape(str, opts) { return s.unesc(str, opts); }
//trim a custom character set; Unicode White_Space by default. The same string if nothing trimmed.
export function trim(str, chars) { return s.trim(str, chars); }
export function trimEnd(str, chars) { return s.rtrim(str, chars); }
export function trimStart(str, chars) { return s.ltrim(str, chars); }


//=========================================================================
//=== 11. UNICODE ANALYSIS
//=========================================================================

//script names in order of first appearance: scripts('abвг1') -> ['Latin', 'Cyrillic', 'Common']
export function scripts(str, limit) { return Array.from(s.scr(str, limit)); }
//more than one script, ignoring Common / Inherited (digits, punctuation, combining marks).
//A string with no script at all ('123') is not mixed.
export function isMixedScript(str) { return s.mix(str) === 1; }
//TR39-style skeleton: visually indistinguishable strings collapse to the same representative
export function skeleton(str) { return s.skel(str); }
//composition: the spoofing question — 'pаypal' with a Cyrillic а looks like 'paypal'
export function looksLike(a, b) { return s.skel(a) === s.skel(b); }
//strip diacritics for search and sorting ('café' -> 'cafe'); not for display
export function deburr(str) { return s.deburr(str); }


//=========================================================================
//=== 12. METRICS
//=========================================================================

//Shannon entropy: bits by default (base 2), over n-grams when n > 1
export function entropy(str, base, n) { return s.ent(str, base, n); }
//start index (code units) of each n-gram window over code points; n defaults to 2
export function ngramIndices(str, n) { return Array.from(s.wgram(str, n)); }
//the same window over code units — a surrogate pair may be split
export function ngramUnitIndices(str, n) { return Array.from(s.gram(str, n)); }
//rolling Rabin-Karp hash of each n-gram window; equal windows give equal hashes
export function rollingHashes(str, n) { return Array.from(s.hash(str, n)); }
//composition: the n-grams themselves, by code points. Two passes: window starts (which also
//validates `n`), then every code point start to know where each window ends.
export function ngrams(str, n = 2) {
	const starts = Array.from(s.wgram(str, n));
	if (starts.length === 0) return [];
	const bounds = Array.from(s.wgram(str, 1));
	bounds.push(str.length);
	//starts[i] === bounds[i]; window i covers code points i .. i+n-1 and ends where point i+n starts
	return starts.map((st, i) => str.slice(st, bounds[i + n]));
}


//=========================================================================
//=== 13. SECOND TIER
//=========================================================================

//glob match without a regexp: * ? [abc] [a-z] [!neg]. opts: { nocase }
export function matchesGlob(str, pattern, opts) { return s.glob(str, pattern, opts); }
//'camel' | 'pascal' | 'snake' | 'screaming' | 'kebab' | 'dot' | 'mixed' | 'lower' | 'unknown'
export function namingStyle(str) { return s.style(str); }
//wrap by display width (CJK and emoji count 2, ANSI escapes count 0), breaking on spaces
export function wrapLines(str, width) { return Array.from(s.wrap(str, width)); }
//composition: the same, joined with '\n'
export function wrap(str, width) { return Array.from(s.wrap(str, width)).join('\n'); }


//=========================================================================
//=== 14. EVERYDAY QUESTIONS — compositions with no str-im counterpart of their own
//=========================================================================

//empty or Unicode White_Space only
export function isBlank(str) { return s.trim(str) === ''; }
//every character below U+0080. One pass, no strings built: the utf-8 byte length equals the
//utf-16 unit count exactly when nothing needs more than one byte.
export function isAscii(str) {
	if (typeof str !== 'string') throw new TypeError(`str-ez: str must be a string, got ${typeof str}`);
	return s.blen(str) === str.length;
}


//=========================================================================
//=== 15. MUTABLE STRING. The engine's Mut behind familiar names; every edit returns this.
//=========================================================================

//A thin shell around the engine's Mut: the same buffer, the same shrink-only strategy, the
//same RangeError before a write. A string is decoded once; a utf-8 Uint8Array is edited in
//place, in the caller's memory, and value() is a zero-copy view of it. The getters answer the
//usual questions without leaving the object; `raw` is the engine's Mut for anything else.
export class MutableString {
	#m;
	constructor(src) { this.#m = s.mut(src); }
	get [Symbol.toStringTag]() { return 'MutableString'; }
	/** the engine's Mut underneath — a source for any str-im method */
	get raw() { return this.#m; }
	//units: utf-16 code units for a string, bytes for a buffer
	get length() { return this.#m.length; }
	get charCount() { return s.len(this.#m); }
	get byteLength() { return s.blen(this.#m); }
	get graphemeCount() { return s.glen(this.#m); }
	get displayWidth() { return s.dlen(this.#m); }
	//a missing target is a no-op: the chain goes on, as '' would let a plain call go on
	#keep(fn) {
		try { fn(); }
		catch (e) { if (!(e instanceof NotFound)) throw e; }
		return this;
	}
	//slices
	slice(start, end) { this.#m.slice(start, end); return this; }
	after(target, length) { return this.#keep(() => this.#m.substr(target, length)); }
	afterLast(target, length) { return this.#keep(() => this.#m.lsubstr(target, length)); }
	before(target, length) { return this.#keep(() => this.#m.substrb(target, length)); }
	beforeLast(target, length) { return this.#keep(() => this.#m.lsubstrb(target, length)); }
	//dropping
	remove(needles) { this.#m.drop(needles); return this; }
	squeeze(chars, keep) { this.#m.flat(chars, keep); return this; }
	unescape(opts) { this.#m.unesc(opts); return this; }
	//edges
	trim(chars) { this.#m.trim(chars); return this; }
	trimStart(chars) { this.#m.ltrim(chars); return this; }
	trimEnd(chars) { this.#m.rtrim(chars); return this; }
	truncate(max, ellipsis) { this.#m.cut(max, ellipsis); return this; }
	truncateBytes(max, ellipsis) { this.#m.bcut(max, ellipsis); return this; }
	truncateGraphemes(max, ellipsis) { this.#m.wcut(max, ellipsis); return this; }
	dedent() { this.#m.dedent(); return this; }
	//same-length rewrites
	wrap(width) { this.#m.wrap(width); return this; }
	foldCase() { this.#m.fold(); return this; }
	//materialization
	toString() { return this.#m.toString(); }
	value() { return this.#m.value(); }
	toJSON() { return this.#m.toString(); }
	[Symbol.toPrimitive]() { return this.#m.toString(); }
}
//the entry point: mutable('  text  ').trim().squeeze().truncateBytes(120).toString()
export function mutable(src) { return new MutableString(src); }


//=========================================================================
//=== DEFAULT EXPORT — every function above, frozen. `import ez from '@slnknrr/str-ez'`.
//=========================================================================

const ez = Object.freeze({
	//1
	after, afterLast, before, beforeLast, between,
	//2
	startsWith, endsWith, includes,
	//3
	charCount, astralCount, uniqueCount, byteLength, graphemeCount, displayWidth,
	//4
	remove, removedIndices, keptChars,
	//5
	uniqueChars, uniqueCodeUnits, uniqueCodeUnitsFromEnd, uniqueCharsIgnoreCase,
	uniqueVowels, uniqueConsonants, uniqueUppercase, uniqueLowercase,
	uniqueDigits, uniquePunctuation, uniqueSymbols, uniqueMarks, uniqueInvisibles,
	uniqueGraphemes, hasDistinct,
	//6
	leadingRun, trailingRun, runChars, runCharsFromEnd, runLengths, runLengthsFromEnd,
	uniqueRunChars, uniqueRunCharsFromEnd, squeeze, runs, hasRun,
	//7
	charAt, unitAt,
	//8
	invalidUtf8At, isValidUtf8, bomLength, hasBom,
	truncate, truncateBytes, truncateGraphemes, fitsChars, fitsBytes, fitsGraphemes,
	//9
	indexOfAll, lastIndexOfAll, indexOfAllIgnoreCase, indexOfAny, lastIndexOfAny, includesAny, countOf,
	distance, isSimilar, commonPrefixLength, commonSuffixLength, commonPrefix, commonSuffix,
	//10
	split, lines, splitRanges, closingBracket, openingBracket, indentation, dedent,
	escape, unescape, trim, trimEnd, trimStart,
	//11
	scripts, isMixedScript, skeleton, looksLike, deburr,
	//12
	entropy, ngramIndices, ngramUnitIndices, rollingHashes, ngrams,
	//13
	matchesGlob, namingStyle, wrapLines, wrap,
	//14
	isBlank, isAscii,
	//15
	mutable, MutableString,
});

export default ez;
