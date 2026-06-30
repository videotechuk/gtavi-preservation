// GTA VI Website Preservation Project - launcher
// Reads builds.json, starts every captured build's local server, and serves a
// landing page where you choose which build to visit.
//
//   node launcher.js
//
// Then open http://localhost:8080  (START.bat does this for you).

const http = require('http');
const fs = require('fs');
const path = require('path');
const { startBuildServers } = require('./serve');
const { captureThumbs, thumbPath, fileExists } = require('./capture');

const ROOT = __dirname;
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds.json'), 'utf8'));
const PORT = manifest.landingPort || 8080;
const builds = manifest.builds || [];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// Total size of a build's captured site/ folder (the "weight" of the snapshot).
function dirSize(dir) {
  let total = 0;
  const stack = [dir];
  while (stack.length) {
    let entries;
    try { entries = fs.readdirSync(stack.pop(), { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const p = path.join(e.path || e.parentPath || dir, e.name);
      if (e.isDirectory()) stack.push(p);
      else { try { total += fs.statSync(p).size; } catch {} }
    }
  }
  return total;
}
function fmtSize(bytes) {
  if (!bytes) return null;
  const mb = bytes / 1048576;
  if (mb >= 1024) return (mb / 1024).toFixed(1) + ' GB';
  return (mb >= 10 ? Math.round(mb) : mb.toFixed(1)) + ' MB';
}

// Precompute the archived size of each build once at startup.
const sizes = {};
for (const b of builds) {
  const siteDir = path.join(ROOT, b.serverDir, 'site');
  sizes[b.id] = fmtSize(dirSize(siteDir));
}

// Fallback thumbnail inside a build, if no captured card image exists yet.
function fallbackThumb(b) {
  const dir = path.join(ROOT, b.serverDir);
  for (const name of ['boot.png', 'test_local.png', 'test_video.png']) {
    const f = path.join(dir, name);
    if (fileExists(f)) return f;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 1. Start each build's own static server (each on its own fixed port)
// ---------------------------------------------------------------------------
const children = startBuildServers(builds, ROOT, console.log);

function shutdown() {
  for (const c of children) { try { c.child.kill(); } catch {} }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// ---------------------------------------------------------------------------
// 2. Landing page  (styled after rockstargames.com/VI)
// ---------------------------------------------------------------------------
function cardHtml(b, i) {
  const url = `http://localhost:${b.port}/VI`;
  const num = String(i + 1).padStart(2, '0');
  const size = sizes[b.id];
  return `
    <a class="card" href="${url}">
      <div class="shot">
        <img src="/thumb/${b.id}" alt="${esc(b.name)} screenshot" loading="lazy">
        <span class="num">${num}</span>
        <span class="date">${esc(b.date)}</span>
        ${size ? `<span class="size">${esc(size)} archived</span>` : ''}
      </div>
      <div class="meta">
        <span class="tag">${esc(b.tag || '')}</span>
        <h2>${esc(b.name)}</h2>
        <p>${esc(b.description || '')}</p>
        <span class="enter">Enter site <em>&rarr;</em></span>
      </div>
    </a>`;
}

function landingHtml() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GTA VI &mdash; Website Preservation Project</title>
<link rel="icon" href="/assets/vi.png">
<style>
  @font-face{ font-family:"GTAArtDeco"; src:url("/assets/GTAArtDeco-Regular.woff") format("woff"); font-weight:400; font-display:swap; }
  @font-face{ font-family:"GTAArtDeco"; src:url("/assets/GTAArtDeco-Medium.woff") format("woff"); font-weight:500; font-display:swap; }
  @font-face{ font-family:"GTAArtDeco"; src:url("/assets/GTAArtDeco-Bold.woff") format("woff"); font-weight:700; font-display:swap; }
  @font-face{ font-family:"GTAArtDecoCond"; src:url("/assets/GTAArtDeco-CondensedBold.woff") format("woff"); font-weight:700; font-display:swap; }
  @font-face{ font-family:"GTAArtDecoCond"; src:url("/assets/GTAArtDeco-CondensedHeavy.woff") format("woff"); font-weight:900; font-display:swap; }

  :root{
    --pink:#f976b0; --magenta:#e0559a; --blue:#6a6bff; --orange:#ff9d4d;
    --bg:#000; --panel:#0c0c10; --line:#1d1d24; --text:#fff; --muted:#9a9aa6;
    --sunset:linear-gradient(180deg,#6a6bff 0%,#f976b0 52%,#ff9d4d 100%);
    --sunset-h:linear-gradient(90deg,#6a6bff 0%,#f976b0 52%,#ff9d4d 100%);
  }
  *{ box-sizing:border-box; margin:0; padding:0; }
  html{ scroll-behavior:smooth; }
  body{ background:var(--bg); color:var(--text); font-family:"GTAArtDeco",system-ui,sans-serif;
        -webkit-font-smoothing:antialiased; overflow-x:hidden; }

  /* ---------- HERO ---------- */
  .hero{ position:relative; min-height:86vh; display:flex; flex-direction:column;
         align-items:center; justify-content:flex-end; text-align:center; padding:0 24px 58px; }
  .hero::before{ content:""; position:absolute; inset:0; z-index:0;
     background:url("/assets/cover.jpg") center 38%/cover no-repeat; }
  .hero::after{ content:""; position:absolute; inset:0; z-index:1;
     background:linear-gradient(180deg,rgba(0,0,0,.55) 0%,transparent 22%,transparent 42%,rgba(0,0,0,.65) 72%,#000 100%),
                radial-gradient(120% 80% at 50% 36%,transparent 40%,rgba(0,0,0,.35) 100%); }
  .hero > *{ position:relative; z-index:2; }
  .hero .kicker{ font-family:"GTAArtDecoCond"; font-weight:700; text-transform:uppercase;
            letter-spacing:.34em; font-size:13px; color:var(--pink); margin-bottom:14px; }
  .hero h1{ font-family:"GTAArtDecoCond",sans-serif; font-weight:900; text-transform:uppercase;
            font-size:clamp(30px,6vw,66px); letter-spacing:.05em; line-height:.98;
            background:var(--sunset-h); -webkit-background-clip:text; background-clip:text; color:transparent;
            filter:drop-shadow(0 4px 26px rgba(0,0,0,.55)); }
  .hero .sub{ color:#e8e8ef; max-width:620px; margin:20px auto 0; font-size:clamp(14px,1.6vw,17px);
              line-height:1.6; text-shadow:0 2px 14px rgba(0,0,0,.8); }
  .hero .scroll{ margin-top:38px; display:inline-flex; align-items:center; gap:10px; color:#fff;
            text-decoration:none; font-family:"GTAArtDecoCond"; font-weight:700; text-transform:uppercase;
            letter-spacing:.18em; font-size:13px; padding:13px 26px; border:1px solid rgba(255,255,255,.35);
            border-radius:2px; transition:.2s; }
  .hero .scroll:hover{ background:#fff; color:#000; border-color:#fff; }

  /* ---------- SECTION ---------- */
  .section{ max-width:1240px; margin:0 auto; padding:18px 24px 80px; }
  .section-head{ display:flex; align-items:baseline; gap:18px; padding:48px 0 28px; flex-wrap:wrap; }
  .section-head h2{ font-family:"GTAArtDecoCond"; font-weight:900; text-transform:uppercase;
                    font-size:clamp(24px,3.4vw,40px); letter-spacing:.04em; }
  .section-head .count{ color:var(--pink); font-family:"GTAArtDecoCond"; font-weight:700;
                    letter-spacing:.16em; text-transform:uppercase; font-size:13px; }
  .rule{ height:3px; flex:1; min-width:60px; background:var(--sunset-h); border-radius:2px; align-self:center; }

  /* ---------- CARDS ---------- */
  .grid{ display:grid; gap:24px; grid-template-columns:repeat(auto-fill,minmax(330px,1fr)); }
  .card{ position:relative; text-decoration:none; color:inherit; background:var(--panel);
         border:1px solid var(--line); border-radius:6px; overflow:hidden; display:flex;
         flex-direction:column; transition:transform .18s ease, border-color .18s ease, box-shadow .18s ease; }
  .card::before{ content:""; position:absolute; left:0; top:0; bottom:0; width:3px; z-index:3;
         background:var(--sunset); opacity:0; transition:opacity .18s ease; }
  .card:hover{ transform:translateY(-6px); border-color:#3a2336;
         box-shadow:0 18px 50px rgba(249,118,176,.18); }
  .card:hover::before{ opacity:1; }
  .shot{ position:relative; aspect-ratio:16/9; background:#000; overflow:hidden; }
  .shot img{ width:100%; height:100%; object-fit:cover; display:block;
         transition:transform .4s ease, opacity .18s ease; opacity:.92; }
  .card:hover .shot img{ transform:scale(1.05); opacity:1; }
  .shot::after{ content:""; position:absolute; inset:0;
         background:linear-gradient(180deg,transparent 45%,rgba(0,0,0,.85) 100%); }
  .num{ position:absolute; top:12px; right:14px; z-index:2; font-family:"GTAArtDecoCond"; font-weight:900;
         font-size:30px; color:rgba(255,255,255,.85); text-shadow:0 2px 10px rgba(0,0,0,.7); }
  .date,.size{ position:absolute; bottom:12px; z-index:2; font-family:"GTAArtDecoCond"; font-weight:700;
         font-size:12px; letter-spacing:.08em; color:#fff; background:rgba(0,0,0,.45);
         backdrop-filter:blur(4px); border:1px solid rgba(255,255,255,.18); padding:5px 10px; border-radius:2px;
         font-variant-numeric:tabular-nums; }
  .date{ left:14px; }
  .size{ right:14px; color:#e8d4e6; }
  .meta{ padding:20px 20px 22px; display:flex; flex-direction:column; gap:9px; flex:1; }
  .tag{ font-family:"GTAArtDecoCond"; font-weight:700; text-transform:uppercase; letter-spacing:.16em;
         font-size:11px; color:var(--pink); }
  .meta h2{ font-family:"GTAArtDecoCond"; font-weight:900; text-transform:uppercase; letter-spacing:.02em;
         font-size:27px; line-height:1; }
  .meta p{ color:var(--muted); font-size:14px; line-height:1.55; flex:1; }
  .enter{ margin-top:6px; font-family:"GTAArtDecoCond"; font-weight:700; text-transform:uppercase;
         letter-spacing:.14em; font-size:13px; color:#fff; display:inline-flex; align-items:center; gap:8px; }
  .enter em{ font-style:normal; color:var(--pink); transition:transform .18s ease; }
  .card:hover .enter em{ transform:translateX(5px); }

  /* ---------- FOOTER ---------- */
  footer{ border-top:1px solid var(--line); text-align:center; color:var(--muted);
          font-size:13px; line-height:1.7; padding:34px 24px 56px; }
  footer img{ width:54px; opacity:.9; margin-bottom:14px; }
  footer code{ color:var(--pink); font-family:ui-monospace,Consolas,monospace; }
</style>
</head>
<body>
  <header class="hero">
    <div class="kicker">Preservation Archive</div>
    <h1>Website Preservation Project</h1>
    <p class="sub">A local archive of every Grand Theft Auto VI website update. Each snapshot is preserved exactly as it was captured &mdash; pick one below to step back in time.</p>
    <a class="scroll" href="#archive">View the archive</a>
  </header>

  <section class="section" id="archive">
    <div class="section-head">
      <h2>Select a Snapshot</h2>
      <div class="rule"></div>
      <span class="count">${builds.length} build${builds.length === 1 ? '' : 's'} preserved</span>
    </div>
    <div class="grid">
      ${builds.map(cardHtml).join('\n')}
    </div>
  </section>

  <footer>
    <img src="/assets/vi.png" alt="VI">
    <div>GTA VI Website Preservation Project &bull; served locally from <code>launcher.js</code></div>
    <div>Add a capture by dropping its folder into <code>builds/</code> and an entry into <code>builds.json</code>.</div>
  </footer>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// 3. HTTP server: landing page, build thumbnails, and brand assets
// ---------------------------------------------------------------------------
const MIME = { '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
  '.woff':'font/woff', '.woff2':'font/woff2', '.svg':'image/svg+xml', '.ico':'image/x-icon' };

const server = http.createServer((req, res) => {
  const u = new URL(req.url, `http://localhost:${PORT}`);

  // brand assets (fonts, logos, cover): /assets/<file>
  if (u.pathname.startsWith('/assets/')) {
    const rel = decodeURIComponent(u.pathname.slice('/assets/'.length));
    const f = path.join(ROOT, 'landing', 'assets', rel);
    if (f.startsWith(path.join(ROOT, 'landing', 'assets')) && fileExists(f)) {
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'max-age=86400' });
      return fs.createReadStream(f).pipe(res);
    }
    res.writeHead(404); return res.end('asset not found');
  }

  // build screenshot thumbnails: /thumb/<id>  (captured card image, else in-build fallback)
  if (u.pathname.startsWith('/thumb/')) {
    const id = decodeURIComponent(u.pathname.slice('/thumb/'.length));
    const b = builds.find(x => x.id === id);
    if (b) {
      const f = fileExists(thumbPath(ROOT, b)) ? thumbPath(ROOT, b) : fallbackThumb(b);
      if (f && fileExists(f)) {
        res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'image/png',
          'Cache-Control': 'max-age=3600' });
        return fs.createReadStream(f).pipe(res);
      }
    }
    res.writeHead(404); return res.end('no thumbnail');
  }

  if (u.pathname === '/' || u.pathname === '') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(landingHtml());
  }
  res.writeHead(404); res.end('not found');
});

server.listen(PORT, () => {
  console.log('');
  console.log('  GTA VI Website Preservation Project');
  console.log('  ===================================');
  console.log(`  Landing page:  http://localhost:${PORT}`);
  console.log('  Press Ctrl+C to stop all servers.');
  console.log('');

  // Auto-capture a card image for any build that doesn't have one yet
  // (e.g. a freshly added build). Best-effort; never blocks the server.
  captureThumbs({ builds, root: ROOT, missingOnly: true, log: console.log })
    .catch(e => console.warn('  [thumbs] capture error:', e.message));
});
