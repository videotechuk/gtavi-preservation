// Thumbnail capture: screenshots each build's live /VI page for the landing cards.
// Best-effort — if Puppeteer or a Chrome/Edge browser can't be found, it logs and
// skips rather than failing the launcher.

const fs = require('fs');
const path = require('path');
const http = require('http');

function fileExists(p) { try { return fs.statSync(p).isFile(); } catch { return false; } }

// Where a build's thumbnail lives (manifest "thumb", or the default location).
function thumbPath(root, b) {
  return b.thumb ? path.join(root, b.thumb)
                 : path.join(root, 'landing', 'assets', 'thumbs', b.id + '.png');
}

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google\\Chrome\\Application\\chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Google\\Chrome\\Application\\chrome.exe'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft\\Edge\\Application\\msedge.exe'),
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Microsoft\\Edge\\Application\\msedge.exe'),
  ].filter(Boolean);
  return candidates.find(fileExists) || null;
}

// puppeteer-core ships inside one of the captured builds' node_modules.
function findPuppeteer(root, builds) {
  const tries = [];
  for (const b of builds) {
    const sd = path.join(root, b.serverDir);
    tries.push(path.join(sd, 'node_modules', 'puppeteer-core'));
    tries.push(path.join(sd, '..', 'node_modules', 'puppeteer-core'));
    tries.push(path.join(sd, '..', '..', 'node_modules', 'puppeteer-core'));
  }
  tries.push(path.join(root, 'node_modules', 'puppeteer-core'));
  for (const t of tries) {
    if (fs.existsSync(t)) { try { return require(t); } catch {} }
  }
  return null;
}

function waitForPort(port, timeoutMs = 25000) {
  const start = Date.now();
  return new Promise(resolve => {
    const tick = () => {
      const req = http.get({ host: 'localhost', port, path: '/VI', timeout: 2000 }, res => {
        res.resume(); resolve(true);
      });
      const retry = () => { req.destroy(); (Date.now() - start > timeoutMs) ? resolve(false) : setTimeout(tick, 400); };
      req.on('error', retry);
      req.on('timeout', retry);
    };
    tick();
  });
}

async function dismissBanners(page) {
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('button, a, [role="button"]'));
    const accept = els.find(b => /accept all|accept cookies|accept|agree|got it/i.test((b.textContent || '').trim()));
    if (accept) accept.click();
  }).catch(() => {});
  await new Promise(r => setTimeout(r, 800));
  await page.evaluate(() => {
    const kill = el => { try { el.style.setProperty('display', 'none', 'important'); } catch {} };
    document.querySelectorAll('[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],[aria-label*="cookie" i]').forEach(kill);
    document.querySelectorAll('body *').forEach(el => {
      const s = getComputedStyle(el);
      if ((s.position === 'fixed' || s.position === 'sticky') && el.offsetHeight > 80 && el.offsetWidth > 220) {
        const t = (el.textContent || '').toLowerCase();
        if (t.includes('cookie') || t.includes('consent') || t.includes('privacy')) kill(el);
      }
    });
  }).catch(() => {});
}

// Capture thumbnails. missingOnly=true => only builds without an existing thumb.
async function captureThumbs({ builds, root, missingOnly = true, log = console.log }) {
  const targets = builds.filter(b => (missingOnly ? !fileExists(thumbPath(root, b)) : true));
  if (targets.length === 0) return 0;

  const puppeteer = findPuppeteer(root, builds);
  const browserPath = findBrowser();
  if (!puppeteer || !browserPath) {
    log(`  [thumbs] skipped (${!puppeteer ? 'puppeteer-core' : 'Chrome/Edge'} not found) for: ${targets.map(t => t.id).join(', ')}`);
    return 0;
  }

  log(`  [thumbs] capturing ${targets.length} thumbnail(s): ${targets.map(t => t.id).join(', ')}`);
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: 'new',
    args: ['--no-sandbox', '--hide-scrollbars', '--mute-audio'],
  });
  let n = 0;
  try {
    for (const b of targets) {
      if (!(await waitForPort(b.port))) { log(`  [thumbs] ${b.id}: server not up on ${b.port}, skipped`); continue; }
      const dest = thumbPath(root, b);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
      try { await page.goto(`http://localhost:${b.port}/VI`, { waitUntil: 'networkidle2', timeout: 45000 }); } catch {}
      await new Promise(r => setTimeout(r, 2500));
      await dismissBanners(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      await new Promise(r => setTimeout(r, 2000));
      await page.screenshot({ path: dest });
      await page.close();
      n++; log(`  [thumbs] captured ${b.id} -> ${path.relative(root, dest)}`);
    }
  } finally {
    await browser.close();
  }
  return n;
}

module.exports = { captureThumbs, thumbPath, fileExists };
