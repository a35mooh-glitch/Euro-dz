/* Euro DZ — Service Worker
   يُفعِّل التثبيت على الهاتف والعمل الكامل بدون إنترنت.
   عند تعديل أي ملف من الملفات الأساسية، ارفع رقم الإصدار هنا
   (مثال: eurodz-v2) حتى يحصل المستخدمون على النسخة الجديدة. */
var CACHE_NAME = 'eurodz-v1';

var CORE_ASSETS = [
  './',
  './index.html',
  './rates.json',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(CORE_ASSETS);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return undefined;
        }));
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* سعر الصرف: الشبكة أولاً حتى يكون السعر حديثاً عند توفر الإنترنت،
     مع الرجوع إلى النسخة المخزّنة عند انقطاعه (النسخة المحلية في
     localStorage داخل الصفحة تبقى هي الاحتياطي الأساسي). */
  if (url.pathname.endsWith('rates.json')) {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put('./rates.json', copy);
          });
          return response;
        })
        .catch(function () {
          return caches.match('./rates.json', { ignoreSearch: true });
        })
    );
    return;
  }

  /* صفحات التنقل: الشبكة أولاً، ثم الصفحة المخزّنة (Offline). */
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(function () {
        return caches.match('./index.html', { ignoreSearch: true });
      })
    );
    return;
  }

  /* بقية الأصول (أيقونات، manifest...): الكاش أولاً مع التحديث في الخلفية. */
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (cached) {
      var networkFetch = fetch(request)
        .then(function (response) {
          if (response && response.ok) {
            var copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(request, copy);
            });
          }
          return response;
        })
        .catch(function () {
          return cached;
        });
      return cached || networkFetch;
    })
  );
});
