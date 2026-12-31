const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const S = {
  clips: [], tl: [], dur: 0, cur: 0, play: false, raf: 0, lastT: 0,
  jl: 700, emo: 70, pace: 'joyful', trans: 'dissolve', lut: 'golden', aspect: 2.39,
  con: 112, sat: 118, exp: 102, vig: 45, zoom: 5, scoreMood: 'uplift', vol: .35,
  title: 'THE GOLDEN HORIZON', audioCtx: null, master: null, oscs: [], activeVid: null,
  rec: null, recTimer: null
};

const SHOTS = ['Wide Establishing', 'Golden Close-Up', 'Steadicam Glide', 'Aerial Horizon', 'Over-Shoulder', 'Tracking Dolly', 'Intimate Portrait', 'Sunrise Silhouette'];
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
  golden: { a: '#1e293b', b: '#f59e0b', c: '#fde68a' },
  kodak:  { a: '#1b263b', b: '#e5a93c', c: '#fef3c7' },
  teal:   { a: '#0d3b46', b: '#f97316', c: '#fed7aa' },
  noir:   { a: '#18181b', b: '#71717a', c: '#f4f4f5' },
  neon:   { a: '#1e1b4b', b: '#ec4899', c: '#93c5fd' }
};
const CHORDS = {
  uplift: [261.63, 329.63, 392.00, 493.88],
  warm:   [220.00, 277.18, 329.63, 415.30],
  epic:   [146.83, 220.00, 293.66, 349.23],
  chill:  [196.00, 246.94, 293.66, 369.99]
};

