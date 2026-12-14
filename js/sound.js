/* Original 8-bit loop + tiny sound effects, made with WebAudio (no audio files). */
(function () {
  'use strict';
  const KEY = 'vcg_muted';
  let muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch (e) { /* ignore */ }
  let ctx = null, master = null, timer = null, step = 0, nextT = 0;

  // An original 16-step x 4-bar tune (C major, bouncy). Numbers are MIDI notes, 0 = rest.
  const LEAD = [
    72, 0, 76, 79, 0, 76, 74, 0, 72, 0, 74, 76, 0, 0, 67, 0,
    69, 0, 72, 76, 0, 74, 72, 0, 69, 0, 71, 72, 0, 0, 0, 0,
    72, 0, 76, 79, 0, 81, 79, 0, 76, 0, 77, 79, 0, 76, 74, 0,
    72, 0, 71, 69, 0, 71, 72, 0, 74, 0, 71, 67, 0, 0, 0, 0
  ];
  const BASS = [48, 55, 52, 55, 45, 52, 48, 52, 41, 48, 45, 48, 43, 50, 47, 50];   // one note per beat (4 steps)
  const BPM = 132, STEP = 60 / BPM / 4;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    return true;
  }
  function tone(type, f, t, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
    return o;
  }
  function schedule() {
    while (nextT < ctx.currentTime + 0.2) {
      const i = step % LEAD.length;
      if (LEAD[i]) tone('square', hz(LEAD[i]), nextT, STEP * 1.6, 0.05);
      if (i % 4 === 0) tone('triangle', hz(BASS[(i / 4) % BASS.length]), nextT, STEP * 3.5, 0.16);
      if (i % 8 === 4) { // soft hat
        const o = tone('square', 6000 + Math.random() * 2000, nextT, 0.03, 0.012);
      }
      nextT += STEP; step++;
    }
  }
  function startMusic() {
    if (!init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (timer) return;
    nextT = ctx.currentTime + 0.05; step = 0;
    timer = setInterval(schedule, 50);
  }
  function setMuted(m) {
    muted = m;
    try { localStorage.setItem(KEY, m ? '1' : '0'); } catch (e) { /* ignore */ }
    if (m) { if (master) master.gain.value = 0; }
    else { startMusic(); master.gain.value = 0.5; }
  }
  const SFX = {
    flip: () => [0, 0.05].forEach((d, k) => tone('square', hz(84 + k * 5), ctx.currentTime + d, 0.07, 0.06)),
    pick: () => tone('square', hz(79), ctx.currentTime, 0.06, 0.05),
    coin: () => { tone('square', hz(88), ctx.currentTime, 0.08, 0.05); tone('square', hz(93), ctx.currentTime + 0.08, 0.25, 0.05); },
    open: () => [72, 76, 79, 84].forEach((n, k) => tone('square', hz(n), ctx.currentTime + k * 0.06, 0.1, 0.05)),
    win: () => [72, 76, 79, 84, 79, 84, 88].forEach((n, k) => tone('square', hz(n), ctx.currentTime + k * 0.09, 0.14, 0.06))
  };
  window.SOUND = {
    get muted() { return muted; },
    // call from any tap: starts the loop the first time unless muted
    wake() { if (!muted) startMusic(); },
    toggle() { setMuted(!muted); return muted; },
    sfx(name) { if (muted || !ctx || !SFX[name]) return; try { SFX[name](); } catch (e) { /* ignore */ } }
  };
})();
