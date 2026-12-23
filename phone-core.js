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

// H.264-এর সেটিংস (SPS) থেকে ব্রাউজার যে নাম চেনে, যেমন avc1.42c029
export function codecOf(config) {
  const at = config.findIndex((byte, i) => byte === 1 && (config[i + 1] & 31) === 7);
  return "avc1." + Array.from(config.subarray(at + 2, at + 5), (n) => n.toString(16).padStart(2, "0")).join("");
}
