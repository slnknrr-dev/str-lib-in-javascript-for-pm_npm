// Type declarations for str-im. Hand-authored: the runtime is untyped ESM by design
// (numbers in the core, strings only at the boundary), so declarations are maintained here
// rather than emitted from JSDoc. Kept in lockstep with src/str-im.js.

/** Unicode version the bundled tables were generated from (e.g. "17.0"). */
export const UNICODE: string;

/** Thrown when a lookup target is absent. Separate class so a missing substring is
 * catchable apart from a real bug. */
export class NotFound extends Error {
	constructor(what: string);
}

/** A data source the engine can read. Out of the box: string (utf-16), Uint8Array
 * (utf-8), Array<number> (code points), and a {@link Mut}. Register more with {@link strim.use}. */
export type Source = string | Uint8Array | readonly number[] | Mut;

/** A search/slice target: a string to locate, or a number treated as a position. */
export type Target = string | number;

/** Adapter describing how to read a custom source. `dec` selects decoding:
 * 0 = utf-16 code units, 1 = utf-8 bytes, 2 = ready code points. */
export interface Adapter<T = any> {
	size(src: T): number;
	at(src: T, i: number): number;
	dec?: 0 | 1 | 2;
}

/** A registered alphabet: sets of vowel and consonant code points. */
export interface Alphabet {
	readonly v: ReadonlySet<number>;
	readonly c: ReadonlySet<number>;
}

export interface FindOptions {
	/** Emit every match including nested/overlapping ones. Default: non-overlapping. */
	all?: boolean;
}
export interface QuoteOptions {
	/** Turn on quote/escape awareness with the defaults below. */
	quote?: boolean;
	/** Quote characters. Default `"'`. */
	quotes?: string;
	/** Escape character. Default `\`. */
	esc?: string;
	/** Allow nested same-type quotes. Default false. */
	nest?: boolean;
}
export interface SplitOptions extends QuoteOptions {
	/** Stop after this many pieces; the remainder becomes the last piece. */
	limit?: number;
}
export interface PairOptions extends QuoteOptions {
	/** Bracket pairs. Default `()`, `[]`, `{}`, `<>`. */
	pairs?: Record<string, string> | ReadonlyArray<readonly [string, string]>;
}
export interface NearOptions {
	/** Count adjacent transposition as one edit (Damerau). */
	damerau?: boolean;
}
export interface EscOptions {
	/** Escape character. Default `\`. */
	esc?: string;
}
export interface GlobOptions {
	/** Case-insensitive matching via case folding. */
	nocase?: boolean;
}
export interface WrapOptions {}

/** Result of {@link strim.ind}. */
export interface Indent {
	/** Dominant indent character. */
	char: ' ' | '\t';
	/** Indentation step (GCD of non-zero indents). */
	size: number;
	/** Smallest indent among non-empty lines. */
	min: number;
	/** Spaces and tabs are mixed somewhere. */
	mixed: boolean;
}

/** Naming style reported by {@link strim.style}. */
export type NamingStyle =
	| 'camel' | 'pascal' | 'snake' | 'screaming'
	| 'kebab' | 'dot' | 'mixed' | 'lower' | 'unknown';

/**
 * The engine. The default export is a ready-to-use singleton instance; this class is
 * exported for subclassing (see {@link _strim}) and `instanceof` checks.
 */
export declare class strim {
	// -- 1. slices relative to a target --
	substr(str: string, target: Target, offset?: number): string;
	lsubstr(str: string, target: Target, offset?: number): string;
	substrb(str: string, target: Target, offset?: number): string;
	lsubstrb(str: string, target: Target, offset?: number): string;

	// -- 2. predicates: 0 = no, 1 = yes, -1 = equal --
	starts(str: string, target: Target): -1 | 0 | 1;
	ends(str: string, target: Target): -1 | 0 | 1;
	contains(str: string, target: Target): -1 | 0 | 1;

	// -- 3. counters --
	/** Characters (code points). */
	len(buf: Source): number;
	/** Wide characters (cp >= U+10000 / surrogate pairs). */
	wlen(buf: Source): number;
	/** Distinct characters. */
	ulen(buf: Source): number;
	/** utf-8 byte length, computed without encoding. */
	blen(buf: Source): number;
	/** Grapheme clusters (UAX #29). */
	glen(buf: Source): number;
	/** Display width in columns. */
	dlen(buf: Source): number;

