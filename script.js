// ===== নামের তালিকা =====
// প্রতিটা নাম: [নাম, অর্থ]
const NAMES = {
  bangla: {
    male: [
      ["আরিফ", "জ্ঞানী"], ["সাজ্জাদ", "সিজদাকারী"], ["রাফি", "উচ্চ মর্যাদার"],
      ["তানভীর", "আলোকিত"], ["ফাহিম", "বুদ্ধিমান"], ["নাফিস", "মূল্যবান"],
      ["সাকিব", "উজ্জ্বল তারা"], ["রিয়াদ", "বাগান"], ["ইমরান", "সমৃদ্ধি"],
      ["আদনান", "স্থায়ী বসতি"], ["শাহরিয়ার", "রাজা"], ["নিলয়", "আশ্রয়"],
      ["অর্ণব", "সমুদ্র"], ["আকাশ", "আকাশ"], ["রাহাত", "শান্তি"],
      ["জুবায়ের", "শক্তিশালী"], ["মাহির", "দক্ষ"], ["আয়ান", "আল্লাহর উপহার"],
    ],
    female: [
      ["নুসরাত", "সাহায্য"], ["তাসনিম", "জান্নাতের ঝর্ণা"], ["মাহি", "চাঁদের মতো"],
      ["আনিকা", "রূপবতী"], ["ফারিহা", "আনন্দিত"], ["সুমাইয়া", "উচ্চ মর্যাদার"],
      ["রাইসা", "নেত্রী"], ["নাবিলা", "মহৎ"], ["তানহা", "একাকী তারা"],
      ["ঐশী", "স্বর্গীয়"], ["মেঘলা", "মেঘে ঢাকা"], ["নদী", "নদী"],
      ["অহনা", "প্রথম আলো"], ["জারা", "ভোরের আলো"], ["লামিয়া", "উজ্জ্বল"],
      ["সাদিয়া", "সৌভাগ্যবতী"], ["ইশরাত", "আনন্দ"], ["মারিয়া", "পবিত্র"],
    ],
  },
  english: {
    male: [
      ["Oliver", "olive tree"], ["Liam", "strong-willed warrior"], ["Ethan", "strong, firm"],
      ["Noah", "rest, comfort"], ["Lucas", "bringer of light"], ["Leo", "lion"],
      ["Henry", "ruler of the home"], ["Jack", "God is gracious"], ["Daniel", "God is my judge"],
      ["Samuel", "heard by God"], ["Ryan", "little king"], ["Adam", "of the earth"],
    ],
    female: [
      ["Olivia", "olive tree"], ["Emma", "whole, universal"], ["Sophia", "wisdom"],
      ["Ava", "life"], ["Mia", "beloved"], ["Luna", "moon"],
      ["Grace", "elegance"], ["Chloe", "blooming"], ["Ella", "light"],
      ["Lily", "pure, innocent"], ["Zoe", "life"], ["Hannah", "grace"],
    ],
  },
};

// Fantasy নাম ছোট ছোট অংশ জোড়া লাগিয়ে বানানো হয়
const FANTASY = {
  start: ["Ael", "Bran", "Cael", "Dra", "Eld", "Fen", "Gal", "Hal", "Ith", "Kael", "Lor", "Myr", "Nyx", "Or", "Ryn", "Syl", "Thal", "Vael", "Zar"],
  middle: ["a", "e", "i", "o", "ae", "ia", "or", "en", "an", ""],
  maleEnd: ["dor", "ric", "thas", "gorn", "mir", "vian", "dris", "nar"],
  femaleEnd: ["wen", "riel", "lyn", "ssa", "thea", "via", "na", "ra"],
  titles: ["the Brave", "of the Mist", "Stormborn", "the Wise", "Shadowstep", "of the Silver Leaf", "Flameheart", "the Wanderer"],
};

// ===== দরকারি HTML উপাদান =====
const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const stage = $("stage");
const nameDisplay = $("nameDisplay");
const generateBtn = $("generateBtn");
const copyBtn = $("copyBtn");
const favBtn = $("favBtn");
const list = $("list");
const clearFavBtn = $("clearFavBtn");
const toast = $("toast");

