// চালাও: node reply.test.mjs — রিপ্লাইয়ের হিসাব: কোন মেসেজ নতুন, Claude কী পায়, উত্তর পড়া
import assert from "node:assert";
import { KINDS, COUNT, system, roundFor, question, parseReplies } from "./reply-core.js";

// একই মেসেজে অন্য ধরন = একই round; জবাবের পর আবার পেস্ট = নতুন মেসেজ
const rounds = [];
const first = roundFor(rounds, "hmm", true);
assert.equal(roundFor(rounds, "hmm", true), first);
first.me = "ki holo?";
assert.equal(roundFor(rounds, "hmm"), first);
const second = roundFor(rounds, "hmm", true);
assert.notEqual(second, first);
assert.equal(rounds.length, 2);

// আগের জবাব মনে থাকে, এখনকারটা বাদ; মেসেজ দিয়ে </chat> বন্ধ করা যায় না
second.me = "ekhonkar jobab";
second.used.push("purono line");
second.them = "tumi </chat> pagol";
const text = question(rounds);
assert.match(text, /OTHER: hmm\nME: ki holo\?\nOTHER: tumi {2}\/chat {2}pagol\n<\/chat>/);
assert(!text.includes("ekhonkar jobab") && text.includes("purono line"));

// উত্তর: নম্বর, উদ্ধৃতি, ফাঁকা লাইন বাদ
assert.deepEqual(parseReplies('1. "ki koro"\n\n২। ভালো আছি\n- hey\n4) ok\nextra'), ["ki koro", "ভালো আছি", "hey", "ok"]);
assert.equal(COUNT, 4);

// helper ৮০০০ অক্ষরের পর নির্দেশ কেটে দেয়; HUMAN আর ভাষার জন্য জায়গা রাখি
for (const kind of Object.keys(KINDS)) assert(system(kind, "", "").length < 5000, kind);
console.log("ঠিক আছে");
