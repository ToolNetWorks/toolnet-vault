"use strict";
/* Cache shell for Schema V2 snapshots including encrypted VPS, SSH and ENV items.
 * Phase 10.9 refreshes the shell version; offline UI stays TOTP only and no
 * import/export data is cached. */
const PREFIX = "toolnet-vault-shell-";
const CACHE_NAME = PREFIX + "aa3c5661bc2084fe";
const ASSETS = {
  "/vault-offline.html": "text/html",
  "/vault-offline.css": "text/css",
  "/vault-offline.js": "javascript",
  "/vault-icon-192.png": "image/png",
};

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      for (const [path, type] of Object.entries(ASSETS)) {
        const response = await fetch(path, {
          credentials: "same-origin",
          cache: "no-store",
          redirect: "error",
        });
        const contentType = response.headers.get("content-type") || "";
        if (!response.ok || response.redirected || !contentType.includes(type)) {
          throw new Error("Invalid offline asset");
        }
        await cache.put(path, response);
      }
    } catch (error) {
      await caches.delete(CACHE_NAME);
      throw error;
    }
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // APIs, including /api itself, are always handled by the network.
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  // Cache only the dedicated static offline assets, never Next.js responses.
  if (
    request.mode !== "navigate" &&
    !url.search &&
    Object.hasOwn(ASSETS, url.pathname) &&
    url.pathname !== "/vault-offline.html"
  ) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match(url.pathname) || await fetch(request);
    })());
    return;
  }

  if (request.mode !== "navigate" || url.pathname !== "/") return;
  event.respondWith((async () => {
    try {
      // Preserve all HTTP responses, especially authentication failures.
      return await fetch(request);
    } catch {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match("/vault-offline.html") || Response.error();
    }
  })());
});
