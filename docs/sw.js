/* GTA VI Website Preservation Project — request mapper.
   The archived Next.js captures request everything from their original
   absolute "/VI/..." paths. This service worker rewrites those requests to
   the archived copy of whichever build the requesting page belongs to. */
'use strict';
const BASE = "/gtavi-preservation";
const BUILD_RE = new RegExp('^' + BASE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/builds/[^/]+');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function buildBase(e) {
  try {
    const c = e.clientId && await self.clients.get(e.clientId);
    if (c) { const m = new URL(c.url).pathname.match(BUILD_RE); if (m) return m[0]; }
  } catch (err) {}
  try {
    if (e.request.referrer) { const m = new URL(e.request.referrer).pathname.match(BUILD_RE); if (m) return m[0]; }
  } catch (err) {}
  return null;
}

self.addEventListener('fetch', (e) => {
  let u;
  try { u = new URL(e.request.url); } catch (err) { return; }
  if (u.origin !== self.location.origin) return;
  if (u.pathname !== '/VI' && !u.pathname.startsWith('/VI/')) return;
  e.respondWith((async () => {
    const b = await buildBase(e);
    if (!b) return new Response('Cannot resolve archived build for ' + u.pathname, { status: 404 });
    let res = await fetch(b + u.pathname + u.search, { headers: e.request.headers });
    // extensionless SPA route (e.g. a client-side path) -> the captured page
    if (res.status === 404 && !/\.[a-z0-9]+$/i.test(u.pathname)) {
      res = await fetch(b + '/VI/', { headers: e.request.headers });
    }
    return res;
  })());
});
