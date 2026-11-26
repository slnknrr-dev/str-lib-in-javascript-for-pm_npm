// Type declarations for str-ez. Hand-authored, like the engine's: the runtime is untyped ESM,
// and every function here is one call into @slnknrr/str-im with the result translated at the
// boundary (boolean / array / '' instead of 0|1|-1 / iterator / NotFound). Kept in lockstep
// with src/str-ez.js. Option and result types are the engine's own, re-exported for convenience.

import type {
	Source, Target, Adapter, Alphabet, Mut,
	QuoteOptions, SplitOptions, PairOptions, NearOptions, EscOptions, GlobOptions,
	Indent, NamingStyle,
} from '@slnknrr/str-im';

export type {
	Source, Target, Adapter, Alphabet, Mut,
	QuoteOptions, SplitOptions, PairOptions, NearOptions, EscOptions, GlobOptions,
	Indent, NamingStyle,
};

/** A search target for the multi-pattern functions: one string, one code point, or many. */
export type Needles = string | number | Iterable<string | number>;

export interface IndexOptions {
	/** Report every match, including overlapping ones. Default: non-overlapping, leftmost-longest. */
	overlapping?: boolean;
}

/** One run of identical characters, as reported by {@link runs}. */
export interface Run {
	char: string;
	length: number;
}

// -- 1. slices relative to a target: '' when the target is absent --

/** The piece after the first `target`, at most `length` code units. `''` if absent. */
export function after(str: string, target: Target, length?: number): string;
/** The piece after the last `target`. `''` if absent. */
export function afterLast(str: string, target: Target, length?: number): string;
/** The piece before the first `target`. `''` if absent. */
export function before(str: string, target: Target, length?: number): string;
/** The piece before the last `target`. `''` if absent. */
export function beforeLast(str: string, target: Target, length?: number): string;
/** The piece between the first `open` and the next `close` after it. `''` if either is absent. */
export function between(str: string, open: Target, close: Target): string;

// -- 2. predicates --

/** A numeric target compares length: `startsWith('abc', 2)` is "at least 2 code units long". */
export function startsWith(str: string, target: Target): boolean;
export function endsWith(str: string, target: Target): boolean;
export function includes(str: string, target: Target): boolean;

// -- 3. counters: accept a string, a utf-8 Uint8Array, or an Array<number> of code points --

/** Characters as code points. */
export function charCount(src: Source): number;
/** Code points at or above U+10000 (surrogate pairs in utf-16). */
export function astralCount(src: Source): number;
/** Distinct characters. */
export function uniqueCount(src: Source): number;
/** utf-8 byte length, computed without encoding. */
export function byteLength(src: Source): number;
/** Grapheme clusters (UAX #29). */
export function graphemeCount(src: Source): number;
/** Display width in terminal columns. */
export function displayWidth(src: Source): number;

// -- 4. dropping substrings --

/** A new string without the needles; the same string if nothing matched. */
export function remove(str: string, needles: Needles): string;
/** Code-unit indices of the characters {@link remove} would drop. */
export function removedIndices(str: string, needles: Needles): number[];
/** The characters {@link remove} would keep, one per element. */
export function keptChars(str: string, needles: Needles): string[];

// -- 5. unique characters, first-seen order; `limit` stops reading at that many --

