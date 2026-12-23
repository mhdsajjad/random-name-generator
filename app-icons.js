"use strict";
// ফোনের নিজের অ্যাপগুলোর (ফোন, ক্যামেরা, সেটিংস…) iPhone ধাঁচের আইকন, নিজেরা আঁকা। বাকি অ্যাপের আইকন ফোন থেকেই আসে।
const fade = (top, bottom) => `<linearGradient id="g" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient><path fill="url(#g)" d="M0 0h60v60H0z"/>`;
const turn = (count, draw) => Array.from({ length: count }, (_, i) => `<g transform="rotate(${(i * 360) / count} 30 30)">${draw(i)}</g>`).join("");
const today = new Date();

const phone = fade("#67f07b", "#0bbd2b") + `<path fill="#fff" d="M20.5 12.5c-1.6-1.3-3.5-1-4.9.4l-2 2.1c-1.9 2-2.1 4.9-.9 8.2 1.7 4.7 5 9.7 9.3 14s9.3 7.6 14 9.3c3.3 1.2 6.2 1 8.2-.9l2.1-2c1.4-1.4 1.7-3.3.4-4.9l-5.3-5.5c-1.3-1.3-3.2-1.5-4.7-.4l-2.7 2c-.9.6-1.9.6-2.8-.1-1.7-1.2-3.4-2.8-4.9-4.4s-2.7-3-3.5-4.3c-.6-.9-.5-1.8.1-2.6l2-2.7c1.1-1.5.9-3.3-.4-4.6z"/>`;
const messages = fade("#67f07b", "#0bbd2b") + `<path fill="#fff" d="M30 12c-11.6 0-20 7.2-20 16.2 0 5.4 3 10.1 7.8 13-.3 2.6-1.6 4.7-3.5 6.3 3.6 0 7.2-1.2 9.8-3.7 1.9.4 3.9.6 5.9.6 11.6 0 20-7.2 20-16.2S41.6 12 30 12z"/>`;
const camera = fade("#e9e9ee", "#c4c4cb") + `<path fill="#2a2a2e" d="M22 17l2-3c.5-.7 1.2-1 2-1h8c.8 0 1.5.3 2 1l2 3h8a4 4 0 0 1 4 4v21a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V21a4 4 0 0 1 4-4z"/><circle cx="30" cy="31" r="10" fill="none" stroke="#e4e4ea" stroke-width="2.5"/><circle cx="30" cy="31" r="6.5" fill="#4b4b52"/><circle cx="44.5" cy="23" r="1.8" fill="#ffd60a"/>`;
const PETALS = ["#ff9f0a", "#ffd60a", "#a4d65e", "#30c48d", "#4fb3e8", "#5e7ce2", "#b36ad4", "#ff5a4f"];
const gallery = `<path fill="#fff" d="M0 0h60v60H0z"/><g style="isolation:isolate">${turn(8, (i) => `<rect x="22.5" y="7" width="15" height="22" rx="7.5" fill="${PETALS[i]}" opacity=".88" style="mix-blend-mode:multiply"/>`)}</g>`;
const settings = fade("#b9bac1", "#75767d") + `<g fill="none" stroke="#33343a"><circle cx="30" cy="30" r="19.5" stroke-width="4" stroke-dasharray="3.063 3.063"/><circle cx="30" cy="30" r="16.5" stroke-width="4"/>${turn(3, () => `<path stroke-width="3.5" d="M30 27V14"/>`)}<circle cx="30" cy="30" r="4.5" stroke-width="3"/></g>`;
const clock = `<path d="M0 0h60v60H0z"/><circle cx="30" cy="30" r="24" fill="#fff"/>${turn(12, () => `<path stroke="#1c1c1e" stroke-width="2" d="M30 9v4"/>`)}<g stroke-linecap="round"><path stroke="#1c1c1e" stroke-width="3" d="M30 30l-8-7M30 30l11-10"/><path stroke="#ff9500" stroke-width="1.3" d="M30 35V13"/></g><circle cx="30" cy="30" r="2" fill="#ff9500"/>`;
const calculator = `<path fill="#1c1c1e" d="M0 0h60v60H0z"/>` + [0, 1, 2, 3].flatMap((y) => [0, 1, 2, 3].map((x) => `<circle cx="${13.5 + x * 11}" cy="${13.5 + y * 11}" r="4.6" fill="${x === 3 ? "#ff9f0a" : y ? "#5a5a5f" : "#d4d4d2"}"/>`)).join("");
const contacts = fade("#c9ccd4", "#8d919c") + `<g fill="#fff"><circle cx="30" cy="23" r="9"/><path d="M12 50c0-9 8-14.5 18-14.5S48 41 48 50z"/></g>`;
const recorder = `<path fill="#111" d="M0 0h60v60H0z"/><path stroke="#ff453a" stroke-width="2.6" stroke-linecap="round" d="${[4, 9, 16, 7, 20, 30, 14, 22, 10, 5].map((h, i) => `M${9.5 + i * 4.55} ${30 - h / 2}v${h}`).join("")}"/>`;
const files = `<path fill="#fff" d="M0 0h60v60H0z"/><path fill="#3aa0f5" d="M10 18a3 3 0 0 1 3-3h11c1 0 1.8.4 2.4 1.1L29 19h18a3 3 0 0 1 3 3v6H10z"/><rect x="10" y="23" width="40" height="23" rx="3" fill="#62bbfb"/>`;
const calendar = `<path fill="#fff" d="M0 0h60v60H0z"/><g text-anchor="middle" font-family="system-ui,sans-serif"><text x="30" y="17" font-size="10" font-weight="600" fill="#ff3b30">${today.toLocaleDateString("en", { weekday: "short" }).toUpperCase()}</text><text x="30" y="48" font-size="34" font-weight="300" fill="#1c1c1e">${today.getDate()}</text></g>`;
const weather = fade("#1763d6", "#58b4f8") + `<circle cx="39" cy="23" r="10.5" fill="#ffd426"/><path fill="#fff" fill-opacity=".9" d="M19 47a9.5 9.5 0 0 1-.7-19 12.5 12.5 0 0 1 23.5 3A8 8 0 0 1 42 47z"/>`;

// প্যাকেজের নামের শেষ অংশ দিয়ে চিনি, তাই যেকোনো কোম্পানির ফোনে চলে
const ICONS = new Map(Object.entries({
  dialer: phone, messaging: messages, mms: messages, camera, camera2: camera, gallery, gallery3d: gallery, settings, deskclock: clock, clock,
  calculator, contacts, soundrecorder: recorder, files, documentsui: files, calendar, weather,
}));

/** চেনা অ্যাপ হলে আইকনের ঠিকানা (data:), না হলে undefined */
export function appleIcon(id) {
  const art = ICONS.get(id.split(".").pop());
  return art && "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">${art}</svg>`);
}
