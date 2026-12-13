// SymptomVerse simulator
// Scene conditions (cataract, hemianopia, hearing): choose environment → realistic AI photo (+ detected objects) → task.
// Tremor: no environment, drawing tasks on paper.
(function () {
  const C = window.SVContent, SND = window.SVSound;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const clock = () => { const t0 = performance.now(); return () => (performance.now() - t0) / 1000; };
  const SEV = { mild: 0, moderate: 1, severe: 2 };

  const S = {
    condition: null, environment: null, activity: null,
    severity: "moderate", side: "left", gaze: "follow", simOn: true, word: C.tremorWords[Math.floor(Math.random() * C.tremorWords.length)],
    task: null, scene: null, sceneCache: {}, history: [], gx: 50, gy: 50,
  };
  const NEED = { cataract: 4, hemianopia: 6, hearing: 0 };

  const stage = $("#stage"), view = $("#view"), sceneBox = $("#scene"), layer = $("#tasklayer"), fx = $("#fx");
  const badge = $("#badge"), goalEl = $("#goal"), metaEl = $("#meta"), results = $("#results"), qbox = $("#question"), findList = $("#findList"), actions = $("#taskActions");
  const cond = () => C.conditions[S.condition];

  // ---------------- Selection UI ----------------
  function choiceBtn(icon, title, sub, pressed, onClick) {
    const b = el("button", "choice", `<span class="ci" aria-hidden="true">${icon}</span><span><span class="ct">${title}</span><br><span class="cs">${sub}</span></span>`);
    b.type = "button"; b.setAttribute("aria-pressed", pressed ? "true" : "false"); b.addEventListener("click", onClick); return b;
  }
  function renderAll() {
    const cBox = $("#conditions"); cBox.innerHTML = "";
    Object.entries(C.conditions).forEach(([k, c]) => cBox.append(choiceBtn(c.icon, c.name, `${c.category} · ${c.short}`, S.condition === k, () => {
      S.condition = k; S.activity = Object.keys(c.activities)[0]; renderAll();
    })));
    const usesScene = !S.condition || cond().usesScene;
    $("#envPanel").hidden = !usesScene;
    const eBox = $("#environments"); eBox.innerHTML = "";
    Object.entries(C.environments).forEach(([k, e]) => eBox.append(choiceBtn(e.icon, e.name, e.short, S.environment === k, () => { S.environment = k; renderAll(); })));
    const aBox = $("#activities"); aBox.innerHTML = "";
    if (!S.condition) aBox.innerHTML = `<p class="muted small" style="margin:0">Choose a condition first.</p>`;
    else Object.entries(cond().activities).forEach(([k, a]) => aBox.append(choiceBtn(a.icon, a.name, a.short, S.activity === k, () => { S.activity = k; renderAll(); })));
    renderOptions();
    // step numbers
    document.querySelectorAll("[data-step]").forEach(n => { n.textContent = usesScene ? n.dataset.step : Math.max(1, n.dataset.step - (n.dataset.step > 1 ? 1 : 0)); });
    const ready = S.condition && S.activity && (!usesScene || S.environment);
    const sb = $("#startBtn"); sb.disabled = !ready; sb.textContent = S.condition && !usesScene ? "Start task" : "Generate scene & start";
  }
  function seg(label, key, opts) {
    const row = el("div", "opt-row", `<span>${label}</span>`), s = el("div", "seg");
    opts.forEach(([v, t]) => { const b = el("button", null, t); b.type = "button"; b.setAttribute("aria-pressed", S[key] === v); b.addEventListener("click", () => { S[key] = v; renderOptions(); applyEffects(); }); s.append(b); });
    row.append(s); return row;
  }
  function renderOptions() {
    const box = $("#options"); box.innerHTML = "";
    if (!S.condition) { box.innerHTML = `<p class="muted small" style="margin:0">Options appear after choosing a condition.</p>`; return; }
    const o = cond().options;
    if (o.includes("severity")) box.append(seg("Severity", "severity", [["mild", "Mild"], ["moderate", "Moderate"], ["severe", "Severe"]]));
    if (o.includes("side")) box.append(seg("Affected side", "side", [["left", "Left"], ["right", "Right"]]));
    if (o.includes("gaze")) box.append(seg("Field boundary", "gaze", [["follow", "Follows gaze"], ["fixed", "Fixed (simple)"]]));
    if (S.condition === "tremor" && S.activity === "write") {
      const row = el("div", "opt-row", `<span>Word to write</span>`), inp = el("input");
      inp.type = "text"; inp.maxLength = 14; inp.value = S.word; inp.setAttribute("aria-label", "Word to write");
      inp.addEventListener("input", () => { S.word = inp.value.replace(/[^A-Za-zÀ-ÿĞğİıŞşÇçÖöÜü '\-]/g, "").slice(0, 14) || "Hello"; });
      row.append(inp); box.append(row);
    }
    if (S.condition === "hearing") box.append(el("p", "small muted", "Use headphones at a comfortable, low volume."));
  }

  // ---------------- Scenes: live AI → photo library ----------------
  let libraryP = null;
  function library() {
    if (!libraryP) libraryP = fetch("assets/library/library.json").then(r => r.ok ? r.json() : { scenes: [] }).catch(() => ({ scenes: [] }));
    return libraryP;
  }
  async function liveScene() {
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 90000);
    try {
      const r = await fetch("/api/scene", { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl.signal, body: JSON.stringify({ condition: S.condition, environment: S.environment }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.image) throw new Error(d.error || "HTTP " + r.status);
      return { kind: /^mock/.test(d.model || "") ? "mock" : "ai", src: d.image, objects: d.objects || [], model: d.model };
    } finally { clearTimeout(timer); }
  }
  async function getScene(force) {
    const key = `${S.condition === "hearing" ? "h" : "v"}|${S.environment}`, need = NEED[S.condition];
    if (!force && S.sceneCache[key]) return S.sceneCache[key];
    let reason = "";
    try {
      const sc = await liveScene();
      if (sc.objects.length >= need) { S.sceneCache[key] = sc; return sc; }
      reason = `the AI photo had too few recognisable objects (${sc.objects.length})`;
    } catch (e) { reason = e.message; }
    console.info("[SymptomVerse] live scene unavailable:", reason);
    const lib = (await library()).scenes.filter(s => s.environment === S.environment && (s.objects || []).length >= need);
    if (lib.length) { const s = lib[Math.floor(Math.random() * lib.length)]; return { kind: s.demo ? "mock" : "library", src: s.image, objects: s.objects, model: s.model || "Gemini (saved)" }; }
    return null;
  }
  function showScene(sc) {
    return new Promise(res => {
      sceneBox.innerHTML = ""; S.scene = sc;
      const img = new Image(); img.alt = `Photo of a ${C.environments[S.environment].name.toLowerCase()}`; img.draggable = false;
      img.onload = () => { stage.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`; res(); };
      img.onerror = () => res();
      img.src = sc.src; sceneBox.append(img);
      badge.hidden = false;
      badge.textContent = { ai: "AI-generated photo", library: "AI photo from library", mock: "Test mode · mock scene" }[sc.kind];
      badge.className = "badge ai";
      $("#aiNote").textContent = {
        ai: `Photo generated by ${sc.model} from your selections; objects located by a Gemini vision model.`,
        library: "The live AI service is not available right now, so a saved AI photo from the SymptomVerse library is shown.",
        mock: "Test mode: a placeholder scene is used instead of the real AI.",
      }[sc.kind];
    });
  }
  function noScene() {
    sceneBox.innerHTML = ""; badge.hidden = true; stage.style.aspectRatio = "";
    layer.innerHTML = `<div class="placeholder"><div><div style="font-size:2.2rem">📷</div><strong>No scene available right now</strong><br><span class="small">The AI service is not configured and the photo library is empty. Please try again later.</span></div></div>`;
    setGoal("Scene not available", "");
  }

  // ---------------- Effects ----------------
  function applyEffects() {
    view.style.filter = ""; fx.style.background = ""; fx.innerHTML = "";
    stage.querySelectorAll(".gaze-dot").forEach(n => n.remove());
    SND.set({ on: S.simOn, severity: S.severity });
    if (!S.task || !S.simOn) return;
    const W = stage.clientWidth, s = SEV[S.severity];
    if (S.condition === "cataract") {
      const blur = [0.0022, 0.0042, 0.0068][s] * W;
      view.style.filter = `blur(${blur.toFixed(2)}px) contrast(${[.8, .64, .5][s]}) saturate(${[.85, .68, .52][s]}) sepia(${[.18, .32, .48][s]}) brightness(${[1.04, 1.09, 1.14][s]})`;
      const a = [.25, .45, .65][s], g = el("div", "glare");
      g.style.background = `radial-gradient(circle at 50% -5%, rgba(255,251,235,${a}) 0, rgba(255,251,235,0) 42%), radial-gradient(circle at 12% 10%, rgba(255,251,235,${a * .8}) 0, rgba(255,251,235,0) 25%), radial-gradient(circle at 88% 12%, rgba(255,251,235,${a * .8}) 0, rgba(255,251,235,0) 25%), rgba(255,250,235,${[.06, .12, .2][s]})`;
      fx.append(g);
    }
    if (S.condition === "hearing") { const b = el("span", "badge", `🎧 Hearing filter: ${S.severity}`); b.style.left = "auto"; b.style.right = "10px"; fx.append(b); }
    if (S.condition === "hemianopia") { stage.append(el("div", "gaze-dot")); updateGaze(S.gaze === "fixed" ? 50 : S.gx, S.gaze === "fixed" ? 50 : S.gy); }
  }
  function updateGaze(gx, gy) {
    const M = "rgba(34,37,45,.995)";
    fx.style.background = S.side === "left"
      ? `linear-gradient(to right, ${M} 0%, ${M} ${gx - 1.2}%, rgba(34,37,45,0) ${gx + 1.2}%)`
      : `linear-gradient(to left, ${M} 0%, ${M} ${100 - gx - 1.2}%, rgba(34,37,45,0) ${100 - gx + 1.2}%)`;
    const dot = stage.querySelector(".gaze-dot"); if (dot) { dot.style.left = gx + "%"; dot.style.top = gy + "%"; }
  }
  function trackGaze(e) {
    if (S.condition !== "hemianopia" || !S.task || !S.simOn || S.gaze === "fixed") return;
    const r = stage.getBoundingClientRect(); S.gx = ((e.clientX - r.left) / r.width) * 100; S.gy = ((e.clientY - r.top) / r.height) * 100; updateGaze(S.gx, S.gy);
  }
  stage.addEventListener("pointermove", trackGaze); stage.addEventListener("pointerdown", trackGaze);
  function setNarrow() { stage.classList.toggle("narrow", stage.parentElement.clientWidth < 640); }
  setNarrow();
  window.addEventListener("resize", () => { setNarrow(); applyEffects(); S.task && S.task.resize && S.task.resize(); });
  function setGoal(t, m) { goalEl.textContent = t; metaEl.textContent = m || ""; const chip = stage.querySelector(".goal-chip"); if (chip) chip.textContent = t; }

  // ---------------- Find tasks (real objects in the photo) ----------------
  function stageXY(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }
  function hit(o, p, m = 0.015) { return p.x >= o.x - m && p.x <= o.x + o.w + m && p.y >= o.y - m && p.y <= o.y + o.h + m; }
  function boxEl(o, cls, label) { const b = el("div", "obj-box " + cls, label ? `<span>${esc(label)}</span>` : ""); Object.assign(b.style, { left: o.x * 100 + "%", top: o.y * 100 + "%", width: o.w * 100 + "%", height: o.h * 100 + "%" }); return b; }
  function dotEl(p, cls) { const d = el("div", "click-dot " + cls); d.style.left = p.x * 100 + "%"; d.style.top = p.y * 100 + "%"; return d; }
  function goalChip() { const c = el("div", "goal-chip"); stage.append(c); return c; }

  function pickTargets(objects, n, balance) {
    const ok = objects.filter(o => o.w * o.h <= 0.2);
    let pool = shuffle(ok.length >= n ? ok : objects);
    if (!balance) return pool.slice(0, n);
    const L = pool.filter(o => o.x + o.w / 2 < 0.5), R = pool.filter(o => o.x + o.w / 2 >= 0.5), out = [];
    while (out.length < n && (L.length || R.length)) { if (L.length) out.push(L.shift()); if (out.length < n && R.length) out.push(R.shift()); }
    return out;
  }

  // Cataract: find objects one by one
  function taskFindOne() {
    const targets = pickTargets(S.scene.objects, 4, false), t = clock(); let i = 0, wrong = 0, rt = clock();
    const log = [], wrongClicks = [];
    goalChip();
    const next = () => setGoal(`Find and click: the ${targets[i].label}  (${i + 1}/${targets.length})`, `Wrong clicks: ${wrong}`);
    next();
    const onDown = e => {
      if (e.button > 0) return;
      const p = stageXY(e), tg = targets[i];
      if (hit(tg, p)) {
        log.push({ ...tg, status: "found", time: rt() }); layer.append(boxEl(tg, "found", tg.label));
        i++; rt = clock(); if (i >= targets.length) return done(); next();
      } else { wrong++; wrongClicks.push(p); const d = dotEl(p, "wrong"); layer.append(d); setTimeout(() => d.remove(), 900); metaEl.textContent = `Wrong clicks: ${wrong}`; }
    };
    layer.addEventListener("pointerdown", onDown);
    actions.innerHTML = ""; const skip = el("button", "btn btn-soft btn-sm", "I can't find it"); skip.type = "button";
    skip.onclick = () => { log.push({ ...targets[i], status: "missed", time: rt() }); i++; rt = clock(); if (i >= targets.length) done(); else next(); };
    actions.append(skip);
    function done() {
      layer.removeEventListener("pointerdown", onDown);
      const found = log.filter(l => l.status === "found"), total = t();
      finish([[`${found.length}/${targets.length}`, "Objects found"], [total.toFixed(1) + " s", "Total time"], [found.length ? (found.reduce((a, b) => a + b.time, 0) / found.length).toFixed(1) + " s" : "—", "Average time per object"], [wrong, "Wrong clicks"]],
        { found: found.length, time: +total.toFixed(1), wrong }, reveal(log, wrongClicks));
    }
    return { destroy() { layer.removeEventListener("pointerdown", onDown); } };
  }

  // Hemianopia: find all listed objects, any order
  function taskFindAll() {
    const targets = pickTargets(S.scene.objects, 6, true), t = clock(); let last = 0, wrong = 0;
    const status = targets.map(() => null), wrongClicks = [], L = [], R = [];
    findList.hidden = false;
    findList.innerHTML = targets.map((o, k) => `<span data-k="${k}">${esc(o.label)}</span>`).join("");
    goalChip();
    setGoal(`Find all ${targets.length} objects in the list`, `Found 0 of ${targets.length}`);
    const onDown = e => {
      if (e.button > 0) return;
      const p = stageXY(e);
      const k = targets.map((o, k) => [o, k]).filter(([o, k]) => !status[k] && hit(o, p)).sort((a, b) => a[0].w * a[0].h - b[0].w * b[0].h)[0]?.[1];
      if (k == null) { wrong++; wrongClicks.push(p); const d = dotEl(p, "wrong"); layer.append(d); setTimeout(() => d.remove(), 900); return; }
      const now = t(); status[k] = now - last; last = now;
      const o = targets[k]; (o.x + o.w / 2 < 0.5 ? L : R).push(status[k]);
      layer.append(boxEl(o, "found", o.label)); findList.querySelector(`[data-k="${k}"]`).classList.add("ok");
      const n = status.filter(v => v != null).length; metaEl.textContent = `Found ${n} of ${targets.length} · Wrong clicks: ${wrong}`;
      if (n === targets.length) done();
    };
    layer.addEventListener("pointerdown", onDown);
    actions.innerHTML = ""; const give = el("button", "btn btn-soft btn-sm", "I can't find the rest"); give.type = "button"; give.onclick = done; actions.append(give);
    const avg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) + " s" : "—";
    function done() {
      layer.removeEventListener("pointerdown", onDown);
      const found = status.filter(v => v != null).length, total = t();
      const log = targets.map((o, k) => ({ ...o, status: status[k] != null ? "found" : "missed" }));
      finish([[`${found}/${targets.length}`, "Objects found"], [total.toFixed(1) + " s", "Total time"], [avg(L), "Avg. search time, left half"], [avg(R), "Avg. search time, right half"], [wrong, "Wrong clicks"]],
        { found, time: +total.toFixed(1), wrong, side: S.side }, reveal(log, wrongClicks));
    }
    return { destroy() { layer.removeEventListener("pointerdown", onDown); findList.hidden = true; } };
  }

  function reveal(log, wrongClicks) {
    const boxes = log.map(o => boxEl(o, o.status, (o.status === "found" ? "✓ " : "✗ ") + o.label).outerHTML).join("");
    const dots = wrongClicks.map(p => dotEl(p, "wrong").outerHTML).join("");
    return `<h4>Where the objects were</h4><div class="reveal" style="aspect-ratio:${stage.style.aspectRatio || "16/9"}"><img src="${S.scene.src}" alt="The photo without simulation, with the target objects marked">${boxes}${dots}</div>
      <p class="small muted">Green: found. Red: missed. Red dots: clicks on the wrong place. The photo is shown here without the simulation.</p>`;
  }

  // ---------------- Tremor drawing tasks ----------------
  function tremorTask(kind) {
    sceneBox.innerHTML = ""; badge.hidden = true; stage.style.aspectRatio = "";
    layer.innerHTML = ""; layer.append(el("div", "paper-sheet"));
    const cv = el("canvas", "draw"); layer.append(cv); const ctx = cv.getContext("2d");
    let tpl = [], segs = [], strokes = [], cur = null, down = false, last = null, raf = 0, t0 = null, tStart = null;
    const phase = Math.random() * 6, axis = Math.random() * Math.PI;
    let lastMoveT = 0, speed = 0;

    function template(W, H) {
      const pts = [], nar = stage.classList.contains("narrow"); segs = [];
      if (kind === "spiral") {
        const asp = H / W, R = nar ? 0.3 : 0.26;
        for (let i = 0; i <= 600; i++) { const th = (i / 600) * 3.2 * 2 * Math.PI, r = 0.012 + (i / 600) * R; pts.push([0.5 + r * Math.cos(th) * asp, 0.5 + r * Math.sin(th)]); }
        segs = [[0, pts.length]];
      } else if (kind === "line") {
        const x0 = nar ? 0.1 : 0.15, w = nar ? 0.8 : 0.7;
        [0.38, 0.62].forEach(y => { const s = pts.length; for (let i = 0; i <= 200; i++) pts.push([x0 + w * i / 200, y]); segs.push([s, pts.length]); });
      } else {
        // write: sample the pixels of the word rendered off-screen
        const off = document.createElement("canvas"); off.width = Math.round(W); off.height = Math.round(H);
        const o = off.getContext("2d"); let fs = H * 0.34; o.font = `${fs}px ${FONT}`;
        const tw = o.measureText(S.word).width; if (tw > W * 0.78) fs *= (W * 0.78) / tw;
        o.font = `${fs}px ${FONT}`; o.textAlign = "center"; o.textBaseline = "middle"; o.fillStyle = "#000"; o.fillText(S.word, W / 2, H / 2);
        const d = o.getImageData(0, 0, off.width, off.height).data, step = Math.max(3, Math.round(W / 260));
        for (let y = 0; y < off.height; y += step) for (let x = 0; x < off.width; x += step) if (d[(y * off.width + x) * 4 + 3] > 140) pts.push([x / W, y / H]);
        writeFont = fs;
      }
      return pts;
    }
    const FONT = "'Segoe Print','Bradley Hand','Comic Sans MS','Chalkboard SE',cursive";
    let writeFont = 40;
    function size() {
      const r = stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      cv.width = r.width * dpr; cv.height = r.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); tpl = template(r.width, r.height); redraw();
    }
    function redraw() {
      const W = cv.clientWidth, H = cv.clientHeight; ctx.clearRect(0, 0, W, H); if (!tpl.length) return;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (kind === "write") {
        ctx.font = `${writeFont}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(14,116,105,.10)"; ctx.fillText(S.word, W / 2, H / 2);
        ctx.setLineDash([Math.max(3, W * .004), Math.max(4, W * .006)]); ctx.strokeStyle = "rgba(14,116,105,.55)"; ctx.lineWidth = Math.max(1.5, W * .0018); ctx.strokeText(S.word, W / 2, H / 2); ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(0,0,0,.15)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(W * .1, H / 2 + writeFont * .42); ctx.lineTo(W * .9, H / 2 + writeFont * .42); ctx.stroke();
      } else {
        ctx.strokeStyle = "rgba(14,116,105,.35)"; ctx.lineWidth = Math.max(6, W * .012);
        segs.forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(tpl[a][0] * W, tpl[a][1] * H); for (let i = a + 1; i < b; i++) ctx.lineTo(tpl[i][0] * W, tpl[i][1] * H); ctx.stroke(); });
        ctx.fillStyle = "#0e7469"; segs.forEach(([a]) => { ctx.beginPath(); ctx.arc(tpl[a][0] * W, tpl[a][1] * H, W * .008, 0, 7); ctx.fill(); });
      }
      ctx.strokeStyle = "#1d2a44"; ctx.lineWidth = Math.max(2, W * .0035);
      strokes.concat(cur ? [cur] : []).forEach(s => { if (s.length < 2) return; ctx.beginPath(); ctx.moveTo(s[0][0] * W, s[0][1] * H); for (let i = 1; i < s.length; i++) ctx.lineTo(s[i][0] * W, s[i][1] * H); ctx.stroke(); });
    }
    function tremorOffset(t, sp) {
      if (!S.simOn) return [0, 0];
      const A = [0.006, 0.012, 0.02][SEV[S.severity]];
      const amp = A * (0.55 + 0.45 * Math.min(1, sp * 40)) * (0.85 + 0.15 * Math.sin(t * 0.9)), ang = axis + 0.35 * Math.sin(t * 0.5);
      const osc = Math.sin(2 * Math.PI * 6 * t + phase) + 0.25 * Math.sin(2 * Math.PI * 12 * t);
      const asp = cv.clientWidth / Math.max(1, cv.clientHeight);
      return [Math.cos(ang) * amp * osc, Math.sin(ang) * amp * osc * asp];
    }
    const norm = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    function addPoint() { if (!down || !last) return; const t = (performance.now() - t0) / 1000, o = tremorOffset(t, speed); cur.push([last[0] + o[0], last[1] + o[1]]); speed *= 0.9; redraw(); raf = requestAnimationFrame(addPoint); }
    cv.addEventListener("pointerdown", e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); down = true; last = norm(e); cur = []; if (!t0) t0 = performance.now(); if (!tStart) tStart = clock(); cancelAnimationFrame(raf); raf = requestAnimationFrame(addPoint); });
    cv.addEventListener("pointermove", e => { if (!down) return; const p = norm(e), now = performance.now(); speed = Math.hypot(p[0] - last[0], p[1] - last[1]) / Math.max(1, now - lastMoveT) * 16; lastMoveT = now; last = p; });
    const up = () => { if (!down) return; down = false; cancelAnimationFrame(raf); if (cur && cur.length > 1) strokes.push(cur); cur = null; redraw(); updateMeta(); };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);

    function score() {
      const W = cv.clientWidth, H = cv.clientHeight, pts = strokes.flat(); if (pts.length < 10) return null;
      const d2 = (a, b) => { const dx = (a[0] - b[0]) * W, dy = (a[1] - b[1]) * H; return dx * dx + dy * dy; };
      const tS = tpl.filter((_, i) => i % (kind === "write" ? 1 : 3) === 0), dS = pts.filter((_, i) => i % 2 === 0);
      let sum = 0; dS.forEach(p => { let m = Infinity; for (const q of tS) { const v = d2(p, q); if (v < m) m = v; } sum += Math.sqrt(m); });
      const meanDev = sum / dS.length / W * 1000, thr = (0.02 * W) ** 2; let cov = 0;
      tS.forEach(q => { if (dS.some(p => d2(p, q) < thr)) cov++; });
      return { meanDev, coverage: cov / tS.length };
    }
    function updateMeta() { const s = score(); metaEl.textContent = s ? `Strokes: ${strokes.length} · Covered: ${Math.round(s.coverage * 100)}%` : (kind === "write" ? "Write over the dotted letters." : "Start at the green dot and follow the path."); }
    actions.innerHTML = "";
    const clr = el("button", "btn btn-soft btn-sm", "Clear"); clr.type = "button"; clr.onclick = () => { strokes = []; cur = null; t0 = null; tStart = null; redraw(); updateMeta(); };
    const fin = el("button", "btn btn-primary btn-sm", "Finish"); fin.type = "button";
    fin.onclick = () => {
      const s = score(); if (!s) { metaEl.textContent = "Draw first, then press Finish."; return; }
      const acc = Math.max(0, Math.round(100 * (1 - Math.min(1, s.meanDev / 15))));
      const img = cv.toDataURL("image/png");
      finish([[acc + "%", "Accuracy"], [s.meanDev.toFixed(1), "Mean deviation (‰ of width)"], [Math.round(s.coverage * 100) + "%", "Template covered"], [(tStart ? tStart() : 0).toFixed(1) + " s", "Time"]],
        { accuracy: acc, meanDev: +s.meanDev.toFixed(1), coverage: +s.coverage.toFixed(2) },
        `<h4>Your drawing</h4><img class="drawing" src="${img}" alt="Your drawing">`);
    };
    actions.append(clr, fin);
    setGoal({ spiral: "Trace the spiral from the centre outward", line: "Draw along both lines from left to right", write: `Write “${S.word}” over the dotted letters` }[kind], kind === "write" ? "Write over the dotted letters." : "Start at the green dot and follow the path.");
    requestAnimationFrame(size);
    return { resize: size, destroy() { cancelAnimationFrame(raf); } };
  }

  // ---------------- Hearing tasks ----------------
  function card(html) { const c = el("div", "notice-card audio-card", html); layer.innerHTML = ""; layer.append(c); return c; }

  function taskSounds() {
    if (!SND.supported()) { card("<h4>Audio not supported</h4><p>Please use a current version of Chrome, Edge, Firefox or Safari.</p>"); return {}; }
    const list = shuffle(C.sounds[S.environment]), log = [], t = clock(); let round = 0, correct = 0, replays = 0, ambientOn = false;
    function draw() {
      const snd = list[round]; let played = false;
      const c = card(`<h4>Sound ${round + 1} of ${list.length}</h4><p>Press play. You will hear the background of the ${C.environments[S.environment].name.toLowerCase()} and one sound. What was it?</p>
        <div style="text-align:center;margin:1.2cqw 0"><button class="btn btn-primary play-btn" type="button">▶ Play</button></div>
        <div class="opt-grid">${C.sounds[S.environment].map(o => `<button class="btn btn-soft btn-sm opt" data-id="${o.id}" type="button" disabled>${o.icon} ${o.name}</button>`).join("")}<button class="btn btn-soft btn-sm opt" data-id="none" type="button" disabled>🔇 I heard nothing</button></div>`);
      setGoal(`Sound ${round + 1}/${list.length} — what did you hear?`, `Correct so far: ${correct}`);
      c.querySelector(".play-btn").onclick = e => {
        if (!ambientOn) { SND.startAmbient(S.environment); ambientOn = true; }
        if (played) replays++; played = true;
        setTimeout(() => SND.play(snd.id), 500);
        e.target.textContent = "↻ Play again"; c.querySelectorAll(".opt").forEach(b => b.disabled = false);
      };
      c.querySelectorAll(".opt").forEach(b => b.onclick = () => {
        const ok = b.dataset.id === snd.id; if (ok) correct++;
        log.push({ ...snd, ok, answer: b.textContent.trim() }); round++;
        if (round < list.length) draw(); else done();
      });
    }
    function done() {
      SND.stopAmbient();
      const rows = log.map(l => `<tr><td>${l.icon} ${l.name}</td><td>${l.pitch}</td><td style="text-align:center">${l.ok ? "✅" : "❌"}</td></tr>`).join("");
      finish([[`${correct}/${list.length}`, "Sounds recognised"], [replays, "Replays needed"], [t().toFixed(0) + " s", "Total time"]], { recognised: correct, replays },
        `<h4>Sound by sound</h4><table class="mini"><tr><th>Sound</th><th>Pitch</th><th>Recognised</th></tr>${rows}</table><p class="small muted">With age-related hearing loss, high-pitched sounds (beeps, bells, birdsong, steam) fade first, while low sounds (hum, horn, music bass) stay audible.</p>`);
    }
    draw();
    return { destroy() { SND.stopAll(); } };
  }

  function taskAnnounce() {
    if (!SND.supported()) { card("<h4>Audio not supported</h4><p>Please use a current version of Chrome, Edge, Firefox or Safari.</p>"); return {}; }
    const base = Math.floor(Math.random() * 3e8) * 3, items = [0, 1, 2].map(k => SVAnnounce.make(S.environment, base + k));
    const audio = items.map(() => null); let i = 0, wrong = 0, plays = 0, firstTry = 0, cancelled = false; const t = clock(), log = [];
    card(`<h4>📢 Preparing announcements…</h4><p>Getting three spoken announcements ready.</p><div class="spinner" style="border-color:rgba(0,0,0,.15);border-top-color:#0e7469"></div>`);
    setGoal("Preparing announcements…", "");
    const fetchOne = (it, k) => fetch("/api/speech", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ environment: S.environment, seed: it.seed }) })
      .then(r => r.ok ? r.json() : null).then(d => { if (d && d.audio) audio[k] = SND.pcmBuffer(d.audio, d.sampleRate); }).catch(() => {});
    Promise.race([Promise.all(items.map(fetchOne)), new Promise(r => setTimeout(r, 25000))]).then(() => { if (!cancelled) draw(); });

    function draw() {
      const it = items[i]; let answered = false, wrongHere = 0;
      const c = card(`<h4>Announcement ${i + 1} of ${items.length}</h4><p>Press play and listen. Then answer the question below the scene.</p>
        <div style="text-align:center;margin:1.2cqw 0"><button class="btn btn-primary play-btn" type="button">▶ Play announcement</button></div><p class="small muted status" style="text-align:center">${audio[i] ? "" : "Using your browser's voice (speech service unavailable)."}</p>`);
      setGoal(`Announcement ${i + 1}/${items.length}`, "");
      qbox.hidden = true;
      c.querySelector(".play-btn").onclick = async e => {
        plays++; e.target.disabled = true; c.querySelector(".status").textContent = "Playing…";
        SND.startAmbient(S.environment);
        await new Promise(r => setTimeout(r, 800));
        if (S.environment !== "cafe") { const d = SND.play("chime"); await new Promise(r => setTimeout(r, d * 1000)); }
        if (audio[i]) await SND.playBuffer(audio[i]); else await SND.speakBrowser(it.text);
        setTimeout(() => SND.stopAmbient(), 500);
        e.target.disabled = false; e.target.textContent = "↻ Play again"; c.querySelector(".status").textContent = "";
        if (!answered) ask();
      };
      function ask() {
        qbox.hidden = false; qbox.innerHTML = `<strong>${esc(it.q)}</strong><div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.5rem"></div>`;
        it.options.forEach((o, k) => {
          const b = el("button", "btn btn-soft btn-sm", esc(o)); b.type = "button";
          b.onclick = () => {
            if (k === it.a) {
              answered = true; if (!wrongHere) firstTry++; log.push({ text: it.text, q: it.q, answer: o, ok: !wrongHere, tts: !!audio[i] });
              qbox.hidden = true; i++; if (i < items.length) draw(); else done();
            } else { wrong++; wrongHere++; b.disabled = true; metaEl.textContent = `Wrong answers: ${wrong}`; }
          };
          qbox.lastElementChild.append(b);
        });
      }
    }
    function done() {
      const rows = log.map(l => `<tr><td>“${esc(l.text)}”</td><td style="text-align:center">${l.ok ? "✅" : "❌"}</td></tr>`).join("");
      finish([[`${firstTry}/${items.length}`, "Correct on first try"], [wrong, "Wrong answers"], [plays, "Times played"], [t().toFixed(0) + " s", "Total time"]], { firstTry, wrong, plays },
        `<h4>What was said</h4><table class="mini"><tr><th>Announcement</th><th>First try</th></tr>${rows}</table><p class="small muted">Numbers like thir<b>teen</b> and <b>thir</b>ty, or <em>fifth</em> and <em>sixth</em>, differ mainly in high-pitched consonants and stress, which are the first to be lost with high-frequency hearing loss — especially in background noise.</p>`);
    }
    return { destroy() { cancelled = true; SND.stopAll(); qbox.hidden = true; } };
  }

  const TASKS = {
    cataract: { find: taskFindOne },
    hemianopia: { find: taskFindAll },
    tremor: { line: () => tremorTask("line"), spiral: () => tremorTask("spiral"), write: () => tremorTask("write") },
    hearing: { sounds: taskSounds, announce: taskAnnounce },
  };

  // ---------------- Run ----------------
  function resetTask() {
    if (S.task && S.task.destroy) S.task.destroy();
    S.task = null; layer.innerHTML = ""; results.classList.remove("show"); actions.innerHTML = "";
    qbox.hidden = true; findList.hidden = true; stage.querySelectorAll(".goal-chip").forEach(n => n.remove()); SND.stopAll();
  }
  async function start(force) {
    resetTask(); $("#placeholder")?.remove();
    const c = cond();
    $("#stageTitle").textContent = c.usesScene ? `${c.name} · ${C.environments[S.environment].name}` : `${c.name} · ${c.activities[S.activity].name}`;
    $("#regen").hidden = !c.usesScene; $("#simToggleWrap").hidden = false; $("#taskbar").hidden = false;
    if (c.usesScene) {
      const load = el("div", "loading", `<div><div class="spinner"></div>Creating a realistic ${C.environments[S.environment].name.toLowerCase()} photo…<br><span class="small" style="font-weight:400">The AI generates the photo and then finds the objects in it. This can take 15–40 seconds.</span></div>`);
      stage.append(load); setGoal("Preparing the scene…", "");
      const sc = await getScene(force); load.remove();
      if (!sc) { noScene(); return; }
      await showScene(sc);
    } else { $("#aiNote").textContent = ""; }
    S.task = TASKS[S.condition][S.activity]();
    applyEffects();
    stage.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  $("#startBtn").addEventListener("click", () => start(false));
  $("#regen").addEventListener("click", () => start(true));
  $("#restart").addEventListener("click", () => { if (S.condition && !$("#startBtn").disabled) start(false); });
  $("#simToggle").addEventListener("change", e => { S.simOn = e.target.checked; applyEffects(); });
  $("#fullBtn")?.addEventListener("click", () => { const w = $(".stage-wrap"); if (document.fullscreenElement) document.exitFullscreen(); else if (w.requestFullscreen) w.requestFullscreen().catch(() => {}); });
  document.addEventListener("fullscreenchange", () => setTimeout(() => { applyEffects(); S.task && S.task.resize && S.task.resize(); }, 100));

  // ---------------- Results ----------------
  function finish(metrics, raw, extraHtml) {
    const c = cond(), ed = C.education[S.condition];
    const rec = { condition: S.condition, environment: c.usesScene ? S.environment : null, activity: S.activity, simOn: S.simOn, severity: S.severity, side: S.side, scene: S.scene && S.scene.kind, raw };
    S.history.push(rec);
    try { sessionStorage.setItem("sv_last", JSON.stringify(rec)); } catch (_) {}
    const same = S.history.filter(h => h.condition === S.condition && h.activity === S.activity);
    const on = [...same].reverse().find(h => h.simOn), off = [...same].reverse().find(h => !h.simOn);
    let compare;
    if (on && off) {
      const keys = Object.keys(on.raw).filter(k => typeof on.raw[k] === "number");
      compare = `<h4>With vs. without simulation</h4><table class="mini"><tr><th>Measure</th><th>Simulation on</th><th>Simulation off</th></tr>${keys.map(k => `<tr><td>${k}</td><td style="text-align:center">${on.raw[k]}</td><td style="text-align:center">${off.raw[k] ?? "—"}</td></tr>`).join("")}</table>`;
    } else compare = `<p class="small muted">Tip: switch the simulation <strong>${S.simOn ? "off" : "on"}</strong> above the scene and repeat the task to compare your results.</p>`;
    results.innerHTML = `
      <div class="panel">
        <span class="pill${S.simOn ? "" : " coral"}">${S.simOn ? "Simulation on" : "Simulation off (baseline)"}</span>
        <h2 style="margin-top:.6rem">Your result — ${c.activities[S.activity].name}</h2>
        <div class="metrics">${metrics.map(([v, l]) => `<div class="metric"><b>${v}</b><span>${l}</span></div>`).join("")}</div>
        ${extraHtml || ""}
        ${compare}
        <div class="edu-block">
          <h4>What is ${c.name.toLowerCase()}?</h4><p>${ed.what}</p>
          <div class="grid-3" style="gap:1rem">
            <div><h4>Common signs</h4><ul>${ed.signs.map(x => `<li>${x}</li>`).join("")}</ul></div>
            <div><h4>Everyday challenges</h4><ul>${ed.daily.map(x => `<li>${x}</li>`).join("")}</ul></div>
            <div><h4>What can help</h4><ul>${ed.support.map(x => `<li>${x}</li>`).join("")}</ul></div>
          </div>
          <div class="notice" style="margin:.8rem 0"><strong>Limits of this simulation:</strong> ${ed.limit} This is an educational representation, not a reproduction of any individual's experience, and not a diagnostic tool.</div>
          <p class="sources">Sources: ${ed.sources.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join(" · ")}</p>
        </div>
        <div style="display:flex;gap:.6rem;flex-wrap:wrap;margin-top:1rem">
          <button class="btn btn-ghost btn-sm" type="button" id="againBtn">Try again</button>
          <a class="btn btn-primary btn-sm" href="feedback.html">Rate this experience (1 min)</a>
        </div>
      </div>`;
    results.classList.add("show");
    $("#againBtn").onclick = () => start(false);
    if (S.task && S.task.destroy) S.task.destroy();
    S.task = null; actions.innerHTML = ""; applyEffects(); stage.querySelectorAll(".goal-chip").forEach(n => n.remove());
    setGoal("Task complete — see your results below", "");
    results.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Preselect from URL (?c=cataract&e=cafe)
  const qp = new URLSearchParams(location.search);
  if (C.conditions[qp.get("c")]) { S.condition = qp.get("c"); S.activity = Object.keys(C.conditions[S.condition].activities)[0]; }
  if (C.environments[qp.get("e")]) S.environment = qp.get("e");
  renderAll();
})();