	// -- 4. dropping characters --
	omit(str: string, omits: Target | Iterable<Target>): IterableIterator<string>;
	omitn(str: string, omits: Target | Iterable<Target>): IterableIterator<number>;
	clear(str: string, omits: Target | Iterable<Target>): string;

	// -- 5. unique-character iterators --
	char(str: string, max?: number): IterableIterator<string>;
	wchar(str: string, max?: number): IterableIterator<string>;
	vchar(str: string, max?: number): IterableIterator<string>;
	cchar(str: string, max?: number): IterableIterator<string>;
	schar(str: string, max?: number): IterableIterator<string>;
	pchar(str: string, max?: number): IterableIterator<string>;
	nchar(str: string, max?: number): IterableIterator<string>;
	uchar(str: string, max?: number): IterableIterator<string>;
	lchar(str: string, max?: number): IterableIterator<string>;
	ichar(str: string, max?: number): IterableIterator<string>;
	rchar(str: string, max?: number): IterableIterator<string>;
	mchar(str: string, max?: number): IterableIterator<string>;
	zchar(str: string, max?: number): IterableIterator<string>;
	gchar(str: string, max?: number): IterableIterator<string>;

	// -- 6. consecutive runs --
	consc(str: string, max?: number): number;
	rconsc(str: string, max?: number): number;
	cons(str: string, max?: number): IterableIterator<string>;
	rcons(str: string, max?: number): IterableIterator<string>;
	consg(str: string, max?: number): IterableIterator<number>;
	rconsg(str: string, max?: number): IterableIterator<number>;
	ucons(str: string, max?: number): IterableIterator<string>;
	urcons(str: string, max?: number): IterableIterator<string>;
	flat(str: string, chars?: string | null, keep?: number): string;

	// -- 7. access by target --
	has(str: string, target: Target): string | undefined;
	whas(str: string, target: Target): string | undefined;

	// -- 8. bytes and boundaries --
	/** Index of the first invalid utf-8 byte, or -1. */
	badn(buf: Uint8Array): number;
	/** Byte length of a leading BOM, or 0. */
	bom(buf: string | Uint8Array): number;
	cut<T extends Source>(src: T, max: number, ell?: string | Uint8Array): T;
	bcut<T extends Source>(src: T, max: number, ell?: string | Uint8Array): T;
	wcut<T extends Source>(src: T, max: number, ell?: string | Uint8Array): T;

	// -- 9. search and compare --
	find(str: string, target: string | Iterable<string>, opts?: FindOptions): IterableIterator<number>;
	lfind(str: string, target: string | Iterable<string>, opts?: FindOptions): IterableIterator<number>;
	ifind(str: string, target: string | Iterable<string>, opts?: FindOptions): IterableIterator<number>;
	/** Bounded edit distance, or Infinity if it exceeds `max`. */
	near(a: string, b: string, max?: number, opts?: NearOptions): number;
	com(a: string, b: string | Iterable<string>): number;
	comb(a: string, b: string | Iterable<string>): number;

	// -- 10. segmentation and parsing --
	split(str: string, sep?: string | Iterable<string> | null, opts?: SplitOptions): IterableIterator<string>;
	splitn(str: string, sep?: string | Iterable<string> | null, opts?: SplitOptions): IterableIterator<number>;
	pair(str: string, i: number, opts?: PairOptions): number;
	pairb(str: string, i: number, opts?: PairOptions): number;
	ind(str: string): Indent;
	dedent(str: string): string;
	esc(str: string, chars?: string, opts?: EscOptions): string;
	unesc(str: string, opts?: EscOptions): string;
	trim(str: string, chars?: string): string;
	ltrim(str: string, chars?: string): string;
	rtrim(str: string, chars?: string): string;

	// -- 11. unicode analysis --
	scr(str: string, max?: number): IterableIterator<string>;
	/** Mixed-script check: 0 = single script, 1 = mixed, -1 = no scripts at all. */
	mix(str: string): -1 | 0 | 1;
	skel(str: string): string;
	deburr(str: string): string;

