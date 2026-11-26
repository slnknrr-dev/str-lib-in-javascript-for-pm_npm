//under MIT License. created by Yury Slinkin (https://github.com/slnknrr-dev) for self own package str-im in 2026

//=== TABLE GENERATOR (npm run tables) ===
//
//Writes src/tables.js — pure data, not a line of logic. The decoder and the lazy
//materialization live in src/str-im.js and are never overwritten by this script.
//
//DATA SOURCE — the engine itself. \p{...} in a RegExp reads properties from the ICU
//compiled into Node, so no external Unicode database needs downloading and the table
//version is reproducible: it is written into the header of the generated file.
//
//WHY A GENERATOR AT ALL, if regexp can already do all this at runtime: see convention point 10.
///\p{L}/u.test(s) needs a STRING, i.e. an allocation per character in a hot loop.
//Here regexp is called 30 million times ONCE in the package's life, and at runtime only a
//binary search over an Int32Array remains.
//
//FORMAT. Ranges are delta-coded and packed into base64-VLQ (5 bits per character,
//the sixth is continuation), as in source maps. Two numbers per range:
//  gap  = start - prevEnd - 1   (how much to skip from the end of the previous)
//  span = end - start           (range length minus 1)
//For tables with a value a third number is added. Storing absolute values costs three
//times more: almost all ranges are short and clustered, deltas fit in 1-2 characters.

import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'tables.js');
const MAX = 0x110000;

//--- encoding ---

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function vlq(n) {
	let out = '';
	do {
		let d = n & 31;
		n = Math.floor(n / 32);
		if (n) d |= 32;
		out += B64[d];
	} while (n);
	return out;
}

//zigzag: signed -> unsigned without losing compactness near zero.
const zig = (n) => (n < 0 ? -n * 2 + 1 : n * 2);

//[[s,e],...] -> string
function packRanges(ranges) {
	let out = '', prev = -1;
	for (const [s, e] of ranges) {
		out += vlq(s - prev - 1) + vlq(e - s);
		prev = e;
	}
	return out;
}

//[[s,e,v],...] -> string
function packValued(ranges) {
	let out = '', prev = -1;
	for (const [s, e, v] of ranges) {
		out += vlq(s - prev - 1) + vlq(e - s) + vlq(v);
		prev = e;
	}
	return out;
}

//[[from,to],...] -> string
function packMap(pairs) {
	let out = '', prev = 0;
	for (const [f, t] of pairs) {
		out += vlq(f - prev) + vlq(zig(t - f));
		prev = f;
	}
	return out;
}

//--- collection ---

//flat Uint8Array of predicates -> list of ranges
function toRanges(flags, pick = (v) => v) {
	const out = [];
	let s = -1, cur = 0;
	for (let cp = 0; cp < MAX; cp++) {
		const v = pick(flags[cp]);
		if (v === cur) continue;
		if (cur) out.push([s, cp - 1, cur]);
		cur = v;
		s = cp;
	}
	if (cur) out.push([s, MAX - 1, cur]);
	return out;
}

//one pass over the whole code point space
function scan(prop) {
	const re = new RegExp(`^\\p{${prop}}$`, 'u');
	const flags = new Uint8Array(MAX);
	for (let cp = 0; cp < MAX; cp++) {
		if (cp >= 0xd800 && cp <= 0xdfff) {
			//a lone surrogate: fromCodePoint yields an invalid string, and /u/ on it
			//behaves as on the replacement char. Cs is the only property true here.
			flags[cp] = prop === 'General_Category=Cs' ? 1 : 0;
			continue;
		}
		if (re.test(String.fromCodePoint(cp))) flags[cp] = 1;
	}
	return flags;
}

const cache = new Map();
const bits = (prop) => {
	let f = cache.get(prop);
	if (!f) cache.set(prop, (f = scan(prop)));
	return f;
};

const gc = (name) => bits(`General_Category=${name}`);