// ===== অবস্থা (state) =====
GENRES.talk = TALK_KINDS; // কথার ধরনও জনরার মতোই বাছা যায়
let mode = "talk"; // talk | live | voice | pick | record | phone | pc
let choice = localStorage.getItem("choice") || "all"; // "বেছে দাও"-এ কী চাই: names | series | music | all (তিনটাই)
let focus = "names"; // তিনটাই চাইলে পাশের কাচে কোনটার বাছাই দেখাচ্ছে
const picks = () => (choice === "all" ? ["names", "series", "music"] : [choice]);
const view = () => (mode !== "pick" ? mode : choice === "all" ? focus : choice);
const side = () => mode === "phone" && document.body.dataset.side; // ফোনের পাশে কী খোলা: voice (লেখা) | apps
const writing = () => mode === "voice" || side() === "voice"; // বাংলিশের অংশটা পর্দায় আছে
let talkLang = localStorage.getItem("talkLang") || "bangla";
let language = "bangla";
let gender = "any";
let musicKind = "songs"; // songs | bands
const genres = { talk: "opener", series: "all", music: "all" }; // কথায় ধরন, সিরিজ/মিউজিকে জনরা (all = সব)
let origin = "all"; // all | bangla | english
let script = localStorage.getItem("script") || "bn"; // সিরিজ/মিউজিকের নাম কোন অক্ষরে
let uiLang = localStorage.getItem("uiLang") || "bn"; // বোতাম আর লেখার ভাষা
let current = []; // মঞ্চে যা আছে (একটা বা তিনটা)। নাম: { name, meaning }, সিরিজ/মিউজিক: { kind, genre, name, bn, artist, artistBn }
let history = [];
let listTab = "recent"; // recent | saved
let favorites = JSON.parse(localStorage.getItem("favNames") || "[]");

// ===== ছোট সাহায্যকারী ফাংশন =====
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const tr = (bn, en) => (uiLang === "bn" ? bn : en); // দুই ভাষা থেকে একটা

function chooseGender() {
  return gender === "any" ? pick(["male", "female"]) : gender;
}

// জিনিসটা কোন দলের: talk | names | series | music
const groupOf = (item) => (!item.kind ? "names" : GENRES[item.kind] ? item.kind : "music");
const onStage = (group) => current.find((item) => groupOf(item) === group);
const make = (group) => (group === "names" ? makeName() : makeMedia(group));

function makeName() {
  const g = chooseGender();

  if (language === "fantasy") {
    const end = g === "male" ? FANTASY.maleEnd : FANTASY.femaleEnd;
    const first = pick(FANTASY.start) + pick(FANTASY.middle) + pick(end);
    return { name: first, meaning: pick(FANTASY.titles), label: "উপাধি" };
  }

  const [name, meaning] = pick(NAMES[language][g]);
  // একই নাম পরপর দুবার না আসে
  if (onStage("names")?.name === name) return makeName();
  return { name, meaning };
}

// আড্ডার একটা লাইন; শেষ ৫টা কথা আবার আসে না
function makeTalk() {
  const recent = history.slice(0, 5).map((h) => h.name);
  const name = pick(TALK[genres.talk][talkLang].filter((line) => !recent.includes(line)));
  return { kind: "talk", genre: genres.talk, name };
}

// সিরিজ, গান বা ব্যান্ড: বাছা জনরা আর ভাষা থেকে একটা
function makeMedia(group) {
  const kind = group === "series" ? "series" : musicKind, genre = genres[group];
  const data = { series: SERIES, bands: BANDS, songs: SONGS }[kind];
  const pool = [];
  for (const g of genre === "all" ? Object.keys(data) : [genre]) {
    for (const o of origin === "all" ? ["bangla", "english"] : [origin]) {
      for (const [name, bn, artist, artistBn] of data[g][o]) {
        if (onStage(group)?.name === name) continue; // পরপর একই নাম না
        pool.push({ kind, genre: g, name, bn, artist, artistBn });
      }
    }
  }
  return pick(pool);
}

// নামটা এখন কোন অক্ষরে দেখাবে (মানুষের নামের একটাই রূপ)
const nameOf = (item) => (item.bn && script === "bn" ? item.bn : item.name);

const genreLabel = (item) => GENRES[GENRES[item.kind] ? item.kind : "music"][item.genre];

// নামের নিচের ছোট লাইন
function detailOf(item) {
  if (item.kind) {
    const g = genreLabel(item)[uiLang];
    return item.artist ? (script === "bn" ? item.artistBn : item.artist) + " · " + g : g;
  }
  return (item.label ? tr("উপাধি", "Title") : tr("অর্থ", "Meaning")) + ": " + item.meaning;
}

