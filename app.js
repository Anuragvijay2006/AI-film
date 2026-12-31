const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const S = {
  clips: [], tl: [], hist: [], redo: [], dur: 0, cur: 0, play: false, raf: 0, lastT: 0, selId: null,
  aspect: 2.39, lut: 'golden', score: 'uplift', zoom: 8, title: 'THE GOLDEN HORIZON',
  audioCtx: null, master: null, dest: null, oscs: [], deck: 0, deckUrl: ['', ''], dragTL: false, runs: [], rec: null
};

const SHOTS = ['Ocean Sunset', 'Neon City Rain', 'Mountain Sunrise', 'Starlight Wide', 'Golden Close-Up', 'Steadicam Glide'];
const STYLES = ['ocean', 'neon', 'mountain', 'space'];
const LINES = ['“Some moments are meant to be felt, not rushed.”', '“Every horizon opens when we choose to look up.”', '“Light finds a way through every frame.”', '“Together, the story becomes unforgettable.”'];
const LUTS = {
  golden: { a: '#0f172a', b: '#f59e0b', sun: '#fde68a', hill: '#1c1917' },
  kodak:  { a: '#1b263b', b: '#d97706', sun: '#fef3c7', hill: '#111827' },
  teal:   { a: '#083344', b: '#ea580c', sun: '#fed7aa', hill: '#090d16' },
  noir:   { a: '#18181b', b: '#52525b', sun: '#f4f4f5', hill: '#09090b' },
  neon:   { a: '#090418', b: '#db2777', sun: '#67e8f9', hill: '#050314' }
};
const CHORDS = { uplift: [261.63, 329.63, 392, 493.88], epic: [146.83, 220, 293.66, 349.23], chill: [196, 246.94, 293.66, 369.99] };
const STARS = Array.from({ length: 55 }, () => [Math.random(), Math.random() * .65, .8 + Math.random() * 1.4]);
const fmt = s => [s / 3600, (s % 3600) / 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._tm); t._tm = setTimeout(() => t.classList.remove('show'), 2200); }
function showView(v) {
  $$('.nav-btn').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  $$('.view').forEach(x => x.classList.toggle('hidden', x.id !== 'view-' + v));
  if (v === 'studio') drawTL();
  if (v === 'approvals') drawFrame();
}

function snapUndo() { S.hist.push(JSON.stringify(S.tl)); if (S.hist.length > 25) S.hist.shift(); S.redo = []; }
function undo() { if (!S.hist.length) return; S.redo.push(JSON.stringify(S.tl)); S.tl = JSON.parse(S.hist.pop()); retime(); renderAll(); toast('Undone'); }
function redo() { if (!S.redo.length) return; S.hist.push(JSON.stringify(S.tl)); S.tl = JSON.parse(S.redo.pop()); retime(); renderAll(); toast('Redone'); }

function runPipeline(presetOverride, goApprovals = true) {
  const kind = presetOverride || $('#inPreset').value;
  S.lut = $('#inLut').value; S.score = $('#inScore').value;
  if (!S.clips.some(c => c.url) || presetOverride) {
    const map = { feature: [1440, 10800, 2.39, '3-Hr Feature Film'], doc: [360, 2700, 1.77, 'Documentary Cut'], reels: [45, 135, 0.56, 'Viral Reels 9:16'], batch: [2500, 18000, 1.77, '2,500-Video Batch'] };
    const [count, sec, asp, label] = map[kind];
    S.aspect = asp;
    S.clips = Array.from({ length: count }, (_, i) => ({
      id: i + 1, name: `Clip_${String(i + 1).padStart(4, '0')}.mp4`,
      shot: SHOTS[i % SHOTS.length], style: STYLES[i % STYLES.length],
      dur: +((sec / count) * (.75 + Math.random() * .5)).toFixed(2),
      emo: Math.round(52 + Math.random() * 47), hue: (i * 29 + 18) % 360,
      line: LINES[i % LINES.length], url: null
    }));
    S.title = label.toUpperCase();
  }

  const trim = $('#chkSil').checked, beat = $('#chkBeat').checked;
  let t = 0;
  S.tl = S.clips
    .filter((c, i) => !trim || c.emo >= 64 || i % 3 === 0)
    .map(c => {
      const d = beat ? Math.max(1.5, Math.round(c.dur * 2) / 2) : Math.max(1.5, c.dur);
      const item = { ...c, start: t, end: t + d }; t += d; return item;
    });
  retime();
  S.runs.unshift({ id: Date.now(), name: S.title, cuts: S.tl.length, dur: fmt(S.dur), time: new Date().toLocaleTimeString() });
  $('#stClips').textContent = S.clips.length.toLocaleString();
  $('#stDur').textContent = fmt(S.dur);
  $('#stRuns').textContent = S.runs.length;
  $('#appBadge').textContent = S.runs.length;
  renderAll();
  if (goApprovals) { showView('approvals'); setPlay(true); toast('Pipeline complete — Ready for Approval!'); }
}

