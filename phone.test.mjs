// চালাও: node phone.test.mjs — টুকরো যেভাবেই ভাঙুক, ছবিগুলো ঠিকঠাক আলাদা হয় কি না
import assert from "node:assert";
import { readFrames, codecOf, findApps } from "./phone-core.js";
import { appleIcon } from "./app-icons.js";

const packet = (flags, time, data) => {
  const head = new DataView(new ArrayBuffer(12));
  head.setBigUint64(0, (BigInt(flags) << 62n) | BigInt(time));
  head.setUint32(8, data.length);
  return [...new Uint8Array(head.buffer), ...data];
};
const sps = [0, 0, 0, 1, 0x67, 0x42, 0xc0, 0x29, 9];
const all = Uint8Array.from([...packet(2, 0, sps), ...packet(1, 5_000_000_000, [1, 2, 3]), ...packet(0, 7, [4])]);

for (const size of [1, 5, 13, all.length]) {
  const body = new ReadableStream({
    start(c) {
      for (let i = 0; i < all.length; i += size) c.enqueue(all.slice(i, i + size));
      c.close();
    },
  });
  const got = [];
  for await (const f of readFrames(body)) got.push([f.config, f.key, f.time, [...f.data]]);
  assert.deepEqual(got, [[true, false, 0, sps], [false, true, 5_000_000_000, [1, 2, 3]], [false, false, 7, [4]]]);
}
assert.equal(codecOf(Uint8Array.from(sps)), "avc1.42c029");
// অ্যাপ খোঁজা: ইংরেজি, বাংলা, আর ভুল বানান
const find = (query) => findApps(["WhatsApp", "YouTube", "Drive", "Discord", "Google Maps", "Settings"].map((title) => ({ title })), query).map((app) => app.title).join();
for (const [query, want] of [["you", "YouTube"], ["ইউটিউব", "YouTube"], ["ড্রাইভ", "Drive"], ["ডিসকর্ড", "Discord"], ["watsap", "WhatsApp"], ["ম্যাপ", "Google Maps"], ["zzz", ""], ["q", ""]]) assert.equal(find(query), want, query);
assert.equal(find("").split(",").length, 6);
// চেনা অ্যাপে আঁকা আইকন, অচেনাতে (আর JS-এর নিজের নামে) ফোনের নিজেরটাই থাকে
assert.match(decodeURIComponent(appleIcon("com.any.dialer")), /^data:image\/svg\+xml,<svg .*<\/svg>$/);
for (const id of ["com.example.dialer.pro", "com.example.constructor"]) assert.equal(appleIcon(id), undefined);
console.log("ok: phone");