// items: মঞ্চে যা দেখাবে; fresh: এর মধ্যে যেগুলো নতুন (শুধু সেগুলো নড়ে)
function showItems(items, fresh = []) {
  const many = items.length > 1;
  stage.classList.toggle("many", many);
  nameDisplay.replaceChildren(...items.map((item) => {
    const main = document.createElement("div");
    main.className = "name-main";
    main.textContent = nameOf(item);
    main.lang = /[\u0980-\u09ff]/.test(main.textContent) ? "bn" : "en";
    const talk = item.kind === "talk";
    main.classList.toggle("line", talk); // পুরো বাক্য, তাই নামের চেয়ে ছোট অক্ষর
    main.classList.toggle("long", main.textContent.length > (talk ? 60 : 15)); // লম্বা হলে আরেকটু ছোট
    const box = document.createElement(many ? "button" : "div"); // লেখায় চাপলে শুধু ওটা বদলায়
    box.classList.toggle("pop", fresh.includes(item));
    box.append(main);
    if (!talk) {
      const detail = document.createElement("div");
      detail.className = "name-meaning";
      detail.textContent = detailOf(item);
      box.append(detail);
    }
    if (!many) return box;
    box.type = "button";
    box.title = tr("শুধু এটা বদলান", "Change only this one");
    box.onclick = () => generate([groupOf(item)]);
    const row = document.createElement("div"), copy = iconButton(copyBtn, tr("কপি", "Copy")), fav = iconButton(favBtn, tr("সেভ", "Save"));
    row.className = "row";
    row.style.setProperty("--h", item.kind ? genreLabel(item).h : HUES.names);
    copy.onclick = () => copyItem(item);
    fav.onclick = () => toggleFav(item);
    fav.classList.add("fav");
    row.append(box, copy, fav);
    return row;
  }));
}
// নিচের বড় বোতামের আইকন নিয়ে ছোট গোল বোতাম
function iconButton(from, name) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "round";
  btn.ariaLabel = btn.title = name;
  btn.append(from.querySelector("svg").cloneNode(true));
  return btn;
}

// পেজের রং: মঞ্চে যা আছে তার জনরার রং, না থাকলে জেনারেটরের নিজের রং
const HUES = { names: 200, series: 235, music: 340, voice: 200, record: 25, phone: 145, pc: 165 };
function paint(item = onStage(view())) {
  root.style.setProperty("--h", item?.kind ? genreLabel(item).h : HUES[view()]);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 1800);
}

// ===== নাম বানানো (একটু ঘুরিয়ে দেখানোর অ্যানিমেশনসহ) =====
let timer = 0;
let turns = 0;
const turning = new Set(); // এখন যেগুলো ঘুরছে
function generate(groups = picks()) {
  if (mode === "talk") return finish([makeTalk()]); // কথার মাঝে অপেক্ষা নেই, সাথে সাথে আসে
  groups.forEach((g) => turning.add(g));
  if (timer) return;
  if (!turning.size) return finish(picks().map(onStage)); // তিনটা থেকে একটায় এলে ঘোরার কিছু নেই
  stage.classList.add("shuffling");
  nameDisplay.setAttribute("aria-busy", "true");
  stage.style.setProperty("--turn", ++turns * 360 + "deg"); // রেকর্ড এক পাক ঘোরে

  let ticks = matchMedia("(prefers-reduced-motion: reduce)").matches ? 8 : 0;
  timer = setInterval(() => {
    const items = picks().map((g) => (!turning.has(g) && onStage(g)) || make(g));
    if (++ticks < 8) return showItems(items);
    stopTurning();
    finish(items);
  }, 60);
}
function stopTurning() {
  clearInterval(timer);
  timer = 0;
  turning.clear();
  stage.classList.remove("shuffling");
  nameDisplay.removeAttribute("aria-busy");
}

function finish(items) {
  const fresh = items.filter((item) => !current.includes(item));
  current = items;
  history = [...fresh, ...history].slice(0, 20); // শুধু শেষ ২০টা রাখি
  showItems(current, fresh);
  paint();
  renderList();
  updateButtons();
}

// ===== তালিকা আপডেট =====
function renderList() {
  const saved = listTab === "saved";
  const items = saved ? favorites : history;
  list.innerHTML = "";
  if (items.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = tr("এখনো কিছু নেই", "Nothing yet");
    list.append(li);
  }
  items.forEach((item, index) => {
    const li = document.createElement("li");
    const again = document.createElement("button"); // চাপলে কথাটা আবার মঞ্চে আসে
    again.className = "again";
    again.type = "button";
    again.textContent = nameOf(item);
    again.onclick = () => {
      if (timer) return;
      const old = mode === "pick" && onStage(groupOf(item)); // তিনটার মধ্যে নিজের জায়গায় বসে
      current = old ? current.map((c) => (c === old ? item : c)) : [item];
      showItems(current, [item]);
      paint(item);
      updateButtons();
    };
    li.append(again);
    if (item.kind) {
      const small = document.createElement("small");
      small.textContent = detailOf(item);
      li.append(small);
    }
    if (saved) {
      const btn = document.createElement("button");
      btn.className = "remove-fav";
      btn.type = "button";
      btn.textContent = "✕";
      btn.ariaLabel = btn.title = tr("সরিয়ে ফেলুন", "Remove");
      btn.onclick = () => {
        favorites.splice(index, 1);
        saveFavorites();
      };
      li.append(btn);
    }
    list.append(li);
  });
  clearFavBtn.hidden = !saved || favorites.length === 0;
}

