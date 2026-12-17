const files = [
  "./",
  "index.html",
  "conectar.html",
  "app.js",
  "products.js",
  "icons.js",
  "style.css",
  "manifest.webmanifest",
  "assets/la-citrica.webp",
  "assets/the-original.webp",
  "assets/black-magic.webp",
  "assets/chocolate-caliente.webp",
  "assets/caja-30.webp",
  "assets/caja-6.webp",
  "assets/la-diabla.webp",
  "assets/fraunces.woff2",
  "assets/caja-12.webp",
  "assets/espresso.webp",
  "assets/espresso-doble.webp",
  "assets/cortado.webp",
  "assets/americano.webp",
  "assets/cafe-con-leche.webp",
  "assets/cappuccino.webp",

  "assets/logo.png",
  "assets/white-lady.webp",
  "assets/la-supreme.webp",
  "assets/dm-sans.woff2",
];
const version = "brownmagic-demo-8";
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(
          files.map((path) => new Request(path, { cache: "reload" })),
        ),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("brownmagic-demo-") && k !== version)
            .map((k) => caches.delete(k)),
        ),
      ),
  ),
);
self.addEventListener("fetch", (event) => {
  if (
    event.request.method !== "GET" ||
    !event.request.url.startsWith(self.registration.scope)
  )
    return;
  event.respondWith(
    caches
      .open(version)
      .then(
        async (cache) =>
          (await cache.match(event.request, { ignoreSearch: true })) ||
          fetch(event.request),
      ),
  );
});