function retime() {
  let t = 0; for (const c of S.tl) { const d = c.end - c.start; c.start = t; c.end = t + d; t += d; }
  S.dur = t; S.cur = Math.min(S.cur, S.dur);
  $('#tlInfo').textContent = `${S.tl.length.toLocaleString()} cuts · ${fmt(S.dur)}`;
}

function renderAll() {
  $('#runsList').innerHTML = $('#approvalQueue').innerHTML = S.runs.map((r, i) =>
    `<div class="ritem${i === 0 ? ' on' : ''}">
      <div><b>${r.name}</b><small>${r.cuts.toLocaleString()} cuts · ${r.dur} · ${r.time}</small></div>
      <span class="ok-tag">READY</span>
    </div>`
  ).join('');
  $('#clipList').innerHTML = S.clips.slice(0, 60).map(c =>
    `<div class="citem${S.selId === c.id ? ' on' : ''}" data-id="${c.id}">
      <div><b>${c.shot}</b><small>${c.name} · ${c.dur}s</small></div><span>${c.emo}%</span>
    </div>`
  ).join('');
  drawFrame(); drawTL();
}

function findCut(t) {
  let lo = 0, hi = S.tl.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1, c = S.tl[m]; if (t < c.start) hi = m - 1; else if (t >= c.end) lo = m + 1; else return c; }
  return S.tl[0] || null;
}

function drawFrame() {
  const cv = $('#cv'), ctx = cv.getContext('2d');
  const tw = S.aspect === .56 ? 340 : 1024, th = S.aspect === .56 ? 604 : Math.round(1024 / S.aspect);
  if (cv.width !== tw || cv.height !== th) { cv.width = tw; cv.height = th; }
  const w = cv.width, h = cv.height, cut = findCut(S.cur), lut = LUTS[S.lut];
  cv.style.filter = S.lut === 'noir' ? 'grayscale(1) contrast(1.25)' : 'contrast(1.1) saturate(1.15)';
  if (!cut) { ctx.fillStyle = '#050608'; ctx.fillRect(0, 0, w, h); return; }

  const p = (S.cur - cut.start) / Math.max(.1, cut.end - cut.start);
  if (cut.url) {
    // Dual A/B Video Deck: zero black frames + instant preloading of next clip
    const vids = [$('#vidA'), $('#vidB')];
    let idx = S.deckUrl.indexOf(cut.url);
    if (idx === -1) { idx = S.deck; S.deckUrl[idx] = cut.url; vids[idx].src = cut.url; }
    S.deck = idx;
    const active = vids[idx], other = vids[1 - idx];
    const nextCut = S.tl[S.tl.indexOf(cut) + 1];
    if (nextCut && nextCut.url && S.deckUrl[1 - idx] !== nextCut.url) {
      S.deckUrl[1 - idx] = nextCut.url; other.src = nextCut.url; other.preload = 'auto';
    }
    const targetT = Math.max(0, S.cur - cut.start);
    if (Math.abs(active.currentTime - targetT) > (S.play ? .45 : .15)) active.currentTime = targetT;
    if (S.play && active.paused) active.play().catch(() => {});
    if (!S.play && !active.paused) active.pause();
    if (!other.paused) other.pause();
    if (active.readyState >= 2) ctx.drawImage(active, 0, 0, w, h);
  } else {
    ctx.fillStyle = '#050608'; ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, lut.a); g.addColorStop(.6, `hsl(${cut.hue}, 46%, 22%)`); g.addColorStop(1, lut.b);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    STARS.forEach(([sx, sy, r]) => ctx.fillRect((sx * w + p * 20) % w, sy * h, r, r));
    const fx = w * (.26 + p * .48), fy = h * (.35 + Math.sin(p * Math.PI) * .06);
    const rad = ctx.createRadialGradient(fx, fy, 8, fx, fy, w * .38);
    rad.addColorStop(0, lut.sun); rad.addColorStop(.3, lut.sun + '55'); rad.addColorStop(1, 'transparent');
    ctx.fillStyle = rad; ctx.fillRect(0, 0, w, h);
    if (cut.style === 'neon' || S.lut === 'neon') {
      for (let i = 0; i < 14; i++) { const bw = w / 14, bh = h * (.22 + ((i * 37) % 30) / 100); ctx.fillStyle = '#090614'; ctx.fillRect(i * bw, h - bh, bw - 2, bh); ctx.fillStyle = i % 2 ? '#22d3ee55' : '#f472b655'; ctx.fillRect(i * bw + 6, h - bh + 12, bw - 14, 4); }
    } else if (cut.style === 'ocean') {
      ctx.fillStyle = 'rgba(10,25,47,.65)'; ctx.fillRect(0, h * .64, w, h * .36);
      ctx.fillStyle = 'rgba(253,230,138,.25)'; for (let i = 0; i < 8; i++) ctx.fillRect(fx - 50 + Math.sin(p * 10 + i) * 18, h * (.68 + i * .032), 100 - i * 9, 2.5);
    } else {
      ctx.fillStyle = lut.hill; ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += w / 5) ctx.lineTo(x, h * (.72 + Math.cos(x * .012 + p * 1.5) * .08));
      ctx.lineTo(w, h); ctx.fill();
    }
    if (p < .12) { ctx.fillStyle = `rgba(0,0,0,${(.12 - p) * 7})`; ctx.fillRect(0, 0, w, h); }
  }

  if ($('#chkCap').checked && S.cur < 4) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, 4 - S.cur)})`; ctx.font = `700 ${Math.round(w * .038)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(S.title, w / 2, h * .48); }
  const words = (cut.line || '').split(' '), mid = Math.floor(words.length / 2);
  $('#subBox').innerHTML = ($('#chkCap').checked && cut.line) ? words.map((wd, i) => i === mid ? `<b>${wd}</b>` : wd).join(' ') : '';
  $('#subBox').style.display = $('#subBox').innerHTML ? 'block' : 'none';
  $('#hTc').textContent = fmt(S.cur);
  $('#scrub').value = S.dur ? Math.round((S.cur / S.dur) * 1000) : 0;
}