function saveFavorites() {
  localStorage.setItem("favNames", JSON.stringify(favorites));
  renderList();
  updateButtons();
}

// kind-ও মেলাই, কারণ একই নামের গান আর সিরিজ থাকতে পারে
const isSame = (a, b) => a.name === b.name && a.kind === b.kind;

function isFavorite(item) {
  return Boolean(item) && favorites.some((f) => isSame(f, item));
}

function updateButtons() {
  copyBtn.hidden = favBtn.hidden = current.length > 1; // তিনটা থাকলে প্রতিটার পাশে নিজের বোতাম
  copyBtn.disabled = favBtn.disabled = !current.length;
  favBtn.ariaPressed = isFavorite(current[0]);
  nameDisplay.querySelectorAll(".fav").forEach((btn, i) => (btn.ariaPressed = isFavorite(current[i])));
}

// ===== ধরন/জনরার বাটন (GENRES থেকে বানানো), প্রতিটা নিজের রঙে =====
function renderGenres() {
  const talk = mode === "talk";
  const kinds = talk ? GENRES.talk : { all: { bn: "সব", en: "All", h: 85 }, ...GENRES[view()] };
  $("genreChips").replaceChildren(...Object.entries(kinds).map(([key, label], i) => {
    const btn = document.createElement("button");
    btn.className = "chip orb";
    btn.type = "button";
    btn.dataset.value = key;
    btn.ariaPressed = key === genres[view()];
    btn.style.setProperty("--h", label.h);
    const bead = document.createElement("i");
    if (talk) bead.textContent = (i + 1).toLocaleString(uiLang); // কীবোর্ডের এই সংখ্যা চাপলেও আসে
    const text = document.createElement("span");
    text.textContent = label[uiLang];
    btn.append(bead, text);
    return btn;
  }));
}

// ===== সব লেখা নতুন করে বসানো (জেনারেটর, ভাষা বা অক্ষর বদলালে) =====
function render() {
  root.lang = uiLang;
  document.body.dataset.mode = mode;
  document.body.dataset.view = view();
  document.querySelectorAll("[data-en]").forEach((el) => {
    el.dataset.bn ??= el.textContent; // HTML-এর বাংলা লেখাটা মনে রাখি
    el.textContent = el.dataset[uiLang];
  });
  document.querySelectorAll("[data-for]").forEach((el) => {
    el.hidden = !el.dataset.for.split(" ").some((name) => [mode, view(), side()].includes(name));
  });
  if (GENRES[view()]) renderGenres();
  const all = mode === "pick" && choice === "all";
  $("focusTabs").hidden = !all;
  $("scriptChips").hidden = mode !== "pick" || choice === "names"; // মানুষের নামের একটাই রূপ
  const letters = [tr("বাংলা অক্ষরে", "Bangla letters"), tr("ইংরেজি অক্ষরে", "English letters")];
  [...$("scriptChips").children].forEach((c, i) => (c.ariaLabel = c.title = letters[i]));

  generateBtn.textContent = mode === "talk" ? tr("আরেকটা", "Another")
    : all ? tr("তিনটাই নতুন", "Three new ones")
    : choice === "names" ? tr("নাম বানাও", "Make a name")
    : choice === "series" ? tr("সিরিজ দাও", "Pick a series")
    : musicKind === "songs" ? tr("গান দাও", "Pick a song") : tr("ব্যান্ড দাও", "Pick a band");
  generateBtn.title = tr("কীবোর্ডে Space চাপলেও হয়", "Space key works too");
  $("uiLangBtn").textContent = tr("English", "বাংলা");
  $("themeBtn").ariaLabel = $("themeBtn").title = tr("হালকা / গাঢ় রং", "Light / dark");

  showItems(current);
  renderList();
  updateButtons();
}

// ===== বাটনের কাজ =====
function setupChips(containerId, onChange) {
  const container = $(containerId);
  container.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    container.querySelectorAll(".chip").forEach((c) => (c.ariaPressed = c === chip));
    onChange(chip.dataset.value);
  });
}

