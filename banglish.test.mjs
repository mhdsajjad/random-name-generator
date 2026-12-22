// চালাও: node banglish.test.mjs
import assert from "node:assert/strict";
globalThis.window = globalThis;
const { toBanglish, convert, setOwnWords, loadWords } = await import("./banglish.js");
await loadWords();
assert(toBanglish('আমি')==='ami');
assert(toBanglish('ভালো')==='bhalo');
assert(toBanglish('বাংলা')==='bangla');
assert(toBanglish('আমি ভালো আছি।')==='ami bhalo achhi.');
assert(convert('ওপেন এআই')==='OpenAI');
assert(toBanglish('ব্যাটারি')==='byatari');
assert(convert('ব্যাটারী')===convert('ব্যাটারি'));
assert(convert('ইনস্টাগ্রামে')==='Instagram-e');
assert(convert('ল্যাপটপের')==='laptop-er');
assert(convert('ডাউনলোডটা')==='download-ta');
assert(convert('আমি ক্লডকে ইউজ করি')==='ami Claude-ke use kori');
setOwnWords({ "ক্লড": "Klod" });
assert(convert("ক্লড") === "Klod");
console.log("ঠিক আছে");
