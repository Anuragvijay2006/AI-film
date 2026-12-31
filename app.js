const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const S = {
  clips: [], tl: [], hist: [], redo: [], dur: 0, cur: 0, play: false, rate: 1, raf: 0, lastT: 0, selId: null,
  jl: 750, pace: 'joyful', trans: 'dissolve', lut: 'golden', aspect: 2.39,
  con: 114, sat: 118, exp: 104, zoom: 8, scoreMood: 'uplift', vol: .35,
  title: 'THE GOLDEN HORIZON', audioCtx: null, master: null, dest: null, oscs: [], activeVid: null,
  rec: null, recTimer: null, dragTL: false
};

const STYLES = ['ocean', 'neon', 'mountain', 'space'];
const SHOTS = ['Ocean Sunset', 'Neon City Rain', 'Mountain Sunrise', 'Starlight Odyssey', 'Golden Close-Up', 'Steadicam Glide'];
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
  golden: { name: 'Golden Hour', a: '#0f172a', b: '#f59e0b', sun: '#fde68a', hill: '#1c1917' },
  kodak:  { name: 'Kodak 2383',  a: '#1b263b', b: '#d97706', sun: '#fef3c7', hill: '#111827' },
  teal:   { name: 'Teal & Orange', a: '#083344', b: '#ea580c', sun: '#fed7aa', hill: '#090d16' },
  noir:   { name: 'Silver Noir', a: '#18181b', b: '#71717a', sun: '#f4f4f5', hill: '#09090b' },
  neon:   { name: 'Cyber Neon',  a: '#0f0728', b: '#ec4899', sun: '#67e8f9', hill: '#050314' }
};
const CHORDS = {
  uplift: [261.63, 329.63, 392.00, 493.88],
  warm:   [220.00, 277.18, 329.63, 415.30],
  epic:   [146.83, 220.00, 293.66, 349.23],
  chill:  [196.00, 246.94, 293.66, 369.99]
};
const STARS = Array.from({ length: 65 }, () => [Math.random(), Math.random() * .65, .8 + Math.random() * 1.5]);
const fmt = s => [s / 3600, (s % 3600) / 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(t._tm); t._tm = setTimeout(() => t.classList.remove('show'), 2200);
}

function snapUndo() {
  S.hist.push(JSON.stringify(S.tl));
  if (S.hist.length > 25) S.hist.shift();
  S.redo = [];
}

function undo() {
  if (!S.hist.length) return;
  S.redo.push(JSON.stringify(S.tl));
  S.tl = JSON.parse(S.hist.pop());
  retime(); renderLists(); drawTL(); drawFrame(); toast('Undone');
}

function redo() {
  if (!S.redo.length) return;
  S.hist.push(JSON.stringify(S.tl));
  S.tl = JSON.parse(S.redo.pop());
  retime(); renderLists(); drawTL(); drawFrame(); toast('Redone');
}

function renderLuts() {
  $('#lutGrid').innerHTML = Object.entries(LUTS).map(([k, v]) =>
    `<button class="lcard${S.lut === k ? ' on' : ''}" data-lut="${k}">
      <i style="background:linear-gradient(135deg,${v.a},${v.b})"></i>${v.name}
    </button>`
  ).join('');
  $$('.lcard').forEach(b => b.onclick = () => { S.lut = b.dataset.lut; renderLuts(); drawFrame(); });
}

