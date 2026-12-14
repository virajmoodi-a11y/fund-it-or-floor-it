/* Fund It or Floor It: game logic. Static, no APIs. */
(function () {
  'use strict';

  // ---------- config ----------
  const STAGES = {
    seed:    { key: 'seed',    name: 'SEED' },
    seriesA: { key: 'seriesA', name: 'SERIES A' }
  };
  const FUND = 50;                       // one fund for every run, in Cr
  const CHEQUES = [0, 1, 2, 5, 8, 10];   // tap blocks, in Cr (0 = pass)
  const DEALS_PER_GAME = 5;
  const MAX_STAKE = 0.25; // no single cheque may buy more than 25% of a company
  const LIVE_URL = ''; // TODO: set to the GitHub Pages URL once deployed
  const SITE_URL = LIVE_URL || (location.origin + location.pathname.replace(/index\.html$/, ''));
  const ABOUT = {
    name: 'Viraj Pondkule',
    photo: 'assets/viraj.jpg',
    headline: 'Built a startup the wrong way. Now learning the right way.',
    // each entry: a paragraph (string, **bold** allowed) or a bullet list (array)
    body: [
      "I'm Viraj, a final-year Mechanical student at IIT Bombay. I've always liked building things, and I'm a sucker for good marketing content.",
      "So in third year I started **Popclozet**, a fashion rental platform for people who don't want to repeat outfits. I marketed it on Instagram, and it took off:",
      ['380k+ views in under a month', '1k+ followers'],
      "That traction got KNOT's founder to notice me, which led to a **3-month Founder's Office internship at KNOT**. Working there and meeting other founders showed me what I'd got wrong. Then I read Paul Graham's \"Do Things That Don't Scale\" and saw every one of my mistakes in it. My biggest lessons:",
      ['Find users before you build, and let them shape every step.', 'Make your first 100 users obsessed, not your first 10,000 aware.', 'Do it by hand before you automate it.'],
      "I want to build again in 2 to 3 years. First I want to see how great founders do it up close, and VC is the best seat for that. Meanwhile, I wrote a protein market thesis to test how I read a market."
    ],
    cta: 'You just diligenced a bunch of startups. Diligence me next.',
    links: [
      { label: 'EMAIL ME', url: 'mailto:23b2162@iitb.ac.in', primary: true },
      { label: 'MY PROTEIN MARKET THESIS', url: 'https://drive.google.com/drive/folders/1WZQjH4TPGlOvVRfwL2r8t-r9GlX6MU-O' }
    ]
  };

  const TYPES = [
    // checked in order; first match wins
    { id: 'tourist',  t: 'THE TOURIST',        d: 'You admired the road. You did not drive on it.', test: s => s.invested === 0 || s.spent <= s.fund * 0.2 },
    { id: 'oracle',   t: 'THE ORACLE',         d: 'Hindsight wishes it had your eye.',             test: s => s.fundX >= 5 },
    { id: 'sniper',   t: 'THE SNIPER',         d: 'Few shots. Big hit.',                            test: s => s.fundX >= 2 && s.invested <= 2 },
    { id: 'power',    t: 'POWER-LAW PILOT',    d: 'One winner paid for the potholes.',              test: s => s.fundX >= 2 },
    { id: 'steady',   t: 'THE STEADY HAND',    d: 'You beat the fixed deposit. Barely. Proudly.',   test: s => s.fundX >= 1 },
    { id: 'spray',    t: 'SPRAY AND PRAY',     d: 'You funded everything. The road funded nothing.', test: s => s.invested >= 5 },
    { id: 'romantic', t: 'THE ROMANTIC',       d: 'You loved the pitch. The P&L did not love you back.', test: () => true }
  ];

  // ---------- utils ----------
  const $app = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = n => {
    const r = Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 10) / 10;
    const [i, d] = String(Math.abs(r)).split('.');
    const last3 = i.slice(-3), rest = i.slice(0, -3);
    const grp = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3;
    return (r < 0 ? '-' : '') + grp + (d ? '.' + d : '');
  };
  const cr = n => '₹' + inr(n) + 'Cr';
  const xm = m => (m >= 10 ? Math.round(m) : Math.round(m * 10) / 10) + 'x';
  const fx = m => (m >= 100 ? Math.round(m) : m.toFixed(1)) + 'x';
  const pct = (c, v) => { const p = (c / v) * 100; return (p >= 1 ? p.toFixed(1) : p.toFixed(2)).replace(/\.?0+$/, '') + '%'; };
  const lbl = l => l ? `<span class="lbl" title="${{ F: 'Fact', E: 'Estimate', O: 'Observation', H: 'Hypothesis' }[l] || ''}">${esc(l)}</span>` : '';
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };

  // pixel art
  const TRUCK = (w = 56) => `<svg width="${w}" height="${w * 8 / 14}" viewBox="0 0 14 8" aria-hidden="true"><path fill="#E23A3A" d="M0 1h9v5H0zM9 3h4v1h1v2H9z"/><path fill="#9FE4F5" d="M10 4h2v1h-2z"/><path fill="#2B2238" d="M1 6h2v2H1zM10 6h2v2h-2z"/><path fill="#FFFFFF" d="M1 2h7v1H1z"/><path fill="#FFD23A" d="M3 3h3v2H3z"/></svg>`;
  const SUN = `<svg class="sun" viewBox="0 0 6 6" aria-hidden="true"><path fill="#FFF1B8" d="M1 0h4v1h1v4h-1v1H1V5H0V1h1z"/></svg>`;
  const LOCK = `<svg width="12" height="14" viewBox="0 0 6 7" aria-hidden="true"><path fill="#2B2238" d="M1 0h4v1h1v2H5V1H1v2H0V1h1zM0 3h6v4H0z"/></svg>`;
  const ENV = (w = 72) => `<svg class="env" width="${w}" height="${w * 0.75}" viewBox="0 0 12 9" aria-hidden="true"><path fill="#FFF1B8" d="M0 0h12v9H0z"/><path fill="#2B2238" d="M0 0h12v1H0zM0 8h12v1H0zM0 0h1v9H0zM11 0h1v9h-1zM1 1h1v1H1zM2 2h1v1H2zM3 3h1v1H3zM4 4h1v1H4zM10 1h1v1h-1zM9 2h1v1H9zM8 3h1v1H8zM7 4h1v1H7zM5 5h2v1H5z"/><path fill="#E23A3A" d="M5 4h2v2H5z"/></svg>`;
  const TROPHY = `<svg width="76" height="76" viewBox="0 0 10 10" aria-hidden="true"><path fill="#FFD23A" d="M2 0h6v1h2v2H9v1H8v1H7v1H6v1h1v1h1v2H2V8h1V7h1V6H3V5H2V4H1V3H0V1h2z"/><path fill="#FFF1B8" d="M3 1h1v3H3z"/><path fill="#E0A21A" d="M2 8h6v2H2z"/></svg>`;

  // ---------- data ----------
  let DB = [];
  async function loadData() {
    if (Array.isArray(window.STARTUPS)) return window.STARTUPS;
    const r = await fetch('data/startups.json', { cache: 'no-cache' });
    return r.json();
  }
  function valid(s) {
    return s && s.id && STAGES[s.stage] && s.valuationCr > 0 && Array.isArray(s.chips) && s.chips.length >= 3 &&
      s.reveal && typeof s.reveal.multiple === 'number';
  }

  function buildDeck() {
    const seen = new Set(store.get('vcg_seen', []));
    const pool = DB.slice();
    let fresh = pool.filter(s => !seen.has(s.id));
    if (fresh.length < DEALS_PER_GAME) { // seen most of them: reset memory for this pool
      pool.forEach(s => seen.delete(s.id));
      fresh = pool;
    }
    fresh = shuffle(fresh);
    const pick = [];
    const take = f => { const i = fresh.findIndex(f); if (i >= 0) pick.push(fresh.splice(i, 1)[0]); };
    // try to guarantee at least one winner and one dead in the deck
    if (!pick.some(s => s.reveal.outcome === 'winner')) take(s => s.reveal.outcome === 'winner');
    if (!pick.some(s => s.reveal.outcome === 'dead')) take(s => s.reveal.outcome === 'dead');
    while (pick.length < DEALS_PER_GAME && fresh.length) pick.push(fresh.shift());
    const deck = shuffle(pick).slice(0, DEALS_PER_GAME);
    deck.forEach(s => seen.add(s.id));
    store.set('vcg_seen', [...seen]);
    return deck;
  }

  // ---------- state ----------
  let G = null;
  const remaining = () => G.fund - G.moves.reduce((a, m) => a + (m.cheque || 0), 0);

  function newGame() {
    keepScoreQuiet = false;
    G = { fund: FUND, deck: buildDeck(), i: 0, moves: [], opened: [] };
    G.moves = G.deck.map(() => ({ cheque: null, flipped: [] }));
  }

  // ---------- screens ----------
  function render(html, cls = '', keep) {
    const sc = $app.querySelector('.screen'), top = sc ? sc.scrollTop : 0, wy = window.scrollY;
    $app.innerHTML = `<section class="screen ${cls} ${keep ? 'still' : ''}">${html}</section>` + muteBtn();
    render.bindMute();
    if (keep) { $app.querySelector('.screen').scrollTop = top; window.scrollTo(0, wy); return; }
    $app.scrollTop = 0; window.scrollTo(0, 0);
    const first = $app.querySelector('[data-autofocus]');
    if (first) first.focus({ preventScroll: true });
  }
  const SPK = '<path fill="currentColor" d="M1 3h2V2h1V1h1v8H4V8H3V7H1z"/>';
  function muteBtn() {
    const m = !window.SOUND || SOUND.muted;
    return `<button id="mute" class="mute" aria-label="${m ? 'Turn music on' : 'Turn music off'}" aria-pressed="${!m}"><svg width="20" height="20" viewBox="0 0 10 10" aria-hidden="true">${SPK}${m ? '<path fill="currentColor" d="M6 3h1v1H6zM8 3h1v1H8zM7 4h1v2H7zM6 6h1v1H6zM8 6h1v1H8z"/>' : '<path fill="currentColor" d="M6 4h1v2H6zM8 2h1v6H8z"/>'}</svg></button>`;
  }
  render.bindMute = () => { const b = $app.querySelector('#mute'); if (b) b.addEventListener('click', e => { e.stopPropagation(); window.SOUND && SOUND.toggle(); b.outerHTML = muteBtn(); render.bindMute(); }); };
  document.addEventListener('pointerdown', () => { window.SOUND && SOUND.wake(); }, { passive: true });
  const sfx = n => window.SOUND && SOUND.sfx(n);
  function on(sel, ev, fn) { $app.querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn)); }
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    $app.appendChild(t); setTimeout(() => t.remove(), 1800);
  }

  function landing() {
    const last = store.get('vcg_last', null);
    render(`
      <h1 class="title">FUND IT<br><em>OR FLOOR IT</em></h1>
      <p class="subtitle">You get ${cr(FUND)}. 5 real Indian startups at their real price. Names hidden. Pick your bets.</p>
      <div class="stats-strip"><span>5 DEALS</span><span>REAL STARTUPS</span><span>2 MIN</span></div>
      <div class="land-scene">
        <div class="cl" style="left:8%;top:12%"></div><div class="cl" style="left:62%;top:30%"></div>
        <div class="bld" style="left:6%;width:54px;height:120px"></div><div class="bld" style="left:22%;width:40px;height:170px"></div>
        <div class="bld" style="left:64%;width:60px;height:140px"></div><div class="bld" style="left:84%;width:44px;height:190px"></div>
        <div class="coin" style="left:24%;bottom:150px"></div>
        <div class="coin" style="left:46%;bottom:190px;animation-delay:-.3s"></div>
        <div class="coin" style="left:70%;bottom:160px;animation-delay:-.6s"></div>
        ${last ? `<div class="last">LAST RUN: ${last.x.toFixed(1)}x</div>` : ''}
        <div class="grass"></div><div class="road"></div>
        <div class="truck-big">${TRUCK(112)}</div>
      </div>
      <div class="land-cta">
        <button class="btn btn-red" id="start" data-autofocus>START ▶</button>
        <button class="btn btn-sm" id="about">WHO MADE THIS?</button>
      </div>`, 'landing');
    on('#start', 'click', start);
    on('#about', 'click', () => about(false));
  }

  function start() { newGame(); howTo(); }

  function howTo() {
    render(`<div class="pad">
      <h1 class="h">HOW TO DRIVE</h1>
      <div class="howto">
        <div class="how"><span class="n">1</span><div><b>FLIP 3 TILES</b><span>4 clues per startup. You only get 3.</span></div></div>
        <div class="how"><span class="n">2</span><div><b>WRITE A CHEQUE</b><span>Pass, or ₹1-10Cr at the real price and round.</span></div></div>
        <div class="how"><span class="n">3</span><div><b>DRIVE ON</b><span>Fuel = your ${cr(G.fund)}. Unused fuel counts 1x.</span></div></div>
        <div class="how"><span class="n">★</span><div><b>OPEN ENVELOPES</b><span>See who they were and what really happened.</span></div></div>
      </div>
      <div class="timer mt-auto"><i></i></div>
      <button class="btn btn-red" id="go" data-autofocus>LET'S GO ▶</button>
    </div>`);
    const t = setTimeout(() => { if (document.getElementById('go')) deal(); }, 5200);
    on('#go', 'click', () => { clearTimeout(t); deal(); });
  }

  function hud(prevIdx) {
    const fuel = remaining(), pctLeft = Math.max(0, fuel / G.fund * 100);
    const pos = i => `calc(${(i / (DEALS_PER_GAME - 1)) * 100}% )`;
    const stops = G.deck.map((_, i) => {
      if (i === G.i) return '';
      const m = G.moves[i];
      const cls = i < G.i ? (m.cheque ? 'done' : 'passed') : '';
      return `<span class="stop ${cls}" style="left:${pos(i)}">${i < G.i ? (m.cheque ? '✓' : '–') : i + 1}</span>`;
    }).join('');
    const truckAt = prevIdx == null ? G.i : prevIdx;
    return `<div class="hud">
      ${SUN}<span class="hc" style="top:52px;animation-duration:26s"></span><span class="hc s" style="top:34px;animation-duration:38s;animation-delay:-20s"></span>
      <div class="fuel"><span>FUEL</span><div class="bar"><i class="${pctLeft < 25 ? 'low' : ''}" style="width:${pctLeft}%"></i></div><b>${cr(fuel)}</b></div>
      <div class="grass"><i class="tuft" style="left:12%"></i><i class="tuft" style="left:47%;animation-delay:-.6s"></i><i class="tuft" style="left:81%;animation-delay:-1.1s"></i></div><div class="road moving"></div>
      <div class="stops">${stops}<span class="truck" id="truck" style="left:${pos(truckAt)}">${TRUCK(52)}</span></div>
    </div>`;
  }

  function deal(prevIdx, justFlipped, keep) {
    const s = G.deck[G.i], m = G.moves[G.i];
    const fuelLeft = remaining() + (m.cheque || 0);
    const tiles = s.chips.slice(0, 4).map((c, k) => {
      const open = m.flipped.includes(k);
      if (open) {
        return `<div class="tile open c${k} ${c.flag ? 'flag' : ''} ${k === justFlipped ? 'just' : ''}" role="group" aria-label="${esc(c.q)}: ${esc(c.a)}">
          <span class="q">${esc(c.q)}</span><span class="a ${String(c.a).length > 12 ? 'long' : ''}">${esc(c.a)}</span><small>${lbl(c.label)}</small></div>`;
      }
      const locked = m.flipped.length >= 3;
      return `<button class="tile ${locked ? 'locked' : ''}" data-chip="${k}" ${locked ? 'disabled aria-disabled="true"' : ''} aria-label="Flip: ${esc(c.q)}">
        <span class="qm">?</span><span class="q">${esc(c.q)}</span></button>`;
    }).join('');
    const pips = [0, 1, 2].map(k => `<span class="${k < m.flipped.length ? 'on' : ''}"></span>`).join('');
    const blocks = CHEQUES.map((amt, k) => {
      const pressed = (m.cheque === null ? null : m.cheque) === amt && m.cheque !== null;
      const tooBig = amt / s.valuationCr > MAX_STAKE + 1e-9;
      const dis = amt > fuelLeft + 1e-9 || tooBig;
      return `<button class="blk ${k === 0 ? 'pass' : ''}" data-amt="${amt}" aria-pressed="${pressed}" ${dis ? 'disabled' : ''} ${tooBig ? 'title="Over 25% of the company"' : ''}>${k === 0 ? 'PASS' : amt}${k === 0 ? '' : '<small>CR</small>'}</button>`;
    }).join('');
    const stake = m.cheque ? `${cr(m.cheque)} = ${pct(m.cheque, s.valuationCr)} stake` : (m.cheque === 0 ? 'Passing. Brave.' : 'Tap a block');
    const last = G.i === G.deck.length - 1;
    render(`${hud(prevIdx)}
      <div class="pad">
        <div class="deal">
          <span class="emo" aria-hidden="true">${esc(s.emoji || '🚀')}</span>
          <div class="mid">
            <div class="round ${esc(s.stage)}">${esc(STAGES[s.stage].name)} ROUND</div>
            <div class="sector">${esc(s.sector).toUpperCase()}</div>
            <div class="one">${esc(s.oneLiner)}</div>
            <div class="meta">${esc(s.year)} · ${esc(s.city)}</div>
          </div>
          <div class="price"><small>${LOCK}price</small><b>${cr(s.valuationCr)}</b><small style="margin-top:4px">${lbl(s.valuationLabel)}</small></div>
        </div>
        <div class="sec-head"><span>FLIP 3 TILES</span><span class="pips" aria-label="${m.flipped.length} of 3 flipped">${pips}</span></div>
        <div class="tiles">${tiles}</div>
        <div class="sec-head cheque-head"><span>YOUR CHEQUE</span><span style="font-family:var(--body)">${stake}</span></div>
        <div class="blocks" role="group" aria-label="Cheque size in crore">${blocks}</div>
        ${CHEQUES.some(a => a / s.valuationCr > MAX_STAKE + 1e-9) ? '<div class="note" style="margin-top:-4px">Max 25% of any company. Founders need some too.</div>' : ''}
        <button class="btn btn-red mt-auto" id="drive" ${m.cheque === null ? 'disabled' : ''}>${last ? 'LAST STOP ▶' : 'DRIVE ON ▶'}</button>
        <div class="note">Deal ${G.i + 1} of ${G.deck.length} · price source: ${esc(s.valuationSource && s.valuationSource.name)}</div>
      </div>`, '', keep);
    if (prevIdx != null) requestAnimationFrame(() => requestAnimationFrame(() => {
      const t = document.getElementById('truck'); if (t) t.style.left = `calc(${(G.i / (DEALS_PER_GAME - 1)) * 100}%)`;
    }));
    on('[data-chip]', 'click', e => {
      const k = +e.currentTarget.dataset.chip;
      if (m.flipped.length < 3 && !m.flipped.includes(k)) { m.flipped.push(k); sfx('flip'); deal(null, k, true); }
    });
    on('[data-amt]', 'click', e => { m.cheque = +e.currentTarget.dataset.amt; sfx('pick'); deal(null, null, true); });
    on('#drive', 'click', sealed);
  }

  function sealed() {
    const s = G.deck[G.i], m = G.moves[G.i];
    const last = G.i === G.deck.length - 1;
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-label="Sealed envelope">
      ${ENV(84)}
      <h2>${m.cheque ? `${cr(m.cheque)} IN` : 'PASSED'}</h2>
      <p>${esc(s.teaser || 'Sealed until the end of the road.')}</p>
      <button class="btn btn-yellow" id="next">${last ? 'OPEN ENVELOPES ▶' : 'NEXT DEAL ▶'}</button>
    </div>`;
    $app.appendChild(ov);
    if (m.cheque) sfx('coin');
    const b = ov.querySelector('#next'); b.focus();
    b.addEventListener('click', () => {
      if (last) return reveal();
      const prev = G.i; G.i++; deal(prev);
    });
  }

  function result(i) {
    const s = G.deck[i], m = G.moves[i], c = m.cheque || 0;
    return { s, cheque: c, value: c * s.reveal.multiple };
  }

  function envCard(i, just) {
    const { s, cheque, value } = result(i), r = s.reveal;
    if (!G.opened.includes(i)) {
      return `<button class="envc sealed" data-open="${i}">${ENV(44)}<span class="info"><b class="px" style="font-size:10px">#${i + 1}</b> ${esc(s.sector)}<br><small>${cheque ? cr(cheque) + ' in' : 'passed'}</small></span><span class="tap">OPEN</span></button>`;
    }
    const gain = cheque ? `${cr(cheque)} ▶ ${cr(value)}` : 'PASSED';
    return `<div class="envc open ${just ? 'just' : ''}">
      <div class="top"><div><div class="nm">${esc(r.realName)}</div><div class="hl">${esc(r.headline)}</div></div><span class="badge ${esc(r.outcome)}">${esc(r.outcome).toUpperCase()}</span></div>
      <div class="nums">
        <div class="num"><small>Return ${lbl(r.multipleLabel)}</small><b class="${r.multiple >= 1 ? 'g' : 'r'}">${xm(r.multiple)}</b></div>
        <div class="num"><small>You</small><b class="${gain.length > 16 ? 'long' : ''}">${gain}</b></div>
      </div>
      <div class="lesson"><span class="tag">${esc(r.lessonTag)}</span><span>${esc(r.lesson)}</span></div>
      <div class="src">Source: ${r.source && r.source.url && r.source.url !== '#' ? `<a href="${esc(r.source.url)}" target="_blank" rel="noopener">${esc(r.source.name)}</a>` : esc(r.source && r.source.name)}${s.valuationSource && s.valuationSource.url && s.valuationSource.url !== '#' ? ` · Price: <a href="${esc(s.valuationSource.url)}" target="_blank" rel="noopener">${esc(s.valuationSource.name)}</a>` : ''}</div>
    </div>`;
  }

  function reveal(justOpened) {
    const all = G.opened.length === G.deck.length;
    render(`<div class="pad">
      <h1 class="h">OPEN THE<br>ENVELOPES</h1>
      <div class="env-list">${G.deck.map((_, i) => envCard(i, i === justOpened)).join('')}</div>
      ${all ? '<button class="btn btn-red" id="score" data-autofocus>SEE MY SCORE ▶</button>'
            : '<button class="btn btn-yellow" id="openall">OPEN ALL</button>'}
    </div>`, '', justOpened != null);
    on('[data-open]', 'click', e => {
      const i = +e.currentTarget.dataset.open; G.opened.push(i); sfx('open'); reveal(i);
    });
    on('#openall', 'click', () => { G.opened = G.deck.map((_, i) => i); reveal(); });
    on('#score', 'click', score);
  }

  function computeScore() {
    const rs = G.deck.map((_, i) => result(i));
    const spent = rs.reduce((a, r) => a + r.cheque, 0);
    const unspent = G.fund - spent;
    const value = rs.reduce((a, r) => a + r.value, 0) + unspent;
    const invested = rs.filter(r => r.cheque > 0);
    const passed = rs.filter(r => r.cheque === 0);
    const best = invested.slice().sort((a, b) => b.s.reveal.multiple - a.s.reveal.multiple)[0] || null;
    const miss = passed.slice().sort((a, b) => b.s.reveal.multiple - a.s.reveal.multiple)[0] || null;
    const worstBet = invested.slice().sort((a, b) => a.s.reveal.multiple - b.s.reveal.multiple)[0] || null;
    const topX = Math.max(...rs.map(r => r.s.reveal.multiple));
    const topDeal = rs.find(r => r.s.reveal.multiple === topX);
    // perfect hindsight: max cheque into every deal that returned more than 1x, given fuel
    const maxC = Math.max(...CHEQUES);
    let fuel = G.fund, perfect = 0;
    rs.slice().sort((a, b) => b.s.reveal.multiple - a.s.reveal.multiple).forEach(r => {
      if (r.s.reveal.multiple > 1 && fuel > 0) { const c = Math.min(Math.max(...CHEQUES.filter(a => a / r.s.valuationCr <= MAX_STAKE + 1e-9)), fuel); perfect += c * r.s.reveal.multiple; fuel -= c; }
    });
    perfect += fuel;
    const sc = { rs, spent, unspent, value, fund: G.fund, fundX: value / G.fund, invested: invested.length, best, miss, worstBet, topX, topDeal, perfect };
    sc.type = TYPES.find(t => t.test(sc));
    return sc;
  }

  function shareText(sc) {
    const verb = sc.value >= sc.fund ? 'turned' : 'turned (well, shrank)';
    return `I ${verb} ${cr(sc.fund)} into ${cr(sc.value)} as a VC. ${fx(sc.fundX)}. Investor type: ${sc.type.t}. 🚚\nCan you beat me? ${SITE_URL}`;
  }

  let keepScoreQuiet = false;
  function confetti(n) {
    const cols = ['#E23A3A', '#FFD23A', '#3EC26B', '#9FE4F5', '#FFFFFF'];
    return `<div class="confetti" aria-hidden="true">${Array.from({ length: n }, (_, i) =>
      `<i style="left:${Math.random() * 100}%;background:${cols[i % cols.length]};animation-duration:${2.5 + Math.random() * 3}s;animation-delay:${-Math.random() * 5}s"></i>`).join('')}</div>`;
  }
  function score() {
    const sc = computeScore();
    const tiles = sc.rs.map(r => {
      const m = r.s.reveal.multiple;
      const cls = !r.cheque ? 'pass' : m >= 2 ? 'win' : m >= 1 ? 'mid' : 'loss';
      const shortName = r.s.reveal.realName.replace(/^SAMPLE\s+/, '');
      return `<div class="dt ${cls}"><b class="${r.cheque && xm(m).length > 4 ? 'long' : ''}">${r.cheque ? xm(m) : 'PASS'}</b><span title="${esc(r.s.reveal.realName)}">${esc(shortName)}</span></div>`;
    }).join('');
    const missCard = sc.miss && sc.miss.s.reveal.multiple > 1
      ? `<div class="stat"><div>Skipped</div><b class="r">${xm(sc.miss.s.reveal.multiple)}</b><small>${esc(sc.miss.s.reveal.realName)}</small></div>`
      : sc.worstBet ? `<div class="stat"><div>Worst bet</div><b class="r">${xm(sc.worstBet.s.reveal.multiple)}</b><small>${esc(sc.worstBet.s.reveal.realName)}</small></div>`
      : `<div class="stat"><div>Worst miss</div><b>none</b><small>Clean road</small></div>`;
    const bestCard = sc.best
      ? `<div class="stat"><div>Best hit</div><b class="g">${xm(sc.best.s.reveal.multiple)}</b><small>${esc(sc.best.s.reveal.realName)}</small></div>`
      : `<div class="stat"><div>Best hit</div><b>none</b><small>No cheques written</small></div>`;
    const couldBe = sc.unspent * sc.topX;
    render(`<div class="pad">
      ${confetti(sc.fundX >= 1 ? 26 : 0)}
      <div style="text-align:center" class="px">ROUTE COMPLETE!</div>
      <div class="score-top">${TROPHY}<div><div class="score-big ${fx(sc.fundX).length > 5 ? 'long' : ''}">${fx(sc.fundX)}</div><div class="score-sub">${cr(sc.fund)} ▶ ${cr(sc.value)}</div></div></div>
      <div class="itype">${sc.type.t}</div>
      <p class="itype-d">${sc.type.d}</p>
      <div class="dtiles">${tiles}</div>
      <div class="row2">${bestCard}${missCard}</div>
      ${sc.unspent > 0 ? `<div class="unused"><span>Unused fuel ${cr(sc.unspent)}<br><small style="font-weight:400">counted at 1x</small></span><span>IN ${esc((sc.topDeal.s.reveal.realName || '').replace(/^SAMPLE\s+/, '').toUpperCase())}:<br>${cr(couldBe)}</span></div>` : ''}
      <div class="unused" style="background:var(--white)"><span>Perfect hindsight</span><span>${cr(sc.perfect)}</span></div>
      <div class="row2 mt-auto">
        <button class="btn btn-sm btn-yellow" id="share">SHARE SCORE</button>
        <button class="btn btn-sm" id="again">NEW ROUTE</button>
      </div>
      <button class="btn btn-red" id="meet">MEET VIRAJ ▶</button>
    </div>`);
    if (!keepScoreQuiet) { keepScoreQuiet = true; setTimeout(() => sfx(sc.fundX >= 1 ? 'win' : 'pick'), 150); }
    store.set('vcg_last', { x: sc.fundX, type: sc.type.id, at: Date.now() });
    on('#again', 'click', start);
    on('#meet', 'click', () => about(true));
    on('#share', 'click', () => share(sc));
  }

  // share image: 1080x1350 pixel card drawn on canvas
  async function shareImage(sc) {
    try { await document.fonts.load('40px "Press Start 2P"'); await document.fonts.load('700 40px "Pixelify Sans"'); } catch (e) { /* fallback font */ }
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const P = '"Press Start 2P", monospace', B = '"Pixelify Sans", sans-serif';
    const rect = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    rect('#FFC27A', 0, 0, W, H);
    rect('#FFF1B8', 900, 990, 90, 90);
    rect('#7BCB5A', 0, H - 260, W, 260); rect('#4F9A3A', 0, H - 260, W, 10);
    rect('#4A4458', 0, H - 170, W, 70);
    for (let i = 0; i < W; i += 60) rect('#fff', i, H - 138, 30, 6);
    // truck
    const tx = 420, ty = H - 230, s = 16;
    const px = (col, a, b, w, h) => rect(col, tx + a * s, ty + b * s, w * s, h * s);
    px('#E23A3A', 0, 1, 9, 5); px('#E23A3A', 9, 3, 4, 1); px('#E23A3A', 9, 4, 5, 2); px('#9FE4F5', 10, 4, 2, 1);
    px('#2B2238', 1, 6, 2, 2); px('#2B2238', 10, 6, 2, 2); px('#fff', 1, 2, 7, 1); px('#FFD23A', 3, 3, 3, 2);
    x.textAlign = 'center'; x.fillStyle = '#2B2238';
    x.font = `40px ${P}`; x.fillText('FUND IT OR FLOOR IT', W / 2, 130);
    x.font = `36px ${B}`; x.fillText(`${cr(G.fund)} FUND · 5 DEALS`, W / 2, 200);
    x.font = `150px ${P}`; x.fillStyle = '#2B2238'; x.fillText(fx(sc.fundX), W / 2 + 8, 418);
    x.fillStyle = '#E23A3A'; x.fillText(fx(sc.fundX), W / 2, 410);
    x.fillStyle = '#2B2238'; x.font = `40px ${P}`; x.fillText(`${cr(sc.fund)} > ${cr(sc.value)}`, W / 2, 500);
    // type badge
    x.font = `44px ${P}`; const tw = x.measureText(sc.type.t).width + 80;
    rect('#FFD23A', (W - tw) / 2 - 8, 560 - 8, tw + 16, 116); rect('#2B2238', (W - tw) / 2, 560, tw, 100);
    x.fillStyle = '#FFD23A'; x.fillText(sc.type.t, W / 2, 632);
    // deal tiles
    const tW = 176, gap = 20, start = (W - (tW * 5 + gap * 4)) / 2;
    sc.rs.forEach((r, i) => {
      const m = r.s.reveal.multiple, col = !r.cheque ? '#FFFFFF' : m >= 2 ? '#3EC26B' : m >= 1 ? '#9FE4F5' : '#FFB27A';
      const a = start + i * (tW + gap), b = 720;
      rect('#2B2238', a, b, tW, 150); rect(col, a + 8, b + 8, tW - 16, 134);
      x.fillStyle = '#2B2238'; const lab = r.cheque ? xm(m) : 'PASS'; x.font = `${lab.length > 4 ? 26 : 34}px ${P}`; x.fillText(lab, a + tW / 2, b + 70);
      x.font = `700 28px ${B}`; x.fillText(r.s.reveal.realName.replace(/^SAMPLE\s+/, '').slice(0, 10), a + tW / 2, b + 120);
    });
    x.fillStyle = '#2B2238'; x.font = `30px ${P}`; x.fillText('CAN YOU BEAT ME?', W / 2, 960);
    x.fillStyle = '#fff'; x.font = `700 34px ${B}`; x.fillText(SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), W / 2, H - 40);
    return new Promise(res => c.toBlob(res, 'image/png'));
  }

  async function share(sc) {
    const text = shareText(sc);
    let file = null;
    try { const blob = await shareImage(sc); if (blob) file = new File([blob], 'my-vc-score.png', { type: 'image/png' }); } catch (e) { /* no image */ }
    if (navigator.share) {
      try {
        if (file && navigator.canShare && navigator.canShare({ files: [file], text })) await navigator.share({ files: [file], text });
        else await navigator.share({ text });
        return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    // no share sheet (most desktops, previews): copy the brag text + link, save the image where allowed
    try { await navigator.clipboard.writeText(text); toast('SCORE + LINK COPIED'); }
    catch (e) { showText(text); }
    if (file) {
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { /* blocked */ }
    }
  }
  function showText(text) {
    const ov = document.createElement('div'); ov.className = 'overlay';
    ov.innerHTML = `<div class="dialog"><h2>COPY + PASTE</h2><textarea readonly rows="5" style="width:100%;font:16px var(--body);padding:8px">${esc(text)}</textarea><button class="btn btn-yellow">DONE</button></div>`;
    $app.appendChild(ov); ov.querySelector('textarea').select(); ov.querySelector('button').onclick = () => ov.remove();
  }

  function about(fromScore) {
    const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    const body = ABOUT.body.map(x => Array.isArray(x)
      ? `<ul>${x.map(li => `<li>${md(li)}</li>`).join('')}</ul>` : `<p>${md(x)}</p>`).join('');
    render(`<div class="pad">
      <div class="about-card">
        <div class="about-top">
          <span class="avatar"><img src="${esc(ABOUT.photo)}" alt="${esc(ABOUT.name)}" onerror="this.remove()"></span>
          <div><div class="px" style="font-size:11px;line-height:1.5">${esc(ABOUT.name.toUpperCase())}</div><div style="font-size:13px;opacity:.75">IIT Bombay · ex-Founder's Office, KNOT</div></div>
        </div>
        <h2>${esc(ABOUT.headline)}</h2>
        ${body}
      </div>
      <div class="dialog cta"><p>${esc(ABOUT.cta)}</p></div>
      <div class="links">${ABOUT.links.map(l => `<a class="btn ${l.primary ? 'btn-yellow' : 'btn-sm'}" href="${esc(l.url)}" ${l.url.startsWith('mailto:') ? '' : 'target="_blank" rel="noopener"'}>${esc(l.label)} ▶</a>`).join('')}</div>
      <p class="note" style="text-align:left">Data: public reports (Inc42, Entrackr, YourStory, Tracxn and others). Labels: F fact, E estimate, O observation, H hypothesis. Returns ignore dilution. Jokes are about companies, never founders.</p>
      <button class="btn btn-red" id="play">${fromScore ? 'PLAY AGAIN ▶' : 'PLAY ▶'}</button>
      <button class="btn btn-sm" id="back">◀ ${fromScore ? 'MY SCORE' : 'BACK'}</button>
    </div>`);
    on('#play', 'click', start);
    on('#back', 'click', fromScore ? score : landing);
  }

  // ---------- boot ----------
  loadData().then(d => {
    DB = (d || []).filter(valid);
    if (!DB.length) throw new Error('no valid startups');
    landing();
  }).catch(err => {
    console.error(err);
    render(`<div class="pad"><h1 class="h">ENGINE TROUBLE</h1><p>Couldn't load the startup list. If you opened this file directly, run it through a local server or make sure data/startups.js exists.</p></div>`);
  });

  // test hook
  window.__vcg = { get state() { return G; }, computeScore: () => computeScore() };
})();
