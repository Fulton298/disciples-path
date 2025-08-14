const VERSION = 'dp-v1';
const BASE = new URL(self.registration.scope).pathname; // e.g. "/disciples-path/"
const ASSETS = [
  `${BASE}`, `${BASE}index.html`, `${BASE}style.css`, `${BASE}script.js`,
  `${BASE}manifest.json`, `${BASE}icon-192.png`, `${BASE}icon-512.png`,
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(caches.match(e.request).then(res => res || fetch(e.request)));
});