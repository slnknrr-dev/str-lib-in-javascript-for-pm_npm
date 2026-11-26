// Type-level test: exercises the public surface so `tsc --noEmit` fails if the declarations
// drift. Not executed at runtime; imports resolve ./str-ez.js -> ./str-ez.d.ts.
import ez, {
	after, between, startsWith, charCount, byteLength, remove, removedIndices, keptChars,
	uniqueChars, hasDistinct, leadingRun, runs, hasRun, squeeze, charAt,
	invalidUtf8At, isValidUtf8, truncate, truncateBytes, fitsBytes,
	indexOfAll, indexOfAny, countOf, distance, isSimilar, commonPrefix, commonPrefixLength,
	split, lines, splitRanges, closingBracket, indentation, trimStart,
	scripts, isMixedScript, looksLike, entropy, ngrams, ngramIndices,
	matchesGlob, namingStyle, wrap, wrapLines, isBlank, isAscii, mutable, MutableString,
} from './str-ez.js';
import type { Indent, Mut, NamingStyle, Needles, Run, Source, StrEz, Target } from './str-ez.js';

// helper to assert a static type without runtime effect
declare function expect<T>(value: T): void;

// slices: always a string, never undefined
expect<string>(after('a=b', '=', 1));
expect<string>(after('abc', 2)); // numeric target = position
expect<string>(between('x(y)z', '(', ')'));

// predicates are plain booleans
expect<boolean>(startsWith('hi', 'h'));
expect<boolean>(ez.includes('hi', 2));

// counters accept every built-in Source
const bytes: Uint8Array = new Uint8Array([104, 105]);
const cps: number[] = [104, 233];
expect<number>(charCount('x'));
expect<number>(charCount(bytes));
expect<number>(byteLength(cps));

// dropping
expect<string>(remove('a-b', '-'));
expect<number[]>(removedIndices('a-b', ['-', '+']));
expect<string[]>(keptChars('a-b', '-'));

// unique: arrays of strings, optional limit
expect<string[]>(uniqueChars('aabb'));
expect<string[]>(uniqueChars('aabb', 3));
expect<boolean>(hasDistinct('aabb', 2));

// runs
expect<number>(leadingRun('aaa'));
expect<Run[]>(runs('aaabb'));
expect<boolean>(hasRun('aaabb', 3));
expect<string>(squeeze('aa', ' ', 1));
expect<string>(squeeze('aa'));

// access
expect<string | undefined>(charAt('hi', -1));

// bytes: truncate preserves the source type
expect<number>(invalidUtf8At(bytes));
expect<boolean>(isValidUtf8(bytes));
expect<string>(truncate('abc', 2, '…'));
expect<Uint8Array>(truncateBytes(bytes, 2));
expect<boolean>(fitsBytes('abc', 2));

// search
expect<number[]>(indexOfAll('abcabc', 'bc'));
expect<number[]>(indexOfAll('ab', ['a', 'b'], { overlapping: true }));
expect<number>(indexOfAny('ab', ['a', 'b']));
expect<number>(countOf('aaaa', 'aa'));
expect<number>(distance('a', 'b', 2, { damerau: true }));
expect<boolean>(isSimilar('a', 'b', 2));
expect<string>(commonPrefix('a', ['b', 'c']));
expect<number>(commonPrefixLength('a', 'b'));

// segmentation
expect<string[]>(split('a,b', ',', { limit: 2, quote: true }));
expect<string[]>(lines('a\nb'));
expect<Array<[number, number]>>(splitRanges('a,b', ','));
expect<number>(closingBracket('(x)', 0, { pairs: { '(': ')' } }));
expect<Indent>(indentation('  a'));
expect<string>(trimStart('  a', ' '));

// unicode & metrics
expect<string[]>(scripts('abвг'));
expect<boolean>(isMixedScript('ab'));
expect<boolean>(looksLike('paypal', 'pаypal'));
expect<number>(entropy('abc', 2, 1));
expect<string[]>(ngrams('abc', 2));
expect<number[]>(ngramIndices('abc'));

// second tier
expect<boolean>(matchesGlob('a.js', '*.js', { nocase: true }));
expect<NamingStyle>(namingStyle('myVar'));
expect<string>(wrap('a b c', 3));
expect<string[]>(wrapLines('a b c', 3));
expect<boolean>(isBlank(' '));
expect<boolean>(isAscii('a'));

// mutable string: chains, getters, the source type follows the input
const ms = mutable('  a  ');
expect<MutableString<string>>(ms);
expect<MutableString<string>>(new MutableString('x'));
expect<string>(ms.trim().squeeze().remove('x').truncate(3, '…').dedent().unescape().wrap(10).foldCase().slice(0, 1).after('a').beforeLast('b', 2).value());
expect<number>(ms.length);
expect<number>(ms.byteLength);
expect<Mut<string>>(ms.raw);
expect<number>(byteLength(ms.raw)); // raw is a Source
expect<MutableString<Uint8Array>>(mutable(bytes));
expect<Uint8Array>(mutable(bytes).truncateBytes(2, bytes).value());
const anyMs: MutableString = mutable(Math.random() > 0.5 ? 'x' : bytes);
expect<string | Uint8Array>(anyMs.value());
expect<typeof mutable>(ez.mutable);

// the default object is the same surface
expect<StrEz>(ez);
expect<typeof after>(ez.after);
expect<boolean>(ez.isAscii('a'));

// aliases are usable
const src: Source = 'x';
const tgt: Target = 2;
const nd: Needles = ['a', 98];
expect<number>(charCount(src));
expect<boolean>(startsWith('x', tgt));
expect<number>(countOf('ab', nd));

// -- negative cases: these MUST error --
// @ts-expect-error width must be a number
wrap('a b', '3');
// @ts-expect-error { all } is the engine's name; here it is { overlapping }
indexOfAll('a', 'a', { all: true });
// @ts-expect-error numeric source is not a Source
charCount(123);
// @ts-expect-error isSimilar requires max
isSimilar('a', 'b');
// @ts-expect-error the default object is frozen
ez.after = after;
// @ts-expect-error slices never return undefined
expect<undefined>(after('a', 'b'));
// @ts-expect-error an array of code points is not a mutable source
mutable(cps);
// @ts-expect-error length is read-only
ms.length = 0;
// @ts-expect-error the engine's name does not exist on the shell
ms.flat();