/** By code point: an emoji is one element. */
export function uniqueChars(str: string, limit?: number): string[];
/** By utf-16 code unit: a surrogate pair is two elements. */
export function uniqueCodeUnits(str: string, limit?: number): string[];
/** Code units, read from the end. */
export function uniqueCodeUnitsFromEnd(str: string, limit?: number): string[];
/** Case-folded before deduplication: `'A'` and `'a'` are one element. */
export function uniqueCharsIgnoreCase(str: string, limit?: number): string[];
/** Vowels of the active str-im alphabet (Latin + Cyrillic by default). */
export function uniqueVowels(str: string, limit?: number): string[];
/** Consonants of the active str-im alphabet. */
export function uniqueConsonants(str: string, limit?: number): string[];
/** `\p{Lu}` */
export function uniqueUppercase(str: string, limit?: number): string[];
/** `\p{Ll}` */
export function uniqueLowercase(str: string, limit?: number): string[];
/** `\p{Nd}` */
export function uniqueDigits(str: string, limit?: number): string[];
/** `\p{P}` */
export function uniquePunctuation(str: string, limit?: number): string[];
/** `\p{S}` */
export function uniqueSymbols(str: string, limit?: number): string[];
/** Combining marks, `\p{M}`. */
export function uniqueMarks(str: string, limit?: number): string[];
/** Control and format characters, `\p{Cc}` ∪ `\p{Cf}` (zero-width, bidi overrides). */
export function uniqueInvisibles(str: string, limit?: number): string[];
/** Grapheme clusters, deduplicated by content. */
export function uniqueGraphemes(str: string, limit?: number): string[];
/** At least `n` distinct characters? Stops reading at the n-th one. */
export function hasDistinct(str: string, n: number): boolean;

// -- 6. runs of identical characters --

/** Length of the first run; `Infinity` once `limit` is reached ("at least that many"). */
export function leadingRun(str: string, limit?: number): number;
/** Length of the last run; `Infinity` once `limit` is reached. */
export function trailingRun(str: string, limit?: number): number;
/** The character of each run. */
export function runChars(str: string, limit?: number): string[];
export function runCharsFromEnd(str: string, limit?: number): string[];
/** The length of each run. */
export function runLengths(str: string, limit?: number): number[];
export function runLengthsFromEnd(str: string, limit?: number): number[];
/** Run characters, skipping any seen in an earlier run. */
export function uniqueRunChars(str: string, limit?: number): string[];
export function uniqueRunCharsFromEnd(str: string, limit?: number): string[];
/** Collapse repeats to `keep` (default 1); `chars` restricts to a set. The same string if unchanged. */
export function squeeze(str: string, chars?: string | null, keep?: number): string;
/** Run-length encoding: `[{ char, length }, ...]`. */
export function runs(str: string): Run[];
/** Is there a run of at least `n`? Stops at the first one. */
export function hasRun(str: string, n: number): boolean;

// -- 7. access by index; negative counts from the end; out of range -> undefined --

/** By code point. */
export function charAt(str: string, index: number): string | undefined;
/** By utf-16 code unit. */
export function unitAt(str: string, index: number): string | undefined;

// -- 8. bytes and boundaries --

/** Index of the first invalid utf-8 byte, or -1. */
export function invalidUtf8At(buf: Uint8Array): number;
export function isValidUtf8(buf: Uint8Array): boolean;
/** Byte length of a leading BOM, or 0. For a string: 1 if it starts with U+FEFF. */
export function bomLength(src: string | Uint8Array): number;
export function hasBom(src: string | Uint8Array): boolean;
/** Truncate to `max` code points, never splitting a surrogate pair. Returns the source's own type. */
export function truncate<T extends Source>(src: T, max: number, ellipsis?: string | Uint8Array): T;
/** Truncate to `max` utf-8 bytes, never splitting a character. */
export function truncateBytes<T extends Source>(src: T, max: number, ellipsis?: string | Uint8Array): T;
/** Truncate to `max` grapheme clusters, never splitting a cluster. */
export function truncateGraphemes<T extends Source>(src: T, max: number, ellipsis?: string | Uint8Array): T;
/** Fits in `max` code points? Reads no further than the limit. */
export function fitsChars(src: Source, max: number): boolean;
/** Fits in `max` utf-8 bytes? */
export function fitsBytes(src: Source, max: number): boolean;
/** Fits in `max` grapheme clusters? */
export function fitsGraphemes(src: Source, max: number): boolean;

// -- 9. search and compare; many needles are searched in one pass --