const union = (...sets) => {
	const out = new Uint8Array(MAX);
	for (const s of sets) for (let cp = 0; cp < MAX; cp++) if (s[cp]) out[cp] = 1;
	return out;
};

//--- 1. categories and binary properties ---

const TABLES = {};
const add = (name, flags) => { TABLES[name] = packRanges(toRanges(flags).map(([s, e]) => [s, e])); };

for (const n of ['Lu', 'Ll', 'Lt', 'Lm', 'Lo', 'Mn', 'Mc', 'Me', 'Nd', 'Nl', 'No', 'Zs', 'Zl', 'Zp', 'Cc', 'Cf', 'Cs']) add(n, gc(n));
add('L', union(gc('Lu'), gc('Ll'), gc('Lt'), gc('Lm'), gc('Lo')));
add('M', union(gc('Mn'), gc('Mc'), gc('Me')));
add('N', union(gc('Nd'), gc('Nl'), gc('No')));
add('P', bits('General_Category=P'));
add('S', bits('General_Category=S'));
add('WS', bits('White_Space'));
add('DI', bits('Default_Ignorable_Code_Point'));
add('EP', bits('Extended_Pictographic'));
add('Alpha', bits('Alphabetic'));

//--- 2. scripts ---
//
//You can't ask the engine "which script does this code point have" — you can only test
//membership. So we go down the script list and strike matches out of the remainder:
//Common and Latin eat most candidates first, and the tail of the list is checked against
//short remainders, not the whole space.

const SCRIPTS = [
	'Common', 'Latin', 'Inherited', 'Cyrillic', 'Greek', 'Arabic', 'Han', 'Hiragana', 'Katakana',
	'Hangul', 'Hebrew', 'Devanagari', 'Thai', 'Armenian', 'Georgian', 'Bengali', 'Tamil', 'Telugu',
	'Kannada', 'Malayalam', 'Gujarati', 'Gurmukhi', 'Oriya', 'Sinhala', 'Myanmar', 'Khmer', 'Lao',
	'Tibetan', 'Mongolian', 'Ethiopic', 'Cherokee', 'Canadian_Aboriginal', 'Syriac', 'Thaana',
	'Nko', 'Samaritan', 'Mandaic', 'Adlam', 'Bopomofo', 'Yi', 'Vai', 'Bamum', 'Tifinagh', 'Coptic',
	'Glagolitic', 'Gothic', 'Deseret', 'Shavian', 'Osmanya', 'Osage', 'Runic', 'Ogham', 'Braille',
	'Tagalog', 'Hanunoo', 'Buhid', 'Tagbanwa', 'Limbu', 'Tai_Le', 'New_Tai_Lue', 'Buginese',
	'Tai_Tham', 'Balinese', 'Sundanese', 'Batak', 'Lepcha', 'Ol_Chiki', 'Javanese', 'Cham',
	'Meetei_Mayek', 'Saurashtra', 'Kayah_Li', 'Rejang', 'Lisu', 'Syloti_Nagri', 'Phags_Pa',
	'Kharoshthi', 'Brahmi', 'Chakma', 'Sharada', 'Takri', 'Khojki', 'Khudawadi', 'Tirhuta',
	'Siddham', 'Modi', 'Newa', 'Grantha', 'Multani', 'Ahom', 'Dogra', 'Mahajani', 'Nandinagari',
	'Soyombo', 'Zanabazar_Square', 'Marchen', 'Bhaiksuki', 'Masaram_Gondi', 'Gunjala_Gondi',
	'Dives_Akuru', 'Makasar', 'Kawi', 'Nag_Mundari', 'Tangsa', 'Toto', 'Vithkuqi', 'Old_Uyghur',
	'Cypro_Minoan', 'Linear_A', 'Linear_B', 'Cypriot', 'Phoenician', 'Imperial_Aramaic',
	'Palmyrene', 'Nabataean', 'Hatran', 'Old_South_Arabian', 'Old_North_Arabian', 'Avestan',
	'Old_Persian', 'Old_Sogdian', 'Sogdian', 'Elymaic', 'Chorasmian', 'Manichaean',
	'Inscriptional_Parthian', 'Inscriptional_Pahlavi', 'Psalter_Pahlavi', 'Old_Turkic',
	'Old_Hungarian', 'Old_Italic', 'Old_Permic', 'Elbasan', 'Caucasian_Albanian', 'Lycian',
	'Carian', 'Lydian', 'Ugaritic', 'Anatolian_Hieroglyphs', 'Egyptian_Hieroglyphs',
	'Meroitic_Hieroglyphs', 'Meroitic_Cursive', 'Medefaidrin', 'Bassa_Vah', 'Mende_Kikakui',
	'Hanifi_Rohingya', 'Wancho', 'Nyiakeng_Puachue_Hmong', 'Pahawh_Hmong', 'Miao', 'Mro',
	'Warang_Citi', 'Pau_Cin_Hau', 'Sora_Sompeng', 'Tai_Viet', 'Kaithi', 'Duployan', 'SignWriting',
	'Nushu', 'Tangut', 'Khitan_Small_Script', 'Yezidi', 'Garay', 'Gurung_Khema', 'Kirat_Rai',
	'Ol_Onal', 'Sunuwar', 'Tolong_Siki', 'Beria_Erfe', 'Tai_Yo', 'Sidetic', 'Cuneiform',
	'Todhri', 'Tulu_Tigalari',
];

