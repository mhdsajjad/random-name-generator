// ===== রেকর্ডিং: অডিও আর ভিডিও =====
// আসল রেকর্ড করে পিসির দুইটা অ্যাপ। volume-helper.pyw তাদের চালায়; এই ফাইল শুধু কাজের নাম পাঠায় আর অবস্থা দেখায়।
const recStage = $("recStage");
const takeBtn = $("takeBtn");
const EARS = { mic: $("recMic"), pc: $("recPc") };
let rec = null; // { audio: { seconds, muted }, video: অ্যাপের অবস্থা বা null }, null = পিসির সাথে কথা হয়নি
let recKind = localStorage.getItem("recKind") || "video"; // audio | video
let recBusy = ""; // এখন যে কাজটা চলছে
let recTurn = 0; // কাজ পাঠালে বাড়ে, যাতে তার আগের পুরোনো অবস্থা বসে না যায়
let screenOff = false; // স্ক্রিন রেকর্ডার অ্যাপ সাড়া দেয়নি
let wokeAt = 0;
let misses = 0;

const isOn = (kind, state = rec) => state?.[kind]?.seconds != null;
const isMuted = (k) => (recKind === "audio" && isOn("audio") ? rec.audio.muted.includes(k) : !!rec?.video?.[k].muted);
const two = (n) => Math.floor(n).toLocaleString(uiLang, { minimumIntegerDigits: 2 });
const clock = (s) => (s >= 3600 ? two(s / 3600) + ":" : "") + two((s / 60) % 60) + ":" + two(s % 60);

// নতুন অবস্থা এলে: শুরু বা শেষ হলে জানাই (অ্যাপের নিজের বোতামে থামালেও)
function takeState(next) {
  for (const kind of ["audio", "video"]) {
    if (!rec || !next || isOn(kind) === isOn(kind, next)) continue;
    if (isOn(kind, next)) showToast(tr("রেকর্ড শুরু হয়েছে", "Recording started"));
    else if (next[kind] && !next[kind].error) showToast(tr("রেকর্ড সেভ হয়েছে", "Recording saved"));
  }
  rec = next;
  if (rec?.video) screenOff = false;
  showRecord();
}

async function checkRec() {
  const turn = recTurn;
  const next = await callHelper("record").catch(() => null);
  if (!next && rec && misses++ < 2) return; // এক-দুবার ফসকালে ধরে নিই না যে জোড়া ছুটেছে
  if (next) misses = 0;
  if (turn === recTurn) takeState(next);
}

// একটা কাজ করাই। true = হয়েছে
async function recJob(name, wait = true) {
  if (recBusy && wait) return false;
  recTurn++;
  if (wait) recBusy = name;
  showRecord();
  let ok = true;
  const next = await callHelper("record", name).catch((e) => {
    ok = false;
    return e instanceof TypeError ? null : rec; // TypeError = সাহায্যকারীই নেই
  });
  recTurn++;
  if (wait) recBusy = "";
  takeState(next);
  const [word, kind] = name.split(" ");
  const missed = (word === "start" || word === "stop") && !next?.[kind]?.error && isOn(kind, next) !== (word === "start");
  if (name !== "wake" && (!ok || missed)) showToast(tr("রেকর্ডার সাড়া দেয়নি", "The recorder did not respond"));
  return ok;
}

// ট্যাব খুললে স্ক্রিন রেকর্ডার অ্যাপ চুপচাপ (জানালা ছাড়া) চালু হয়
async function wakeScreen() {
  if (mode !== "record" || recBusy) return;
  wokeAt = Date.now();
  screenOff = !(await recJob("wake")) && rec !== null;
  if (!rec) await checkRec();
  showRecord();
}

