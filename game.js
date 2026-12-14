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
    [45, "Arbitration Committee — your rulings are binding policy"],
    [35, "Bureaucrat — you hand out admin bits like candy"],
    [25, "Administrator — the mop is yours, use it wisely"],
    [15, "Extended confirmed — your account has arrived"],
    [0, "IP editor — anonymous, unverified, and unbothered"],
  ];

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

  function startGame() {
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
      const pts = pointsFor(shown);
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

  /* ---- Sound effects: synthesized with Web Audio (no files, kept subtle) ---- */
  let audioCtx = null;
  let muted = localStorage.getItem("personalLifeMuted") === "1";

  function ac() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function tone(freq, when, dur, type, vol, glideTo) {
    const c = ac();
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  const sfx = {
    roundStart() { // "ding-di" bell
      tone(784, 0, 0.16, "sine", 0.09);
      tone(1047, 0.13, 0.22, "sine", 0.09);
    },
    correct() { // rising major arpeggio chime
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.085, 0.18, "triangle", 0.1));
    },
    wrong() { // descending buzz
      tone(196, 0, 0.2, "sawtooth", 0.05, 155);
      tone(155, 0.18, 0.3, "sawtooth", 0.05, 98);
    },
    gameOver() { // short closing fanfare
      [523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.2, "triangle", 0.1));
      tone(1047, 0.36, 0.55, "triangle", 0.11);
      tone(1568, 0.36, 0.55, "sine", 0.04);
    },
  };

  function play(name) {
    if (muted) return;
    try { sfx[name](); } catch (err) { /* audio unavailable — play silently */ }
  }

  // wiring
  $("btn-start").addEventListener("click", startGame);
  $("btn-again").addEventListener("click", startGame);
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
})();