/** Every match index (code units), left to right. */
export function indexOfAll(str: string, needles: Needles, opts?: IndexOptions): number[];
/** Every match index, right to left. */
export function lastIndexOfAll(str: string, needles: Needles, opts?: IndexOptions): number[];
/** Every match index, case-insensitive. */
export function indexOfAllIgnoreCase(str: string, needles: Needles, opts?: IndexOptions): number[];
/** First match index, or -1. */
export function indexOfAny(str: string, needles: Needles): number;
/** Last match index, or -1. */
export function lastIndexOfAny(str: string, needles: Needles): number;
export function includesAny(str: string, needles: Needles): boolean;
/** Number of non-overlapping matches. */
export function countOf(str: string, needles: Needles): number;
/** Edit distance, or `Infinity` if it exceeds `max`. */
export function distance(a: string, b: string, max?: number, opts?: NearOptions): number;
/** Within `max` edits? */
export function isSimilar(a: string, b: string, max: number, opts?: NearOptions): boolean;
/** Length of the common prefix in code points; `b` may be many strings. */
export function commonPrefixLength(a: string, b: string | Iterable<string>): number;
/** Length of the common suffix in code points. */
export function commonSuffixLength(a: string, b: string | Iterable<string>): number;
/** The common prefix itself. */
export function commonPrefix(a: string, b: string | Iterable<string>): string;
/** The common suffix itself. */
export function commonSuffix(a: string, b: string | Iterable<string>): string;

// -- 10. segmentation and parsing --

/** Pieces. `sep` absent: split on line breaks (`\r\n` | `\n` | `\r`). */
export function split(str: string, sep?: Needles | null, opts?: SplitOptions): string[];
/** Split on line breaks. */
export function lines(str: string): string[];
/** `[start, end)` of each piece instead of the pieces. */
export function splitRanges(str: string, sep?: Needles | null, opts?: SplitOptions): Array<[number, number]>;
/** Index of the bracket closing the one at `i`, or -1. */
export function closingBracket(str: string, i: number, opts?: PairOptions): number;
/** Index of the bracket opening the one at `i`, or -1. */
export function openingBracket(str: string, i: number, opts?: PairOptions): number;
export function indentation(str: string): Indent;
export function dedent(str: string): string;
export function escape(str: string, chars?: string, opts?: EscOptions): string;
export function unescape(str: string, opts?: EscOptions): string;
/** Trim a custom set; Unicode White_Space by default. */
export function trim(str: string, chars?: string): string;
export function trimEnd(str: string, chars?: string): string;
export function trimStart(str: string, chars?: string): string;

// -- 11. unicode analysis --

/** Script names in first-seen order, e.g. `['Latin', 'Cyrillic', 'Common']`. */
export function scripts(str: string, limit?: number): string[];
/** More than one script, ignoring Common / Inherited. */
export function isMixedScript(str: string): boolean;
/** TR39-style skeleton: visually indistinguishable strings collapse to one representative. */
export function skeleton(str: string): string;
/** Same skeleton? The spoofing question. */
export function looksLike(a: string, b: string): boolean;
/** Strip diacritics for search and sorting, not for display. */
export function deburr(str: string): string;

// -- 12. metrics --

/** Shannon entropy; bits by default, over n-grams when `n > 1`. */
export function entropy(str: string, base?: number, n?: number): number;
/** Start index (code units) of each n-gram window over code points. */
export function ngramIndices(str: string, n?: number): number[];
/** Start index of each n-gram window over code units. */
export function ngramUnitIndices(str: string, n?: number): number[];
/** Rolling Rabin-Karp hash of each n-gram window. */
export function rollingHashes(str: string, n?: number): number[];
/** The n-grams themselves, by code points. */
export function ngrams(str: string, n?: number): string[];

// -- 13. second tier --

/** `* ? [abc] [a-z] [!neg]`, no regexp. */
export function matchesGlob(str: string, pattern: string, opts?: GlobOptions): boolean;
export function namingStyle(str: string): NamingStyle;
/** Wrap by display width, breaking on spaces. */
export function wrapLines(str: string, width: number): string[];
/** The same, joined with `\n`. */
export function wrap(str: string, width: number): string;

