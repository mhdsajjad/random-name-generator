// ===== আড্ডার সহকারী: দুজনের কথা শুনে পরের ৩টা লাইন =====
// "আমি" = মাইক, "ও" = OmeTV-র জানালা (Brave-এও চলে) বা ট্যাবের শব্দ। কথা চেনে Chrome, লাইন লেখে পিসির Claude (volume-helper.pyw-এর /live)।
// কোনো কথা কোথাও সেভ হয় না; সব এই পেজের মেমোরিতে, পেজ বন্ধ করলে শেষ।
// হিসাবের অংশ (কে বলল, ইকো, কখন ডাকব) live-core.js-এ।
import { SYSTEM, turnFor, heard, countWords, shownText, isEcho, realTalk, waitFor, question, parseAnswer } from "./live-core.js";

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const HELPER = "http://127.0.0.1:5599/live";
// ভাসমান জানালায় গেলে $() এগুলো আর পায় না, তাই আগেই ধরে রাখি
const box = $("liveBox"), home = $("liveHome"), linesEl = $("liveLines"), heardEl = $("liveHeard");
const startBtn = $("liveStart"), talkBtn = $("liveTalk"), newBtn = $("liveNew"), floatBtn = $("liveFloat"), statusEl = $("liveStatus"), knownEl = $("liveKnown"), logEl = $("liveLog");

let model = localStorage.getItem("liveModel") === "haiku" ? "haiku" : "sonnet"; // haiku-র লাইন বেমানান লাগে, তাই sonnet আগে
// ready = জানালা বাছা আছে; on = এখন শুনছি। বিরতিতে শুধু ready, তখন Google বা Claude-এ কিছুই যায় না
let ready = false, on = false, streams = [], ears = [], float = null;
let chat, turns, known, used, lines; // এই মানুষটার সাথে যা হলো
let heardAt, final, speaker, askedAt = 0, answered, askedMe; // কখন ডাকব তার হিসাব
let asking = false, timer = null, message = ["", ""], problem = false;

function info(bn, en, bad = false) {
  message = [bn, en];
  problem = bad;
  statusEl.textContent = tr(bn, en);
  statusEl.classList.toggle("bad", bad);
}

// ---------- নতুন মানুষ ----------
// Claude-এর আগে শুরুর কথা লাগে, সেটা talk.js-এই আছে
const openers = () => [...TALK.opener.mix].sort(() => Math.random() - 0.5).slice(0, 3);
function reset(cut = true) {
  chat = crypto.randomUUID(); // নতুন নম্বর দেখলে helper নতুন Claude দেয়, আগের জনের কথা মনে থাকে না
  turns = [];
  known = "";
  used = [];
  heardAt = answered = 0;
  askedMe = false;
  lines = openers();
  for (const ear of ears) {
    ear.turn = null;
    if (cut) ear.rec.abort(); // আগের জনের আধা কথা ফেলে দিই; onend আবার চালু করে
  }
  draw();
}

// ---------- কান ----------
function listen(who, lang, track) {
  const rec = new SR(), ear = { who, lang, rec, at: Date.now(), turn: null };
  const mine = () => on && ears.includes(ear); // বিরতির আগের কান যেন আবার জেগে না ওঠে
  let born = 0;
  rec.lang = lang === "bn" ? "bn-BD" : "en-US";
  rec.continuous = rec.interimResults = true;
  rec.onresult = (e) => {
    ear.at = Date.now();
    const done = [];
    let now = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const best = e.results[i][0], text = best.transcript.trim();
      if (!text || (lang === "en" && best.confidence < 0.75)) continue; // বাংলা শুনে ইংরেজি কানের আন্দাজ
      if (e.results[i].isFinal) done.push(text);
      else now += best.transcript;
    }
    hear(ear, done, now.trim());
    // বাংলা কান ইংরেজি বাক্যে কোনো error ছাড়াই জমে যায়: ইংরেজি কান শুনছে অথচ সে চুপ, তাহলে আবার চালাই
    const twin = ears.find((other) => other.who === who && other.lang === "bn");
    if (lang === "en" && done.length && twin && ear.at - twin.at > 2500) twin.rec.abort();
  };
  rec.onerror = (e) => {
    if (e.error === "no-speech" || e.error === "aborted") return;
    ear.dead = e.error !== "network"; // নেট গেলে আবার চেষ্টা, বাকিগুলোতে লাভ নেই
    info(...(ear.dead ? ["Chrome কথা চিনতে দিচ্ছে না। Chrome-এ খুলে মাইকের অনুমতি দেখুন।", "Speech recognition is blocked. Use Chrome and check the mic permission."]
      : ["ইন্টারনেট দুর্বল, আবার চেষ্টা করছি", "Weak internet, trying again"]), true);
  };
  rec.onend = () => {
    if (mine() && ear.turn?.now[lang]) hear(ear, [ear.turn.now[lang]], ""); // মাঝপথে থামলে শেষ কথাটুকু রাখি
    if (mine() && !ear.dead && track.readyState === "live") setTimeout(run, Date.now() - born > 1500 ? 0 : 1000);
  };
  function run() {
    if (!mine()) return;
    born = ear.at = Date.now();
    ear.turn = null;
    try { rec.start(track); } catch (e) { console.warn("কান চালু হয়নি", who, lang, e); }
  }
  ears.push(ear);
  run();
}

