// ===== রিপ্লাই: ওর মেসেজ পেস্ট করলে Claude কয়েকটা জবাব লেখে =====
// কথাবার্তা শুধু এই পেজের মেমোরিতে (rounds), কোথাও সেভ হয় না। লেখে পিসির Claude (volume-helper.pyw-এর /rewrite)।
// নির্দেশ আর হিসাব reply-core.js-এ; ভাষা বাছাই আর খবরের লাইন voice.js-এর।
import { info, warn, shown, tidy, claudeError, BANGLISH, BANGLA, HUMAN, TWEAKS, tweakRow, likeMe } from "./voice.js";
import { KINDS, system, roundFor, question, parseReplies } from "./reply-core.js";

const theirs = $("theirText"), linesEl = $("replyLines"), logEl = $("replyLog"), kindsEl = $("replyKinds");
const LANGUAGE = { banglish: BANGLISH, bangla: BANGLA, english: "Correct, natural, simple everyday English. Never Bangla." };

let rounds = [], lines = [], kind = "normal";
let busy = false, next = false, tweak = ""; // tweak = "সাদামাটা/ছোট" ইত্যাদি // next = ভাবার মাঝে নতুন মেসেজ বা ধরন এসেছে

async function ask(pasted, how = "") {
  tweak = how;
  const text = theirs.value.trim();
  if (!text) {
    warn("আগে ওর মেসেজ পেস্ট করুন", "Paste their message first");
    return theirs.focus();
  }
  const round = roundFor(rounds, text, pasted), form = shown();
  if (!round.used.length) lines = []; // নতুন মেসেজের নিচে পুরোনো জবাব যেন না থাকে
  draw();
  if (busy) return (next = true);
  busy = true;
  $("voiceStage").classList.add("thinking");
  info("Claude রিপ্লাই লিখছে…", "Claude is writing replies…");
  try {
    const answer = await callHelper("rewrite", JSON.stringify({ system: system(kind, LANGUAGE[form], HUMAN) + likeMe() + (tweak ? "\n" + TWEAKS[tweak].rule : ""), text: question(rounds) }));
    const fresh = parseReplies(answer).map((line) => (form === "banglish" ? tidy(line) : line));
    if (rounds.at(-1) === round && !next) { // এর মধ্যে নতুন মেসেজ বা নতুন মানুষ এলে এটা আর লাগে না
      lines = fresh;
      round.used.push(...fresh);
      info("যেটা ভালো লাগে চাপুন (Alt+১–৪), কপি হয়ে যাবে", "Tap one (Alt+1–4) to copy it");
    }
  } catch (e) {
    next = false;
    claudeError(e);
  }
  busy = false;
  $("voiceStage").classList.remove("thinking");
  draw();
  if (lines.length) $("replyTweaks").scrollIntoView({ block: "nearest" });
  if (next) {
    next = false;
    ask();
  }
}

async function choose(line) {
  try {
    await navigator.clipboard.writeText(line);
  } catch {
    return showToast(tr("কপি করা গেল না", "Could not copy"));
  }
  rounds.at(-1).me = line; // পরের বার Claude জানবে আমি কী বলেছি
  showToast(tr("কপি হয়েছে", "Copied"));
  draw();
  theirs.focus(); // পরের মেসেজ সোজা Ctrl+V
  document.dispatchEvent(new CustomEvent("picked", { detail: line })); // ফোনের পাশে থাকলে phone.js ফোনেও বসায়
}

// ---------- দেখানো ----------
function draw() {
  const picked = rounds.at(-1)?.me;
  linesEl.replaceChildren(...lines.map((line, i) => {
    const li = document.createElement("li"), btn = document.createElement("button"), no = document.createElement("kbd");
    btn.type = "button";
    btn.ariaPressed = line === picked;
    btn.title = "Alt + " + (i + 1);
    no.textContent = (i + 1).toLocaleString(uiLang);
    btn.append(no, line, $("voiceCopy").querySelector("svg").cloneNode(true));
    btn.onclick = () => choose(line);
    li.append(btn);
    return li;
  }));
  lines.length ? tweakRow($("replyTweaks"), (key) => ask(false, key)) : $("replyTweaks").replaceChildren();
  const said = rounds.flatMap((r) => [["other", r.them], ["me", r.me]]).filter(([, text]) => text);
  logEl.replaceChildren(...said.map(([who, text]) => {
    const li = document.createElement("li"), name = document.createElement("b");
    li.className = who;
    name.textContent = who === "me" ? tr("আমি", "Me") : tr("ও", "Them");
    li.append(name, text);
    return li;
  }));
  logEl.scrollTop = logEl.scrollHeight;
  $("replyBtn").querySelector("span").textContent = tr("রিপ্লাই লেখো", "Write replies");
  theirs.placeholder = tr("ওর মেসেজ এখানে পেস্ট করো…", "Paste their message here");
}
function drawKinds() {
  kindsEl.replaceChildren(...Object.entries(KINDS).map(([key, label], i) => {
    const btn = document.createElement("button"), bead = document.createElement("i"), text = document.createElement("span");
    btn.className = "chip";
    btn.type = "button";
    btn.dataset.value = key;
    btn.ariaPressed = key === kind;
    btn.style.setProperty("--h", label.h);
    bead.textContent = (i + 1).toLocaleString(uiLang);
    text.textContent = label[uiLang];
    btn.append(bead, text);
    return btn;
  }));
}

// ---------- বোতাম আর কীবোর্ড ----------
setupChips("replyKinds", (value) => {
  kind = value;
  if (theirs.value.trim()) ask(); // মেসেজ থাকলে সাথে সাথে নতুন ধরনে
});
$("replyBtn").addEventListener("click", () => ask());
$("replyNew").addEventListener("click", () => {
  rounds = [];
  lines = [];
  next = false;
  theirs.value = "";
  info("আগের কথা মুছে গেছে। নতুন মেসেজ পেস্ট করুন।", "The old chat is gone. Paste a new message.");
  draw();
  theirs.focus();
});
theirs.addEventListener("input", () => { // মেসেজ বদলালে পুরোনো জবাব আর লাগে না
  if (!lines.length) return;
  lines = [];
  draw();
});
theirs.addEventListener("paste", () => {
  if (rounds.at(-1)?.them === theirs.value.trim()) theirs.select(); // আগেরটার জবাব হয়ে গেছে, তাই নতুনটা তার জায়গায় বসে
  setTimeout(() => ask(true)); // লেখাটা বসার পর
});
document.addEventListener("keydown", (e) => {
  if (!writing() || document.body.dataset.way !== "reply" || e.key !== "Enter" || !(e.ctrlKey || e.metaKey) || e.target.closest("dialog, #phoneType")) return;
  e.preventDefault();
  ask();
});
$("uiLangBtn").addEventListener("click", () => {
  draw();
  drawKinds();
});
draw();
drawKinds();