const scriptIds = [];
const scriptFlags = new Uint16Array(MAX);
{
	const assigned = bits('Assigned');
	let left = [];
	for (let cp = 0; cp < MAX; cp++) if (assigned[cp] && !(cp >= 0xd800 && cp <= 0xdfff)) left.push(cp);
	for (const name of SCRIPTS) {
		let re;
		try { re = new RegExp(`^\\p{Script=${name}}$`, 'u'); } catch { continue; }
		const id = scriptIds.push(name); //id >= 1; 0 is reserved for Unknown
		const rest = [];
		for (const cp of left) {
			if (re.test(String.fromCodePoint(cp))) scriptFlags[cp] = id;
			else rest.push(cp);
		}
		left = rest;
	}
	//The Private Use Area is assigned, but its script is Unknown by the standard — not a hole.
	//Anything else in the remainder means exactly one thing: SCRIPTS is missing a name that
	//appeared in a new Unicode version. Silently handing such code points id 0 is not allowed —
	//mix() would then stop seeing a mixture involving them. So we crash.
	const co = gc('Co');
	const gaps = left.filter((cp) => !co[cp]);
	if (gaps.length) {
		const ranges = [];
		for (const cp of gaps) {
			const last = ranges[ranges.length - 1];
			if (last && last[1] === cp - 1) last[1] = cp;
			else ranges.push([cp, cp]);
		}
		const show = ranges.map(([a, b]) => `U+${a.toString(16).toUpperCase()}..U+${b.toString(16).toUpperCase()}`);
		throw new Error(
			`SCRIPTS is missing names: ${gaps.length} code points without a script\n  ${show.join('\n  ')}\n` +
			`Find their scripts in https://unicode.org/Public/UNIDATA/Scripts.txt and add them to SCRIPTS.`
		);
	}
}
TABLES.SCRIPT = packValued(toRanges(scriptFlags));

//--- 3. grapheme clusters (UAX #29) ---
//
//Grapheme_Cluster_Break is not exposed by the engine, but it is fully derivable from what
//is. Hangul AC00..D7A3 (LV/LVT) does NOT go into the table: 11172 syllables there would
//give ~800 ranges for nothing, while the class is computed by a single modulo.

const G = { OTHER: 0, CR: 1, LF: 2, CTRL: 3, EXTEND: 4, ZWJ: 5, RI: 6, PREPEND: 7, SPACING: 8, HL: 9, HV: 10, HT: 11 };