const said = () => turns.reduce((n, t) => n + (t.who === "other" ? countWords(t) : 0), 0);

function hear(ear, done, now) {
  if (!on || (!done.length && !now && !ear.turn?.now[ear.lang])) return;
  const at = Date.now(), last = turns.at(-1);
  if (last && at - last.at > 60_000) reset(false); // এক মিনিট দুজনেই চুপ ছিল, তার মানে নতুন কেউ
  const turn = turnFor(turns, ear.who, ear.lang, at);
  if (ear.turn && ear.turn !== turn) ear.turn.now[ear.lang] = ""; // আধা কথাটা এখন নতুন পালায়
  ear.turn = turn;
  const before = heard(turn, ear.lang);
  turn[ear.lang].push(...done);
  turn.now[ear.lang] = now;
  const changed = heard(turn, ear.lang) !== before; // Chrome একই লেখা কয়েকবার পাঠায়, তাতে যেন অপেক্ষা না বাড়ে
  turn.at = at;
  turns = turns.filter((t) => t === turn || countWords(t)); // ফাঁকা হয়ে যাওয়া পালা

  if (done.length) answered = Math.min(answered, said()); // শেষ লেখায় শব্দ কমলে পরের ছোট কথাটা যেন বাদ না পড়ে
  if (said() > answered) {
    if (ear.who === "other") {
      speaker = "other";
      final = done.length > 0 && !now;
      if (changed) heardAt = at;
    }
    schedule();
  } else if (ear.who === "me" && !askedMe && countWords(turn) > 1 && !isEcho(turn, turns)) {
    // আমি বললাম, ও চুপ: একবারই ডাকি, না হলে ঘরের গান শুনেও ডাকতে থাকত
    [speaker, heardAt] = ["me", at];
    schedule();
  }
  drawTalk();
}

// ---------- Claude ----------
const post = (body) => fetch(HELPER, { method: "POST", body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });

function schedule() {
  timer?.cancel();
  if (!on || asking) return; // চলতি উত্তর শেষ হলে ask() নিজেই আবার ডাকে
  // পেজ আড়ালে গেলে তার ঘড়ি ধীর হয়; ভাসমান জানালা সবসময় সামনে, তাই তার ঘড়ি নিই
  const clock = float ?? window;
  const id = clock.setTimeout(ask, waitFor({ who: speaker, final, heardAt, askedAt, now: Date.now() }));
  timer = { cancel: () => clock.clearTimeout(id) };
}

async function ask() {
  const mark = said(), mine = chat, byMe = speaker === "me";
  const old = () => !on || chat !== mine || said() > mark; // এর মধ্যে ও নতুন কিছু বলে ফেলেছে
  asking = true;
  askedAt = Date.now();
  box.classList.add("thinking");
  try {
    const res = await post({ chat, model, system: SYSTEM, text: question(realTalk(turns), known, used) });
    if (!res.ok) throw new Error(res.status);
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let text = "";
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      text += part.value;
      if (!old()) showLines(parseAnswer(text, false).lines);
    }
    const answer = parseAnswer(text, true);
    if (answer.lines.length < 3) throw new Error("আধা উত্তর");
    if (chat === mine) {
      answered = mark;
      askedMe = byMe;
      known = answer.known ?? known;
      if (!old()) {
        showLines(answer.lines);
        used.push(...answer.lines);
      }
      if (problem && on) listening();
      drawTalk();
    }
  } catch (e) {
    const many = e.message === "429";
    askedAt = Date.now() + (many ? 2000 : 7000); // একটু পরে আবার
    if (on && !many) info(...(e instanceof TypeError ? ["পিসির সাহায্যকারী চলছে না। volume-helper.pyw-এ ডাবল ক্লিক করুন।", "The PC helper is off. Double-click volume-helper.pyw."]
      : ["Claude উত্তর দেয়নি। লিমিট শেষ হতে পারে, আবার চেষ্টা করছি।", "Claude did not answer. Maybe the limit is used up. Trying again."]), true);
  }
  asking = false;
  box.classList.remove("thinking");
  if (said() > answered) schedule();
}

