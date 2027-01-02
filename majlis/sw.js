/* مجلس القراء — service worker
   بيخلي التطبيق يفتح من غير نت، وبيحدّث الملفات الأساسية في الخلفية */
var CACHE = 'majlis-v4_25-202701021030';
var SHELL = ['./', './index.html', './app.js', './app2.js', './style.css', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // البث والتلاوات والـAPI بتروح للشبكة على طول

  // طلبات فتح الصفحة: شبكة أولًا، ولو مفيش نت افتح النسخة المحفوظة
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) { return hit || caches.match('./'); });
      })
    );
    return;
  }

  // محتوى JSON: شبكة أولًا (عشان التحديثات توصل)، ولو فشلت النسخة المحفوظة
  if (url.pathname.indexOf('/content/') !== -1 || /\.json$/.test(url.pathname)) {
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(function (res) {
        var copy = res.clone();
        var key = new Request(url.origin + url.pathname);
        caches.open(CACHE).then(function (c) { c.put(key, copy); });
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          if (!hit) return hit;
          return hit.blob().then(function (body) {
            var h = new Headers(hit.headers);
            h.set('X-Majlis-Cache', '1');
            return new Response(body, { status: 200, statusText: 'OK', headers: h });
          });
        });
      })
    );
    return;
  }

  // ملفات الكود: من الكاش أولًا (أسرع على الشبكات البطيئة)، وأي تحديث بيوصل
  // برفع اسم CACHE في نفس دفعة النشر
  if (/\/(app\.js|app2\.js|style\.css|index\.html)$/.test(url.pathname) || url.pathname.slice(-1) === '/') {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
          return res;
        });
      })
    );
    return;
  }

  // باقي ملفات الموقع: من الكاش على طول مع تحديث في الخلفية
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});

// ===== إشعارات خارجية (Web Push): بتوصل حتى والتطبيق مقفول =====
self.addEventListener('push', function (e) {
  var data = {};
  try { data = e.data ? e.data.json() : {}; }
  catch (err) { try { data = { body: e.data.text() }; } catch (e2) { data = {}; } }
  var title = data.title || 'مجلس القراء';
  var opts = {
    body: data.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: data.tag || ('majlis-' + Date.now()),
    data: { url: data.url || './' }
  };
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.url && c.url.indexOf(self.registration.scope) === 0) {
        try { c.focus(); c.postMessage({ type: 'notif-open', url: url }); } catch (err) {}
        return;
      }
    }
    if (clients.openWindow) return clients.openWindow(url);
  }));
});
