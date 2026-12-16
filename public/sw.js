/*
 * Compatibility worker for browsers that still have an old /sw.js
 * registration. This app does not use offline caching; requests stay network-first.
 */
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
