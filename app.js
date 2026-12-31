const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const S = {
  clips: [], tl: [], dur: 0, cur: 0, play: false, rate: 1, raf: 0, lastT: 0, selId: null,
  jl: 750, emo: 68, pace: 'joyful', trans: 'dissolve', lut: 'golden', aspect: 2.39,
  con: 114, sat: 120, exp: 102, vig: 42, zoom: 8, scoreMood: 'uplift', vol: .35,
  title: 'THE GOLDEN HORIZON', audioCtx: null, master: null, dest: null, oscs: [], activeVid: null
};

const SHOTS = ['Aerial Horizon', 'Golden Close-Up', 'Steadicam Glide', 'City Neon Rain', 'Ocean Sunset', 'Mountain Dawn', 'Portrait Smile', 'Starlight Wide'];
const MOODS = ['Joy', 'Wonder', 'Warmth', 'Triumph', 'Serenity', 'Inspiration'];
const LINES = [
  '“Some moments are meant to be felt, not rushed.”',
  '“Every horizon opens when we choose to look up.”',
  '“Light finds a way through every frame.”',
  '“Together, the story becomes unforgettable.”',
  '“Hold on the smile—let the music carry it.”',
  ''
];
const LUTS = {
  golden: { sky1: '#0f172a', sky2: '#b45309', sun: '#fde68a', hill: '#1c1917' },
  kodak:  { sky1: '#1b263b', sky2: '#d97706', sun: '#fef3c7', hill: '#111827' },
  teal:   { sky1: '#083344', sky2: '#ea580c', sun: '#fed7aa', hill: '#090d16' },
  noir:   { sky1: '#18181b', sky2: '#52525b', sun: '#f4f4f5', hill: '#09090b' },
  neon:   { sky1: '#0f0728', sky2: '#be185d', sun: '#67e8f9', hill: '#050314' }
};
const CHORDS = {
  uplift: [261.63, 329.63, 392.00, 493.88],
  warm:   [220.00, 277.18, 329.63, 415.30],
  epic:   [146.83, 220.00, 293.66, 349.23],
  chill:  [196.00, 246.94, 293.66, 369.99]
};
const STARS = Array.from({ length: 55 }, () => [Math.random(), Math.random() * .55, .6 + Math.random() * 1.4]);

