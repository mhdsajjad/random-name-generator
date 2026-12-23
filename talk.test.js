// চালাও: node talk.test.js — কোনো তালিকা ছোট বা কোনো লাইন দুবার/বেশি লম্বা কি না
const assert = require("node:assert");
const { TALK_KINDS, TALK } = require("./talk.js");
const bangla = /[\u0980-\u09ff]/;
assert.deepEqual(Object.keys(TALK), Object.keys(TALK_KINDS));
const seen = new Set();
for (const [kind, byLang] of Object.entries(TALK)) {
  for (const lang of ["bangla", "english", "mix"]) {
    assert(byLang[lang].length >= 6, `${kind}/${lang}: অন্তত ৬টা লাগবে (শেষ ৫টা আবার আসে না)`);
    for (const line of byLang[lang]) {
      assert(line.length <= 110, `বেশি লম্বা (${line.length}): ${line}`);
      assert.equal(bangla.test(line), lang !== "english", `ভুল ভাষা: ${line}`);
      if (lang === "mix") assert(/[a-z]/i.test(line), `ইংরেজি নেই: ${line}`); // মিক্সে দুটোই লাগবে
      assert(!seen.has(line), `দুবার আছে: ${line}`);
      seen.add(line);
    }
  }
}
console.log(`ঠিক আছে, মোট ${seen.size}টা লাইন`);