function drawTL() {
  const cv = $('#tlCv'), rect = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  if (rect.width && (cv.width !== Math.round(rect.width * dpr) || cv.height !== Math.round(rect.height * dpr))) {
    cv.width = Math.round(rect.width * dpr); cv.height = Math.round(rect.height * dpr);
  }
  const ctx = cv.getContext('2d'), w = cv.width / dpr, h = cv.height / dpr;
  if (!w || !h || !S.dur) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#090b10'; ctx.fillRect(0, 0, w, h);
  const win = S.dur / S.zoom, startT = Math.max(0, Math.min(S.dur - win, S.cur - win * .25));
  ctx.fillStyle = '#151923'; ctx.fillRect(0, 0, w, 18); ctx.fillStyle = '#94a3b8'; ctx.font = '10px monospace';
  for (let i = 0; i <= 8; i++) ctx.fillText(fmt(startT + (i / 8) * win), (i / 8) * w + 4, 13);
  [['VIDEO', 24, 46], ['B-ROLL', 76, 34], ['AUDIO', 116, 46]].forEach(([lbl, y, th]) => {
    ctx.fillStyle = '#141822'; ctx.fillRect(0, y, w, th); ctx.fillStyle = '#64748b'; ctx.font = '10px sans-serif'; ctx.fillText(lbl, 8, y + th / 2 + 3);
  });
  for (const c of S.tl) {
    if (c.end < startT) continue; if (c.start > startT + win) break;
    const x = ((c.start - startT) / win) * w, cw = Math.max(4, ((c.end - c.start) / win) * w);
    ctx.fillStyle = `hsl(${c.hue}, 56%, 44%)`; ctx.fillRect(x, 26, cw - 2, 42);
    if (S.selId === c.id) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x, 26, cw - 2, 42); }
    if (c.id % 3 === 0) { ctx.fillStyle = '#6366f1'; ctx.fillRect(x + cw * .2, 78, cw * .6, 30); }
    ctx.fillStyle = '#38bdf8'; for (let wx = 0; wx < cw - 2; wx += 4) { const wh = 4 + Math.abs(Math.sin((x + wx) * .15 + c.id)) * 26; ctx.fillRect(x + wx, 139 - wh / 2, 2, wh); }
  }
  const px = ((S.cur - startT) / win) * w;
  ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
}