function loadTemplate(kind) {
  const map = {
    feature: [1440, 10800, '3-Hour Feature Film · 1,440 Clips', 2.39],
    doc:     [360,  2700,  'YouTube / Documentary · 360 Clips', 1.77],
    reels:   [60,   180,   'Viral Shorts / Reels · 9:16', 0.56],
    batch:   [2500, 18000, 'Batch Pipeline · 2,500 Videos', 1.77]
  };
  const [count, sec, label, asp] = map[kind];
  S.aspect = asp;
  $$('.apill').forEach(p => p.classList.toggle('on', +p.dataset.a === asp));
  $('#projName').textContent = label;
  S.clips = Array.from({ length: count }, (_, i) => {
    const act = i < count * .25 ? 1 : i < count * .75 ? 2 : 3;
    const dur = +((sec / count) * (.7 + Math.random() * .6)).toFixed(2);
    const emo = Math.min(99, Math.round((act === 1 ? 62 : act === 2 ? 78 : 92) + (Math.random() * 16 - 8)));
    return {
      id: i + 1, name: `Scene_${String(i + 1).padStart(4, '0')}.mp4`,
      shot: SHOTS[i % SHOTS.length], style: STYLES[i % STYLES.length], mood: MOODS[i % MOODS.length],
      act, dur, emo, hue: (i * 29 + 18) % 360, line: LINES[i % LINES.length], url: null
    };
  });
  autoEdit(false);
}

function autoEdit(trimSil = false) {
  if (!S.clips.length) return;
  if (S.tl.length) snapUndo();
  const t0 = performance.now();
  const mult = S.pace === 'slow' ? 1.35 : S.pace === 'action' ? .62 : S.pace === 'joyful' ? 1.08 : 1;
  let t = 0;
  S.tl = S.clips
    .filter((c, i) => (trimSil ? c.emo >= 68 : c.emo >= 45 || i % 3 === 0))
    .map((c, i) => {
      const d = Math.max(1.4, +(c.dur * mult * (trimSil ? .85 : 1)).toFixed(2));
      const item = { ...c, start: t, end: t + d, jl: i > 0 ? S.jl / 1000 : 0 };
      t += d; return item;
    });
  retime();
  const cps = Math.round(S.clips.length / Math.max(.02, (performance.now() - t0) / 1000));
  $('#stClips').textContent = S.clips.length.toLocaleString();
  $('#stDur').textContent = fmt(S.dur);
  $('#stSpeed').textContent = cps.toLocaleString() + '/s';
  renderLists(); drawTL(); drawFrame();
  if (trimSil) toast(`Silences trimmed — ${S.tl.length} high-energy scenes kept`);
}

function retime() {
  let t = 0;
  for (const c of S.tl) { const d = c.end - c.start; c.start = t; c.end = t + d; t += d; }
  S.dur = t; S.cur = Math.min(S.cur, S.dur);
  $('#tlInfo').textContent = `${S.tl.length.toLocaleString()} scenes · ${fmt(S.dur)}`;
}

