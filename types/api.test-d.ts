// Type-level test: exercises the public surface so `tsc --noEmit` fails if the
// declarations drift. Not executed at runtime; imports resolve ./str-im.js -> ./str-im.d.ts.
import s, { strim, _strim, NotFound, UNICODE, Mut } from './str-im.js';
import type { Adapter, Alphabet, Indent, NamingStyle, Source, Target } from './str-im.js';

// helpers to assert a static type without runtime effect
declare function expect<T>(value: T): void;

// metadata & errors
expect<string>(UNICODE);
expect<NotFound>(new NotFound('x'));
expect<Error>(new NotFound('x'));

// slices
expect<string>(s.substr('a=b', '=', 1));
expect<string>(s.lsubstrb('a.b.c', '.'));
expect<string>(s.substr('abc', 2)); // numeric target = position

// predicates
expect<-1 | 0 | 1>(s.starts('hi', 'h'));
expect<-1 | 0 | 1>(s.contains('hi', 2));

// counters accept every built-in Source
const bytes: Uint8Array = new Uint8Array([104, 105]);
const cps: number[] = [104, 233];
expect<number>(s.len('x'));
expect<number>(s.len(bytes));
expect<number>(s.len(cps));
expect<number>(s.dlen('世'));

// unique-char iterators are iterable of strings
expect<IterableIterator<string>>(s.char('aabb'));
expect<IterableIterator<string>>(s.gchar('ab', 3));
for (const ch of s.wchar('abc')) expect<string>(ch);

// runs
expect<number>(s.consc('aaa'));
expect<IterableIterator<string>>(s.cons('aaabb'));
expect<IterableIterator<number>>(s.consg('aaabb'));
expect<string>(s.flat('aa', ' ', 1));
expect<string>(s.flat('aa'));

// access
expect<string | undefined>(s.has('hi', 1));
expect<string | undefined>(s.whas('hi', -1));

// bytes: cut preserves the source type
expect<string>(s.cut('abc', 2, '…'));
expect<Uint8Array>(s.bcut(bytes, 2));
expect<number>(s.badn(bytes));

// search
expect<IterableIterator<number>>(s.find('abcabc', 'bc'));
expect<IterableIterator<number>>(s.find('ab', ['a', 'b'], { all: true }));
expect<number>(s.near('a', 'b', 2, { damerau: true }));
expect<number>(s.com('a', ['b', 'c']));

// segmentation
expect<IterableIterator<string>>(s.split('a,b', ',', { limit: 2, quote: true }));
expect<IterableIterator<number>>(s.splitn('a\nb'));
expect<number>(s.pair('(x)', 0, { pairs: { '(': ')' } }));
expect<Indent>(s.ind('  a'));
expect<string>(s.dedent('  a'));
expect<string>(s.esc('a,b', ',', { esc: '\\' }));

// unicode & metrics
expect<IterableIterator<string>>(s.scr('abвг'));
expect<-1 | 0 | 1>(s.mix('ab'));
expect<string>(s.skel('paypal'));
expect<number>(s.ent('abc', 2, 1));
expect<IterableIterator<number>>(s.wgram('abc', 2));

// second tier
expect<boolean>(s.glob('a.js', '*.js', { nocase: true }));
expect<NamingStyle>(s.style('myVar'));
expect<IterableIterator<string>>(s.wrap('a b c', 3));

// trim family
expect<string>(s.ltrim('  a', ' '));

// mutable string: the source type follows the input, every edit returns this
const ms = s.mut('  a  ');
expect<Mut<string>>(ms);
expect<string>(ms.trim().flat().drop('x').cut(3, '…').dedent().unesc().wrap(10).fold().slice(0, 1).value());
expect<string>(ms.substr('a').lsubstrb('b', 2).toString());
expect<number>(ms.length);
expect<number>(s.len(ms)); // a Mut is a Source
expect<Mut<Uint8Array>>(s.mut(bytes));
expect<Uint8Array>(s.mut(bytes).bcut(2, bytes).value());
expect<boolean>(ms instanceof Mut);
const anyMut: Mut = s.mut(Math.random() > 0.5 ? 'x' : bytes);
expect<string | Uint8Array>(anyMut.value());

// registration statics
class Rope { constructor(public str: string) {} }
const adapter: Adapter<Rope> = { size: (r) => r.str.length, at: (r, i) => r.str.charCodeAt(i), dec: 0 };
expect<typeof Rope>(strim.use(Rope, adapter));
expect<Alphabet>(strim.alphabet('default'));
expect<Alphabet>(strim.alphabet('x', 'ae', 'bc'));
expect<typeof strim>(strim.confuse({ а: 'a' }));

// factory
expect<strim>(_strim());
expect<strim>(_strim({ len() { return 0; } }));
const conf: strim = _strim({ ulen() { return 1; } });
expect<boolean>(conf instanceof strim);

// source/target aliases are usable
const src: Source = 'x';
const tgt: Target = 2;
expect<number>(s.len(src));
expect<-1 | 0 | 1>(s.starts('x', tgt));

// -- negative cases: these MUST error --
// @ts-expect-error width must be a number
s.wrap('a b', '3');
// @ts-expect-error unknown option key is rejected by exactOptionalPropertyTypes
s.find('a', 'a', { nope: true });
// @ts-expect-error numeric source is not a Source
s.len(123);
// @ts-expect-error an array of code points is not a Mut source
s.mut(cps);
// @ts-expect-error Mut is not constructible: use s.mut()
new Mut();
// @ts-expect-error length is read-only
ms.length = 0;