function toggleAudio(on) {
  if (!on) { if (S.master) S.master.gain.setTargetAtTime(0, S.audioCtx.currentTime, .08); return; }
  if (!S.audioCtx) {
    S.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    S.master = S.audioCtx.createGain(); S.master.gain.value = 0;
    S.dest = S.audioCtx.createMediaStreamDestination();
    S.master.connect(S.audioCtx.destination); S.master.connect(S.dest);
    try {
      [$('#vidA'), $('#vidB')].forEach(v => {
        const src = S.audioCtx.createMediaElementSource(v);
        src.connect(S.audioCtx.destination); src.connect(S.dest);
      });
    } catch {}
    S.oscs = CHORDS[S.score].map(f => { const o = S.audioCtx.createOscillator(), g = S.audioCtx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.value = .18; o.connect(g).connect(S.master); o.start(); return o; });
  }
  const c = CHORDS[S.score]; S.oscs.forEach((o, i) => o.frequency.value = c[i]);
  S.audioCtx.resume(); S.master.gain.setTargetAtTime($('#chkDuck').checked ? .04 : .07, S.audioCtx.currentTime, .2);
}

function loop(now) {
  if (!S.play) return;
  S.cur = (S.cur + Math.min(.1, (now - S.lastT) / 1000)) % (S.dur || 1);
  S.lastT = now; drawFrame(); drawTL(); S.raf = requestAnimationFrame(loop);
}
function setPlay(v) {
  S.play = v; $('#btnPlay').textContent = v ? '⏸ Pause' : '▶ Play';
  toggleAudio(v);
  if (!v) { $('#vidA').pause(); $('#vidB').pause(); }
  if (v) { S.lastT = performance.now(); S.raf = requestAnimationFrame(loop); } else cancelAnimationFrame(S.raf);
}

function exportFilm() {
  if (!S.tl.length) return;
  if (S.rec) { S.rec.stop(); return; }
  S.cur = 0; setPlay(true);
  const mode = $('#selExpLen')?.value || 'full';
  const targetSec = mode === 'full' ? S.dur : Math.min(S.dur, +mode), t0 = performance.now();
  const vStream = $('#cv').captureStream(30);
  const tracks = [...vStream.getVideoTracks(), ...(S.dest ? S.dest.stream.getAudioTracks() : [])];
  S.rec = new MediaRecorder(new MediaStream(tracks), { mimeType: 'video/webm' });
  const chunks = [];
  S.rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  S.rec.onstop = () => {
    clearInterval(tm); S.rec = null; $('#btnApproveExport').textContent = '✅ Approve & Download (.webm)';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = 'lumina-cut-film.webm'; a.click();
    $('#expStatus').textContent = 'Approved & Exported!'; toast('Downloaded single merged film!');
  };
  S.rec.start();
  $('#btnApproveExport').textContent = '⏹ Stop & Save Film';
  const tm = setInterval(() => {
    const el = (performance.now() - t0) / 1000;
    $('#expStatus').textContent = `Rendering ${Math.min(100, Math.round((el / targetSec) * 100))}%`;
    if (el >= targetSec && S.rec) S.rec.stop();
  }, 150);
}

function ingestFiles(files) {
  const list = [...files].filter(f => f.type.startsWith('video/') || f.type.startsWith('audio/'));
  if (!list.length) return;
  S.clips = list.map((f, i) => ({
    id: i + 1, name: f.name, shot: SHOTS[i % SHOTS.length], style: STYLES[i % STYLES.length],
    dur: 6, emo: 85, hue: (i * 45) % 360, line: LINES[i % LINES.length], url: URL.createObjectURL(f)
  }));
  S.title = `${list.length} VIDEO FILM`;
  runPipeline(null, true);
  // Probe real durations in parallel batches so 1,000+ videos never freeze the UI
  (async () => {
    for (let i = 0; i < Math.min(S.clips.length, 60); i++) {
      const c = S.clips[i], v = document.createElement('video');
      v.preload = 'metadata'; v.src = c.url;
      await new Promise(r => { v.onloadedmetadata = () => { if (isFinite(v.duration) && v.duration > .5) c.dur = +v.duration.toFixed(2); r(); }; v.onerror = r; setTimeout(r, 400); });
    }
    let t = 0; S.tl.forEach((c, idx) => { const d = S.clips[idx]?.dur || (c.end - c.start); c.start = t; c.end = t + d; t += d; });
    retime(); renderAll();
  })();
}

