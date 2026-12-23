// ===== ফোন: তার দিয়ে লাগানো ফোনের স্ক্রিন এখানেই দেখা আর চালানো =====
// ফোনের সাথে কথা বলে volume-helper.pyw (scrcpy দিয়ে); এই ফাইল ছবি দেখায় আর মাউসের কাজ পাঠায়।
import { readFrames, join, codecOf } from "./phone-core.js";

const HELPER = "http://127.0.0.1:5599";
const VIEWS = { screen: "/phone", back: "/phone/back", front: "/phone/front" };
const screen = $("phoneScreen");
const typer = $("phoneType");
const pen = screen.getContext("2d");
const links = {}; // চলমান সংযোগ: video আর sound → AbortController
let view = "screen"; // screen | back | front। মনে রাখি না, যাতে ক্যামেরা নিজে থেকে চালু না হয়
let sound = localStorage.getItem("phoneSound") !== "off"; // ফোনের শব্দ পিসির স্পিকারে
let dark = false; // ফোনের নিজের পর্দা নেভানো
let shooting = false; // স্ক্রিনশট আসছে
let camo = false; // Camo পেছনে চলছে কি না; আসল খবর helper-এর কাছে
let camoBusy = false; // চালু বা বন্ধ হচ্ছে
let camoAsking = false;
let state = "wait"; // on | wait | off (helper নেই) | none (ফোন নেই) | unauthorized | offline | failed

function showPhone() {
  screen.hidden = state !== "on";
  for (const btn of $("phoneKeys").querySelectorAll("button")) {
    btn.disabled = !canTouch();
    btn.title = btn.textContent.trim(); // লুকানো লেখাটা ভাষার সাথে বদলায়
  }
  $("phoneCopy").disabled = $("phonePaste").disabled = !canTouch();
  $("phoneShot").disabled = shooting || !canTouch();
  $("phoneDark").disabled = !canTouch();
  $("phoneDark").ariaPressed = dark;
  $("phoneSound").ariaPressed = sound;
  for (const chip of $("phoneViews").children) {
    chip.ariaPressed = chip.dataset.value === view;
    chip.disabled = camo && chip.dataset.value !== "screen"; // একই ক্যামেরা, আমরা নিলে Camo হারাবে
  }
  $("phoneCamo").disabled = camoBusy || !(canTouch() || camo);
  $("phoneCamo").ariaPressed = camo;
  const notes = {
    on: "",
    wait: tr("ফোন খুঁজছি…", "Looking for the phone…"),
    off: $("pcOff").textContent,
    none: tr("ফোনটা তার দিয়ে পিসিতে লাগান। লাগালে নিজেই চলে আসবে।", "Connect the phone with a cable. It will appear by itself."),
    unauthorized: tr("ফোনের পর্দায় “Allow USB debugging” এলে Allow চাপুন।", "On the phone, press Allow for “Allow USB debugging”."),
    offline: tr("ফোন সাড়া দিচ্ছে না। তারটা খুলে আবার লাগান।", "The phone is not responding. Unplug the cable and plug it in again."),
  };
  const failed = view === "screen" ? tr("ফোনের স্ক্রিন আনা গেল না। আবার চেষ্টা করছি…", "Could not get the phone screen. Trying again…")
    : tr("ক্যামেরা আনা গেল না। ফোনে ক্যামেরা অ্যাপ খোলা থাকলে বন্ধ করুন।", "Could not get the camera. Close the camera app on the phone if it is open.");
  $("phoneNote").textContent = notes[state] ?? failed;
}
const canTouch = () => state === "on" && view === "screen"; // ক্যামেরা দেখার সময় চাপার কিছু নেই

function draw(frame) {
  const [w, h] = [frame.displayWidth, frame.displayHeight];
  if (screen.width !== w || screen.height !== h) { // ফোন ঘোরালে মাপ বদলায়
    [screen.width, screen.height] = [w, h];
    screen.style.setProperty("--ratio", w / h);
  }
  pen.drawImage(frame, 0, 0);
  frame.close();
  if (state !== "on") {
    state = "on";
    showPhone();
  }
}