	// -- 12. metrics --
	ent(str: string, base?: number, n?: number): number;
	gram(str: string, n?: number): IterableIterator<number>;
	wgram(str: string, n?: number): IterableIterator<number>;
	hash(str: string, n?: number): IterableIterator<number>;

	// -- 13. second tier --
	glob(str: string, pattern: string, opts?: GlobOptions): boolean;
	style(str: string): NamingStyle;
	wrap(str: string, width: number, opts?: WrapOptions): IterableIterator<string>;

	// -- 14. mutable string --
	/** A mutable view: a string is decoded once into a Uint16Array, a utf-8 buffer is edited
	 * in place. Edits only ever shrink it; see {@link Mut}. */
	mut(src: string): Mut<string>;
	mut(src: Uint8Array): Mut<Uint8Array>;
	mut(src: string | Uint8Array): Mut;

	// -- process-wide registration --
	/** Register an adapter for a custom source constructor. Returns the constructor. */
	static use<C extends new (...args: any[]) => any>(ctor: C, adapter: Adapter<InstanceType<C>>): C;
	/** Look up a registered alphabet. */
	static alphabet(name: string): Alphabet;
	/** Register an alphabet from vowel/consonant strings. */
	static alphabet(name: string, vowels: string, consonants: string): Alphabet;
	/** Register confusable code points for {@link strim.skel}. */
	static confuse(map: Record<string, string> | Map<string, string>): typeof strim;
}

/**
 * A mutable string over one buffer: utf-16 code units for a string source, the caller's own
 * bytes for a `Uint8Array` source. Every edit works in place and only ever shrinks the buffer;
 * an edit that would need it to grow (an ellipsis that does not fit, a case fold that widens
 * in utf-8) throws `RangeError` before the first write. Every method returns `this`. The
 * object is a registered {@link Source}, so every reading method of the engine accepts it.
 * Created by {@link strim.mut}; exported for `instanceof`.
 */
export declare class Mut<T extends string | Uint8Array = string | Uint8Array> {
	private constructor();
	/** Live length in units: utf-16 code units or utf-8 bytes. */
	readonly length: number;

	// -- slices: keep a part --
	/** Keep `[start, end)` in units. Out of range is a `RangeError`, not a clamp. */
	slice(start: number, end?: number): this;
	/** Keep the piece after the first `target`, at most `offset` units. Absent: `NotFound`. */
	substr(target: Target, offset?: number): this;
	lsubstr(target: Target, offset?: number): this;
	substrb(target: Target, offset?: number): this;
	lsubstrb(target: Target, offset?: number): this;

	// -- dropping --
	/** Remove every occurrence of the needles (the in-place `clear`). */
	drop(needles: Target | Iterable<Target>): this;
	/** Collapse runs to `keep` (default 1); `chars` restricts to a set (the in-place `flat`). */
	flat(chars?: string | null, keep?: number): this;
	/** Drop the escape character, keep what follows it (the in-place `unesc`). */
	unesc(opts?: EscOptions): this;

	// -- edges --
	trim(chars?: string): this;
	ltrim(chars?: string): this;
	rtrim(chars?: string): this;
	/** Truncate to `max` code points; an ellipsis must fit in the cut region. */
	cut(max: number, ell?: string | Uint8Array): this;
	/** Truncate to `max` utf-8 bytes. */
	bcut(max: number, ell?: string | Uint8Array): this;
	/** Truncate to `max` grapheme clusters. */
	wcut(max: number, ell?: string | Uint8Array): this;
	dedent(): this;

	// -- same-length rewrites --
	/** Wrap by display width: the space before a word that no longer fits becomes `
`. */
	wrap(width: number): this;
	/** Simple case folding by the engine's table. */
	fold(): this;

	// -- materialization --
	/** The current text as a string (one allocation). */
	toString(): string;
	/** The current value in the source's own type: a string, or a zero-copy view of the buffer. */
	value(): T;
	toJSON(): string;
	[Symbol.toPrimitive](): string;
}

/**
 * Configuration factory. With no argument returns the base singleton (free). With an
 * `overrides` object it returns a cached instance whose listed methods are replaced;
 * an override may call `super.method(...)` to wrap the original. Keep configurations
 * few and long-lived — see the README warning.
 */
export function _strim(overrides?: { [method: string]: (this: strim, ...args: any[]) => any }): strim;

declare const singleton: strim;
export default singleton;