function scrubTL(e) {
  if (!S.dur) return;
  const r = $('#tlCv').getBoundingClientRect(), win = S.dur / S.zoom, startT = Math.max(0, Math.min(S.dur - win, S.cur - win * .25));
  S.cur = Math.max(0, Math.min(S.dur, startT + ((e.clientX - r.left) / r.width) * win));
  const hit = findCut(S.cur); if (hit) S.selId = hit.id;
  drawFrame(); drawTL();
}

// Bindings
$$('.nav-btn').forEach(b => b.onclick = () => showView(b.dataset.view));
$('#btnQuickRun').onclick = $('#btnRunForm').onclick = $('#btnFlowRun').onclick = () => runPipeline(null, true);
$('#btnBatchRun').onclick = () => runPipeline('batch', true);
$('#btnOpenStudio').onclick = () => showView('studio');
$('#btnApproveExport').onclick = $('#btnStudioExport').onclick = exportFilm;
$('#btnPlay').onclick = () => setPlay(!S.play);
$('#scrub').oninput = e => { S.cur = (e.target.value / 1000) * S.dur; drawFrame(); };
$('#btnTheater').onclick = () => $('#vp').requestFullscreen?.();
$('#tlZoom').oninput = e => { S.zoom = +e.target.value; drawTL(); };
$('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
$('#btnSplit').onclick = () => { const c = findCut(S.cur); if (!c || S.cur - c.start < .4 || c.end - S.cur < .4) return; snapUndo(); S.tl.splice(S.tl.indexOf(c) + 1, 0, { ...c, id: Date.now(), start: S.cur }); c.end = S.cur; retime(); renderAll(); toast('Split'); };
$('#btnDel').onclick = () => { if (!S.selId) return; snapUndo(); S.tl = S.tl.filter(c => c.id !== S.selId); S.selId = null; retime(); renderAll(); toast('Deleted'); };
$('#btnEdl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ cuts: S.tl.length, timeline: S.tl.slice(0, 500) }, null, 2)], { type: 'application/json' })); a.download = 'lumina-cut-timeline.json'; a.click(); };
$('#tlCv').onpointerdown = e => { S.dragTL = true; scrubTL(e); };
window.onpointermove = e => { if (S.dragTL) scrubTL(e); };
window.onpointerup = () => { S.dragTL = false; };
$('#clipList').onclick = e => { const r = e.target.closest('.citem[data-id]'); if (!r) return; const c = S.tl.find(x => x.id === +r.dataset.id); if (c) { S.cur = c.start; S.selId = c.id; drawFrame(); drawTL(); } };
$('#fileIn').onchange = e => ingestFiles(e.target.files);
$('#appRoot').ondragover = e => { e.preventDefault(); $('#appRoot').classList.add('drag'); };
$('#appRoot').ondragleave = e => { if (e.target === $('#appRoot')) $('#appRoot').classList.remove('drag'); };
$('#appRoot').ondrop = e => { e.preventDefault(); $('#appRoot').classList.remove('drag'); ingestFiles(e.dataTransfer.files); };
window.onresize = drawTL;

// Real Streaming ChatGPT Director (Full Conversation Memory + Live Timeline Edits)
S.chatHistory = [];

function applyEdits(cmd) {
  if (cmd.preset) { $('#inPreset').value = cmd.preset; runPipeline(cmd.preset, false); }
  if (cmd.aspect) S.aspect = +cmd.aspect;
  if (cmd.lut) { S.lut = cmd.lut; $('#inLut').value = cmd.lut; }
  if (cmd.score) { S.score = cmd.score; $('#inScore').value = cmd.score; }
  if (typeof cmd.trimSilences === 'boolean') $('#chkSil').checked = cmd.trimSilences;
  if (typeof cmd.beatSync === 'boolean') $('#chkBeat').checked = cmd.beatSync;
  if (typeof cmd.captions === 'boolean') $('#chkCap').checked = cmd.captions;
  if (cmd.title) S.title = String(cmd.title).toUpperCase().slice(0, 32);
  if (cmd.faster) { S.tl.forEach(c => { c.end = c.start + Math.max(1, (c.end - c.start) * .65); }); retime(); }
  else if (!cmd.preset && Object.keys(cmd).length) runPipeline(null, false);
  renderAll();
  if (cmd.export) exportFilm();
}

async function askAiChat(text) {
  const box = $('#aiMsgs');
  box.innerHTML += `<div class="amsg user">${text.replace(/</g, '&lt;')}</div>`;
  const msgEl = document.createElement('div'); msgEl.className = 'amsg ai'; msgEl.textContent = 'Thinking...';
  box.appendChild(msgEl); box.scrollTop = box.scrollHeight;

  const key = $('#inpOpenAI').value.trim() || localStorage.getItem('lc_openai_key') || '';
  if (!key) {
    $('#keyBox').classList.remove('hidden');
    msgEl.innerHTML = 'To get <b>real ChatGPT</b> responses (streaming, memory, any question or script), paste your OpenAI API key (<code>sk-...</code>) above in <b>⚙ Key</b>.';
    return;
  }

  S.chatHistory.push({ role: 'user', content: text });
  const sys = `You are Lumina Cut AI, an expert film director and editor like ChatGPT. Current timeline: ${S.tl.length} cuts, duration ${fmt(S.dur)}, aspect ${S.aspect}, LUT ${S.lut}, score ${S.score}, title "${S.title}".
Answer naturally, helpfully, and conversationally (write scripts, give editing advice, or discuss anything).
Whenever the user asks to change/edit the video or export it, ALSO include at the very end of your reply a single tag:
<EDIT>{"preset":"feature|doc|reels|batch","aspect":2.39|1.77|0.56,"lut":"golden|kodak|teal|noir|neon","score":"uplift|epic|chill","trimSilences":true,"beatSync":true,"captions":true,"faster":true,"title":"NEW TITLE","export":false}</EDIT>
Only include keys that need to change.`;

  try {
    const model = $('#selModel')?.value || 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        stream: true,
        messages: [{ role: 'system', content: sys }, ...S.chatHistory.slice(-12)]
      })
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error?.message || `HTTP ${res.status}`);
    }

    const reader = res.body.getReader(), dec = new TextDecoder();
    let full = '', buf = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop() || '';
      for (const raw of lines) {
        const line = raw.trim();
        if (!line.startsWith('data: ') || line === 'data: [DONE]') continue;
        try {
          const delta = JSON.parse(line.slice(6)).choices?.[0]?.delta?.content;
          if (delta) {
            full += delta;
            msgEl.textContent = full.replace(/<EDIT>[\s\S]*?(<\/EDIT>|$)/g, '').trim();
            box.scrollTop = box.scrollHeight;
          }
        } catch {}
      }
    }
    S.chatHistory.push({ role: 'assistant', content: full });
    $('#aiStatus').textContent = '● Live';
    $('#aiStatus').style.color = '#22c55e';
    const m = full.match(/<EDIT>([\s\S]*?)<\/EDIT>/);
    if (m) {
      try {
        applyEdits(JSON.parse(m[1]));
        showView('approvals'); setPlay(true);
      } catch {}
    }
  } catch (err) {
    S.chatHistory.pop();
    $('#aiStatus').textContent = '● Error';
    $('#aiStatus').style.color = '#f87171';
    msgEl.textContent = `OpenAI Error: ${err.message}`;
  }
}

