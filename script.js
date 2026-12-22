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
const historyList = $("historyList");
const favList = $("favList");
const clearFavBtn = $("clearFavBtn");
const toast = $("toast");

// ===== অবস্থা (state) =====
let mode = "names"; // names | series | music
let language = "bangla";
let gender = "any";
let musicKind = "songs"; // songs | bands
let genre = "all";
let origin = "all"; // all | bangla | english
let script = localStorage.getItem("script") || "bn"; // সিরিজ/মিউজিকের নাম কোন অক্ষরে
let uiLang = localStorage.getItem("uiLang") || "bn"; // বোতাম আর লেখার ভাষা
let currentName = null; // নাম: { name, meaning }, সিরিজ/মিউজিক: { kind, genre, name, bn, artist, artistBn }
let history = [];
let favorites = JSON.parse(localStorage.getItem("favNames") || "[]");

// ===== ছোট সাহায্যকারী ফাংশন =====
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const tr = (bn, en) => (uiLang === "bn" ? bn : en); // দুই ভাষা থেকে একটা

function chooseGender() {
  return gender === "any" ? pick(["male", "female"]) : gender;
}

function makeName() {
  if (mode !== "names") return makeMedia();
  const g = chooseGender();

  if (language === "fantasy") {
    const end = g === "male" ? FANTASY.maleEnd : FANTASY.femaleEnd;
    const first = pick(FANTASY.start) + pick(FANTASY.middle) + pick(end);
    return { name: first, meaning: pick(FANTASY.titles), label: "উপাধি" };
  }

  const [name, meaning] = pick(NAMES[language][g]);
  // একই নাম পরপর দুবার না আসে
  if (currentName && currentName.name === name) return makeName();
  return { name, meaning };
}

// সিরিজ, গান বা ব্যান্ড: বাছা জনরা আর ভাষা থেকে একটা
function makeMedia() {
  const kind = mode === "series" ? "series" : musicKind;
  const data = { series: SERIES, bands: BANDS, songs: SONGS }[kind];
  const pool = [];
  for (const g of genre === "all" ? Object.keys(data) : [genre]) {
    for (const o of origin === "all" ? ["bangla", "english"] : [origin]) {
      for (const [name, bn, artist, artistBn] of data[g][o]) {
        if (currentName && currentName.name === name) continue; // পরপর একই নাম না
        pool.push({ kind, genre: g, name, bn, artist, artistBn });
      }
    }
  }
  return pick(pool);
}

// নামটা এখন কোন অক্ষরে দেখাবে (মানুষের নামের একটাই রূপ)
const nameOf = (item) => (item.bn && script === "bn" ? item.bn : item.name);

const genreLabel = (item) => GENRES[item.kind === "series" ? "series" : "music"][item.genre];

// নামের নিচের ছোট লাইন
function detailOf(item) {
  if (item.kind) {
    const g = genreLabel(item)[uiLang];
    return item.artist ? (script === "bn" ? item.artistBn : item.artist) + " · " + g : g;
  }
  return (item.label ? tr("উপাধি", "Title") : tr("অর্থ", "Meaning")) + ": " + item.meaning;
}

function showName(item, animate = true) {
  nameDisplay.innerHTML = "";
  if (!item) {
    const p = document.createElement("p");
    p.className = "placeholder";
    p.textContent = mode === "names" ? tr("একটা নাম দরকার?", "Need a name?")
      : mode === "series" ? tr("আজ কী দেখবেন?", "What to watch today?")
      : tr("আজ কী শুনবেন?", "What to play today?");
    nameDisplay.append(p);
    return;
  }
  const main = document.createElement("div");
  main.className = "name-main" + (animate ? " pop" : "");
  main.textContent = nameOf(item);
  main.lang = /[\u0980-\u09ff]/.test(main.textContent) ? "bn" : "en";
  main.classList.toggle("long", main.textContent.length > 15); // লম্বা নাম একটু ছোট অক্ষরে
  const detail = document.createElement("div");
  detail.className = "name-meaning";
  detail.textContent = detailOf(item);
  nameDisplay.append(main, detail);
}

// পেজের রং: জনরার রং, না থাকলে জেনারেটরের নিজের রং
function paint(item) {
  const h = item?.kind ? genreLabel(item).h
    : genre !== "all" ? GENRES[mode][genre].h
    : { names: 200, series: 235, music: 340, volume: 165 }[mode];
  root.style.setProperty("--h", h);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 1800);
}

// ===== নাম বানানো (একটু ঘুরিয়ে দেখানোর অ্যানিমেশনসহ) =====
let shuffling = false;
let turns = 0;
function generate() {
  if (shuffling) return;
  shuffling = true;
  stage.classList.add("shuffling");
  nameDisplay.setAttribute("aria-busy", "true");
  stage.style.setProperty("--turn", ++turns * 360 + "deg"); // রেকর্ড এক পাক ঘোরে

  let ticks = matchMedia("(prefers-reduced-motion: reduce)").matches ? 8 : 0;
  const timer = setInterval(() => {
    ticks++;
    if (mode === "volume") ticks = 99; // মাঝপথে ভলিউম ট্যাবে গেলে নাম বানানো বাদ
    if (ticks < 8) return showName(makeName(), false);
    clearInterval(timer);
    stage.classList.remove("shuffling");
    nameDisplay.removeAttribute("aria-busy");
    shuffling = false;
    if (mode === "volume") return;
    currentName = makeName();
    showName(currentName, true);
    paint(currentName);
    addToHistory(currentName);
    updateButtons();
  }, 60);
}