// বাছাই বদলালেই নতুনটা আসে, আলাদা করে বোতাম চাপতে হয় না
const again = () => generate([view()]);
setupChips("languageChips", (value) => {
  language = value;
  again();
});
setupChips("genderChips", (value) => {
  gender = value;
  again();
});
setupChips("originChips", (value) => {
  origin = value;
  again();
});
setupChips("genreChips", (value) => {
  genres[view()] = value;
  again();
});
setupChips("talkLangChips", (value) => {
  talkLang = value;
  localStorage.setItem("talkLang", talkLang);
  generate();
});
setupChips("listChips", (value) => {
  listTab = value;
  renderList();
});
setupChips("modeChips", (value) => {
  if (value === mode) return;
  mode = value;
  genres.talk = "opener";
  current = [];
  stopTurning();
  paint();
  render();
  if (mode === "talk" || mode === "pick") generate();
});
setupChips("choiceChips", (value) => {
  if (value === choice) return generate();
  choice = value;
  localStorage.setItem("choice", choice);
  stopTurning();
  generate(picks().filter((g) => !onStage(g))); // আগে থেকে যেটা আছে সেটা থাকে
  render();
});
setupChips("focusChips", (value) => {
  focus = value;
  paint();
  render();
});
setupChips("kindChips", (value) => {
  musicKind = value;
  render();
  again();
});
setupChips("scriptChips", (value) => {
  script = value;
  localStorage.setItem("script", script);
  render();
});

$("uiLangBtn").addEventListener("click", () => {
  uiLang = tr("en", "bn");
  localStorage.setItem("uiLang", uiLang);
  render();
});

$("themeBtn").addEventListener("click", () => {
  const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
  localStorage.setItem("theme", root.dataset.theme);
});

generateBtn.addEventListener("click", () => generate());
// লেখাটার ওপর চাপলেও পরেরটা আসে (লেখা সিলেক্ট করতে থাকলে না)
nameDisplay.addEventListener("click", () => {
  if (current.length === 1 && !getSelection().toString()) generate();
});

async function copyItem(item) {
  const text = nameOf(item);
  try {
    await navigator.clipboard.writeText(text);
    showToast(tr("কপি হয়েছে: ", "Copied: ") + text);
  } catch {
    showToast(tr("কপি করা গেল না", "Could not copy"));
  }
}
copyBtn.addEventListener("click", () => copyItem(current[0]));

function toggleFav(item) {
  if (isFavorite(item)) {
    favorites = favorites.filter((f) => !isSame(f, item));
    showToast(tr("সেভ থেকে সরানো হলো", "Removed from saved"));
  } else {
    favorites.unshift(item);
    showToast(tr("সেভ হয়েছে", "Saved"));
  }
  saveFavorites();
}
favBtn.addEventListener("click", () => toggleFav(current[0]));

clearFavBtn.addEventListener("click", () => {
  if (favorites.length && confirm(tr("সেভ করা সব নাম মুছে ফেলবেন?", "Clear all saved names?"))) {
    favorites = [];
    saveFavorites();
  }
});

// মাউসে চাপার পর বাটন থেকে focus সরাই, যাতে এরপর Space চাপলে নতুন নামই আসে
document.addEventListener("click", (e) => {
  if (e.detail && !document.activeElement.matches("textarea, input:not([type=range], [type=checkbox])")) document.activeElement.blur();
});

// Space চাপলে নতুন নাম (Tab দিয়ে কোনো বাটনে থাকলে Space ওই বাটনই চাপবে)
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === "Space" && (mode === "talk" || mode === "pick") && !e.target.closest("button")) {
    e.preventDefault();
    generate();
  }
  // কথা: ১-৯ আর ০ (দশ নম্বর) চাপলে ঐ ধরনের লাইন (বাংলা কিবোর্ডেও চলে, তাই e.code)
  const number = e.code.match(/^(?:Digit|Numpad)([0-9])$/)?.[1].replace(/^0$/, "10");
  if (number && mode === "talk") $("genreChips").children[number - 1]?.click();
  if (number && mode === "pick") $("choiceChips").children[number - 1]?.click(); // ১-৪: নাম, সিরিজ, মিউজিক, তিনটাই
});

// ===== শুরু =====
$("scriptChips").querySelectorAll(".chip").forEach((c) => (c.ariaPressed = c.dataset.value === script));
$("choiceChips").querySelectorAll(".chip").forEach((c) => (c.ariaPressed = c.dataset.value === choice));
$("talkLangChips").querySelectorAll(".chip").forEach((c) => (c.ariaPressed = c.dataset.value === talkLang));
render();
generate();