const PREPEND = [
	[0x0600, 0x0605], [0x06dd, 0x06dd], [0x070f, 0x070f], [0x0890, 0x0891], [0x08e2, 0x08e2],
	[0x0d4e, 0x0d4e], [0x110bd, 0x110bd], [0x110cd, 0x110cd], [0x111c2, 0x111c3], [0x1193f, 0x1193f],
	[0x11941, 0x11941], [0x119e2, 0x119e2], [0x11a3a, 0x11a3a], [0x11a84, 0x11a89], [0x11d46, 0x11d46],
	[0x11f02, 0x11f02], [0x1123e, 0x1123e],
];
//Mc that per UAX #29 are actually Extend, not SpacingMark
const NOT_SPACING = new Set([
	0x102b, 0x102c, 0x1038, 0x1062, 0x1063, 0x1064, 0x1067, 0x1068, 0x1069, 0x106a, 0x106b, 0x106c,
	0x106d, 0x1083, 0x1087, 0x1088, 0x1089, 0x108a, 0x108b, 0x108c, 0x108f, 0x109a, 0x109b, 0x109c,
	0x1a61, 0x1a63, 0x1a64, 0xaa7b, 0xaa7d, 0x11720, 0x11721,
]);

{
	const ge = bits('Grapheme_Extend'), em = bits('Emoji_Modifier'), ep = bits('Extended_Pictographic');
	const cc = gc('Cc'), cf = gc('Cf'), zl = gc('Zl'), zp = gc('Zp'), cs = gc('Cs'), mc = gc('Mc');
	const di = bits('Default_Ignorable_Code_Point'), assigned = bits('Assigned');
	const prep = new Uint8Array(MAX);
	for (const [s, e] of PREPEND) for (let cp = s; cp <= e; cp++) prep[cp] = 1;

	const cls = new Uint8Array(MAX);
	for (let cp = 0; cp < MAX; cp++) {
		let c = G.OTHER;
		if (cp === 0x0d) c = G.CR;
		else if (cp === 0x0a) c = G.LF;
		else if (cp === 0x200d) c = G.ZWJ;
		else if (cp >= 0x1f1e6 && cp <= 0x1f1ff) c = G.RI;
		else if (prep[cp]) c = G.PREPEND;
		else if (cp === 0x200c || ge[cp] || em[cp]) c = G.EXTEND;
		else if (cc[cp] || zl[cp] || zp[cp] || cs[cp] || cf[cp] || (di[cp] && !assigned[cp])) c = G.CTRL;
		else if (cp === 0x0e33 || cp === 0x0eb3 || (mc[cp] && !NOT_SPACING.has(cp))) c = G.SPACING;
		else if ((cp >= 0x1100 && cp <= 0x115f) || (cp >= 0xa960 && cp <= 0xa97c)) c = G.HL;
		else if ((cp >= 0x1160 && cp <= 0x11a7) || (cp >= 0xd7b0 && cp <= 0xd7c6)) c = G.HV;
		else if ((cp >= 0x11a8 && cp <= 0x11ff) || (cp >= 0xd7cb && cp <= 0xd7fb)) c = G.HT;
		//bit 4 — Extended_Pictographic, orthogonal to the class: needed by rule GB11 (emoji+ZWJ)
		cls[cp] = c | (ep[cp] ? 16 : 0);
	}
	TABLES.GCB = packValued(toRanges(cls));
}

//--- 4. width ---
//
//East_Asian_Width is unavailable to the engine, so W and F are entered by hand. It is a
//stable, well-known list (the same as in every wcwidth implementation); zero width does
//NOT go here — it is derived from GCB (Extend/Control), and duplicating it would be a lie
//about the table size.

