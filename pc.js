// ===== পিসি: ভলিউম, ব্রাইটনেস, রেকর্ডার =====
// আসল কাজ করে volume-helper.pyw; এই ফাইল শুধু তাকে সংখ্যা (0 থেকে 1) পাঠায়।
async function callHelper(path, value) {
  const res = await fetch("http://127.0.0.1:5599/" + path, value === undefined ? {} : { method: "POST", body: String(value) });
  if (!res.ok) throw new Error(res.status);
  localStorage.setItem("pc", "1"); // এই ব্রাউজারে জোড়া লেগেছে
  return (await res.json())[path];
}

// একটা খাড়া বার: path = volume বা brightness, HTML-এ ঐ নামের id
function makeDial(path) {
  const text = $(path).querySelector(".name-main");
  const bar = $(path).querySelector("input");
  let level = null; // 0-100, null = পাওয়া যায়নি
  let waiting = null; // পাঠানো বাকি আছে এমন শেষ মান
  let sending = false;
  let checking = false;

  function show(v = level) {
    level = v;
    const on = v !== null;
    text.textContent = on ? Math.round(v).toLocaleString(uiLang, { useGrouping: false }) + "%" : "–";
    bar.disabled = !on;
    bar.value = on ? Math.round(v) : 0;
    bar.style.setProperty("--v", (v ?? 0) + "%");
    if (path === "volume") $("pcOff").hidden = on;
  }

  // পিসিতে এখন কত, দেখে নিই
  async function check() {
    if (checking || sending) return;
    checking = true;
    const before = level;
    const now = await callHelper(path).then((v) => v * 100, () => null);
    checking = false;
    if (!sending && level === before) show(now); // এর মাঝে হুইল ঘুরলে পুরোনো মান বসাই না
  }

  // দ্রুত ঘোরালে মাঝের মান বাদ দিয়ে শুধু শেষটা পাঠাই
  async function set(v) {
    if (level === null) return check();
    show(Math.min(100, Math.max(0, v)));
    waiting = level;
    if (sending) return;
    sending = true;
    try {
      while (waiting !== null) {
        const next = waiting / 100;
        waiting = null;
        await callHelper(path, next);
      }
    } catch {
      waiting = null;
      show(null);
    }
    sending = false;
  }

  bar.addEventListener("input", () => set(bar.valueAsNumber)); // ক্লিক, টানা, কিবোর্ডের তীর
  return { show, check, move: (by) => set(level + by), on: () => level !== null };
}

const volume = makeDial("volume");
const brightness = makeDial("brightness");
const checkBoth = () => mode === "pc" && (volume.check(), brightness.check());

// হুইল: ব্রাইটনেসের ওপর থাকলে ব্রাইটনেস, বাকি সব জায়গায় ভলিউম। এক ঘাটে ২%
addEventListener("wheel", (e) => {
  if (mode !== "pc" || e.ctrlKey) return; // Ctrl+হুইল = ব্রাউজারের zoom
  e.preventDefault();
  const pixels = e.deltaMode ? e.deltaY * 33 : e.deltaY; // Firefox লাইনে মাপে
  const dial = e.target.closest("#brightness") ? brightness : volume;
  dial.move(-Math.max(-6, Math.min(6, pixels / 50)));
}, { passive: false });

// ===== রেকর্ড বোতাম =====
const recBtn = $("recBtn");
let recording = null; // true | false, null = পিসির সাথে এখনো কথা হয়নি
let recBusy = false;

function showRec(label = recording ? tr("রেকর্ড হচ্ছে", "Recording") : tr("রেকর্ড", "Record")) {
  recBtn.ariaPressed = recording === true;
  recBtn.disabled = recBusy;
  recBtn.lastElementChild.textContent = label;
  recBtn.title = recording ? tr("চাপলে থামবে আর সেভ হবে", "Click to stop and save") : tr("পিসির কনভারসেশন রেকর্ডার চালু করুন", "Start the recorder on this PC");
}

