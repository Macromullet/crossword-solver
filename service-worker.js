const scope = self.registration.scope;
const cachePrefix = `crossword-shell:${scope}:`;
const shellCache = `${cachePrefix}v7`;
const shell = [
    'index.html', 'app.js', 'dictionary.js', 'solver.mjs', 'js/language.js', 'js/accessibility.js', 'js/index-worker.js',
    'manifest.json', 'icons/icon.svg', 'icons/icon-192x192.png', 'icons/icon-512x512.png',
    'css/main.css', 'css/base/base.css',
    'css/components/controls.css', 'css/components/word-input.css', 'css/components/results.css',
    'css/components/accessibility.css', 'css/components/mobile-keyboard.css',
    'css/themes/newspaper-theme.css', 'css/themes/modern-theme.css', 'css/themes/silly-theme.css',
    'css/themes/google-theme.css', 'css/themes/apple-theme.css', 'css/themes/microsoft-theme.css'
].map(path => new URL(path, scope).href);
const assets = new Set(shell);
const entry = new URL('index.html', scope).href;

self.addEventListener('install', event => {
    event.waitUntil(caches.open(shellCache).then(cache =>
        cache.addAll(shell.map(url => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
    // Let the browser retire the previous worker before deleting its shell.
    event.waitUntil(caches.keys().then(keys => Promise.all(keys
        .filter(key => key.startsWith(cachePrefix) && key !== shellCache)
        .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;
    const url = new URL(event.request.url);
    url.search = '';
    const asset = url.href === scope ? entry : url.href;
    if (!assets.has(asset)) return;

    event.respondWith(caches.open(shellCache).then(async cache =>
        (await cache.match(asset)) ?? fetch(event.request)));
});