const WIDE = [
	[0x1100, 0x115f], [0x231a, 0x231b], [0x2329, 0x232a], [0x23e9, 0x23ec], [0x23f0, 0x23f0],
	[0x23f3, 0x23f3], [0x25fd, 0x25fe], [0x2614, 0x2615], [0x2630, 0x2637], [0x2648, 0x2653],
	[0x267f, 0x267f], [0x268a, 0x268f], [0x2693, 0x2693], [0x26a1, 0x26a1], [0x26aa, 0x26ab],
	[0x26bd, 0x26be], [0x26c4, 0x26c5], [0x26ce, 0x26ce], [0x26d4, 0x26d4], [0x26ea, 0x26ea],
	[0x26f2, 0x26f3], [0x26f5, 0x26f5], [0x26fa, 0x26fa], [0x26fd, 0x26fd], [0x2705, 0x2705],
	[0x270a, 0x270b], [0x2728, 0x2728], [0x274c, 0x274c], [0x274e, 0x274e], [0x2753, 0x2755],
	[0x2757, 0x2757], [0x2795, 0x2797], [0x27b0, 0x27b0], [0x27bf, 0x27bf], [0x2b1b, 0x2b1c],
	[0x2b50, 0x2b50], [0x2b55, 0x2b55], [0x2e80, 0x2e99], [0x2e9b, 0x2ef3], [0x2f00, 0x2fd5],
	[0x2ff0, 0x303e], [0x3041, 0x3096], [0x3099, 0x30ff], [0x3105, 0x312f], [0x3131, 0x318e],
	[0x3190, 0x31e5], [0x31ef, 0x321e], [0x3220, 0x3247], [0x3250, 0xa48c], [0xa490, 0xa4c6],
	[0xa960, 0xa97c], [0xac00, 0xd7a3], [0xf900, 0xfaff], [0xfe10, 0xfe19], [0xfe30, 0xfe52],
	[0xfe54, 0xfe66], [0xfe68, 0xfe6b], [0xff01, 0xff60], [0xffe0, 0xffe6], [0x16fe0, 0x16fe4],
	[0x16ff0, 0x16ff1], [0x17000, 0x187f7], [0x18800, 0x18cd5], [0x18cff, 0x18d08],
	[0x1aff0, 0x1aff3], [0x1aff5, 0x1affb], [0x1affd, 0x1affe], [0x1b000, 0x1b122],
	[0x1b132, 0x1b132], [0x1b150, 0x1b152], [0x1b155, 0x1b155], [0x1b164, 0x1b167],
	[0x1b170, 0x1b2fb], [0x1d300, 0x1d356], [0x1d360, 0x1d376], [0x1f004, 0x1f004],
	[0x1f0cf, 0x1f0cf], [0x1f18e, 0x1f18e], [0x1f191, 0x1f19a], [0x1f200, 0x1f202],
	[0x1f210, 0x1f23b], [0x1f240, 0x1f248], [0x1f250, 0x1f251], [0x1f260, 0x1f265],
	[0x1f300, 0x1f320], [0x1f32d, 0x1f335], [0x1f337, 0x1f37c], [0x1f37e, 0x1f393],
	[0x1f3a0, 0x1f3ca], [0x1f3cf, 0x1f3d3], [0x1f3e0, 0x1f3f0], [0x1f3f4, 0x1f3f4],
	[0x1f3f8, 0x1f43e], [0x1f440, 0x1f440], [0x1f442, 0x1f4fc], [0x1f4ff, 0x1f53d],
	[0x1f54b, 0x1f54e], [0x1f550, 0x1f567], [0x1f57a, 0x1f57a], [0x1f595, 0x1f596],
	[0x1f5a4, 0x1f5a4], [0x1f5fb, 0x1f64f], [0x1f680, 0x1f6c5], [0x1f6cc, 0x1f6cc],
	[0x1f6d0, 0x1f6d2], [0x1f6d5, 0x1f6d7], [0x1f6dc, 0x1f6df], [0x1f6eb, 0x1f6ec],
	[0x1f6f4, 0x1f6fc], [0x1f7e0, 0x1f7eb], [0x1f7f0, 0x1f7f0], [0x1f90c, 0x1f93a],
	[0x1f93c, 0x1f945], [0x1f947, 0x1f9ff], [0x1fa70, 0x1fa7c], [0x1fa80, 0x1fa89],
	[0x1fa8f, 0x1fac6], [0x1face, 0x1fadc], [0x1fadf, 0x1fae9], [0x1faf0, 0x1faf8],
	[0x20000, 0x2fffd], [0x30000, 0x3fffd],
];
TABLES.WIDE = packRanges(WIDE);