// একটা সংযোগ খুলে শেষ পর্যন্ত পড়ি; কেন থামল সেটা ফেরত দিই
async function follow(name, path, take) {
  const link = links[name] = new AbortController();
  let why = "off";
  try {
    const res = await fetch(HELPER + path, { signal: link.signal });
    if (!res.ok) why = (await res.json()).phone;
    else {
      why = "failed";
      for await (const f of readFrames(res.body)) take(f);
      why = "wait"; // তার খুললে এখানে আসে; পরের চেষ্টায় আসল কারণ জানা যাবে
    }
  } catch (e) {
    if (link.signal.aborted) why = "wait";
    else console.warn("ফোন", name, e);
  }
  links[name] = null;
  if (link.signal.aborted) setTimeout(watch); // ক্যামেরা বা স্ক্রিন বদলালে সাথে সাথে নতুনটা
  return why;
}

async function showVideo() {
  const decoder = new VideoDecoder({ output: draw, error: (e) => console.warn("ফোনের ছবি পড়া গেল না", e) });
  let config = null;
  const why = await follow("video", VIEWS[view], (f) => {
    if (f.config) {
      config = f.data;
      return decoder.configure({ codec: codecOf(config), optimizeForLatency: true });
    }
    decoder.decode(new EncodedVideoChunk({ type: f.key ? "key" : "delta", timestamp: f.time, data: f.key ? join(config, f.data) : f.data }));
  });
  if (decoder.state !== "closed") decoder.close();
  state = why;
  dark = false; // সংযোগ ছাড়লে scrcpy ফোনের পর্দা নিজে জ্বালিয়ে দেয়
  showPhone();
}

// শব্দ আসে কাঁচা (48000 Hz, দুই কান, ১৬ বিট); টুকরোগুলো একটার পর একটা বাজাই
async function playSound() {
  const speaker = new AudioContext({ sampleRate: 48000 });
  let next = 0; // পরের টুকরো কখন বাজবে
  await follow("sound", "/phone/sound", ({ data }) => {
    const pcm = new Int16Array(data.buffer);
    const now = speaker.currentTime;
    if (next < now) next = now + 0.06; // একটু হাতে রাখি, যাতে না কাটে
    if (next > now + 0.35) return; // জমে গেলে ফেলে দিই, না হলে শব্দ ছবির পেছনে পড়ে
    const clip = speaker.createBuffer(2, pcm.length / 2, 48000);
    for (const ear of [0, 1]) clip.getChannelData(ear).forEach((_, i, out) => (out[i] = pcm[i * 2 + ear] / 32768));
    const source = speaker.createBufferSource();
    source.buffer = clip;
    source.connect(speaker.destination);
    source.start(next);
    next += clip.duration;
  });
  speaker.close();
}

// Camo অন্য জানালা থেকে বা তার খুলে বন্ধ হতে পারে, তাই মাঝে মাঝে জিজ্ঞেস করি
async function readCamo() {
  if (camoAsking || camoBusy) return;
  camoAsking = true;
  try {
    const on = (await (await fetch(HELPER + "/phone/camo")).json()).camo;
    if (!camoBusy && typeof on === "boolean" && on !== camo) {
      camo = on;
      showPhone();
    }
  } catch {} // helper বন্ধ থাকলে ভিডিওর বার্তাই যথেষ্ট
  camoAsking = false;
}

// শুধু ফোন ট্যাবে থাকলে সংযোগ থাকে; ফোন না পেলে ২ সেকেন্ড পরপর আবার খুঁজি
function watch() {
  if (mode !== "phone") {
    view = "screen";
    links.video?.abort();
    links.sound?.abort();
  } else if (!document.hidden) {
    if (!links.video) showVideo();
    if (sound && !links.sound && state === "on") playSound();
    readCamo();
  }
}
$("modeChips").addEventListener("click", watch);
$("uiLangBtn").addEventListener("click", showPhone);
setInterval(watch, 2000);