// ---------- দেখানো ----------
function showLines(fresh) { // নতুন লাইন আসা পর্যন্ত আগেরটা থাকে, যাতে ফাঁকা না দেখায়
  if (!fresh.length) return;
  lines = lines.map((line, i) => fresh[i] ?? line);
  drawLines();
}
function drawLines() {
  lines.forEach((line, i) => {
    const old = linesEl.children[i];
    if (old?.textContent === line) return; // যেটা বদলায়নি সেটা নড়ে না
    const li = document.createElement("li");
    li.textContent = line;
    old ? old.replaceWith(li) : linesEl.append(li);
  });
}
function drawTalk() {
  const talk = realTalk(turns), theirs = talk.findLast((t) => t.who === "other");
  heardEl.textContent = !on ? tr("কাউকে ভালো লাগলে চাপুন", "Press when you like someone") : theirs ? shownText(theirs) : tr("ওর কথা এখানে আসবে", "Their words appear here");
  knownEl.textContent = known || tr("এখনো কিছু জানা যায়নি", "Nothing known yet");
  logEl.replaceChildren(...talk.slice(-30).map((t) => {
    const li = document.createElement("li"), name = document.createElement("b");
    li.className = t.who;
    name.textContent = t.who === "me" ? tr("আমি", "Me") : tr("ও", "Them");
    li.append(name, shownText(t));
    return li;
  }));
  logEl.scrollTop = logEl.scrollHeight;
}
function draw() {
  document.body.toggleAttribute("data-live", on);
  startBtn.ariaPressed = ready;
  startBtn.querySelector("span").textContent = ready ? tr("সব বন্ধ", "Turn off") : tr("শুরু করুন", "Start");
  talkBtn.textContent = on ? tr("বিরতি", "Pause") : tr("কথা শুরু", "Start talking");
  talkBtn.classList.toggle("go", !on);
  newBtn.hidden = !on;
  $("liveSteps").hidden = ready;
  home.hidden = !ready;
  floatBtn.disabled = !ready || !window.documentPictureInPicture;
  statusEl.textContent = tr(...message);
  drawLines();
  drawTalk();
}
const listening = () => (streams.length > 1
  ? info("চলছে, দুজনের কথাই শুনছি", "On, hearing both of you")
  : info("চলছে, কিন্তু মাইক পাইনি। শুধু ওর কথা শুনছি।", "On, but no microphone. Hearing only them.", true));

// ---------- শুরু আর শেষ ----------
async function start() {
  if (!SR || !navigator.mediaDevices?.getDisplayMedia) return info("এটা শুধু কম্পিউটারের Chrome-এ চলে", "This works only in Chrome on a computer", true);
  startBtn.disabled = true;
  try {
    const focus = window.CaptureController && new CaptureController();
    focus?.setFocusBehavior?.("no-focus-change"); // বাছার পর এই পেজেই থাকি, ভাসমান বোতামটা চাপা লাগবে
    const shared = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: "window", frameRate: 1 }, // ছবি লাগে না, কিন্তু Chrome ছবি ছাড়া শব্দ দেয় না
      // suppressLocalAudioPlayback: false = ওর কথা স্পিকারে আগের মতোই শোনা যাবে
      audio: { suppressLocalAudioPlayback: false, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      windowAudio: "window", // শুধু ওই অ্যাপের শব্দ, অন্য অ্যাপের গান মেশে না
      systemAudio: "exclude", surfaceSwitching: "exclude", selfBrowserSurface: "exclude", monitorTypeSurfaces: "exclude",
      ...(focus && { controller: focus }),
    });
    streams = [shared];
    const [theirs] = shared.getAudioTracks();
    if (!theirs) {
      stop();
      return info("ওর শব্দ আসেনি। আবার শুরু করে OmeTV-র জানালা বাছুন, আর নিচের “Also share app audio” চালু করুন।", "No sound from them. Start again, pick the OmeTV window and turn on “Also share app audio”.", true);
    }
    theirs.onended = () => ready && (stop(), info("শেয়ার বন্ধ হয়েছে", "Sharing stopped", true));
    // voice.js-এর মতো আওয়াজ বাড়াই না: তাতে স্পিকার থেকে আসা ওর হালকা গলাও জোরে শোনাত
    // "all": Brave-এর মতো অন্য অ্যাপ থেকে স্পিকারে আসা শব্দও মাইক থেকে বাদ যায়
    const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: "all", noiseSuppression: true, autoGainControl: true, voiceIsolation: true } })
      .catch((e) => console.warn("মাইক পাইনি", e));
    if (theirs.readyState !== "live") return stop();
    if (mic) streams.push(mic);
    ready = true;
    pause();
  } catch (e) {
    stop();
    if (e.name === "NotAllowedError") info("জানালা বাছা হয়নি", "Nothing was picked");
    else info("চালু করা গেল না: " + e.message, "Could not start: " + e.message, true);
  } finally {
    startBtn.disabled = false;
  }
}
// ---------- কথা শুরু আর বিরতি: জানালা বাছা থাকে, তাই আবার চালু হতে সময় লাগে না ----------
function talk() {
  const [theirs, mine] = streams.map((s) => s.getAudioTracks()[0]);
  on = true;
  if (mine) mine.enabled = true;
  reset();
  listening();
  for (const lang of ["bn", "en"]) {
    listen("other", lang, theirs);
    if (mine) listen("me", lang, mine);
  }
  warm();
}
function hush() {
  on = false;
  timer?.cancel();
  const old = ears;
  ears = [];
  old.forEach((ear) => ear.rec.abort());
}
function pause() { // Claude চালু থাকে কিন্তু কিছু খরচ করে না; ৫ মিনিট না লাগলে helper নিজেই বন্ধ করে
  hush();
  const mic = streams[1]?.getAudioTracks()[0];
  if (mic) mic.enabled = false;
  lines = openers();
  info("বিরতি: কিছু শুনছি না, টোকেনও যাচ্ছে না", "Paused: not listening, no tokens used");
  draw();
}

