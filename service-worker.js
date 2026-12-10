const SHELL_CACHE = "letter-mixtape-shell-v3";
const MUSIC_CACHE = "letter-mixtape-music-v1";
const APP_SHELL = [
  "./index.html",
  "./install.html",
  "./assets/css/install.css",
  "./assets/js/install.js",
  "./assets/css/styles.css",
  "./assets/css/overrides.css",
  "./assets/js/script.js",
  "./manifest.webmanifest",
  "./assets/icons/icon.svg",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/apple-touch-icon.png",
];
const MUSIC_TRACKS = [
  { title: "Aphrodite", url: "assets/music/Aphrodite - The Ridleys.mp3", size: 9486628 },
  { title: "Aya", url: "assets/music/Aya - Earl Agustin.mp3", size: 9206595 },
  { title: "Daylight", url: "assets/music/Daylight - Taylor Swift.mp3", size: 11742563 },
  { title: "Dito Sa'kin", url: "assets/music/Dito Sa'kin - Earl Agustin.mp3", size: 13232587 },
  { title: "drop dead", url: "assets/music/drop dead - Olivia Rodrigo.mp3", size: 9003885 },
  { title: "Kabisado", url: "assets/music/Kabisado - IV Of Spades.mp3", size: 8320522 },
  { title: "Pag-ibig ng Ikaw at Ako", url: "assets/music/Pag-ibig ng Ikaw at Ako - Earl Agustin.mp3", size: 11236832 },
  { title: "Passenger Seat", url: "assets/music/Passenger Seat - Stephen Speaks.mp3", size: 10982922 },
  { title: "Wi$h Li$t", url: "assets/music/Wi$h Li$t - Taylor Swift.mp3", size: 8298579 },
];
const TOTAL_MUSIC_BYTES = MUSIC_TRACKS.reduce((total, track) => total + track.size, 0);

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(APP_SHELL.map((url) => new URL(url, self.registration.scope).href));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith("letter-mixtape-shell-") && name !== SHELL_CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function respondWithRange(request, cachedResponse) {
  const range = request.headers.get("range");
  if (!range) return cachedResponse;

  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match) return new Response(null, { status: 416 });

  const data = await cachedResponse.arrayBuffer();
  if (!match[1] && !match[2]) return new Response(null, { status: 416 });
  const start = match[1] ? Number(match[1]) : Math.max(0, data.byteLength - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), data.byteLength - 1) : data.byteLength - 1;
  if (start > end || start >= data.byteLength) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${data.byteLength}` },
    });
  }

  const headers = new Headers(cachedResponse.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Range", `bytes ${start}-${end}/${data.byteLength}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(data.slice(start, end + 1), { status: 206, headers });
}

async function cacheOfflineMusic(client) {
  const cache = await caches.open(MUSIC_CACHE);
  let completedBytes = 0;
  client.postMessage({ type: "OFFLINE_MEDIA_PROGRESS", loadedBytes: 0, totalBytes: TOTAL_MUSIC_BYTES });

  for (const track of MUSIC_TRACKS) {
    const request = new Request(new URL(track.url, self.registration.scope));
    const legacyUrl = track.url.replace(/^assets\/music\//, "music/");
    const cachedResponse = await cache.match(request)
      || await cache.match(new Request(new URL(legacyUrl, self.registration.scope)));
    if (cachedResponse) {
      completedBytes += track.size;
      client.postMessage({
        type: "OFFLINE_MEDIA_PROGRESS",
        loadedBytes: completedBytes,
        totalBytes: TOTAL_MUSIC_BYTES,
        currentTrack: track.title,
      });
      continue;
    }

    const response = await fetch(request);
    if (!response.ok || response.type === "opaque") {
      throw new Error(`Could not download ${track.title} (HTTP ${response.status}).`);
    }
    if (!response.body) {
      await cache.put(request, response);
      completedBytes += track.size;
      client.postMessage({
        type: "OFFLINE_MEDIA_PROGRESS",
        loadedBytes: completedBytes,
        totalBytes: TOTAL_MUSIC_BYTES,
        currentTrack: track.title,
      });
      continue;
    }

    const [cacheStream, progressStream] = response.body.tee();
    const writePromise = cache.put(request, new Response(cacheStream, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    }));
    const reader = progressStream.getReader();
    let trackBytes = 0;
    let lastReport = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      trackBytes += value.byteLength;
      const now = Date.now();
      if (trackBytes - lastReport >= 524288 || now - lastReport >= 200) {
        client.postMessage({
          type: "OFFLINE_MEDIA_PROGRESS",
          loadedBytes: completedBytes + trackBytes,
          totalBytes: TOTAL_MUSIC_BYTES,
          currentTrack: track.title,
        });
        lastReport = trackBytes;
      }
    }
    await writePromise;
    completedBytes += trackBytes || track.size;
    client.postMessage({
      type: "OFFLINE_MEDIA_PROGRESS",
      loadedBytes: completedBytes,
      totalBytes: TOTAL_MUSIC_BYTES,
      currentTrack: track.title,
    });
  }

  client.postMessage({ type: "OFFLINE_MEDIA_READY" });
}

self.addEventListener("message", (event) => {
  if (event.data?.type !== "CACHE_OFFLINE_MEDIA" || !event.source) return;
  event.waitUntil(cacheOfflineMusic(event.source).catch((error) => {
    console.error("Offline music download failed.", error);
    event.source.postMessage({
      type: "OFFLINE_MEDIA_ERROR",
      message: error instanceof Error ? error.message : "The songs could not be saved for offline listening.",
    });
  }));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const scopePath = new URL(self.registration.scope).pathname;
  if (url.origin !== self.location.origin || !url.pathname.startsWith(scopePath)) return;

  const relativePath = decodeURIComponent(url.pathname.slice(scopePath.length));
  if (relativePath.startsWith("assets/music/")) {
    event.respondWith((async () => {
      const cache = await caches.open(MUSIC_CACHE);
      const currentPath = new Request(request.url);
      const legacyPath = new Request(new URL(`music/${relativePath.slice("assets/music/".length)}`, self.registration.scope));
      const cachedResponse = await cache.match(currentPath) || await cache.match(legacyPath);
      if (cachedResponse) return respondWithRange(request, cachedResponse);
      return fetch(request);
    })());
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      return await cache.match(request, { ignoreSearch: true })
        || await cache.match(new URL("./index.html", self.registration.scope).href)
        || fetch(request);
    })());
    return;
  }

  if (APP_SHELL.some((asset) => relativePath === asset.slice(2))) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      return await cache.match(request, { ignoreSearch: true }) || fetch(request);
    })());
  }
});