async function checkRec() {
  if (recBusy) return;
  const now = await callHelper("recorder").then((v) => v === 1, () => null);
  if (recBusy) return;
  recording = now;
  showRec();
}

recBtn.addEventListener("click", async () => {
  if (recording === null) {
    await checkRec();
    if (recording === null) return showToast(tr("পিসির সাথে জোড়া লাগেনি। পিসি ট্যাব দেখুন।", "Not connected to this PC. See the PC tab."));
    if (recording) return; // আগে থেকেই চলছিল: না জেনে থামাই না
  }
  const want = !recording;
  recBusy = true;
  showRec(want ? tr("চালু হচ্ছে…", "Starting…") : tr("সেভ হচ্ছে…", "Saving…"));
  recording = await callHelper("recorder", Number(want)).then((v) => v === 1, () => null);
  recBusy = false;
  showRec();
  showToast(recording !== want ? tr("রেকর্ডার সাড়া দেয়নি", "The recorder did not respond")
    : want ? tr("রেকর্ড শুরু হয়েছে", "Recording started") : tr("রেকর্ড সেভ হয়েছে", "Recording saved"));
});

$("modeChips").addEventListener("click", checkBoth);
$("uiLangBtn").addEventListener("click", () => {
  volume.show(); // সংখ্যার ভাষা বদলায়
  brightness.show();
  showRec();
});
addEventListener("focus", () => { // সাহায্যকারী চালু করে ফিরে এলে
  checkBoth();
  if (recording !== null) checkRec();
});
setInterval(() => {
  // অন্য জায়গা থেকে বদলালেও মিলে যায়। ব্রাইটনেস বারবার জিজ্ঞেস করি না, মনিটর ধীর
  if (document.hidden) return;
  if (mode === "pc" && volume.on()) volume.check();
  if (recording !== null) checkRec();
}, 1500);

// ===== IP বদল: শিরোনামে ডাবল ক্লিক করলে ছোট দুইটা বোতাম বেরোয় =====
const ipBox = $("ipBox");
if (matchMedia("(hover: hover)").matches) document.querySelector(".top").addEventListener("dblclick", (e) => {
  if (e.target.closest("button, #ipBox")) return;
  $("ipNew").title = $("ipNew").ariaLabel = tr("নতুন IP", "New IP");
  $("ipOld").title = $("ipOld").ariaLabel = tr("আগের IP", "Original IP");
  ipBox.showPopover();
});

async function changeIp(value) {
  if (ipBox.inert) return;
  ipBox.inert = true; // কাজ চলার সময় আবার চাপা যায় না
  showToast(tr("Windows জিজ্ঞেস করলে Yes দিন", "Press Yes when Windows asks"));
  let state = await callHelper("ip", value).catch((e) => (e instanceof TypeError ? "off" : "failed"));
  for (let i = 0; state === "busy" && i < 100; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    state = await callHelper("ip").catch(() => "busy"); // নেট বদলের সময় একবার ফসকাতে পারে
  }
  ipBox.inert = false;
  if (ipBox.matches(":popover-open")) ipBox.hidePopover();
  showToast(state === "new" ? (value ? tr("হয়ে গেছে, নতুন IP", "Done, new IP") : tr("আগের IP ফিরেছে", "Original IP is back"))
    : state === "same" ? tr("Public IP একই আছে", "Public IP is the same")
    : state === "off" ? tr("পিসির সাথে জোড়া লাগেনি", "Not connected to this PC") : tr("বদলানো গেল না", "Could not change it"));
}
$("ipNew").addEventListener("click", () => changeIp(1));
$("ipOld").addEventListener("click", () => changeIp(0));

showRec();
if (localStorage.getItem("pc")) checkRec(); // আগে কখনো জোড়া না লাগলে ব্রাউজারের অনুমতি চাই না