setupChips("phoneViews", (value) => {
  if (value === view) return;
  view = value;
  state = "wait";
  showPhone();
  links.video?.abort();
});
$("phoneSound").addEventListener("click", () => {
  sound = !sound;
  localStorage.setItem("phoneSound", sound ? "on" : "off");
  if (!sound) links.sound?.abort();
  showPhone();
  watch();
});

// ===== মাউস আর বোতাম → ফোন। একটা পাঠানো শেষ হলে পরেরটা যায়, তাই ক্রম ঠিক থাকে =====
const queue = [];
let sending = false;
async function send(...event) {
  if (event[0] === "move" && queue.at(-1)?.[0] === "move") queue.pop(); // জমে গেলে শুধু শেষ জায়গাটা
  queue.push(event);
  if (sending) return;
  sending = true;
  while (queue.length) await callHelper("phone", JSON.stringify(queue.splice(0, 50))).catch(() => {});
  sending = false;
}

// পর্দার জায়গা → ফোনের ছবির জায়গা
function spot(e) {
  const box = screen.getBoundingClientRect();
  const at = (v, size, max) => Math.max(0, Math.min(max - 1, Math.floor((v / size) * max)));
  return [at(e.clientX - box.left, box.width, screen.width), at(e.clientY - box.top, box.height, screen.height), screen.width, screen.height];
}
screen.addEventListener("mousedown", (e) => e.preventDefault()); // না হলে লেখার ঘর থেকে ফোকাস চলে যায়
screen.addEventListener("pointerdown", (e) => {
  if (e.button || !e.isPrimary || !canTouch()) return;
  typer.focus({ preventScroll: true });
  screen.setPointerCapture(e.pointerId); // টেনে বাইরে গেলেও ছাড়ার খবর আসে
  send("down", ...spot(e));
});
screen.addEventListener("pointermove", (e) => screen.hasPointerCapture(e.pointerId) && send("move", ...spot(e)));
screen.addEventListener("lostpointercapture", (e) => send("up", ...spot(e)));
screen.addEventListener("contextmenu", (e) => { // ডান ক্লিক = পেছনে, scrcpy-র মতোই
  e.preventDefault();
  if (canTouch()) send("key", "back");
});
screen.addEventListener("wheel", (e) => {
  if (e.ctrlKey || !canTouch()) return; // Ctrl+হুইল = ব্রাউজারের zoom
  e.preventDefault();
  send("scroll", ...spot(e), -(e.deltaMode ? e.deltaY * 33 : e.deltaY) / 100);
}, { passive: false });
$("phoneKeys").addEventListener("click", (e) => {
  const job = e.target.closest("button")?.dataset.value;
  if (job) send(...(job === "notifications" || job === "rotate" ? [job] : ["key", job]));
});
$("phoneDark").addEventListener("click", () => {
  dark = !dark;
  send("display", !dark);
  showPhone();
});

$("phoneCamo").addEventListener("click", async () => {
  const want = !camo;
  let why = "failed";
  camoBusy = true;
  showPhone();
  try {
    const res = await fetch(HELPER + "/phone/camo", { method: "POST", body: JSON.stringify(want) });
    const data = await res.json();
    if (res.ok) [camo, why] = [data.camo, ""];
    else why = data.phone;
  } catch (e) {
    console.warn("Camo", e);
  }
  camoBusy = false;
  showPhone();
  showToast(why === "nocamo" ? tr("ফোনে Camo অ্যাপ নেই", "Camo is not installed on the phone")
    : why ? tr("Camo চালু করা গেল না", "Could not start Camo")
      : camo ? tr("Camo চলছে। ফোনে এখন অন্য কাজ করতে পারেন।", "Camo is running. You can use the phone for other things.")
        : tr("Camo বন্ধ হয়েছে", "Camo is off"));
});