// ===== তালিকা আপডেট =====
function renderList(listEl, items, removable) {
  listEl.innerHTML = "";
  if (items.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = tr("এখনো কিছু নেই", "Nothing yet");
    listEl.append(li);
    return;
  }
  items.forEach((item, index) => {
    const li = document.createElement("li");
    const span = document.createElement("span");
    span.textContent = nameOf(item);
    li.appendChild(span);
    if (item.kind) {
      const small = document.createElement("small");
      small.textContent = detailOf(item);
      li.appendChild(small);
    }
    if (removable) {
      const btn = document.createElement("button");
      btn.className = "remove-fav";
      btn.textContent = "✕";
      btn.ariaLabel = btn.title = tr("সরিয়ে ফেলুন", "Remove");
      btn.onclick = () => {
        favorites.splice(index, 1);
        saveFavorites();
      };
      li.appendChild(btn);
    }
    listEl.appendChild(li);
  });
}

function addToHistory(item) {
  history.unshift(item);
  history = history.slice(0, 10); // শুধু শেষ ১০টা রাখি
  renderList(historyList, history, false);
}

function saveFavorites() {
  localStorage.setItem("favNames", JSON.stringify(favorites));
  renderList(favList, favorites, true);
  updateButtons();
}

// kind-ও মেলাই, কারণ একই নামের গান আর সিরিজ থাকতে পারে
const isSame = (a, b) => a.name === b.name && a.kind === b.kind;

function isFavorite(item) {
  return Boolean(item) && favorites.some((f) => isSame(f, item));
}

function updateButtons() {
  copyBtn.disabled = !currentName;
  favBtn.disabled = !currentName;
  favBtn.ariaPressed = isFavorite(currentName);
  clearFavBtn.hidden = favorites.length === 0;
}

// ===== জনরার বাটন (GENRES থেকে বানানো) =====
function renderGenres() {
  const list = { all: { bn: "সব", en: "All" }, ...GENRES[mode] };
  $("genreChips").replaceChildren(...Object.entries(list).map(([key, label]) => {
    const btn = document.createElement("button");
    btn.className = "chip";
    btn.type = "button";
    btn.dataset.value = key;
    btn.ariaPressed = key === genre;
    btn.textContent = label[uiLang];
    return btn;
  }));
}

// ===== সব লেখা নতুন করে বসানো (জেনারেটর, ভাষা বা অক্ষর বদলালে) =====
function render() {
  root.lang = uiLang;
  document.body.dataset.mode = mode;
  document.querySelectorAll("[data-en]").forEach((el) => {
    el.dataset.bn ??= el.textContent; // HTML-এর বাংলা লেখাটা মনে রাখি
    el.textContent = el.dataset[uiLang];
  });
  document.querySelectorAll("[data-for]").forEach((el) => {
    el.hidden = !el.dataset.for.split(" ").includes(mode);
  });
  if (GENRES[mode]) renderGenres();

  generateBtn.textContent = mode === "names" ? tr("নাম বানাও", "Make a name")
    : mode === "series" ? tr("সিরিজ দাও", "Pick a series")
    : musicKind === "songs" ? tr("গান দাও", "Pick a song") : tr("ব্যান্ড দাও", "Pick a band");
  generateBtn.title = tr("কীবোর্ডে Space চাপলেও হয়", "Space key works too");
  $("uiLangBtn").textContent = tr("English", "বাংলা");
  $("themeBtn").ariaLabel = $("themeBtn").title = tr("হালকা / গাঢ় রং", "Light / dark");

  showName(currentName, false);
  renderList(historyList, history, false);
  renderList(favList, favorites, true);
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

setupChips("languageChips", (value) => (language = value));
setupChips("genderChips", (value) => (gender = value));
setupChips("originChips", (value) => (origin = value));
setupChips("genreChips", (value) => {
  genre = value;
  paint();
});
setupChips("modeChips", (value) => {
  if (value === mode) return;
  mode = value;
  genre = "all";
  currentName = null;
  paint();
  render();
});
setupChips("kindChips", (value) => {
  musicKind = value;
  render();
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

generateBtn.addEventListener("click", generate);

copyBtn.addEventListener("click", async () => {
  const text = nameOf(currentName);
  try {
    await navigator.clipboard.writeText(text);
    showToast(tr("কপি হয়েছে: ", "Copied: ") + text);
  } catch {
    showToast(tr("কপি করা গেল না", "Could not copy"));
  }
});

favBtn.addEventListener("click", () => {
  if (isFavorite(currentName)) {
    favorites = favorites.filter((f) => !isSame(f, currentName));
    showToast(tr("সেভ থেকে সরানো হলো", "Removed from saved"));
  } else {
    favorites.unshift(currentName);
    showToast(tr("সেভ হয়েছে", "Saved"));
  }
  saveFavorites();
});

clearFavBtn.addEventListener("click", () => {
  if (favorites.length && confirm(tr("সেভ করা সব নাম মুছে ফেলবেন?", "Clear all saved names?"))) {
    favorites = [];
    saveFavorites();
  }
});

// মাউসে চাপার পর বাটন থেকে focus সরাই, যাতে এরপর Space চাপলে নতুন নামই আসে
document.addEventListener("click", (e) => {
  if (e.detail) document.activeElement.blur();
});

// Space চাপলে নতুন নাম (Tab দিয়ে কোনো বাটনে থাকলে Space ওই বাটনই চাপবে)
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && mode !== "volume" && !e.target.closest("button")) {
    e.preventDefault();
    generate();
  }
});

// ===== শুরু =====
$("scriptChips").querySelectorAll(".chip").forEach((c) => (c.ariaPressed = c.dataset.value === script));
paint();
render();
