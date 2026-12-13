// app-version: 1.6
// La version vient de l'adresse d'enregistrement (sw.js?v=...) : un seul endroit à changer, dans index.html
const V = new URL(self.location).searchParams.get("v") || "0";
const CACHE = "mensurations-" + V;
const FILES = ["./", "index.html", "app.js", "config.js", "firebase-app-compat.js", "firebase-auth-compat.js", "firebase-firestore-compat.js", "manifest.webmanifest", "icon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Réseau d'abord (pour recevoir les mises à jour), copie locale en secours hors connexion.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin) return; // les appels à Firebase passent toujours par le réseau
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then(r => {
      if (r.ok && !u.search) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
