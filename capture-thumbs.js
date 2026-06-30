// Regenerate the landing-page card thumbnails by screenshotting each build's
// live /VI page. Starts the build servers, captures, then shuts them down.
//
//   node capture-thumbs.js            recapture ALL thumbnails
//   node capture-thumbs.js --missing  only capture builds without a thumbnail
//
// The launcher already captures any MISSING thumbnail automatically on startup;
// use this when a build's site changed and you want to refresh its picture.

const fs = require('fs');
const path = require('path');
const { startBuildServers } = require('./serve');
const { captureThumbs } = require('./capture');

const ROOT = __dirname;
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds.json'), 'utf8'));
const builds = manifest.builds || [];
const missingOnly = process.argv.includes('--missing');

(async () => {
  console.log('Starting build servers...');
  const kids = startBuildServers(builds, ROOT, console.log);
  const n = await captureThumbs({ builds, root: ROOT, missingOnly, log: console.log });
  console.log(`\nDone. Captured ${n} thumbnail(s).`);
  for (const k of kids) { try { k.child.kill(); } catch {} }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
