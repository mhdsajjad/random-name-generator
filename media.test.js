// চালাও: node media.test.js — সব নামের দুই রূপ আছে কি না, আর কোনো বাছাই ফাঁকা কি না
const assert = require("node:assert");
const { GENRES, SERIES, BANDS, SONGS } = require("./media.js");
const bangla = /[\u0980-\u09ff]/;
let total = 0;
for (const [kind, data] of Object.entries({ SERIES, BANDS, SONGS })) {
  const genres = kind === "SERIES" ? GENRES.series : GENRES.music;
  assert.deepEqual(Object.keys(data), Object.keys(genres), kind);
  const seen = new Set();
  for (const [g, byLang] of Object.entries(data)) {
    for (const lang of ["bangla", "english"]) {
      assert(byLang[lang].length >= 2, `${kind}/${g}/${lang} এ অন্তত ২টা নাম লাগবে`);
      for (const row of byLang[lang]) {
        assert.equal(row.length, kind === "SONGS" ? 4 : 2, row.join());
        row.forEach((text, i) => assert.equal(bangla.test(text), i % 2 === 1, `ভুল অক্ষর: ${text}`));
        assert(!seen.has(row[0]), `দুবার আছে: ${row[0]}`);
        seen.add(row[0]);
        total++;
      }
    }
  }
}
console.log(`ঠিক আছে, মোট ${total}টা নাম`);
