// চালাও: node banglish.test.mjs
import assert from "node:assert/strict";
globalThis.window = globalThis;
const { toBanglish, convert, toBangla, tidy, setOwnWords, loadWords } = await import("./banglish.js");
await loadWords();
assert(toBanglish('আমি')==='ami');
assert(toBanglish('ভালো')==='bhalo');
assert(toBanglish('বাংলা')==='bangla');
assert(toBanglish('আমি ভালো আছি।')==='ami bhalo achi.');
assert(convert('ওপেন এআই')==='OpenAI');
assert(toBanglish('ব্যাটারি')==='batari');
assert(convert('ব্যাটারী')===convert('ব্যাটারি'));
assert(convert('ইনস্টাগ্রামে')==='Instagram-e');
assert(convert('ল্যাপটপের')==='laptop-er');
assert(convert('ডাউনলোডটা')==='download-ta');
assert(convert('আমি ক্লডকে ইউজ করি')==='ami Claude-ke use kori');
// বলা আর লেখায় একই বানান
assert.equal(convert('তুমি কেমন আছো? আজকে একটু কাজ করছি।'), 'tumi kmon acho? ajke ektu kaj korchi.');
assert.equal(convert('সত্যি বন্ধুরা সবাই আসবে'), 'sotti bondhura shobai asbe');
assert.equal(tidy('Kemon acho, kisu bolba? ace'), 'Kmon acho, kichu bolba? ace');
assert.equal(convert('অ্যাপটা আপডেট করছি'), 'app-ta update korchi');
// বাংলায় শুধু ইংরেজি শব্দ ইংরেজি হরফে
assert.equal(toBangla('আমি কালকে অ্যাপটা আপডেট করছি।'), 'আমি কালকে app-টা update করছি।');
assert.equal(toBangla('ঢাকা অফিসে ক্লডের কাজ, মন ভালো'), 'ঢাকা office-এ Claude-এর কাজ, মন ভালো');
setOwnWords({ "ক্লড": "Klod" });
assert(convert("ক্লড") === "Klod");
console.log("ঠিক আছে");