const fmt = s => [s / 3600, (s % 3600) / 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');
const log = m => { const el = $('#aiLog'); el.innerHTML += `<div><b>[${fmt(S.cur)}]</b> ${m}</div>`; el.scrollTop = el.scrollHeight; };

function genClips(count, targetSec, label) {
  S.clips = Array.from({ length: count }, (_, i) => {
    const act = i < count * .25 ? 1 : i < count * .75 ? 2 : 3;
    const dur = +((targetSec / count) * (.7 + Math.random() * .6)).toFixed(2);
    const emo = Math.min(99, Math.round((act === 1 ? 58 : act === 2 ? 74 : 90) + (Math.random() * 20 - 10)));
    return {
      id: i + 1, name: `SCENE_${String(i + 1).padStart(4, '0')}.mov`,
      shot: SHOTS[i % SHOTS.length], mood: MOODS[i % MOODS.length],
      act, dur, emo, hue: (i * 31 + 20) % 360, line: LINES[i % LINES.length], url: null
    };
  });
  $('#mTitle').textContent = label;
  $('#rStatus').textContent = `${label} loaded — ${count.toLocaleString()} scenes ready`;
  log(`Loaded ${count.toLocaleString()} scenes (${label}).`);
  renderBin(); runPipeline();
}

async function runPipeline() {
  if (!S.clips.length) return;
  const stages = [
    ['1/4 Analyzing Story Arc & Emotion...', 28],
    ['2/4 Matching Continuity & Eye-Line...', 56],
    ['3/4 Weaving J/L-Cuts & Dissolves...', 82],
    ['4/4 Mastering Color & Cinema Score...', 100]
  ];
  const t0 = performance.now();
  for (const [txt, pct] of stages) {
    $('#pStage').textContent = txt; $('#pFill').style.width = pct + '%'; $('#pPct').textContent = pct + '%';
    await new Promise(r => setTimeout(r, 95));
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
  S.dur = t; S.cur = 0;
  const cps = Math.round(S.clips.length / Math.max(.04, (performance.now() - t0) / 1000));
  $('#sClips').textContent = S.clips.length.toLocaleString();
  $('#sDur').textContent = fmt(S.dur);
  $('#sSpeed').textContent = cps.toLocaleString();
  $('#tlInfo').textContent = `${S.tl.length.toLocaleString()} cuts · ${fmt(S.dur)}`;
  $('#pStage').textContent = `Ready · ${S.tl.length.toLocaleString()} cinema cuts`;
  log(`Directed ${S.tl.length} cuts (${fmt(S.dur)}) at ${cps.toLocaleString()} clips/s.`);
  drawArc(); drawTL(); drawFrame();
}

function renderBin() {
  const q = $('#qSearch').value.toLowerCase();
  const list = S.clips.filter(c => !q || (c.name + c.shot + c.mood).toLowerCase().includes(q));
  $('#clipList').innerHTML = list.slice(0, 100).map(c =>
    `<div class="item" data-id="${c.id}"><div><b>${c.name}</b><small>${c.shot} · ${c.mood} · ${c.dur}s</small></div><span class="badge">${c.emo}%</span></div>`
  ).join('') + (list.length > 100 ? `<div class="item"><small>+ ${(list.length - 100).toLocaleString()} more scenes</small></div>` : '');
}

function findCut(t) {
  let lo = 0, hi = S.tl.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1, c = S.tl[m];
    if (t < c.start) hi = m - 1; else if (t >= c.end) lo = m + 1; else return c;
  }
  return S.tl[0] || null;
}

function drawFrame() {
  const cv = $('#cv'), ctx = cv.getContext('2d');
  // Adjust canvas aspect cleanly
  const targetH = S.aspect === .56 ? 640 : Math.round(1024 / S.aspect);
  const targetW = S.aspect === .56 ? 360 : 1024;
  if (cv.width !== targetW || cv.height !== targetH) { cv.width = targetW; cv.height = targetH; }
  const w = cv.width, h = cv.height, lut = LUTS[S.lut], cut = findCut(S.cur);

  const fStr = `contrast(${S.con}%) saturate(${S.sat}%) brightness(${S.exp}%)${S.lut === 'noir' ? ' grayscale(1)' : ''}`;
  cv.style.filter = fStr;
  ctx.fillStyle = '#050608'; ctx.fillRect(0, 0, w, h);
  if (!cut) return;

  const vid = $('#vid');
  if (cut.url) {
    if (S.activeVid !== cut.url) { S.activeVid = cut.url; vid.src = cut.url; vid.play().catch(() => {}); }
    if (vid.readyState >= 2) ctx.drawImage(vid, 0, 0, w, h);
  } else {
    const p = (S.cur - cut.start) / Math.max(.1, cut.end - cut.start);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, lut.a); g.addColorStop(.5, `hsl(${cut.hue}, 48%, 22%)`); g.addColorStop(1, lut.b);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    // Warm sun / lens flare + smooth Steadicam pan
    const fx = w * (.28 + p * .44), fy = h * (.36 + Math.sin(p * Math.PI) * .08);
    const rad = ctx.createRadialGradient(fx, fy, 10, fx, fy, w * .34);
    rad.addColorStop(0, lut.c + 'aa'); rad.addColorStop(.45, lut.b + '33'); rad.addColorStop(1, 'transparent');
    ctx.fillStyle = rad; ctx.fillRect(0, 0, w, h);

    // Parallax hills / silhouette
    ctx.fillStyle = 'rgba(8,10,16,.55)';
    ctx.beginPath(); ctx.moveTo(0, h);
    ctx.quadraticCurveTo(w * (.35 + p * .08), h * .58, w, h * .76);
    ctx.lineTo(w, h); ctx.fill();

    // Smooth cross-dissolve / whip-glow transition
    if (S.trans !== 'cut' && p < .14) {
      ctx.fillStyle = S.trans === 'whip' ? `rgba(255,220,160,${(.14 - p) * 2.5})` : `rgba(0,0,0,${(.14 - p) * 6})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // Opening title card
  if ($('#chkSub').checked && S.cur < 4.5) {
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.font = `700 ${Math.round(w * .036)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.fillText(S.title, w / 2, h * .48);
  }

  // Vignette & 35mm Grain
  if (S.vig > 0) {
    const vg = ctx.createRadialGradient(w / 2, h / 2, w * .25, w / 2, h / 2, w * .7);
    vg.addColorStop(0, 'transparent'); vg.addColorStop(1, `rgba(0,0,0,${S.vig / 125})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }
  if ($('#chkGrain').checked) {
    ctx.fillStyle = 'rgba(255,255,255,.028)';
    for (let i = 0; i < 70; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  $('#hTc').textContent = fmt(S.cur) + ':' + String(Math.floor((S.cur % 1) * 24)).padStart(2, '0');
  $('#hCut').textContent = `${cut.name} · ${cut.shot}`;
  $('#hAct').textContent = `ACT ${['I', 'II', 'III'][cut.act - 1]}`;
  $('#subBox').textContent = ($('#chkSub').checked && cut.line) ? cut.line : '';
  $('#subBox').style.display = $('#subBox').textContent ? 'block' : 'none';
  $('#scrub').value = S.dur ? Math.round((S.cur / S.dur) * 1000) : 0;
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
  [['V1 MAIN', 16], ['V2 B-ROLL', 52], ['A1 J/L-CUT', 88], ['A2 SCORE', 124]].forEach(([lbl, y]) => {
    ctx.fillStyle = '#141822'; ctx.fillRect(0, y, w, 28);
    ctx.fillStyle = '#8b96ab'; ctx.font = '10px monospace'; ctx.fillText(lbl, 6, y + 17);
  });
  for (const c of S.tl) {
    if (c.end < startT) continue; if (c.start > startT + win) break;
    const x = ((c.start - startT) / win) * w, cw = Math.max(2, ((c.end - c.start) / win) * w);
    ctx.fillStyle = `hsl(${c.hue}, 55%, 44%)`; ctx.fillRect(x, 18, cw - 1, 24);
    if (c.id % 3 === 0) { ctx.fillStyle = '#7c3aed'; ctx.fillRect(x + cw * .2, 54, cw * .6, 24); }
    ctx.fillStyle = '#16a34a'; ctx.fillRect(Math.max(0, x - (c.jl / win) * w), 90, cw, 24);
    ctx.fillStyle = '#d97706'; ctx.fillRect(x, 126, cw - 1, 24);
  }
  const px = ((S.cur - startT) / win) * w;
  ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
}

function initAudio() {
  if (S.audioCtx) return;
  S.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  S.master = S.audioCtx.createGain(); S.master.gain.value = 0;
  S.master.connect(S.audioCtx.destination);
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
  S.cur = (S.cur + Math.min(.1, (now - S.lastT) / 1000)) % (S.dur || 1);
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

function exportVideo() {
  if (!S.tl.length) return;
  setPlay(true);
  const stream = $('#cv').captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = 'autonomous-cinema-export.webm'; a.click();
    $('#sRender').textContent = 'Exported .webm';
    log('Exported playable .webm film.');
  };
  rec.start();
  $('#sRender').textContent = 'Rendering 8s...';
  setTimeout(() => rec.stop(), 8000);
}

function ingestFiles(files) {
  const list = [...files].filter(f => f.type.startsWith('video/') || f.type.startsWith('audio/'));
  if (!list.length) return;
  S.clips = list.map((f, i) => ({
    id: i + 1, name: f.name, shot: SHOTS[i % SHOTS.length], mood: MOODS[i % MOODS.length],
    act: (i % 3) + 1, dur: 6 + (i % 6), emo: 70 + (i % 28), hue: (i * 45) % 360,
    line: LINES[i % LINES.length], url: URL.createObjectURL(f)
  }));
  $('#mTitle').textContent = `${list.length} IMPORTED CLIPS`;
  renderBin(); runPipeline();
}

// Tabs & UI Bindings
$$('.tab').forEach(b => b.onclick = () => {
  $$('.tab').forEach(t => t.classList.remove('on')); b.classList.add('on');
  $$('.ibox').forEach(x => x.classList.add('hidden')); $('#tab-' + b.dataset.tab).classList.remove('hidden');
});
$('#btnFeature').onclick = () => genClips(1440, 10800, '3-HR FEATURE FILM');
$('#btnBatch').onclick = () => genClips(2500, 18000, '2,500-VIDEO BATCH');
$('#btnGen').onclick = () => {
  const txt = $('#genPrompt').value.trim() || 'Golden Hour Horizon';
  S.clips.unshift({
    id: S.clips.length + 1, name: `AI_${txt.slice(0, 14).replace(/\s+/g, '_')}.mov`,
    shot: 'Generated Cinema', mood: 'Wonder', act: 2, dur: 8, emo: 95,
    hue: Math.floor(Math.random() * 360), line: `“${txt}”`, url: null
  });
  $('#genPrompt').value = '';
  renderBin(); runPipeline();
};
$('#btnRun').onclick = runPipeline;
$('#btnRender').onclick = exportVideo;
$('#btnPlay').onclick = () => setPlay(!S.play);
$('#btnPrev').onclick = () => { S.cur = Math.max(0, S.cur - 15); drawFrame(); drawTL(); };
$('#btnNext').onclick = () => { S.cur = Math.min(S.dur, S.cur + 15); drawFrame(); drawTL(); };
$('#scrub').oninput = e => { S.cur = (e.target.value / 1000) * S.dur; drawFrame(); drawTL(); };
$('#tlZoom').oninput = e => { S.zoom = +e.target.value; drawTL(); };
$('#qSearch').oninput = renderBin;
$('#selAspect').onchange = e => { S.aspect = +e.target.value; drawFrame(); };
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
$('#btnApplyTitle').onclick = () => { S.title = $('#inpTitle').value.toUpperCase(); S.cur = 0; drawFrame(); };
$('#chkAudio').onchange = () => toggleAudio(S.play);
$('#chkSub').onchange = drawFrame;
$('#chkGrain').onchange = drawFrame;
$('#btnTheater').onclick = () => $('#vp').requestFullscreen?.();
$('#tlCv').onclick = e => {
  if (!S.dur) return;
  const r = e.target.getBoundingClientRect(), win = S.dur / S.zoom, startT = Math.max(0, Math.min(S.dur - win, S.cur - win * .25));
  S.cur = Math.max(0, Math.min(S.dur, startT + ((e.clientX - r.left) / r.width) * win)); drawFrame(); drawTL();
};
$('#clipList').onclick = e => {
  const row = e.target.closest('.item[data-id]'); if (!row) return;
  const cut = S.tl.find(c => c.id === +row.dataset.id); if (cut) { S.cur = cut.start; drawFrame(); drawTL(); }
};
$('#fileIn').onchange = e => ingestFiles(e.target.files);
$('#dropZone').ondragover = e => { e.preventDefault(); $('#dropZone').classList.add('drag'); };
$('#dropZone').ondragleave = () => $('#dropZone').classList.remove('drag');
$('#dropZone').ondrop = e => { e.preventDefault(); $('#dropZone').classList.remove('drag'); ingestFiles(e.dataTransfer.files); };
$('#btnEdl').onclick = () => {
  const blob = new Blob([JSON.stringify({ project: $('#mTitle').textContent, duration: fmt(S.dur), cuts: S.tl.length, timeline: S.tl.slice(0, 500) }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'autonomous-cinema-edl.json'; a.click();
};

genClips(1440, 10800, '3-HR FEATURE FILM');