const fmt = s => [s / 3600, (s % 3600) / 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');
const log = m => { const el = $('#aiLog'); el.innerHTML += `<div><b>[${fmt(S.cur)}]</b> ${m}</div>`; el.scrollTop = el.scrollHeight; };

function loadTemplate(kind) {
  const cfg = kind === 'batch' ? [2500, 18000, '2,500-VIDEO BATCH'] : kind === 'doc' ? [360, 2700, 'DOCUMENTARY CUT'] : [1440, 10800, '3-HR FEATURE FILM'];
  const [count, targetSec, label] = cfg;
  S.clips = Array.from({ length: count }, (_, i) => {
    const act = i < count * .25 ? 1 : i < count * .75 ? 2 : 3;
    const dur = +((targetSec / count) * (.7 + Math.random() * .6)).toFixed(2);
    const emo = Math.min(99, Math.round((act === 1 ? 58 : act === 2 ? 75 : 91) + (Math.random() * 18 - 9)));
    return {
      id: i + 1, name: `SCENE_${String(i + 1).padStart(4, '0')}.mov`,
      shot: SHOTS[i % SHOTS.length], mood: MOODS[i % MOODS.length],
      act, dur, emo, hue: (i * 29 + 18) % 360, line: LINES[i % LINES.length], url: null
    };
  });
  $('#mTitle').textContent = label;
  $('#rStatus').textContent = `${label} ready — ${count.toLocaleString()} scenes`;
  log(`Loaded ${count.toLocaleString()} scenes (${label}).`);
  renderBins(); runPipeline();
}

async function runPipeline() {
  if (!S.clips.length) return;
  const stages = [['1/4 Story Arc & Emotion...', 28], ['2/4 Continuity & Eye-Line...', 56], ['3/4 J/L-Cuts & Dissolves...', 82], ['4/4 Color & Score Master...', 100]];
  const t0 = performance.now();
  for (const [txt, pct] of stages) {
    $('#pStage').textContent = txt; $('#pFill').style.width = pct + '%'; $('#pPct').textContent = pct + '%';
    await new Promise(r => setTimeout(r, 80));
  }
  const mult = S.pace === 'slow' ? 1.35 : S.pace === 'action' ? .62 : S.pace === 'joyful' ? 1.08 : 1;
  let t = 0;
  S.tl = S.clips
    .filter((c, i) => c.emo >= S.emo * .65 || i % 4 === 0)
    .map((c, i) => {
      const d = Math.max(1.5, +(c.dur * mult).toFixed(2));
      const item = { ...c, start: t, end: t + d, jl: i > 0 ? S.jl / 1000 : 0 };
      t += d; return item;
    });
  retime();
  const cps = Math.round(S.clips.length / Math.max(.04, (performance.now() - t0) / 1000));
  $('#sClips').textContent = S.clips.length.toLocaleString();
  $('#sSpeed').textContent = cps.toLocaleString();
  $('#pStage').textContent = `Ready · ${S.tl.length.toLocaleString()} cuts`;
  log(`Assembled ${S.tl.length} cuts (${fmt(S.dur)}) at ${cps.toLocaleString()} clips/s.`);
  drawArc(); drawTL(); drawFrame();
}

function retime() {
  let t = 0;
  for (const c of S.tl) { const d = c.end - c.start; c.start = t; c.end = t + d; t += d; }
  S.dur = t; S.cur = Math.min(S.cur, S.dur);
  $('#sDur').textContent = fmt(S.dur);
  $('#tlInfo').textContent = `${S.tl.length.toLocaleString()} cuts · ${fmt(S.dur)}`;
}

function renderBins() {
  const q = $('#qSearch').value.toLowerCase();
  const list = S.clips.filter(c => !q || (c.name + c.shot + c.mood).toLowerCase().includes(q));
  $('#clipList').innerHTML = list.slice(0, 90).map(c =>
    `<div class="item${S.selId === c.id ? ' on' : ''}" data-id="${c.id}"><div><b>${c.name}</b><small>${c.shot} · ${c.mood} · ${c.dur}s</small></div><span class="badge">${c.emo}%</span></div>`
  ).join('') + (list.length > 90 ? `<div class="item"><small>+ ${(list.length - 90).toLocaleString()} more clips</small></div>` : '');

  $('#scriptList').innerHTML = S.tl.slice(0, 80).map(c =>
    `<div class="item${S.selId === c.id ? ' on' : ''}" data-id="${c.id}"><div><b>${fmt(c.start)} · ${c.shot}</b><small>${c.line || '(Visual Moment)'}</small></div></div>`
  ).join('');
}

function findCut(t) {
  let lo = 0, hi = S.tl.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1, c = S.tl[m];
    if (t < c.start) hi = m - 1; else if (t >= c.end) lo = m + 1; else return c;
  }
  return S.tl[0] || null;
}

function drawScene(ctx, w, h, cut, p) {
  const lut = LUTS[S.lut];
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, lut.sky1);
  g.addColorStop(.62, `hsl(${cut.hue}, 46%, 24%)`);
  g.addColorStop(1, lut.sky2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

  // Twinkling sky stars / bokeh
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  STARS.forEach(([sx, sy, r]) => ctx.fillRect((sx * w + p * 18) % w, sy * h, r, r));

  // Moving Sun / Moon + Volumetric God-Ray Glow
  const fx = w * (.26 + p * .48), fy = h * (.34 + Math.sin(p * Math.PI) * .06);
  const rad = ctx.createRadialGradient(fx, fy, 8, fx, fy, w * .38);
  rad.addColorStop(0, lut.sun); rad.addColorStop(.2, lut.sun + '88'); rad.addColorStop(.55, lut.sky2 + '22'); rad.addColorStop(1, 'transparent');
  ctx.fillStyle = rad; ctx.fillRect(0, 0, w, h);

  // Far & Near Parallax Mountain Ridges
  ctx.fillStyle = 'rgba(15,20,32,.55)';
  ctx.beginPath(); ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += w / 6) ctx.lineTo(x, h * (.62 + Math.sin(x * .01 + cut.id + p) * .08));
  ctx.lineTo(w, h); ctx.fill();

  ctx.fillStyle = lut.hill;
  ctx.beginPath(); ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += w / 5) ctx.lineTo(x, h * (.74 + Math.cos(x * .012 + p * 1.5) * .07));
  ctx.lineTo(w, h); ctx.fill();

  // Water / Reflection shimmer
  ctx.fillStyle = 'rgba(255,235,180,.10)';
  for (let i = 0; i < 7; i++) ctx.fillRect(fx - 45 + Math.sin(p * 8 + i) * 18, h * (.80 + i * .026), 90 - i * 8, 2);

  // Shot-specific subtle city / rain / bokeh detail
  if (cut.shot.includes('Neon') || S.lut === 'neon') {
    ctx.fillStyle = 'rgba(103,232,249,.28)';
    for (let i = 0; i < 14; i++) ctx.fillRect(((i * 97 + p * 220) % w), ((i * 53 + p * 380) % h), 1.5, 14);
  }
}