function renderLists() {
  const q = $('#qSearch').value.toLowerCase();
  const list = S.clips.filter(c => !q || (c.name + c.shot + c.mood).toLowerCase().includes(q));
  $('#clipList').innerHTML = list.slice(0, 75).map(c =>
    `<div class="citem${S.selId === c.id ? ' on' : ''}" data-id="${c.id}">
      <div><b>${c.shot}</b><small>${c.name} · ${c.dur}s</small></div><span>${c.emo}%</span>
    </div>`
  ).join('');
  $('#scriptList').innerHTML = S.tl.slice(0, 75).map(c =>
    `<div class="citem${S.selId === c.id ? ' on' : ''}" data-id="${c.id}">
      <div><b>${fmt(c.start)} · ${c.shot}</b><small>${c.line || '(Visual Scene)'}</small></div>
    </div>`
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

function drawStyledScene(ctx, w, h, cut, p) {
  const lut = LUTS[S.lut], st = cut.style || 'mountain';
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, st === 'neon' ? '#090418' : st === 'space' ? '#02040a' : lut.a);
  g.addColorStop(.6, st === 'neon' ? '#3b0764' : `hsl(${cut.hue}, 46%, 22%)`);
  g.addColorStop(1, st === 'neon' ? '#db2777' : lut.b);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,.55)';
  STARS.forEach(([sx, sy, r]) => ctx.fillRect((sx * w + p * (st === 'space' ? 60 : 18)) % w, sy * h, r, r));

  const fx = w * (.26 + p * .48), fy = h * (.35 + Math.sin(p * Math.PI) * .06);
  const rad = ctx.createRadialGradient(fx, fy, 8, fx, fy, w * .38);
  rad.addColorStop(0, st === 'neon' ? '#67e8f9' : lut.sun);
  rad.addColorStop(.3, (st === 'neon' ? '#ec4899' : lut.sun) + '55');
  rad.addColorStop(1, 'transparent');
  ctx.fillStyle = rad; ctx.fillRect(0, 0, w, h);

  if (st === 'neon') {
    for (let i = 0; i < 16; i++) {
      const bw = w / 16, bh = h * (.22 + ((i * 37) % 30) / 100);
      ctx.fillStyle = '#090614'; ctx.fillRect(i * bw, h - bh, bw - 2, bh);
      ctx.fillStyle = i % 2 ? '#22d3ee55' : '#f472b655';
      ctx.fillRect(i * bw + 6, h - bh + 12, bw - 14, 4);
    }
    ctx.fillStyle = 'rgba(103,232,249,.35)';
    for (let i = 0; i < 20; i++) ctx.fillRect(((i * 83 + p * 260) % w), ((i * 61 + p * 420) % h), 1.5, 16);
  } else if (st === 'ocean') {
    ctx.fillStyle = 'rgba(10,25,47,.65)'; ctx.fillRect(0, h * .64, w, h * .36);
    ctx.fillStyle = 'rgba(253,230,138,.25)';
    for (let i = 0; i < 9; i++) ctx.fillRect(fx - 55 + Math.sin(p * 10 + i) * 20, h * (.68 + i * .032), 110 - i * 10, 2.5);
  } else if (st !== 'space') {
    ctx.fillStyle = 'rgba(15,20,32,.55)';
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 6) ctx.lineTo(x, h * (.62 + Math.sin(x * .01 + cut.id + p) * .08));
    ctx.lineTo(w, h); ctx.fill();
    ctx.fillStyle = lut.hill;
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 5) ctx.lineTo(x, h * (.74 + Math.cos(x * .012 + p * 1.5) * .07));
    ctx.lineTo(w, h); ctx.fill();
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
    if (S.activeVid !== cut.url) { S.activeVid = cut.url; vid.src = cut.url; }
    const targetT = Math.max(0, S.cur - cut.start);
    if (!S.play && Math.abs(vid.currentTime - targetT) > .2) vid.currentTime = targetT;
    if (S.play && vid.paused) vid.play().catch(() => {});
    if (!S.play && !vid.paused) vid.pause();
    if (vid.readyState >= 2) ctx.drawImage(vid, 0, 0, w, h);
  } else {
    drawStyledScene(ctx, w, h, cut, p);
    if (S.trans !== 'cut' && p < .14) {
      ctx.fillStyle = S.trans === 'whip' ? `rgba(255,220,160,${(.14 - p) * 2.5})` : `rgba(0,0,0,${(.14 - p) * 6})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  if ($('#chkSub').checked && S.cur < 4.5) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(1, 4.5 - S.cur)})`;
    ctx.font = `700 ${Math.round(w * .038)}px system-ui`;
    ctx.textAlign = 'center'; ctx.fillText(S.title, w / 2, h * .46);
  }
  if ($('#chkGrain').checked) {
    ctx.fillStyle = 'rgba(255,255,255,.025)';
    for (let i = 0; i < 55; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  $('#hTc').textContent = fmt(S.cur);
  $('#vScore').textContent = `Virality: ${cut.emo}/100`;
  $('#subBox').textContent = ($('#chkSub').checked && cut.line) ? cut.line : '';
  $('#subBox').style.display = $('#subBox').textContent ? 'block' : 'none';
  $('#scrub').value = S.dur ? Math.round((S.cur / S.dur) * 1000) : 0;
}

function drawTL() {
  const cv = $('#tlCv'), rect = cv.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  if (rect.width && (cv.width !== Math.round(rect.width * dpr) || cv.height !== Math.round(rect.height * dpr))) {
    cv.width = Math.round(rect.width * dpr); cv.height = Math.round(rect.height * dpr);
  }
  const ctx = cv.getContext('2d'), w = cv.width / dpr, h = cv.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0b0d13'; ctx.fillRect(0, 0, w, h); if (!S.dur) return;
  const win = S.dur / S.zoom, startT = Math.max(0, Math.min(S.dur - win, S.cur - win * .25));

  ctx.fillStyle = '#151923'; ctx.fillRect(0, 0, w, 18);
  ctx.fillStyle = '#94a3b8'; ctx.font = '10px monospace';
  for (let i = 0; i <= 8; i++) ctx.fillText(fmt(startT + (i / 8) * win), (i / 8) * w + 4, 13);

  [['VIDEO', 22, 42], ['B-ROLL', 68, 30], ['MUSIC', 102, 42]].forEach(([lbl, y, th]) => {
    ctx.fillStyle = '#141822'; ctx.fillRect(0, y, w, th);
    ctx.fillStyle = '#64748b'; ctx.font = '10px sans-serif'; ctx.fillText(lbl, 8, y + th / 2 + 3);
  });

  for (const c of S.tl) {
    if (c.end < startT) continue; if (c.start > startT + win) break;
    const x = ((c.start - startT) / win) * w, cw = Math.max(4, ((c.end - c.start) / win) * w);
    ctx.fillStyle = `hsl(${c.hue}, 56%, 44%)`; ctx.fillRect(x, 24, cw - 2, 38);
    if (S.selId === c.id) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x, 24, cw - 2, 38); }
    if (cw > 34) { ctx.fillStyle = '#fff'; ctx.font = '10px sans-serif'; ctx.fillText(c.shot.split(' ')[0], x + 5, 47); }
    if (c.id % 3 === 0) { ctx.fillStyle = '#6366f1'; ctx.fillRect(x + cw * .2, 70, cw * .6, 26); }
    ctx.fillStyle = '#38bdf8';
    for (let wx = 0; wx < cw - 2; wx += 4) {
      const wh = 4 + Math.abs(Math.sin((x + wx) * .15 + c.id)) * 24;
      ctx.fillRect(x + wx, 123 - wh / 2, 2, wh);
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
  S.master.connect(S.audioCtx.destination); S.master.connect(S.dest);
  try { S.audioCtx.createMediaElementSource($('#vid')).connect(S.audioCtx.destination); } catch {}
  S.oscs = CHORDS[S.scoreMood].map(f => {
    const o = S.audioCtx.createOscillator(), g = S.audioCtx.createGain();
    o.type = 'sine'; o.frequency.value = f; g.gain.value = .18;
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
  S.play = v; $('#btnPlay').textContent = v ? 'Pause' : 'Play'; toggleAudio(v);
  if (!v && !$('#vid').paused) $('#vid').pause();
  if (v) { S.lastT = performance.now(); S.raf = requestAnimationFrame(loop); } else cancelAnimationFrame(S.raf);
}

function openPanel(name) {
  $$('.rail-btn').forEach(b => b.classList.toggle('on', b.dataset.panel === name));
  $$('.pane').forEach(p => p.classList.toggle('hidden', p.id !== 'pane-' + name));
}

function ingestFiles(files) {
  const list = [...files].filter(f => f.type.startsWith('video/') || f.type.startsWith('audio/'));
  if (!list.length) return;
  S.clips = list.map((f, i) => ({
    id: i + 1, name: f.name, shot: SHOTS[i % SHOTS.length], style: STYLES[i % STYLES.length], mood: MOODS[i % MOODS.length],
    act: (i % 3) + 1, dur: 6 + (i % 6), emo: 78 + (i % 20), hue: (i * 45) % 360,
    line: LINES[i % LINES.length], url: URL.createObjectURL(f)
  }));
  $('#projName').textContent = `${list.length} Uploaded Clips`;
  autoEdit(false); openPanel('ai'); toast(`Loaded ${list.length} media file(s)`);
}

function exportFilm() {
  if (!S.tl.length || S.rec) return;
  setPlay(true);
  const secs = +$('#selExpDur').value || 8, t0 = performance.now();
  const vStream = $('#cv').captureStream(30);
  const tracks = [...vStream.getVideoTracks(), ...(S.dest ? S.dest.stream.getAudioTracks() : [])];
  S.rec = new MediaRecorder(new MediaStream(tracks), { mimeType: 'video/webm' });
  const chunks = [];
  S.rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  S.rec.onstop = () => {
    clearInterval(S.recTimer); S.rec = null; $('#btnStopRender').disabled = true; $('#expBar').style.width = '100%';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = 'lumina-cut-film.webm'; a.click();
    $('#expStatus').textContent = 'Downloaded lumina-cut-film.webm!'; toast('Film exported!');
  };
  S.rec.start(); $('#btnStopRender').disabled = false;
  S.recTimer = setInterval(() => {
    const el = (performance.now() - t0) / 1000, pct = Math.min(100, Math.round((el / secs) * 100));
    $('#expBar').style.width = pct + '%'; $('#expStatus').textContent = `Rendering ${pct}%...`;
    if (el >= secs && S.rec) S.rec.stop();
  }, 150);
}

function scrubTL(e) {
  if (!S.dur) return;
  const r = $('#tlCv').getBoundingClientRect(), win = S.dur / S.zoom, startT = Math.max(0, Math.min(S.dur - win, S.cur - win * .25));
  S.cur = Math.max(0, Math.min(S.dur, startT + ((e.clientX - r.left) / r.width) * win));
  const hit = findCut(S.cur); if (hit) { S.selId = hit.id; $('#inpSub').value = hit.line; renderLists(); }
  drawFrame(); drawTL();
}

// Bindings
$$('.rail-btn').forEach(b => b.onclick = () => openPanel(b.dataset.panel));
$$('.tcard').forEach(b => b.onclick = () => { $$('.tcard').forEach(x => x.classList.remove('on')); b.classList.add('on'); loadTemplate(b.dataset.tpl); });
$$('.apill').forEach(b => b.onclick = () => { $$('.apill').forEach(x => x.classList.remove('on')); b.classList.add('on'); S.aspect = +b.dataset.a; drawFrame(); });
$('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
$('#btnAuto').onclick = () => { autoEdit(false); toast('Auto-edited full film'); };
$('#btnRemoveSil').onclick = () => autoEdit(true);
$('#btnExportOpen').onclick = () => openPanel('export');
$('#btnRender').onclick = exportFilm;
$('#btnStopRender').onclick = () => S.rec && S.rec.stop();
$('#btnEdl').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ project: $('#projName').textContent, cuts: S.tl.length, timeline: S.tl.slice(0, 500) }, null, 2)], { type: 'application/json' }));
  a.download = 'lumina-cut-timeline.json'; a.click(); toast('Timeline JSON downloaded');
};
$('#btnGen').onclick = () => {
  const txt = $('#genPrompt').value.trim() || 'Golden Hour Horizon';
  snapUndo();
  S.clips.unshift({ id: Date.now(), name: txt.slice(0, 18) + '.mp4', shot: txt.split(' ')[0] + ' Scene', style: $('#genStyle').value, mood: 'Wonder', act: 2, dur: 8, emo: 97, hue: Math.floor(Math.random() * 360), line: `“${txt}”`, url: null });
  $('#genPrompt').value = ''; autoEdit(false); toast('Generated & added scene');
};
$('#btnPlay').onclick = () => setPlay(!S.play);
$('#btnPrev').onclick = () => { S.cur = Math.max(0, S.cur - 10); drawFrame(); drawTL(); };
$('#btnNext').onclick = () => { S.cur = Math.min(S.dur, S.cur + 10); drawFrame(); drawTL(); };
$('#scrub').oninput = e => { S.cur = (e.target.value / 1000) * S.dur; drawFrame(); drawTL(); };
$('#tlZoom').oninput = e => { S.zoom = +e.target.value; drawTL(); };
$('#selRate').onchange = e => { S.rate = +e.target.value; };
$('#qSearch').oninput = renderLists;
$('#selPace').onchange = e => { S.pace = e.target.value; autoEdit(false); };
$('#selTrans').onchange = e => { S.trans = e.target.value; drawFrame(); };
$('#selCapStyle').onchange = e => { $('#subBox').className = 'sub ' + e.target.value; };
$('#selScore').onchange = e => { S.scoreMood = e.target.value; if (S.oscs.length) { const c = CHORDS[S.scoreMood]; S.oscs.forEach((o, i) => o.frequency.value = c[i]); } };
$('#rngJL').oninput = e => { S.jl = +e.target.value; $('#vJL').textContent = S.jl + 'ms'; };
$('#rngExp').oninput = e => { S.exp = +e.target.value; $('#vExp').textContent = S.exp + '%'; drawFrame(); };
$('#rngCon').oninput = e => { S.con = +e.target.value; $('#vCon').textContent = S.con + '%'; drawFrame(); };
$('#rngSat').oninput = e => { S.sat = +e.target.value; $('#vSat').textContent = S.sat + '%'; drawFrame(); };
$('#rngVol').oninput = e => { S.vol = e.target.value / 100; $('#vVol').textContent = e.target.value + '%'; toggleAudio(S.play); };
$('#inpTitle').oninput = e => { S.title = e.target.value.toUpperCase(); drawFrame(); };
$('#inpSub').oninput = e => { const c = S.tl.find(x => x.id === S.selId); if (c) { c.line = e.target.value; drawFrame(); renderLists(); } };
$('#chkSub').onchange = drawFrame; $('#chkGrain').onchange = drawFrame;
$('#chkAudio').onchange = () => toggleAudio(S.play);
$('#btnTheater').onclick = () => $('#vp').requestFullscreen?.();
$('#btnSplit').onclick = () => {
  const cut = findCut(S.cur); if (!cut || S.cur - cut.start < .4 || cut.end - S.cur < .4) return;
  snapUndo(); const idx = S.tl.indexOf(cut); S.tl.splice(idx + 1, 0, { ...cut, id: Date.now(), start: S.cur }); cut.end = S.cur;
  retime(); drawTL(); drawFrame(); toast('Clip split at playhead');
};
$('#btnDel').onclick = () => {
  if (!S.selId) return; snapUndo(); S.tl = S.tl.filter(c => c.id !== S.selId); S.selId = null;
  retime(); renderLists(); drawTL(); drawFrame(); toast('Clip deleted');
};
$('#btnDup').onclick = () => {
  const cut = S.tl.find(c => c.id === S.selId); if (!cut) return;
  snapUndo(); const idx = S.tl.indexOf(cut); S.tl.splice(idx + 1, 0, { ...cut, id: Date.now() });
  retime(); renderLists(); drawTL(); toast('Clip duplicated');
};
$('#tlCv').onpointerdown = e => { S.dragTL = true; scrubTL(e); };
window.onpointermove = e => { if (S.dragTL) scrubTL(e); };
window.onpointerup = () => { S.dragTL = false; };
$('#clipList').onclick = $('#scriptList').onclick = e => {
  const row = e.target.closest('.citem[data-id]'); if (!row) return;
  const cut = S.tl.find(c => c.id === +row.dataset.id);
  if (cut) { S.cur = cut.start; S.selId = cut.id; $('#inpSub').value = cut.line; renderLists(); drawFrame(); drawTL(); }
};
$('#fileIn').onchange = e => ingestFiles(e.target.files);
$('#appRoot').ondragover = e => { e.preventDefault(); $('#appRoot').classList.add('drag'); };
$('#appRoot').ondragleave = e => { if (e.target === $('#appRoot')) $('#appRoot').classList.remove('drag'); };
$('#appRoot').ondrop = e => { e.preventDefault(); $('#appRoot').classList.remove('drag'); ingestFiles(e.dataTransfer.files); };
window.onresize = drawTL;
document.onkeydown = e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  else if (e.ctrlKey && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
  else if (e.code === 'Space') { e.preventDefault(); setPlay(!S.play); }
  else if (e.key === 's' || e.key === 'S') $('#btnSplit').click();
  else if (e.key === 'Delete') $('#btnDel').click();
  else if (e.key === 'f' || e.key === 'F') $('#vp').requestFullscreen?.();
};

renderLuts();
loadTemplate('feature');
