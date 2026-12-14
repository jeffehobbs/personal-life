/* Personal Life — game logic. Data comes from data.js (window.QUIZ_DATA). */
(() => {
  const ROUNDS = 10;
  const FIRST_DELAY = 1200;   // ms before first heading
  const HEADING_GAP = 3800;   // ms between headings
  const GRACE_MS = 9000;      // after last heading, time left to answer

  const $ = (id) => document.getElementById(id);
  const el = {
    start: $("screen-start"), game: $("screen-game"), end: $("screen-end"),
    round: $("hud-round"), points: $("hud-points"), title: $("article-title"),
    meta: $("roundmeta"),
    headings: $("headings"), answers: $("answers"), feedback: $("feedback"),
    countdown: $("countdown"), startHigh: $("start-highscore"),
    endLead: $("end-lead"), endScore: $("end-score"), endRank: $("end-rank"),
    endBest: $("end-best"), endHigh: $("end-highscore"),
  };

  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pointsFor = (shown) => Math.max(1, 6 - shown);
  const wikiUrl = (page) => "https://en.wikipedia.org/wiki/" + encodeURIComponent(page.replace(/ /g, "_"));
  const highScore = () => Number(localStorage.getItem("personalLifeHigh") || 0);
  const setHigh = (v) => localStorage.setItem("personalLifeHigh", String(v));

  const RANKS = [
    [45, "Excellent"],
    [35, "Very Good"],
    [25, "Good"],
    [15, "Fair"],
    [0, "Needs Work"],
  ];

  let mode = "timed"; // "timed" or "timerless"
  let pool = [], roundIdx = 0, score = 0;
  let current = null, options = [], shown = 0, answered = false;
  let timers = [];
  let usedDecoys = new Set();

  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  function showScreen(name) {
    el.start.classList.toggle("hidden", name !== "start");
    el.game.classList.toggle("hidden", name !== "game");
    el.end.classList.toggle("hidden", name !== "end");
  }

  function updateHud(bump) {
    el.round.textContent = roundIdx + 1;
    el.points.textContent = score + " pts";
    if (bump) { el.points.classList.remove("bump"); void el.points.offsetWidth; el.points.classList.add("bump"); }
  }

  function startGame(m) {
    if (m === "timed" || m === "timerless") mode = m;
    const data = (window.QUIZ_DATA || []).filter((c) => c.subheadings && c.subheadings.length >= 2);
    if (data.length < 6) { alert("Not enough quiz data loaded (check data.js)."); return; }
    pool = shuffle(data.slice()).slice(0, ROUNDS);
    roundIdx = 0; score = 0;
    usedDecoys = new Set();
    showScreen("game");
    startRound();
  }

  function startRound() {
    clearTimers();
    play("roundStart");
    answered = false; shown = 0;
    current = pool[roundIdx];
    options = buildOptions(current);
    updateHud(false);
    el.title.textContent = "???";
    el.headings.innerHTML = "";
    el.feedback.innerHTML = "";
    el.countdown.classList.add("hidden");
    if (mode === "timerless") {
      // All subheadings at once, shuffled — no timers anywhere in this mode.
      shown = current.subheadings.length;
      for (const h of shuffle(current.subheadings.slice())) {
        const node = document.createElement("h3");
        node.className = "sub fadein";
        node.textContent = h;
        el.headings.appendChild(node);
      }
      renderOptions();
      updateMeta();
      return;
    }
    renderOptions();
    updateMeta();
    later(revealNextHeading, FIRST_DELAY);
  }

  function buildOptions(answer) {
    // Exclude everyone who is an answer later in this game (no spoilers).
    const answerPages = new Set(pool.map((c) => c.page));
    const all = (window.QUIZ_DATA || []).filter(
      (c) => !answerPages.has(c.page) && c.subheadings.length >= 2
    );
    const sameCat = shuffle(all.filter((c) => c.category === answer.category));
    const others = shuffle(all.filter((c) => c.category !== answer.category));
    const fresh = (arr) => arr.filter((c) => !usedDecoys.has(c.page));
    const stale = (arr) => arr.filter((c) => usedDecoys.has(c.page));
    // Prefer decoys not yet used this game, so consecutive rounds don't show
    // nearly identical answer sets (thin categories used to repeat them).
    const decoys = [];
    for (const group of [fresh(sameCat), fresh(others), stale(sameCat), stale(others)]) {
      for (const c of group) {
        if (decoys.length >= 2) break;
        if (!decoys.includes(c)) decoys.push(c);
      }
      if (decoys.length >= 2) break;
    }
    decoys.forEach((d) => usedDecoys.add(d.page));
    return shuffle([answer, ...decoys]);
  }

  function renderOptions() {
    el.answers.innerHTML = "";
    options.forEach((opt, i) => {
      const b = document.createElement("button");
      b.innerHTML = `<span class="key">${i + 1}</span>${opt.title}`;
      b.disabled = shown === 0;
      b.addEventListener("click", () => choose(i));
      el.answers.appendChild(b);
    });
  }

  function enableOptions() {
    [...el.answers.children].forEach((b) => { b.disabled = false; });
  }

  function updateMeta() {
    const total = current.subheadings.length;
    if (mode === "timerless") {
      el.meta.innerHTML =
        `This “Personal life” section has <strong>${total}</strong> subheading${total === 1 ? "" : "s"}, scrambled. ` +
        `Every correct answer is worth <strong>5</strong> pts.`;
      return;
    }
    const potential = shown === 0 ? null : pointsFor(shown);
    el.meta.innerHTML =
      `This “Personal life” section has <strong>${total}</strong> subheading${total === 1 ? "" : "s"}. ` +
      (potential === null
        ? "The first heading is worth <strong>5</strong> pts."
        : `Answering now is worth <strong>${potential}</strong> pt${potential === 1 ? "" : "s"}.`);
  }

  function revealNextHeading() {
    if (answered) return;
    const h = current.subheadings[shown];
    if (h === undefined) return; // safety
    shown++;
    const node = document.createElement("h3");
    node.className = "sub fadein";
    node.textContent = h;
    el.headings.appendChild(node);
    enableOptions();
    updateMeta();
    if (shown < current.subheadings.length) {
      later(revealNextHeading, HEADING_GAP);
    } else {
      startGrace();
    }
  }

  function startGrace() {
    let left = Math.ceil(GRACE_MS / 1000);
    el.countdown.classList.remove("hidden");
    const tick = () => {
      if (answered) return;
      el.countdown.textContent = `That's the whole section — answer for ${pointsFor(shown)} pt${pointsFor(shown) === 1 ? "" : "s"}: ${left}s`;
      if (left <= 0) { reveal(false, null); return; }
      left--;
      later(tick, 1000);
    };
    tick();
  }

  function choose(i) {
    if (answered || el.answers.children[i].disabled) return;
    reveal(options[i].page === current.page, i);
  }

  function reveal(correct, picked) {
    if (answered) return;
    answered = true;
    clearTimers();
    el.countdown.classList.add("hidden");
    el.title.textContent = current.title;
    el.title.classList.remove("fadein"); void el.title.offsetWidth; el.title.classList.add("fadein");
    play(correct ? "correct" : "wrong");

    const buttons = [...el.answers.children];
    buttons.forEach((b, i) => {
      b.disabled = true;
      if (options[i].page === current.page) b.classList.add("correct", "reveal");
      else if (i === picked) b.classList.add("wrong");
    });

    let html;
    if (correct) {
      const pts = mode === "timerless" ? 5 : pointsFor(shown);
      score += pts;
      updateHud(true);
      html = `<span class="verdict good">Correct! +${pts} pt${pts === 1 ? "" : "s"}</span> ` +
             `It's <strong>${current.title}</strong> — ` +
             `<a href="${wikiUrl(current.page)}" target="_blank" rel="noopener">read the real article</a>.`;
    } else {
      html = (picked === null
        ? `<span class="verdict bad">Time's up — 0 pts.</span> `
        : `<span class="verdict bad">Not quite — 0 pts.</span> `) +
        `It was <strong>${current.title}</strong> — ` +
        `<a href="${wikiUrl(current.page)}" target="_blank" rel="noopener">read the real article</a>.`;
    }
    el.feedback.innerHTML = html;

    const next = document.createElement("button");
    next.className = "nextbtn";
    next.textContent = roundIdx + 1 >= ROUNDS ? "See final score" : "Next round →";
    next.addEventListener("click", nextRound);
    el.feedback.appendChild(document.createElement("br"));
    el.feedback.appendChild(next);
    next.focus();
  }

  function nextRound() {
    roundIdx++;
    if (roundIdx >= ROUNDS) return endGame();
    startRound();
  }

  function endGame() {
    clearTimers();
    play("gameOver");
    showScreen("end");
    const rankText = (RANKS.find(([min]) => score >= min) || RANKS[RANKS.length - 1])[1];
    el.endLead.innerHTML = `You finished all ${ROUNDS} rounds of <em>Personal Life</em>.`;
    el.endScore.textContent = `${score} / 50`;
    el.endRank.textContent = rankText;
    const prev = highScore();
    if (score > prev) {
      setHigh(score);
      el.endBest.textContent = String(score);
      el.endHigh.innerHTML = `🏆 <strong>New high score!</strong> Previous best: ${prev}.`;
    } else {
      el.endBest.textContent = String(prev);
      el.endHigh.textContent = "";
    }
  }

  /* ---- Sound effects ----
     Each effect is synthesized at load time into a tiny WAV data-URI and
     played through Audio elements. Two reasons for Audio elements instead
     of Web Audio: iPhone's mute switch mutes Web Audio output, while the
     known iOS workaround (a near-silent "unlock" clip played inside the
     first user gesture) targets the HTML-audio path. Everything is
     generated in code — no audio files, works offline. Kept subtle. */
  let muted = localStorage.getItem("personalLifeMuted") === "1";

  const SR = 22050;

  // Render a clip from note specs into a WAV data-URI.
  // note: { freq, at, dur, type, vol, glideTo }
  function renderClip(notes, totalDur) {
    const n = Math.ceil(totalDur * SR);
    const buf = new Float32Array(n);
    for (const note of notes) {
      const start = Math.floor(note.at * SR);
      const len = Math.floor(note.dur * SR);
      const type = note.type || "sine";
      const vol = note.vol == null ? 0.1 : note.vol;
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const idx = start + i;
        if (idx >= n) break;
        const t = i / len;
        const f = note.glideTo ? note.freq * Math.pow(note.glideTo / note.freq, t) : note.freq;
        phase += (2 * Math.PI * f) / SR;
        let s;
        if (type === "triangle") s = (2 / Math.PI) * Math.asin(Math.sin(phase));
        else if (type === "sawtooth") s = 2 * ((phase / (2 * Math.PI)) % 1) - 1;
        else s = Math.sin(phase);
        const attack = Math.min(1, i / (0.015 * SR));
        buf[idx] += s * vol * attack * Math.pow(1 - t, 1.6);
      }
    }
    const bytes = 44 + n * 2;
    const v = new DataView(new ArrayBuffer(bytes));
    const str = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
    str(0, "RIFF"); v.setUint32(4, bytes - 8, true); str(8, "WAVE");
    str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, 1, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, "data"); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
      const s = Math.max(-1, Math.min(1, buf[i]));
      v.setInt16(44 + i * 2, Math.round(s * 32767), true);
    }
    const u8 = new Uint8Array(v.buffer);
    let bin = "";
    for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    return "data:audio/wav;base64," + btoa(bin);
  }

  const clips = {
    roundStart: renderClip([ // "ding-di" bell
      { freq: 784, at: 0, dur: 0.16, vol: 0.09 },
      { freq: 1047, at: 0.13, dur: 0.22, vol: 0.09 },
    ], 0.45),
    correct: renderClip( // rising major arpeggio chime
      [523, 659, 784, 1047].map((f, i) => ({ freq: f, at: i * 0.085, dur: 0.18, type: "triangle", vol: 0.1 })),
      0.6
    ),
    wrong: renderClip([ // descending buzz
      { freq: 196, at: 0, dur: 0.2, type: "sawtooth", vol: 0.05, glideTo: 155 },
      { freq: 155, at: 0.18, dur: 0.3, type: "sawtooth", vol: 0.05, glideTo: 98 },
    ], 0.55),
    gameOver: renderClip([ // short closing fanfare
      { freq: 523, at: 0, dur: 0.2, type: "triangle", vol: 0.1 },
      { freq: 659, at: 0.12, dur: 0.2, type: "triangle", vol: 0.1 },
      { freq: 784, at: 0.24, dur: 0.2, type: "triangle", vol: 0.1 },
      { freq: 1047, at: 0.36, dur: 0.55, type: "triangle", vol: 0.11 },
      { freq: 1568, at: 0.36, dur: 0.55, vol: 0.04 },
    ], 1.0),
    // Near-inaudible clip played once inside the first user gesture; on iOS
    // it nudges the audio session toward "media playback" so effects can
    // sound even with the physical mute switch on.
    unlock: renderClip([{ freq: 440, at: 0, dur: 0.03, vol: 0.001 }], 0.05),
  };

  const keepAlive = []; // iOS can garbage-collect Audio objects mid-playback
  let unlocked = false;

  function play(name) {
    if (muted) return;
    try {
      if (!unlocked) {
        unlocked = true;
        const u = new Audio(clips.unlock);
        keepAlive.push(u);
        u.play().catch(() => {});
      }
      const a = new Audio(clips[name]);
      keepAlive.push(a);
      if (keepAlive.length > 24) keepAlive.shift();
      a.play().catch(() => {});
    } catch (err) { /* audio unavailable — play silently */ }
  }

  // wiring
  $("btn-start").addEventListener("click", () => startGame("timed"));
  $("btn-start-timerless").addEventListener("click", () => startGame("timerless"));
  $("btn-again").addEventListener("click", () => startGame()); // replay same mode
  document.addEventListener("keydown", (e) => {
    if (!el.game.classList.contains("hidden") && !answered && ["1", "2", "3"].includes(e.key)) {
      choose(Number(e.key) - 1);
    } else if (e.key === "Enter" && el.feedback.querySelector(".nextbtn")) {
      el.feedback.querySelector(".nextbtn").click();
    }
  });

  const hs = highScore();
  el.startHigh.textContent = hs > 0 ? `High score to beat: ${hs}` : "";

  const muteBtn = $("btn-mute");
  function renderMute() { muteBtn.textContent = muted ? "🔇" : "🔊"; }
  muteBtn.addEventListener("click", () => {
    muted = !muted;
    localStorage.setItem("personalLifeMuted", muted ? "1" : "0");
    renderMute();
    if (!muted) play("roundStart"); // confirmation chirp, also unlocks audio
  });
  renderMute();

  // PWA: register the service worker (no-op where unsupported, e.g. file://)
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
})();