$('#btnApiKey').onclick = () => $('#keyBox').classList.toggle('hidden');
$('#inpOpenAI').value = localStorage.getItem('lc_openai_key') || '';
$('#inpOpenAI').oninput = e => { localStorage.setItem('lc_openai_key', e.target.value.trim()); };
$('#btnTestKey').onclick = async () => {
  const k = $('#inpOpenAI').value.trim();
  if (!k) { $('#keyMsg').textContent = 'Paste your sk-... key first.'; return; }
  $('#keyMsg').textContent = 'Testing...';
  try {
    const r = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${k}` } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error?.message || `HTTP ${r.status}`);
    $('#keyMsg').textContent = '✓ Key valid! Ready to chat.';
    $('#aiStatus').textContent = '● Live'; $('#aiStatus').style.color = '#22c55e';
  } catch (e) {
    $('#keyMsg').textContent = `✗ ${e.message}`;
    $('#aiStatus').textContent = '● Error'; $('#aiStatus').style.color = '#f87171';
  }
};
$('#btnAiSend').onclick = () => { const v = $('#aiPrompt').value.trim(); if (!v) return; $('#aiPrompt').value = ''; askAiChat(v); };
$('#aiPrompt').onkeydown = e => { if (e.key === 'Enter') $('#btnAiSend').click(); };
$$('.achip').forEach(c => c.onclick = () => askAiChat(c.dataset.p));

runPipeline('feature', false);