// -- 14. everyday questions --

/** Empty or Unicode White_Space only. */
export function isBlank(str: string): boolean;
/** Every character below U+0080. */
export function isAscii(str: string): boolean;

// -- 15. mutable string --

/**
 * The engine's `Mut` behind familiar names: one buffer, edits that only ever shrink it, in
 * place, one string at the end. A string is decoded once; a utf-8 `Uint8Array` is edited in
 * the caller's own memory and `value()` is a zero-copy view of it. An edit that would need
 * the buffer to grow throws `RangeError` before the first write. Every edit returns `this`.
 * A missing target in `after` / `before` is a no-op — the chain's counterpart of `''`.
 */
export class MutableString<T extends string | Uint8Array = string | Uint8Array> {
	constructor(src: T);
	/** The engine's `Mut` underneath — a `Source` for any str-im method. */
	readonly raw: Mut<T>;
	/** Live length in units: utf-16 code units for a string, bytes for a buffer. */
	readonly length: number;
	readonly charCount: number;
	readonly byteLength: number;
	readonly graphemeCount: number;
	readonly displayWidth: number;

	// slices
	/** Keep `[start, end)` in units; out of range throws. */
	slice(start: number, end?: number): this;
	/** Keep the piece after the first `target`; absent — no-op. */
	after(target: Target, length?: number): this;
	afterLast(target: Target, length?: number): this;
	before(target: Target, length?: number): this;
	beforeLast(target: Target, length?: number): this;

	// dropping
	remove(needles: Needles): this;
	squeeze(chars?: string | null, keep?: number): this;
	unescape(opts?: EscOptions): this;

	// edges
	trim(chars?: string): this;
	trimStart(chars?: string): this;
	trimEnd(chars?: string): this;
	/** An ellipsis must fit in the cut region, or `RangeError`. */
	truncate(max: number, ellipsis?: string | Uint8Array): this;
	truncateBytes(max: number, ellipsis?: string | Uint8Array): this;
	truncateGraphemes(max: number, ellipsis?: string | Uint8Array): this;
	dedent(): this;

	// same-length rewrites
	wrap(width: number): this;
	/** Simple case folding; in utf-8 a fold that widens is refused up front. */
	foldCase(): this;

	// materialization
	toString(): string;
	/** The source's own type: a string, or a zero-copy view of the buffer. */
	value(): T;
	toJSON(): string;
	[Symbol.toPrimitive](): string;
}
/** `new MutableString(src)`. */
export function mutable(src: string): MutableString<string>;
export function mutable(src: Uint8Array): MutableString<Uint8Array>;
export function mutable(src: string | Uint8Array): MutableString;

