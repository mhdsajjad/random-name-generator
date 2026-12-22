// চালাও: node spell.test.mjs
import assert from "node:assert/strict";
globalThis.window = globalThis;
const { fixSpelling } = await import("./spell.js");
const fix = (text, mine) => fixSpelling(text, mine).text;
// পুরোনো টুলের নির্দেশিকার উদাহরণ
assert.equal(fix("kmn acho? Claud internt"), "kmon acho? Claude internet");
assert.equal(fix("Tmi KMN aso\nvalo"), "Tumi KMON aso\nbhalo"); // বড় হাতের অক্ষর, নতুন লাইন, চেনা শব্দ
assert.equal(fix("thikache assalamualaikum"), "thik ache Assalamu Alaikum");
assert.equal(fix("আমি valo।"), "ami bhalo."); // বাংলা হরফও Banglish হয়
assert.equal(fix("https://kmn.com @kmn a@kmn.com"), "https://kmn.com @kmn a@kmn.com");
assert.equal(fix("kmn Tmr xyzq", { kmn: "kmn", tmr: "tor" }), "kmn Tor xyzq"); // নিজের শেখানো আগে
assert.deepEqual(fixSpelling("kmn kmn ami").changes, [["kmn", "kmon"]]);
assert.doesNotThrow(() => fix("constructor __proto__ toString", {}));
// চলতি ক্রিয়া: বলায় যে বানান আসে, লেখাতেও সেটাই
for (const [bad, good] of [["korteso", "kortecho"], ["boltesi", "boltechi"], ["bolse", "bolche"], ["Redy", "Ready"], ["course", "course"], ["these", "these"]]) assert.equal(fix(bad), good);
console.log("ঠিক আছে");
