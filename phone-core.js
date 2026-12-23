import { convert } from "./banglish.js";

// ===== ফোন ট্যাবের হিসাবের অংশ: scrcpy-র ধারা থেকে একটা একটা ছবি আলাদা করা =====
// প্রতিটা ছবির আগে ১২ বাইট থাকে: ৮ বাইট সময় (প্রথম দুই বিট = "সেটিংস" আর "পুরো ছবি"), তারপর ৪ বাইটে ছবির মাপ
export async function* readFrames(body) {
  const reader = body.getReader();
  let buf = new Uint8Array();
  try {
    for (;;) {
      while (buf.length >= 12) {
        const head = new DataView(buf.buffer, buf.byteOffset);
        const end = 12 + head.getUint32(8);
        if (buf.length < end) break;
        yield { config: buf[0] >> 7 === 1, key: (buf[0] >> 6 & 1) === 1, time: Number(BigInt.asUintN(62, head.getBigUint64(0))), data: buf.slice(12, end) };
        buf = buf.subarray(end);
      }
      const { done, value } = await reader.read();
      if (done) return;
      buf = join(buf, value);
    }
  } finally {
    reader.cancel().catch(() => {}); // আগেই থামলে সংযোগটাও ছাড়ি
  }
}

export function join(a, b) {
  const both = new Uint8Array(a.length + b.length);
  both.set(a);
  both.set(b, a.length);
  return both;
}

// মসৃণ স্ক্রল: হুইলকে ফোনে "আঙুল টানা" বানাই, তাই ফোন নিজের মতোই মাখনের মতো সরে।
// dy = আঙুল কতটা সরবে (ছবির পিক্সেলে, ঋণাত্মক = উপরে)
export function swiper(send, later = (run) => setTimeout(run, 16)) {
  const SHORTEST = 60; // এর কম টানলে ফোন ভাবে "চাপ দিল"
  let f = null; // চলতি আঙুল
  const touch = (kind) => send(kind, f.x, Math.round(f.y), f.w, f.h);
  const press = (y) => {
    Object.assign(f, { y, from: y, idle: 0 });
    touch("down");
  };
  const stop = () => {
    if (f) touch("up");
    f = null;
  };
  function step(mine) {
    if (f !== mine) return; // আগেই থেমেছে
    const move = Math.abs(f.left) < 1 ? f.left : f.left * 0.22; // প্রতি ধাপে বাকিটার কিছুটা: শেষে আস্তে থামে
    const want = f.y + move;
    const y = Math.max(f.h * 0.12, Math.min(f.h * 0.88, want));
    const seen = Math.round(f.y);
    f.left -= y - f.y;
    f.y = y;
    if (Math.round(y) !== seen) {
      f.idle = 0;
      touch("move");
    } else f.idle++;
    if (y !== want) { // কিনারায় পৌঁছে গেছে: আঙুল তুলে আবার ধরি
      touch("up");
      if (Math.abs(f.left) < SHORTEST) return void (f = null);
      press(f.h * (f.left < 0 ? 0.8 : 0.2));
    } else if (f.idle > 6) {
      const short = SHORTEST - Math.abs(f.y - f.from);
      if (short <= 0) return stop();
      f.left = short * f.way;
      f.idle = 0;
    }
    later(() => step(mine));
  }
  return {
    stop,
    wheel(x, y, w, h, dy) {
      if (!dy) return;
      const fresh = !f;
      if (fresh) f = { x, w, h, left: 0 };
      f.way = Math.sign(dy);
      f.left = Math.max(-h * 1.5, Math.min(h * 1.5, f.left + dy)); // বেশি জমতে দিই না
      f.idle = 0;
      if (!fresh) return;
      press(Math.max(h * 0.25, Math.min(h * 0.75, y)));
      const mine = f;
      later(() => step(mine));
    },
  };
}

// H.264-এর সেটিংস (SPS) থেকে ব্রাউজার যে নাম চেনে, যেমন avc1.42c029
export function codecOf(config) {
  const at = config.findIndex((byte, i) => byte === 1 && (config[i + 1] & 31) === 7);
  return "avc1." + Array.from(config.subarray(at + 2, at + 5), (n) => n.toString(16).padStart(2, "0")).join("");
}

// নামের "উচ্চারণ": স্বর বাদ, এক রকম শোনায় এমন অক্ষর এক করা। তাই "ড্রাইভ" = Drive, "watsap" = WhatsApp
const sound = (text) => text.toLowerCase().replace(/ph/g, "f").replace(/bh|v/g, "b").replace(/c(?=[eiy])/g, "s").replace(/[cq]/g, "k")
  .replace(/[gz]/g, "j").replace(/x/g, "ks").replace(/[^a-z]|[aeiouwyh]/g, "").replace(/(.)\1+/g, "$1");

/** অ্যাপ খোঁজা: আগে নামে সোজাসুজি (বাংলায় লিখলেও), না মিললে উচ্চারণে। apps-এর প্রতিটায় title থাকে */
export function findApps(apps, query) {
  const want = convert(query).toLowerCase(), heard = sound(want);
  const exact = apps.filter(({ title }) => [query.toLowerCase(), want].some((text) => title.toLowerCase().includes(text)));
  if (exact.length || (heard.length < 2 && want === query.toLowerCase())) return exact; // ইংরেজিতে এক অক্ষরের উচ্চারণে সবই মিলে যেত
  return apps.filter(({ title }) => [title, ...title.split(/\s+/)].some((word) => sound(word).startsWith(heard)));
}
