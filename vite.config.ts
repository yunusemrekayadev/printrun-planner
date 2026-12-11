import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';

function offlineShell(): Plugin {
  return {
    name: 'printrun-offline-shell',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const files = [...new Set(['index.html', 'icon.svg', ...Object.keys(bundle)])].sort();
      const version = createHash('sha256');
      for (const file of files) {
        const asset = bundle[file];
        version.update(file);
        if (asset) version.update(asset.type === 'asset' ? asset.source : asset.code);
      }
      const cacheVersion = version.digest('hex').slice(0, 16);
      const source = [
        'const scope = self.registration.scope;',
        'const prefix = "printrun-shell:" + new URL(scope).pathname + ":";',
        'const cacheName = prefix + ' + JSON.stringify(cacheVersion) + ';',
        'const paths = new Set(' + JSON.stringify(files) + '.map((file) => new URL(file, scope).href));',
        'const shell = new URL("index.html", scope).href;',
        'self.addEventListener("install", (event) => {',
        '  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll([...paths])));',
        '});',
        'self.addEventListener("activate", (event) => {',
        '  event.waitUntil((async () => {',
        '    const names = await caches.keys();',
        '    await Promise.all(names.filter((name) => name.startsWith(prefix) && name !== cacheName).map((name) => caches.delete(name)));',
        '    await self.clients.claim();',
        '  })());',
        '});',
        'self.addEventListener("fetch", (event) => {',
        '  if (event.request.method !== "GET") return;',
        '  const url = new URL(event.request.url);',
        '  if (event.request.mode === "navigate" && (url.origin + url.pathname === scope || url.origin + url.pathname === shell)) {',
        '    event.respondWith(fetch(event.request).catch(async () => (await (await caches.open(cacheName)).match(shell)) || Response.error()));',
        '  } else if (paths.has(url.href)) {',
        '    event.respondWith(caches.open(cacheName).then(async (cache) => (await cache.match(url.href)) || fetch(event.request)));',
        '  }',
        '});',
      ].join('\n');
      this.emitFile({ type: 'asset', fileName: 'offline.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [offlineShell()],
});