function drawFrame() {
  const cv = $('#cv'), ctx = cv.getContext('2d');
  const tw = S.aspect === .56 ? 360 : 1024, th = S.aspect === .56 ? 640 : Math.round(1024 / S.aspect);
  if (cv.width !== tw || cv.height !== th) { cv.width = tw; cv.height = th; }
  const w = cv.width, h = cv.height, cut = findCut(S.cur);

  cv.style.filter = `contrast(${S.con}%) saturate(${S.sat}%) brightness(${S.exp}%)${S.lut === 'noir' ? ' grayscale(1)' : ''}`;
  ctx.fillStyle = '#050608'; ctx.fillRect(0, 0, w, h);
  if (!cut) return;

  const vid = $('#vid'), p = (S.cur - cut.start) / Math.max(.1, cut.end - cut.start);
  if (cut.url) {
    if (S.activeVid !== cut.url) { S.activeVid = cut.url; vid.src = cut.url; vid.play().catch(() => {}); }
    if (vid.readyState >= 2) ctx.drawImage(vid, 0, 0, w, h);
  } else {
    drawScene(ctx, w, h, cut, p);
    if (S.trans !== 'cut' && p < .14) {
      ctx.fillStyle = S.trans === 'whip' ? `rgba(255,220,160,${(.14 - p) * 2.5})` : `rgba(0,0,0,${(.14 - p) * 6})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  if ($('#chkSub').checked && S.cur < 4.5) {
    ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.font = `700 ${Math.round(w * .038)}px system-ui`;
    ctx.textAlign = 'center'; ctx.fillText(S.title, w / 2, h * .46);
  }
  if (S.vig > 0) {
    const vg = ctx.createRadialGradient(w / 2, h / 2, w * .25, w / 2, h / 2, w * .72);
    vg.addColorStop(0, 'transparent'); vg.addColorStop(1, `rgba(0,0,0,${S.vig / 120})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }
  if ($('#chkGrain').checked) {
    ctx.fillStyle = 'rgba(255,255,255,.028)';
    for (let i = 0; i < 60; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  $('#hTc').textContent = fmt(S.cur) + ':' + String(Math.floor((S.cur % 1) * 24)).padStart(2, '0');
  $('#hCut').textContent = `${cut.name} · ${cut.shot}`;
  $('#hAct').textContent = `ACT ${['I', 'II', 'III'][cut.act - 1]}`;
  $('#subBox').textContent = ($('#chkSub').checked && cut.line) ? cut.line : '';
  $('#subBox').style.display = $('#subBox').textContent ? 'block' : 'none';
  $('#scrub').value = S.dur ? Math.round((S.cur / S.dur) * 1000) : 0;
  drawScope(cut, p);
}

function drawScope(cut, p) {
  const cv = $('#scopeCv'); if (!cv) return;
  const ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
  ctx.fillStyle = '#07080c'; ctx.fillRect(0, 0, w, h);
  [['#ef4444', 0], ['#22c55e', w / 3], ['#3b82f6', (w / 3) * 2]].forEach(([col, ox], idx) => {
    ctx.fillStyle = col + 'aa';
    for (let x = 0; x < w / 3 - 4; x += 3) {
      const v = (.25 + .55 * Math.abs(Math.sin(x * .12 + cut.hue + p * 4 + idx))) * (S.con / 115);
      ctx.fillRect(ox + x + 2, h - v * (h - 6), 2, v * (h - 6));
    }
  });
}

function drawArc() {
  const cv = $('#arcCv'), ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
  ctx.clearRect(0, 0, w, h); if (!S.tl.length) return;
  ctx.strokeStyle = '#f5b041'; ctx.lineWidth = 2; ctx.beginPath();
  const step = Math.max(1, Math.floor(S.tl.length / 70));
  for (let i = 0, x = 0; i < S.tl.length; i += step, x++) {
    const px = (i / S.tl.length) * w, py = h - (S.tl[i].emo / 100) * (h - 10) - 5;
    x === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawTL() {
  const cv = $('#tlCv'), ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
  ctx.fillStyle = '#090b10'; ctx.fillRect(0, 0, w, h); if (!S.dur) return;
  const win = S.dur / S.zoom, startT = Math.max(0, Math.min(S.dur - win, S.cur - win * .25));

  // Timecode ruler
  ctx.fillStyle = '#121620'; ctx.fillRect(0, 0, w, 16);
  ctx.fillStyle = '#8b96ab'; ctx.font = '9px monospace';
  for (let i = 0; i <= 8; i++) {
    const tx = (i / 8) * w;
    ctx.fillText(fmt(startT + (i / 8) * win), tx + 3, 11);
  }

  [['V1 PICTURE', 20], ['V2 B-ROLL', 56], ['A1 J/L-CUT', 92], ['A2 SCORE', 128]].forEach(([lbl, y]) => {
    ctx.fillStyle = '#141822'; ctx.fillRect(0, y, w, 30);
    ctx.fillStyle = '#64748b'; ctx.font = '9px monospace'; ctx.fillText(lbl, 6, y + 19);
  });

  for (const c of S.tl) {
    if (c.end < startT) continue; if (c.start > startT + win) break;
    const x = ((c.start - startT) / win) * w, cw = Math.max(3, ((c.end - c.start) / win) * w);
    ctx.fillStyle = `hsl(${c.hue}, 52%, 40%)`; ctx.fillRect(x, 22, cw - 1, 26);
    if (S.selId === c.id) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(x, 22, cw - 1, 26); }
    if (cw > 26) { ctx.fillStyle = '#fff'; ctx.font = '9px sans-serif'; ctx.fillText(c.shot.split(' ')[0], x + 4, 38); }
    if (c.id % 3 === 0) { ctx.fillStyle = '#7c3aed'; ctx.fillRect(x + cw * .2, 58, cw * .6, 26); }
    ctx.fillStyle = '#16a34a'; ctx.fillRect(Math.max(0, x - (c.jl / win) * w), 94, cw, 26);
    // Waveform bars on A2
    ctx.fillStyle = '#f59e0b';
    for (let wx = 0; wx < cw - 2; wx += 4) {
      const wh = 4 + Math.abs(Math.sin((x + wx) * .15 + c.id)) * 18;
      ctx.fillRect(x + wx, 143 - wh / 2, 2, wh);
    }
  }
  const px = ((S.cur - startT) / win) * w;
  ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
}

function initAudio() {
  if (S.audioCtx) return;
  S.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  S.master = S.audioCtx.createGain(); S.master.gain.value = 0;
  S.dest = S.audioCtx.createMediaStreamDestination();
  S.master.connect(S.audioCtx.destination);
  S.master.connect(S.dest);
  S.oscs = CHORDS[S.scoreMood].map(freq => {
    const o = S.audioCtx.createOscillator(), g = S.audioCtx.createGain();
    o.type = 'sine'; o.frequency.value = freq; g.gain.value = .18;
    o.connect(g).connect(S.master); o.start(); return o;
  });
}

function toggleAudio(on) {
  if (!on || !$('#chkAudio').checked) { if (S.master) S.master.gain.setTargetAtTime(0, S.audioCtx.currentTime, .08); return; }
  initAudio(); S.audioCtx.resume();
  S.master.gain.setTargetAtTime(S.vol * .12, S.audioCtx.currentTime, .2);
}

function loop(now) {
  if (!S.play) return;
  S.cur = (S.cur + Math.min(.1, (now - S.lastT) / 1000) * S.rate) % (S.dur || 1);
  S.lastT = now;
  if (S.oscs.length) {
    const chord = CHORDS[S.scoreMood], c = findCut(S.cur);
    const shift = c && c.act === 3 ? 1.12 : c && c.act === 2 ? 1.06 : 1;
    S.oscs.forEach((o, i) => o.frequency.setTargetAtTime(chord[i] * shift, S.audioCtx.currentTime, .4));
  }
  drawFrame(); drawTL(); S.raf = requestAnimationFrame(loop);
}

function setPlay(v) {
  S.play = v; $('#btnPlay').textContent = v ? '⏸ Pause' : '▶ Play'; toggleAudio(v);
  if (v) { S.lastT = performance.now(); S.raf = requestAnimationFrame(loop); } else cancelAnimationFrame(S.raf);
}

function selectClip(id) {
  S.selId = id;
  const cut = S.tl.find(c => c.id === id);
  $('#sSel').textContent = cut ? cut.name : 'None';
  $('#inpSub').value = cut ? cut.line : '';
  renderBins(); drawTL();
}

function splitAtPlayhead() {
  const cut = findCut(S.cur);
  if (!cut || S.cur - cut.start < .4 || cut.end - S.cur < .4) return;
  const idx = S.tl.indexOf(cut);
  const right = { ...cut, id: Date.now(), name: cut.name + '_B', start: S.cur };
  cut.end = S.cur;
  S.tl.splice(idx + 1, 0, right);
  retime(); drawTL(); drawFrame(); log(`Split ${cut.name} at ${fmt(S.cur)}.`);
}

function deleteSelected() {
  if (!S.selId) return;
  S.tl = S.tl.filter(c => c.id !== S.selId);
  S.selId = null; $('#sSel').textContent = 'None';
  retime(); renderBins(); drawTL(); drawFrame(); log('Removed selected clip.');
}

function exportFilm() {
  if (!S.tl.length) return;
  setPlay(true);
  const vStream = $('#cv').captureStream(30);
  const tracks = [...vStream.getVideoTracks(), ...(S.dest ? S.dest.stream.getAudioTracks() : [])];
  const rec = new MediaRecorder(new MediaStream(tracks), { mimeType: 'video/webm' });
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = 'autonomous-cinema-film.webm'; a.click();
    $('#pBadge').textContent = 'EXPORTED'; log('Exported playable .webm film with score.');
  };
  rec.start(); $('#pBadge').textContent = 'RENDERING...';
  setTimeout(() => rec.stop(), 8000);
}

function ingestFiles(files) {
  const list = [...files].filter(f => f.type.startsWith('video/') || f.type.startsWith('audio/'));
  if (!list.length) return;
  S.clips = list.map((f, i) => ({
    id: i + 1, name: f.name, shot: SHOTS[i % SHOTS.length], mood: MOODS[i % MOODS.length],
    act: (i % 3) + 1, dur: 6 + (i % 6), emo: 72 + (i % 26), hue: (i * 45) % 360,
    line: LINES[i % LINES.length], url: URL.createObjectURL(f)
  }));
  $('#mTitle').textContent = `${list.length} IMPORTED CLIPS`;
  renderBins(); runPipeline();
}

// Tabs & Controls
$$('[data-tab]').forEach(b => b.onclick = () => {
  $$('[data-tab]').forEach(t => t.classList.remove('on')); b.classList.add('on');
  $$('.ibox').forEach(x => x.classList.add('hidden')); $('#tab-' + b.dataset.tab).classList.remove('hidden');
});
$$('[data-ltab]').forEach(b => b.onclick = () => {
  $$('[data-ltab]').forEach(t => t.classList.remove('on')); b.classList.add('on');
  $$('.lbox').forEach(x => x.classList.add('hidden')); $('#ltab-' + b.dataset.ltab).classList.remove('hidden');
});
$('#selProject').onchange = e => loadTemplate(e.target.value);
$('#btnGen').onclick = () => {
  const txt = $('#genPrompt').value.trim() || 'Golden Hour Horizon';
  S.clips.unshift({ id: Date.now(), name: `AI_${txt.slice(0, 12).replace(/\s+/g, '_')}.mov`, shot: txt.split(' ')[0] + ' Scene', mood: 'Wonder', act: 2, dur: 8, emo: 96, hue: Math.floor(Math.random() * 360), line: `“${txt}”`, url: null });
  $('#genPrompt').value = ''; renderBins(); runPipeline();
};
$('#btnRun').onclick = runPipeline;
$('#btnRender').onclick = exportFilm;
$('#btnSplit').onclick = splitAtPlayhead;
$('#btnDel').onclick = deleteSelected;
$('#btnPlay').onclick = () => setPlay(!S.play);
$('#btnPrev').onclick = () => { S.cur = Math.max(0, S.cur - 10); drawFrame(); drawTL(); };
$('#btnNext').onclick = () => { S.cur = Math.min(S.dur, S.cur + 10); drawFrame(); drawTL(); };
$('#scrub').oninput = e => { S.cur = (e.target.value / 1000) * S.dur; drawFrame(); drawTL(); };
$('#tlZoom').oninput = e => { S.zoom = +e.target.value; drawTL(); };
$('#qSearch').oninput = renderBins;
$('#selAspect').onchange = e => { S.aspect = +e.target.value; drawFrame(); };
$('#selRate').onchange = e => { S.rate = +e.target.value; };
$('#selPace').onchange = e => { S.pace = e.target.value; runPipeline(); };
$('#selTrans').onchange = e => { S.trans = e.target.value; drawFrame(); };
$('#selLut').onchange = e => { S.lut = e.target.value; drawFrame(); };
$('#selScore').onchange = e => { S.scoreMood = e.target.value; if (S.oscs.length) { const c = CHORDS[S.scoreMood]; S.oscs.forEach((o, i) => o.frequency.value = c[i]); } };
$('#rngJL').oninput = e => { S.jl = +e.target.value; $('#vJL').textContent = S.jl + 'ms'; };
$('#rngEmo').oninput = e => { S.emo = +e.target.value; $('#vEmo').textContent = S.emo + '%'; };
$('#rngCon').oninput = e => { S.con = +e.target.value; $('#vCon').textContent = S.con + '%'; drawFrame(); };
$('#rngSat').oninput = e => { S.sat = +e.target.value; $('#vSat').textContent = S.sat + '%'; drawFrame(); };
$('#rngExp').oninput = e => { S.exp = +e.target.value; $('#vExp').textContent = S.exp + '%'; drawFrame(); };
$('#rngVig').oninput = e => { S.vig = +e.target.value; $('#vVig').textContent = S.vig + '%'; drawFrame(); };
$('#rngVol').oninput = e => { S.vol = e.target.value / 100; $('#vVol').textContent = e.target.value + '%'; toggleAudio(S.play); };
$('#inpTitle').oninput = e => { S.title = e.target.value.toUpperCase(); drawFrame(); };
$('#inpSub').oninput = e => { const c = S.tl.find(x => x.id === S.selId); if (c) { c.line = e.target.value; drawFrame(); } };
$('#chkAudio').onchange = () => toggleAudio(S.play);
$('#chkSub').onchange = drawFrame;
$('#chkGrain').onchange = drawFrame;
$('#btnTheater').onclick = () => $('#vp').requestFullscreen?.();
$('#tlCv').onclick = e => {
  if (!S.dur) return;
  const r = e.target.getBoundingClientRect(), win = S.dur / S.zoom, startT = Math.max(0, Math.min(S.dur - win, S.cur - win * .25));
  S.cur = Math.max(0, Math.min(S.dur, startT + ((e.clientX - r.left) / r.width) * win));
  const hit = findCut(S.cur); if (hit) selectClip(hit.id);
  drawFrame(); drawTL();
};
$('#clipList').onclick = $('#scriptList').onclick = e => {
  const row = e.target.closest('.item[data-id]'); if (!row) return;
  const cut = S.tl.find(c => c.id === +row.dataset.id);
  if (cut) { S.cur = cut.start; selectClip(cut.id); drawFrame(); drawTL(); }
};
$('#fileIn').onchange = e => ingestFiles(e.target.files);
$('#dropZone').ondragover = e => { e.preventDefault(); $('#dropZone').classList.add('drag'); };
$('#dropZone').ondragleave = () => $('#dropZone').classList.remove('drag');
$('#dropZone').ondrop = e => { e.preventDefault(); $('#dropZone').classList.remove('drag'); ingestFiles(e.dataTransfer.files); };
$('#btnEdl').onclick = () => {
  const blob = new Blob([JSON.stringify({ project: $('#mTitle').textContent, duration: fmt(S.dur), cuts: S.tl.length, timeline: S.tl.slice(0, 500) }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'autonomous-cinema-edl.json'; a.click();
};
document.onkeydown = e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); setPlay(!S.play); }
  else if (e.key === 's' || e.key === 'S') splitAtPlayhead();
  else if (e.key === 'Delete') deleteSelected();
  else if (e.key === 'j' || e.key === 'J') { S.cur = Math.max(0, S.cur - 10); drawFrame(); drawTL(); }
  else if (e.key === 'l' || e.key === 'L') { S.cur = Math.min(S.dur, S.cur + 10); drawFrame(); drawTL(); }
  else if (e.key === 'f' || e.key === 'F') $('#vp').requestFullscreen?.();
};

loadTemplate('feature');
