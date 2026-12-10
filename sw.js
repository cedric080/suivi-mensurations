// La version vient de l'adresse d'enregistrement (sw.js?v=...) : un seul endroit à changer, dans index.html
const V = new URL(self.location).searchParams.get("v") || "0";
const CACHE = "mensurations-" + V;
const FILES = ["./", "index.html", "config.js", "firebase-app-compat.js", "firebase-auth-compat.js", "firebase-firestore-compat.js", "manifest.webmanifest", "icon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== self.location.origin) return; // les appels à Firebase passent toujours par le réseau
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
