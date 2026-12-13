// Announcement generator shared by the browser (window.SVAnnounce) and the server (require).
// Each announcement is rebuilt from (environment, seed), so the server only speaks text it generated itself.
(function (root) {
  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  // Numbers that differ mainly in high-frequency consonants: thir-TEEN / THIR-ty etc.
  const PAIRS = [[13, 30], [14, 40], [15, 50], [16, 60], [17, 70], [18, 80], [19, 90]];
  function confusable(r) {
    const p = pick(r, PAIRS), i = r() < 0.5 ? 0 : 1, other = pick(r, PAIRS.filter(x => x !== p));
    return { n: p[i], pair: p[1 - i], other: other[i] };
  }
  const ORD = { 13: "13th", 14: "14th", 15: "15th", 16: "16th", 17: "17th", 18: "18th", 19: "19th", 30: "30th" };

  const T = {
    supermarket: [
      r => { const c = confusable(r), p = pick(r, ["olive oil", "coffee beans", "orange juice", "laundry detergent", "cheddar cheese"]);
        return { text: `Attention shoppers. ${cap(p)} is now only ${c.n} lira at aisle six.`, q: `What is the new price of the ${p}?`, options: [`${c.n} lira`, `${c.pair} lira`, `${c.other} lira`] }; },
      r => { const c = confusable(r), k = pick(r, ["frozen foods", "fresh bread", "dairy products", "cleaning products", "fruit and vegetables"]);
        return { text: `Today only, take ${c.n} percent off all ${k}.`, q: `How big is today's discount on ${k}?`, options: [`${c.n}%`, `${c.pair}%`, `${c.other}%`] }; },
      r => { const c = confusable(r);
        return { text: `Dear customers, the store will close in ${c.n} minutes. Please bring your items to the checkout.`, q: "When does the store close?", options: [`In ${c.n} minutes`, `In ${c.pair} minutes`, `In ${c.other} minutes`] }; },
    ],
    cafe: [
      r => { const c = confusable(r), d = pick(r, ["flat white", "hot chocolate", "iced latte", "cappuccino"]), nm = pick(r, ["Sam", "Elif", "Can", "Maya"]);
        return { text: `Order number ${c.n}, ${/^[aeiou]/.test(d) ? "an" : "a"} ${d} for ${nm}, is ready at the counter.`, q: "Which order number was called?", options: [`${c.n}`, `${c.pair}`, `${c.other}`] }; },
      r => { const c = confusable(r);
        return { text: `All cakes are ${c.n} percent off until closing time.`, q: "How much is the discount on cakes?", options: [`${c.n}%`, `${c.pair}%`, `${c.other}%`] }; },
      r => { const c = confusable(r), w = pick(r, ["coffee", "garden", "sunny"]);
        return { text: `The Wi-Fi password is ${w} ${c.n}. That is ${w}, then the number ${c.n}.`, q: "Which number is in the Wi-Fi password?", options: [`${c.n}`, `${c.pair}`, `${c.other}`] }; },
    ],
    classroom: [
      r => { const c = confusable(r), day = pick(r, ["Monday", "Tuesday", "Thursday", "Friday"]);
        return { text: `The midterm exam will be on ${day} at ten o'clock in room ${c.n}.`, q: "Which room is the exam in?", options: [`Room ${c.n}`, `Room ${c.pair}`, `Room ${c.other}`] }; },
      r => { const c = confusable(r);
        return { text: `For next week, please read from page ${c.n} to the end of the chapter.`, q: "From which page should you start reading?", options: [`Page ${c.n}`, `Page ${c.pair}`, `Page ${c.other}`] }; },
      r => { const n = r() < 0.5 ? 13 : 30, o = n === 13 ? 30 : 13, x = pick(r, [14, 16, 18]);
        return { text: `The lab report deadline is the ${ORD[n]} of this month. Late reports will not be accepted.`, q: "When is the lab report deadline?", options: [`The ${ORD[n]}`, `The ${ORD[o]}`, `The ${ORD[x]}`] }; },
    ],
    street: [
      r => { const c = confusable(r), dst = pick(r, ["the city hospital", "the university", "the central station"]);
        return { text: `The number ${c.n} bus to ${dst} will arrive in two minutes.`, q: `Which bus goes to ${dst}?`, options: [`Bus ${c.n}`, `Bus ${c.pair}`, `Bus ${c.other}`] }; },
      r => { const s = pick(r, [["Fifth", "Sixth", "First"], ["Sixth", "Fifth", "Sixteenth"]]);
        return { text: `Road closed ahead because of works. Please use ${s[0]} Street instead.`, q: "Which street should drivers use?", options: [`${s[0]} Street`, `${s[1]} Street`, `${s[2]} Street`] }; },
      r => { const c = confusable(r), dst = pick(r, ["Ankara", "the airport", "the old town"]);
        return { text: `Platform change. The train to ${dst} now leaves from platform ${c.n}.`, q: `Which platform does the train to ${dst} leave from?`, options: [`Platform ${c.n}`, `Platform ${c.pair}`, `Platform ${c.other}`] }; },
    ],
  };
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Returns { text, q, options, a } — options[a] is correct; seed must be an integer.
  function make(environment, seed) {
    const list = T[environment]; if (!list) return null;
    const r = rng(seed);
    const tpl = list[Math.abs(seed) % list.length];
    const item = tpl(r);
    // shuffle options deterministically, track the answer
    const idx = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return { text: item.text, q: item.q, options: idx.map(i => item.options[i]), a: idx.indexOf(0), seed };
  }
  const api = { make, environments: Object.keys(T) };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SVAnnounce = api;
})(typeof window !== "undefined" ? window : globalThis);
