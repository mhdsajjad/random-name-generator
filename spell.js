// Banglish/ইংরেজি বানান ঠিক করা, AI ছাড়া। Documents/Banglish টুলের (banglish.cs) একই নিয়ম (শুধু -so/-si/-se শেষের ক্রিয়া এখানে -cho/-chi/-che হয়)।
import { convert } from "./banglish.js";
import { MINE, PAIRS, ENDINGS, FIXES, VERBS, EXTRA, ENGLISH } from "./spell-words.js";

// শব্দ → { tier, rank, cased }। tier ছোট মানে আগে: ০ নিজের, ১ Banglish, ২ বাড়তি ইংরেজি, ৩ সাধারণ ইংরেজি
const known = new Map();
const fixes = new Map();
const byLength = [];
let count = 0;

function add(word, tier, rank) {
  const low = word.toLowerCase(), old = known.get(low);
  if (!low || (old && old.tier <= tier)) return;
  known.set(low, { tier, rank, cased: word !== low ? word : old?.cased });
}
const addAll = (text, tier, base = 0) => text.split(" ").forEach((w) => add(w, tier, base + count++));

addAll(MINE, 0);
const rights = (text) => text.split("\n").map((line) => line.split("=")[1]);
for (const w of rights(PAIRS).join(" ").split(" ")) {
  add(w, 1, count++);
  for (const end of rights(ENDINGS)) add(w + end, 1, 100000 + count); // tomar + ta
}
for (const line of FIXES.split("\n")) {
  const [bad, good] = line.split("=");
  fixes.set(bad, good);
  addAll(good, 1);
}
addAll(VERBS, 1, 200000);
addAll(EXTRA, 2);
count = 0;
addAll(ENGLISH, 3);
for (const w of known.keys()) if (/^[a-z']+$/.test(w)) (byLength[w.length] ??= []).push(w);

// দুই শব্দে কয়টা অক্ষরের তফাত (পাশাপাশি দুই অক্ষর উল্টে গেলে একটা ভুল); max পেরোলেই থামে
function distance(a, b, max) {
  let before, row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    let least = Infinity;
    for (let j = 1; j <= b.length; j++) {
      let x = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) x = Math.min(x, before[j - 2] + 1);
      next.push(x);
      least = Math.min(least, x);
    }
    if (least > max) return max + 1;
    before = row;
    row = next;
  }
  return row[b.length];
}

// আগের লেখার বড় হাতের অক্ষর নতুনটাতেও রাখি: Kmn → Kmon, KMN → KMON
function matchCase(original, result) {
  const cased = known.get(result.toLowerCase())?.cased;
  if (cased && result === result.toLowerCase()) result = cased;
  if (original.length > 1 && original === original.toUpperCase() && original !== original.toLowerCase()) return result.toUpperCase();
  return /^[A-Z]/.test(original) ? result[0].toUpperCase() + result.slice(1) : result;
}

// mine: নিজের শেখানো { ভুল: ঠিক }, বাঁ পাশ ছোট হাতের; দুই পাশ একই মানে "এটা বদলাবে না"
export function fixWord(word, mine = {}) {
  const low = word.toLowerCase();
  if (Object.hasOwn(mine, low)) return mine[low] === low ? word : matchCase(word, mine[low]);
  const fix = fixes.get(low);
  if (fix) return fix.toLowerCase() === low ? word : matchCase(word, fix);
  const found = known.get(low);
  // korteso → kortecho, bolse → bolche: বাংলা থেকে যে বানান আসে সেটাই
  const ch = low.replace(/(?<=te|[^aeiou])s(?=(?:i|o|e|en|os)$)/, "ch");
  if (ch !== low && !(found?.tier > 1) && (known.get(ch)?.tier === 1 || /..tech\w+$/.test(ch))) return matchCase(word, ch);
  if (found) return word === low && found.cased ? found.cased : word; // claude → Claude
  if (low.length <= 3) return word;

  // Banglish-এ একটা অক্ষরের ভুল পর্যন্ত, লম্বা (৮+) ইংরেজি শব্দে দুইটা
  const max = low.length >= 8 ? 2 : 1;
  let best = null;
  for (let n = low.length - max; n <= low.length + max; n++) {
    for (const w of byLength[n] ?? []) {
      const d = distance(low, w, max), { tier, rank } = known.get(w);
      if (d > max || (tier <= 1 && d > 1)) continue;
      if (!best || (d - best.d || tier - best.tier || rank - best.rank) < 0) best = { w, d, tier, rank };
    }
  }
  return best ? matchCase(word, best.w) : word;
}

// পুরো লেখা: বাংলা হরফ → Banglish, ইংরেজি হরফ → ঠিক বানান; লিংক আর @নাম যেমন আছে থাকে।
// changes = কোন শব্দ কী হলো
export function fixSpelling(text, mine) {
  const done = new Map(); // একই শব্দ বারবার খুঁজি না
  const pattern = /\S*(?:@|:\/\/|www\.)\S*|[\u0980-\u09FF\u200C\u200D]+|[A-Za-z][A-Za-z']*/g;
  const fixed = text.replaceAll("।", ".").replace(pattern, (word) => {
    if (/[@:.]/.test(word)) return word;
    if (!done.has(word)) done.set(word, /[\u0980-\u09FF]/.test(word) ? convert(word) : fixWord(word, mine));
    return done.get(word);
  });
  return { text: fixed, changes: [...done].filter(([word, right]) => right !== word) };
}