//--- 5. case folding ---
//
//CaseFolding.txt is also unavailable to the engine. Simple folding matches toLowerCase
//almost everywhere, when the latter returned exactly one code point; the divergences are
//character variants of letters (ς, ϐ, ϑ, µ, iota subscript), listed separately. Multi-char
//foldings (ß->ss, ﬁ->fi) are FULL folding, they have no simple folding, and we leave them alone.

const FOLD_FIX = [
	[0x00b5, 0x03bc], [0x0345, 0x03b9], [0x03c2, 0x03c3], [0x03d0, 0x03b2], [0x03d1, 0x03b8],
	[0x03d5, 0x03c6], [0x03d6, 0x03c0], [0x03f0, 0x03ba], [0x03f1, 0x03c1], [0x03f5, 0x03b5],
	[0x1e9b, 0x1e61], [0x1fbe, 0x03b9], [0x1c80, 0x0432], [0x1c81, 0x0434], [0x1c82, 0x043e],
	[0x1c83, 0x0441], [0x1c84, 0x0442], [0x1c85, 0x0442], [0x1c86, 0x044a], [0x1c87, 0x0463],
	[0x1c88, 0xa64b], [0x13f8, 0x13f0], [0x13f9, 0x13f1], [0x13fa, 0x13f2], [0x13fb, 0x13f3],
	[0x13fc, 0x13f4], [0x13fd, 0x13f5],
];
{
	const fold = new Map();
	const assigned = bits('Assigned');
	for (let cp = 0; cp < MAX; cp++) {
		if (!assigned[cp] || (cp >= 0xd800 && cp <= 0xdfff)) continue;
		const lo = String.fromCodePoint(cp).toLowerCase();
		//exactly one code point on output — otherwise it is full folding, not for us
		const it = lo[Symbol.iterator]();
		const first = it.next();
		if (first.done || !it.next().done) continue;
		const to = first.value.codePointAt(0);
		if (to !== cp) fold.set(cp, to);
	}
	for (const [f, t] of FOLD_FIX) fold.set(f, t);
	TABLES.FOLD = packMap([...fold.entries()].sort((a, b) => a[0] - b[0]));
}

//--- write ---

const head = `//GENERATED by tools/build-tables.js — DO NOT EDIT BY HAND.
//Unicode ${process.versions.unicode}, ICU ${process.versions.icu}, node ${process.version}.
//Format: base64-VLQ, delta-coded ranges. The decoder is in str-im.js (_decode).
//Only STRINGS live here: they are part of the module source and cost exactly their size.
//The Int32Array is built lazily, on first access to a specific table, and only it
//takes real memory — see convention point 10.
`;

let body = head + '\n';
body += `export const UNICODE = '${process.versions.unicode}';\n\n`;
body += `export const SCRIPTS = ${JSON.stringify(scriptIds)};\n\n`;
for (const [k, v] of Object.entries(TABLES)) body += `export const ${k} = '${v}';\n`;

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, body, 'utf8');

const kb = (s) => (s.length / 1024).toFixed(1).padStart(6) + ' KB';
console.log(`tables -> ${OUT}`);
for (const [k, v] of Object.entries(TABLES)) console.log(`  ${k.padEnd(8)} ${kb(v)}`);
console.log(`  ${'TOTAL'.padEnd(8)} ${kb(body)}  (${scriptIds.length} scripts)`);