// প্রথম উত্তর ধীর, তাই আগেই Claude চালু করে রাখি; পিসির সাহায্যকারী না চললে এখানেই ধরা পড়ে
const warm = () => post({ chat, model, system: SYSTEM, text: "" }).then((res) => { if (!res.ok) throw new Error(res.status); })
  .catch(() => on && info("পিসির সাহায্যকারী পাওয়া যায়নি বা পুরোনো। volume-helper.pyw বন্ধ করে আবার চালান।", "The PC helper is off or old. Restart volume-helper.pyw.", true));

function stop() {
  const was = ready;
  ready = false;
  hush();
  streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
  streams = [];
  float?.close();
  if (was) post({ stop: true }).catch(() => {}); // Claude-ও বন্ধ
  info("বন্ধ আছে", "Off");
  draw();
}

// ---------- ভাসমান জানালা: সব উইন্ডোর ওপরে থাকে, ক্যামেরার কাছে রাখা যায় ----------
async function openFloat() {
  if (!ready || !window.documentPictureInPicture) return;
  if (float) return float.close();
  const win = await documentPictureInPicture.requestWindow({ width: 480, height: 380 });
  const doc = win.document;
  doc.title = document.title;
  Object.assign(doc.documentElement.dataset, root.dataset);
  doc.documentElement.lang = uiLang;
  doc.head.append(...[...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => doc.importNode(link)));
  doc.body.className = "floating";
  doc.body.append(box);
  float = win;
  win.addEventListener("pagehide", () => {
    timer?.cancel(); // এই ঘড়িটা জানালার সাথেই শেষ
    float = null;
    home.append(box);
    if (on && said() > answered) schedule();
  });
  if (said() > answered) schedule();
}

startBtn.addEventListener("click", () => (ready ? stop() : start()));
talkBtn.addEventListener("click", () => ready && (on ? pause() : talk()));
newBtn.addEventListener("click", () => on && reset());
floatBtn.addEventListener("click", () => openFloat().catch((e) => info("জানালা খোলেনি: " + e.message, "Could not open: " + e.message, true)));
// অন্য ট্যাবে গেলে Chrome নিজেই জানালাটা খুলতে পারে (অনুমতি দিলে)
try { navigator.mediaSession.setActionHandler("enterpictureinpicture", () => openFloat().catch(() => {})); } catch { /* পুরোনো Chrome */ }
for (const chip of $("liveModel").children) chip.ariaPressed = chip.dataset.value === model;
setupChips("liveModel", (value) => {
  model = value;
  localStorage.setItem("liveModel", model);
  if (on) warm();
});
$("uiLangBtn").addEventListener("click", draw);
addEventListener("pagehide", () => ready && navigator.sendBeacon(HELPER, JSON.stringify({ stop: true })));
info("বন্ধ আছে", "Off");
reset();
