// ===== ভলিউম ট্যাব =====
// পিসির ভলিউম বদলায় volume-helper.pyw; এই ফাইল শুধু তাকে সংখ্যা পাঠায়।
const HELPER = "http://127.0.0.1:5599/volume";
const volBar = $("volBar");

let level = null; // 0-100, null = সাহায্যকারী পাওয়া যায়নি
let waiting = null; // পাঠানো বাকি আছে এমন শেষ মান
let sending = false;
let checking = false;

async function callHelper(options) {
  const res = await fetch(HELPER, options);
  if (!res.ok) throw new Error(res.status);
  return (await res.json()).volume * 100;
}

function showLevel(v) {
  level = v;
  const on = v !== null;
  $("volText").textContent = on ? Math.round(v).toLocaleString(uiLang, { useGrouping: false }) + "%" : "";
  $("volOff").hidden = on;
  volBar.disabled = !on;
  volBar.value = on ? Math.round(v) : 0;
  volBar.style.setProperty("--v", (v ?? 0) + "%");
}

// পিসিতে এখন ভলিউম কত, দেখে নিই
async function checkLevel() {
  if (checking || sending) return;
  checking = true;
  const before = level;
  const now = await callHelper().catch(() => null);
  checking = false;
  if (!sending && level === before) showLevel(now); // এর মাঝে হুইল ঘুরলে পুরোনো মান বসাই না
}

// দ্রুত ঘোরালে মাঝের মান বাদ দিয়ে শুধু শেষটা পাঠাই
async function setLevel(v) {
  if (level === null) return checkLevel();
  showLevel(Math.min(100, Math.max(0, v)));
  waiting = level;
  if (sending) return;
  sending = true;
  try {
    while (waiting !== null) {
      const body = String(waiting / 100);
      waiting = null;
      await callHelper({ method: "POST", body });
    }
  } catch {
    waiting = null;
    showLevel(null);
  }
  sending = false;
}

volBar.addEventListener("input", () => setLevel(volBar.valueAsNumber)); // ক্লিক, টানা, কিবোর্ডের তীর

// ভলিউম ট্যাবে পেজের যেকোনো জায়গায় হুইল: এক ঘাটে ২%
addEventListener("wheel", (e) => {
  if (mode !== "volume" || e.ctrlKey) return; // Ctrl+হুইল = ব্রাউজারের zoom
  e.preventDefault();
  const pixels = e.deltaMode ? e.deltaY * 33 : e.deltaY; // Firefox লাইনে মাপে
  setLevel(level - Math.max(-6, Math.min(6, pixels / 50)));
}, { passive: false });

$("modeChips").addEventListener("click", () => mode === "volume" && checkLevel());
$("uiLangBtn").addEventListener("click", () => showLevel(level)); // সংখ্যার ভাষা বদলায়
addEventListener("focus", () => mode === "volume" && checkLevel()); // সাহায্যকারী চালু করে ফিরে এলে
setInterval(() => {
  // অন্য জায়গা থেকে ভলিউম বদলালেও বার মিলে যায়
  if (mode === "volume" && level !== null && !document.hidden) checkLevel();
}, 1000);
