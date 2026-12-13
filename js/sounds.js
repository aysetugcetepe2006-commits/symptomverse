// SymptomVerse sound engine (Web Audio API).
// Everything the listener hears goes through the hearing-loss chain: cascaded low-pass filters
// (sloping high-frequency loss) + lower overall loudness. Sounds are synthesised, speech comes from Gemini TTS.
window.SVSound = (function () {
  let ctx = null, master = null, bus = null, ambient = null;
  let settings = { on: true, severity: "moderate" };
  const SEV = { mild: 0, moderate: 1, severe: 2 };

  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.25;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; // protects against loud peaks
      master.connect(comp); comp.connect(ctx.destination);
      rebuild();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  // (Re)build the filter chain: all sources connect to `bus`.
  function rebuild() {
    if (!ctx) return;
    const old = bus; bus = ctx.createGain();
    if (!settings.on) bus.connect(master);
    else {
      const s = SEV[settings.severity], fc = [2500, 1500, 900][s];
      let node = bus;
      for (let i = 0; i < 3; i++) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = fc; f.Q.value = 0.7; node.connect(f); node = f; }
      const g = ctx.createGain(); g.gain.value = [0.7, 0.5, 0.35][s]; node.connect(g); g.connect(master);
    }
    if (old) { try { old.disconnect(); } catch (_) {} if (ambient) { try { ambient.out.disconnect(); } catch (_) {} ambient.out.connect(bus); } }
  }
  function set(opts) { settings = { ...settings, ...opts }; rebuild(); }

  // ---------- building blocks ----------
  let noiseBuf = null;
  function noise() {
    if (!noiseBuf) { const n = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s;
  }
  function env(g, t0, a, peak, d, end = 0.0001) {
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(end, t0 + a + d);
  }
  function tone(out, f, t0, dur, vol = 0.4, type = "sine", attack = 0.01) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0);
    env(g, t0, attack, vol, dur); o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + attack + dur + 0.05); return o;
  }
  function burst(out, t0, dur, vol, type, freq, q = 1) {
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    env(g, t0, 0.005, vol, dur); n.connect(f); f.connect(g); g.connect(out); n.start(t0); n.stop(t0 + dur + 0.05); return f;
  }
  function bell(out, t0, base, partials, vol = 0.3, dur = 1.2) { partials.forEach((m, i) => tone(out, base * m, t0, dur / (1 + i * 0.4), vol / (1 + i))); }

  // ---------- sound effects (return duration in seconds) ----------
  const FX = {
    scanner(o, t) { tone(o, 2900, t, 0.12, 0.35, "square", 0.003); tone(o, 2900, t + 0.9, 0.12, 0.35, "square", 0.003); return 1.3; },
    register(o, t) { burst(o, t, 0.08, 0.5, "lowpass", 400); bell(o, t + 0.1, 2093, [1, 1.26, 1.5, 2.0], 0.35, 1.3); return 1.6; },
    chime(o, t) { [523, 659, 784].forEach((f, i) => bell(o, t + i * 0.45, f, [1, 2.0], 0.35, 1.0)); return 2.2; },
    trolley(o, t) { for (let i = 0; i < 16; i++) burst(o, t + i * 0.09 + Math.random() * 0.04, 0.05, 0.35, "bandpass", 1500 + Math.random() * 1500, 3); return 1.8; },
    freezer(o, t) { [100, 200, 300].forEach((f, i) => tone(o, f, t, 2.2, 0.25 / (i + 1), "sawtooth", 0.3)); return 2.5; },
    espresso(o, t) {
      const s = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.type = "sawtooth"; s.frequency.value = 140; f.type = "lowpass"; f.frequency.value = 900;
      env(g, t, 0.05, 0.3, 1.2); s.connect(f); f.connect(g); g.connect(o); s.start(t); s.stop(t + 1.3);
      burst(o, t, 1.2, 0.2, "bandpass", 1200, 0.8);
      const hf = burst(o, t + 1.4, 1.4, 0.35, "highpass", 4000, 0.7); hf.frequency.setValueAtTime(3500, t + 1.4);
      return 3.0;
    },
    music(o, t) {
      const mel = [523, 587, 659, 784, 659, 587, 523, 440], bass = [131, 131, 110, 110, 175, 175, 196, 196];
      mel.forEach((f, i) => tone(o, f, t + i * 0.32, 0.3, 0.25, "triangle", 0.02));
      bass.forEach((f, i) => tone(o, f, t + i * 0.32, 0.3, 0.25, "sine", 0.02));
      return 2.8;
    },
    cups(o, t) { [3500, 4200, 3800].forEach((f, i) => bell(o, t + i * 0.35, f, [1, 1.47], 0.3, 0.5)); return 1.4; },
    deskbell(o, t) { bell(o, t, 2800, [1, 2.7, 5.2], 0.4, 1.6); return 1.8; },
    doorchime(o, t) { for (let i = 0; i < 9; i++) bell(o, t + i * 0.16 + Math.random() * 0.05, 2000 + Math.random() * 3000, [1], 0.18, 0.9); return 2.4; },
    bell(o, t) {
      const s = ctx.createOscillator(), am = ctx.createOscillator(), amg = ctx.createGain(), g = ctx.createGain();
      s.type = "square"; s.frequency.value = 1000; am.frequency.value = 25; amg.gain.value = 0.5;
      g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.setValueAtTime(0.18, t + 2.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3500;
      am.connect(amg); amg.connect(g.gain); s.connect(lp); lp.connect(g); g.connect(o); s.start(t); am.start(t); s.stop(t + 2.5); am.stop(t + 2.5);
      return 2.6;
    },
    notify(o, t) { tone(o, 1600, t, 0.25, 0.35); tone(o, 2100, t + 0.15, 0.4, 0.35); return 0.8; },
    chair(o, t) { const f = burst(o, t, 0.9, 0.4, "bandpass", 300, 4); f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1200, t + 0.9); return 1.1; },
    clock(o, t) { for (let i = 0; i < 6; i++) burst(o, t + i * 0.5, 0.02, 0.6, "bandpass", i % 2 ? 3000 : 2600, 6); return 3.0; },
    typing(o, t) { for (let i = 0; i < 14; i++) burst(o, t + i * 0.13 + Math.random() * 0.05, 0.03, 0.45, "highpass", 2500 + Math.random() * 2000, 1); return 2.1; },
    bark(o, t) {
      [0, 0.45].forEach(dt => {
        const s = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.type = "sawtooth"; f.type = "bandpass"; f.frequency.value = 900; f.Q.value = 1.5;
        s.frequency.setValueAtTime(650, t + dt); s.frequency.exponentialRampToValueAtTime(330, t + dt + 0.16);
        env(g, t + dt, 0.01, 0.6, 0.18); s.connect(f); f.connect(g); g.connect(o); s.start(t + dt); s.stop(t + dt + 0.25);
        burst(o, t + dt, 0.1, 0.25, "bandpass", 1000, 1);
      });
      return 1.0;
    },
    birds(o, t) {
      for (let i = 0; i < 7; i++) {
        const s = ctx.createOscillator(), g = ctx.createGain(), t0 = t + i * 0.27 + Math.random() * 0.05, f0 = 4000 + Math.random() * 800;
        s.frequency.setValueAtTime(f0, t0); s.frequency.exponentialRampToValueAtTime(f0 + 2000, t0 + 0.08); s.frequency.exponentialRampToValueAtTime(f0 + 500, t0 + 0.13);
        env(g, t0, 0.01, 0.3, 0.13); s.connect(g); g.connect(o); s.start(t0); s.stop(t0 + 0.2);
      }
      return 2.2;
    },
    horn(o, t) {
      [[t, 0.7], [t + 0.95, 0.35]].forEach(([t0, d]) => {
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2500; lp.connect(o);
        [405, 507].forEach(f => { const s = ctx.createOscillator(), g = ctx.createGain(); s.type = "square"; s.frequency.value = f; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.15, t0 + 0.02); g.gain.setValueAtTime(0.15, t0 + d); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.05); s.connect(g); g.connect(lp); s.start(t0); s.stop(t0 + d + 0.1); });
      });
      return 1.5;
    },
    bikebell(o, t) { bell(o, t, 3100, [1, 1.32, 1.7], 0.3, 0.7); bell(o, t + 0.25, 3100, [1, 1.32, 1.7], 0.3, 0.9); return 1.3; },
    siren(o, t) {
      const s = ctx.createOscillator(), g = ctx.createGain(); s.type = "triangle";
      for (let i = 0; i < 3; i++) { s.frequency.setValueAtTime(700, t + i * 0.9); s.frequency.linearRampToValueAtTime(1600, t + i * 0.9 + 0.45); s.frequency.linearRampToValueAtTime(700, t + i * 0.9 + 0.9); }
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.1); g.gain.setValueAtTime(0.22, t + 2.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.7);
      s.connect(g); g.connect(o); s.start(t); s.stop(t + 2.8); return 2.8;
    },
  };

  // Continuous background ("room tone") for each environment.
  const AMB = {
    supermarket: [["bandpass", 450, 0.6, 0.18], [100, 0.04]],
    cafe: [["bandpass", 800, 1.1, 0.28], [0, 0]],
    classroom: [["bandpass", 600, 0.9, 0.16], [0, 0]],
    street: [["lowpass", 320, 0.7, 0.45], [60, 0.03]],
  };
  function startAmbient(environment) {
    if (!init()) return; stopAmbient();
    const [nf, hum] = AMB[environment] || AMB.cafe;
    const out = ctx.createGain(); out.gain.value = 1; out.connect(bus);
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = nf[0]; f.frequency.value = nf[1]; f.Q.value = nf[2]; g.gain.value = nf[3];
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 3.2; lg.gain.value = nf[3] * 0.35; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    n.connect(f); f.connect(g); g.connect(out); n.start();
    const nodes = [n, lfo];
    if (hum[0]) { const h = ctx.createOscillator(), hg = ctx.createGain(); h.frequency.value = hum[0]; hg.gain.value = hum[1]; h.connect(hg); hg.connect(out); h.start(); nodes.push(h); }
    // fade in
    out.gain.setValueAtTime(0.0001, ctx.currentTime); out.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 0.6);
    ambient = { out, nodes };
  }
  function stopAmbient() {
    if (!ambient || !ctx) return; const a = ambient; ambient = null;
    try { a.out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15); } catch (_) {}
    setTimeout(() => { a.nodes.forEach(n => { try { n.stop(); } catch (_) {} }); try { a.out.disconnect(); } catch (_) {} }, 600);
  }

  function play(id) { if (!init() || !FX[id]) return 0; return FX[id](bus, ctx.currentTime + 0.05); }

  // 16-bit little-endian mono PCM (base64) → AudioBuffer
  function pcmBuffer(b64, rate) {
    init();
    const bin = atob(b64), n = Math.floor(bin.length / 2), buf = ctx.createBuffer(1, n, rate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v & 0x8000) v -= 0x10000; d[i] = v / 32768; }
    return buf;
  }
  function playBuffer(buf, gain = 1.6) {
    init(); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = gain;
    s.connect(g); g.connect(bus); s.start(ctx.currentTime + 0.05);
    return new Promise(res => { s.onended = res; });
  }
  // Fallback: browser speech (cannot be filtered, so it is only made quieter).
  function speakBrowser(text) {
    return new Promise(res => {
      if (!("speechSynthesis" in window)) return res(false);
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = speechSynthesis.getVoices().find(v => /^en(-|_)/i.test(v.lang)); if (v) u.voice = v;
      u.lang = "en-US"; u.volume = settings.on ? [0.55, 0.32, 0.18][SEV[settings.severity]] : 1;
      let done = false; const end = () => { if (!done) { done = true; res(true); } };
      u.onend = end; u.onerror = end; speechSynthesis.speak(u);
      setTimeout(end, text.length * 90 + 3000);
    });
  }
  function stopAll() { stopAmbient(); try { speechSynthesis.cancel(); } catch (_) {} }

  return { init, set, play, startAmbient, stopAmbient, pcmBuffer, playBuffer, speakBrowser, stopAll, ids: Object.keys(FX), supported: () => !!(window.AudioContext || window.webkitAudioContext) };
})();