function showRecord() {
  if (mode !== "record") return;
  const on = isOn(recKind);
  const video = rec?.video;
  recStage.dataset.kind = recKind;
  for (const chip of $("recKindChips").children) {
    chip.ariaPressed = chip.dataset.value === recKind;
    chip.classList.toggle("live", isOn(chip.dataset.value));
  }

  takeBtn.ariaPressed = on;
  takeBtn.disabled = !!recBusy || !rec || (recKind === "video" && !video);
  const [big, small] = takeBtn.querySelectorAll("span");
  big.textContent = recBusy.startsWith("stop") ? tr("সেভ হচ্ছে…", "Saving…")
    : recBusy.startsWith("start") ? tr("চালু হচ্ছে…", "Starting…")
    : on ? clock(rec[recKind].seconds) : tr("রেকর্ড শুরু", "Start recording");
  small.textContent = on && !recBusy ? tr("থামান ও সেভ", "Stop and save") : "";

  for (const [k, ear] of Object.entries(EARS)) {
    const muted = isMuted(k);
    const name = video?.[k].name || "";
    ear.ariaPressed = muted;
    ear.disabled = !video && !isOn("audio");
    ear.title = name;
    ear.querySelector("small").textContent = muted ? tr("মিউট করা", "Muted")
      : name.match(/\((?:\d+- )?(.+)\)/)?.[1] || name || (video ? tr("পাওয়া যায়নি", "Not found") : "");
  }

  for (const btn of $("recWhat").children) {
    const job = btn.dataset.value;
    const chosen = job === "camera" ? !!video?.cam : video?.mode === job;
    btn.ariaPressed = chosen;
    btn.disabled = !!recBusy || !video || (job !== "camera" && isOn("video")); // চলার মাঝে অংশ বদলানো যায় না
    btn.querySelector("small").textContent = chosen && video.region && job !== "camera"
      ? video.region.map((n) => n.toLocaleString(uiLang, { useGrouping: false })).join("×") : "";
  }
  $("recFolder").disabled = !rec;
  $("recNote").textContent = recBusy === "wake" ? ""
    : !rec ? $("pcOff").textContent
    : recBusy === "area" ? tr("মাউস টেনে অংশটা বাছুন", "Drag over the part you want")
    : recBusy === "window" ? tr("যে উইন্ডো চাই সেটায় ক্লিক করুন, রেকর্ড শুরু হবে", "Click the window you want; recording starts")
    : recKind === "video" && video?.error ? tr("সমস্যা হয়েছে: ", "Something went wrong: ") + video.error
    : screenOff ? tr("স্ক্রিন রেকর্ডার অ্যাপ সাড়া দেয়নি। খোলা থাকলে বন্ধ করে আবার ভিডিও চাপুন।", "The screen recorder app did not respond. If it is open, close it and press Video again.")
    : "";
}

// ===== বোতামের চারপাশে শব্দের ঢেউ: বামে মাইক, ডানে পিসি। নতুন শব্দ নিচে জন্মায়, ওপরে ওঠে =====
const BARS = 44;
const waves = { mic: Array(BARS).fill(0), pc: Array(BARS).fill(0) };
const pen = $("recRing").getContext("2d");
function drawRing() {
  pen.clearRect(0, 0, 660, 660);
  pen.lineWidth = 7;
  pen.lineCap = "round";
  for (const [k, side] of [["mic", -1], ["pc", 1]]) {
    waves[k].pop();
    waves[k].unshift(isMuted(k) ? 0 : rec?.video?.[k].level ?? 0);
    pen.strokeStyle = getComputedStyle(EARS[k].firstElementChild).color; // মিউট হলে CSS রংটা ধূসর করে
    waves[k].forEach((v, i) => {
      const a = Math.PI / 2 - (side * (i + 0.5) * Math.PI) / BARS;
      const [x, y, r] = [Math.cos(a), Math.sin(a), 218 + 96 * v];
      pen.globalAlpha = 0.35 + 0.65 * v;
      pen.beginPath();
      pen.moveTo(330 + x * 214, 330 + y * 214);
      pen.lineTo(330 + x * r, 330 + y * r);
      pen.stroke();
    });
  }
}

// ===== বোতাম =====
setupChips("recKindChips", (value) => {
  recKind = value;
  localStorage.setItem("recKind", value);
  showRecord();
  if (rec && !rec.video) wakeScreen();
});
$("modeChips").addEventListener("click", () => {
  showRecord();
  wakeScreen();
});

takeBtn.addEventListener("click", () => recJob((isOn(recKind) ? "stop " : "start ") + recKind));
for (const [k, ear] of Object.entries(EARS)) ear.addEventListener("click", () => recJob((isMuted(k) ? "unmute " : "mute ") + k, false));
$("recWhat").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (btn) recJob(btn.dataset.value);
});
$("recFolder").addEventListener("click", () => recJob("open " + recKind));
$("uiLangBtn").addEventListener("click", showRecord);
addEventListener("focus", () => {
  if (!rec?.video && !screenOff) wakeScreen();
});

// শুধু এই ট্যাব চোখের সামনে থাকলে অবস্থা দেখি (ঢেউ আর সময়ের জন্য)
async function watchRec() {
  const watching = mode === "record" && !document.hidden;
  if (watching) {
    if (rec && !recBusy) await checkRec();
    drawRing();
    if (rec?.video && !recBusy && Date.now() - wokeAt > 60000) { // "এখনো দরকার": না বললে অ্যাপ ৫ মিনিটে নিজে বন্ধ হয়
      wokeAt = Date.now();
      callHelper("record", "wake").catch(() => {});
    }
  }
  setTimeout(watchRec, watching && rec ? 60 : 1500);
}

watchRec();