// ===== কপি, পেস্ট, স্ক্রিনশট =====
function copyPhone() {
  send("copy"); // helper লেখাটা পিসির clipboard-এ রাখে
  showToast(tr("লেখা সিলেক্ট করা থাকলে পিসিতে কপি হলো", "Selected text copied to the PC"));
}
async function sendImage(file) {
  let ok = false;
  try {
    // text/plain দিলে ব্রাউজার আগে আলাদা অনুমতি (preflight) চায় না
    ok = (await fetch(HELPER + "/phone/photo", { method: "POST", body: new Blob([file], { type: "text/plain" }) })).ok;
  } catch (e) {
    console.warn("ফোনে ছবি", e);
  }
  showToast(ok ? tr("ছবি ফোনের গ্যালারিতে গেছে (Adda অ্যালবাম)", "Image is in the phone's gallery (Adda album)")
    : tr("ছবি ফোনে পাঠানো গেল না", "Could not send the image to the phone"));
}
$("phoneCopy").addEventListener("click", copyPhone);
$("phonePaste").addEventListener("click", async () => {
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const type = item.types.find((t) => t.startsWith("image/"));
      if (type) return sendImage(await item.getType(type));
    }
    for (const item of items) {
      if (!item.types.includes("text/plain")) continue;
      const text = await (await item.getType("text/plain")).text();
      if (text) send("paste", text);
    }
  } catch (e) { // অনুমতি না দিলে Ctrl+V-ই ভরসা
    console.warn("পেস্ট", e);
    showToast(tr("ফোনের স্ক্রিনে ক্লিক করে Ctrl+V চাপুন", "Click the phone screen and press Ctrl+V"));
  }
});
$("phoneShot").addEventListener("click", async () => {
  shooting = true;
  showPhone();
  const shot = fetch(HELPER + "/phone/shot").then((res) => {
    if (!res.ok) throw new Error(res.status);
    return res.blob();
  });
  // ক্লিকের সাথে সাথেই write ডাকতে হয়, ছবি পরে এলেও চলে; না হলে ব্রাউজার কপি করতে দেয় না
  const copy = (async () => navigator.clipboard.write([new ClipboardItem({ "image/png": shot })]))();
  const [got, copied] = await Promise.allSettled([shot, copy]);
  showToast(got.status === "rejected" ? tr("স্ক্রিনশট নেওয়া গেল না", "Could not take the screenshot")
    : copied.status === "rejected" ? tr("স্ক্রিনশট সেভ হয়েছে, কপি হয়নি", "Screenshot saved, not copied")
      : tr("স্ক্রিনশট কপি আর সেভ হয়েছে", "Screenshot copied and saved"));
  shooting = false;
  showPhone();
});

// ===== কিবোর্ড: লেখা (বাংলাও), পেস্ট, আর কয়েকটা বিশেষ বোতাম =====
const KEYS = ["Enter", "Backspace", "Delete", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const SHORTCUTS = { KeyC: "copy", KeyX: "cut", KeyA: "selectall" }; // e.code, তাই বাংলা লেআউটেও চলে
typer.addEventListener("keydown", (e) => {
  const job = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && SHORTCUTS[e.code];
  if (job && canTouch()) {
    e.preventDefault();
    return job === "copy" ? copyPhone() : send(job);
  }
  if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey || !KEYS.includes(e.key)) return;
  e.preventDefault();
  send("key", e.key);
});
function sendTyped(e) {
  if (e.isComposing || !typer.value) return;
  if (canTouch()) send("text", typer.value);
  typer.value = "";
}
typer.addEventListener("paste", (e) => {
  if (!canTouch()) return;
  const image = [...e.clipboardData.files].find((f) => f.type.startsWith("image/"));
  const text = e.clipboardData.getData("text/plain");
  if (!image && !text) return;
  e.preventDefault(); // না হলে লেখাটা আবার "text" হয়ে যায়
  if (image) sendImage(image);
  else send("paste", text);
});
typer.addEventListener("input", sendTyped);
typer.addEventListener("compositionend", sendTyped);
typer.addEventListener("focus", () => screen.classList.add("typing"));
typer.addEventListener("blur", () => screen.classList.remove("typing"));

showPhone();