/** Every function above, on one frozen object. */
export interface StrEz {
	readonly after: typeof after;
	readonly afterLast: typeof afterLast;
	readonly before: typeof before;
	readonly beforeLast: typeof beforeLast;
	readonly between: typeof between;
	readonly startsWith: typeof startsWith;
	readonly endsWith: typeof endsWith;
	readonly includes: typeof includes;
	readonly charCount: typeof charCount;
	readonly astralCount: typeof astralCount;
	readonly uniqueCount: typeof uniqueCount;
	readonly byteLength: typeof byteLength;
	readonly graphemeCount: typeof graphemeCount;
	readonly displayWidth: typeof displayWidth;
	readonly remove: typeof remove;
	readonly removedIndices: typeof removedIndices;
	readonly keptChars: typeof keptChars;
	readonly uniqueChars: typeof uniqueChars;
	readonly uniqueCodeUnits: typeof uniqueCodeUnits;
	readonly uniqueCodeUnitsFromEnd: typeof uniqueCodeUnitsFromEnd;
	readonly uniqueCharsIgnoreCase: typeof uniqueCharsIgnoreCase;
	readonly uniqueVowels: typeof uniqueVowels;
	readonly uniqueConsonants: typeof uniqueConsonants;
	readonly uniqueUppercase: typeof uniqueUppercase;
	readonly uniqueLowercase: typeof uniqueLowercase;
	readonly uniqueDigits: typeof uniqueDigits;
	readonly uniquePunctuation: typeof uniquePunctuation;
	readonly uniqueSymbols: typeof uniqueSymbols;
	readonly uniqueMarks: typeof uniqueMarks;
	readonly uniqueInvisibles: typeof uniqueInvisibles;
	readonly uniqueGraphemes: typeof uniqueGraphemes;
	readonly hasDistinct: typeof hasDistinct;
	readonly leadingRun: typeof leadingRun;
	readonly trailingRun: typeof trailingRun;
	readonly runChars: typeof runChars;
	readonly runCharsFromEnd: typeof runCharsFromEnd;
	readonly runLengths: typeof runLengths;
	readonly runLengthsFromEnd: typeof runLengthsFromEnd;
	readonly uniqueRunChars: typeof uniqueRunChars;
	readonly uniqueRunCharsFromEnd: typeof uniqueRunCharsFromEnd;
	readonly squeeze: typeof squeeze;
	readonly runs: typeof runs;
	readonly hasRun: typeof hasRun;
	readonly charAt: typeof charAt;
	readonly unitAt: typeof unitAt;
	readonly invalidUtf8At: typeof invalidUtf8At;
	readonly isValidUtf8: typeof isValidUtf8;
	readonly bomLength: typeof bomLength;
	readonly hasBom: typeof hasBom;
	readonly truncate: typeof truncate;
	readonly truncateBytes: typeof truncateBytes;
	readonly truncateGraphemes: typeof truncateGraphemes;
	readonly fitsChars: typeof fitsChars;
	readonly fitsBytes: typeof fitsBytes;
	readonly fitsGraphemes: typeof fitsGraphemes;
	readonly indexOfAll: typeof indexOfAll;
	readonly lastIndexOfAll: typeof lastIndexOfAll;
	readonly indexOfAllIgnoreCase: typeof indexOfAllIgnoreCase;
	readonly indexOfAny: typeof indexOfAny;
	readonly lastIndexOfAny: typeof lastIndexOfAny;
	readonly includesAny: typeof includesAny;
	readonly countOf: typeof countOf;
	readonly distance: typeof distance;
	readonly isSimilar: typeof isSimilar;
	readonly commonPrefixLength: typeof commonPrefixLength;
	readonly commonSuffixLength: typeof commonSuffixLength;
	readonly commonPrefix: typeof commonPrefix;
	readonly commonSuffix: typeof commonSuffix;
	readonly split: typeof split;
	readonly lines: typeof lines;
	readonly splitRanges: typeof splitRanges;
	readonly closingBracket: typeof closingBracket;
	readonly openingBracket: typeof openingBracket;
	readonly indentation: typeof indentation;
	readonly dedent: typeof dedent;
	readonly escape: typeof escape;
	readonly unescape: typeof unescape;
	readonly trim: typeof trim;
	readonly trimEnd: typeof trimEnd;
	readonly trimStart: typeof trimStart;
	readonly scripts: typeof scripts;
	readonly isMixedScript: typeof isMixedScript;
	readonly skeleton: typeof skeleton;
	readonly looksLike: typeof looksLike;
	readonly deburr: typeof deburr;
	readonly entropy: typeof entropy;
	readonly ngramIndices: typeof ngramIndices;
	readonly ngramUnitIndices: typeof ngramUnitIndices;
	readonly rollingHashes: typeof rollingHashes;
	readonly ngrams: typeof ngrams;
	readonly matchesGlob: typeof matchesGlob;
	readonly namingStyle: typeof namingStyle;
	readonly wrapLines: typeof wrapLines;
	readonly wrap: typeof wrap;
	readonly isBlank: typeof isBlank;
	readonly isAscii: typeof isAscii;
	readonly mutable: typeof mutable;
	readonly MutableString: typeof MutableString;
}

declare const ez: StrEz;
export default ez;
