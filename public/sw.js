const CACHE_NAME = 'type-english-v15';
const AUDIO_CACHE = 'type-english-audio-v1';
const AUDIO_HOSTS = ['dict.youdao.com', 'fanyi.baidu.com'];
const AUDIO_LIMIT = 1500;
const APP_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
  '/dicts/shanghai-6a-2024.json',
  '/dicts/shanghai-6a-2024-phrases.json',
  '/dicts/ielts-xdf.json',
  '/dicts/ielts-xdf-sentences.json',
  '/dicts/examples.json',
  '/dicts/phrases.json',
];

async function cacheAppShell() {
  const cache = await caches.open(CACHE_NAME);
  // 逐个缓存：某个文件失败只记日志，不让整次安装失败（否则旧版本会一直留着）
  const add = url => cache.add(url).catch(error => console.warn('[sw] 缓存失败', url, error));
  await Promise.all(APP_SHELL.map(add));
  // 首次安装时页面通常尚未受 SW 控制；主动解析首页并缓存 Vite 哈希资源，确保下一次可离线打开。
  const response = await fetch('/').catch(() => null);
  if (!response?.ok) return;
  const html = await response.clone().text();
  const assets = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
    .map(([, url]) => url)
    .filter(url => url.startsWith('/assets/'));
  await Promise.all([...new Set(assets)].map(add));
}

self.addEventListener('install', event => {
  event.waitUntil(cacheAppShell());
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => ![CACHE_NAME, AUDIO_CACHE].includes(key)).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// 发音缓存：听过一次的录音存进 Cache Storage，之后直接播放，断网也能读。
// 有道/百度不返回 CORS 头，只能存不透明响应；按 URL 去掉 Range 后整段返回。
async function cachedAudio(request) {
  const cache = await caches.open(AUDIO_CACHE);
  const key = request.url;
  const hit = await cache.match(key);
  if (hit) return hit;
  const response = await fetch(key, { mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (response.type === 'opaque' || response.ok) {
    await cache.put(key, response.clone());
    await trimAudio(cache);
  }
  return response;
}

async function trimAudio(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - AUDIO_LIMIT)).map(key => cache.delete(key)));
}

// 网络优先、失败用缓存：开发时改了代码立刻生效，离线时仍能打开。
async function networkFirst(request, cacheKey = request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(cacheKey, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(cacheKey)) || Response.error();
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;

  if (AUDIO_HOSTS.includes(url.hostname)) {
    event.respondWith(cachedAudio(request).catch(() => Response.error()));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, '/'));
    return;
  }
  // 构建产物文件名带哈希，内容不会变，缓存优先。
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(request).then(cached => cached || networkFirst(request)));
    return;
  }
  event.respondWith(networkFirst(request));
});
