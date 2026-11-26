// Indicative microbenchmarks. `npm run bench`. Absolute numbers are machine-specific;
// what is portable is the SHAPE of the win.
//
// str-im is NOT trying to out-run V8's compiled regex or Set at eager, single-pattern,
// whole-string work — that is a C++ engine and it wins, as it should. str-im wins where
// the native idiom is forced to do work you didn't ask for: materialize every match,
// allocate the whole result to read the first item, encode a whole string to trim a few
// bytes, or run a full DP when you only asked "is it close?". These are the cases below.
import s from '../src/str-im.js';

let sink = 0; // defeats dead-code elimination

function opsPerSec(fn) {
	for (let i = 0; i < 200; i++) sink += fn() | 0; // warmup / JIT
	let n = 1;
	for (;;) {
		const t0 = process.hrtime.bigint();
		for (let i = 0; i < n; i++) sink += fn() | 0;
		const dt = Number(process.hrtime.bigint() - t0) / 1e9;
		if (dt > 0.25) return n / dt;
		n *= 2;
	}
}

const fmt = (x) => x >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(0) + 'k' : x.toFixed(0);
const pad = (x, w) => String(x).padStart(w);

function run(cases) {
	console.log(`str-im bench — node ${process.version}\n`);
	console.log(`${'case'.padEnd(34)}${pad('str-im', 9)}${pad('native', 9)}${pad('speedup', 10)}  the native way`);
	console.log('-'.repeat(96));
	for (const c of cases) {
		const a = opsPerSec(c.strim);
		const b = opsPerSec(c.native);
		const r = a / b;
		console.log(`${c.name.padEnd(34)}${pad(fmt(a) + '/s', 9)}${pad(fmt(b) + '/s', 9)}${pad(r.toFixed(r >= 1 ? 1 : 2) + 'x', 10)}  ${c.note}`);
	}
	console.log('-'.repeat(96));
	console.log('higher speedup = str-im faster. Results vary by machine and V8 version.');
}

// --- inputs ---
const para = 'The quick brown fox jumps over the lazy dog. Ёжик в тумане нашёл 42 гриба. ';
const text = para.repeat(600);                 // ~44 KB mixed-script text
const lines = (para.trim() + '\n').repeat(5000); // ~370 KB, many lines
const emoji = '👨‍👩‍👧á世界🇺🇸é'.repeat(400);   // clusters, ZWJ, flags, combining
const words = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua'.split(' ');
// 400 needles (real words + synthetic). Aho-Corasick scans in ONE pass whose cost is flat
// in the needle count; the indexOf loop pays one full scan per needle.
const manyNeedles = words.concat(['fox', 'dog', 'гриба'], Array.from({ length: 377 }, (_, i) => 'zq' + i.toString(36) + 'x'));

const naiveLev = (a, b) => { // textbook full Levenshtein, unbounded
	const m = a.length, n = b.length;
	let prev = Array.from({ length: n + 1 }, (_, j) => j);
	for (let i = 1; i <= m; i++) {
		const cur = [i];
		for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		prev = cur;
	}
	return prev[n];
};

run([
	{
		name: '"more than 8 distinct chars?"',
		note: 'stop at 8   vs   [...new Set(s)]',
		strim: () => { let k = 0; for (const _ of s.char(text, 8)) k++; return k; },
		native: () => [...new Set(text)].slice(0, 8).length,
	},
	{
		name: 'first line of a big blob',
		note: 'lazy split   vs   s.split("\\n")[0]',
		strim: () => { for (const p of s.split(lines, '\n')) return p.length; return 0; },
		native: () => lines.split('\n')[0].length,
	},
	{
		name: 'truncate to 120 utf-8 bytes',
		note: 'stream   vs   encode+slice+repair',
		strim: () => s.bcut(text, 120).length,
		native: () => {
			const b = new TextEncoder().encode(text).subarray(0, 120);
			return new TextDecoder('utf-8', { fatal: false }).decode(b).length;
		},
	},
	{
		name: 'find any of 400 needles (1 pass)',
		note: 'Aho-Corasick   vs   400× indexOf',
		strim: () => { let k = 0; for (const _ of s.find(text, manyNeedles)) k++; return k; },
		native: () => {
			let k = 0;
			for (const w of manyNeedles) { let i = -1; while ((i = text.indexOf(w, i + 1)) >= 0) k++; }
			return k;
		},
	},
	{
		name: '"edit distance ≤ 2?"',
		note: 'diagonal band   vs   full DP matrix',
		strim: () => s.near('kitten-on-the-keyboard', 'sitting-on-the-keyboard', 2),
		native: () => naiveLev('kitten-on-the-keyboard', 'sitting-on-the-keyboard'),
	},
	{
		name: 'grapheme count (honest par)',
		note: 'table walk   vs   Intl.Segmenter',
		strim: () => s.glen(emoji),
		native: () => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(emoji)].length,
	},
]);

if (sink === Number.MIN_SAFE_INTEGER) console.log(sink); // keep sink live
