/* مجلس القراء — منطق المنصة (بدون أي مكتبات غير adhan للمواقيت)
   المحتوى كله بيتحمّل من ملفات JSON في content/ وقت فتح الصفحة،
   ولو النت قطع بيشتغل من آخر نسخة محفوظة في localStorage. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var PREFIX = 'majlis:';
  var AR = function (n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); };
  var PAD3 = function (n) { return String(n).padStart(3, '0'); };

  var PRAYER_KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var PRAYER_NAMES = {
    fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر',
    asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء'
  };
  var METHODS = [
    ['Egyptian', 'الهيئة المصرية العامة للمساحة'],
    ['UmmAlQura', 'أم القرى (مكة)'],
    ['MuslimWorldLeague', 'رابطة العالم الإسلامي'],
    ['Karachi', 'جامعة العلوم الإسلامية (كراتشي)'],
    ['Dubai', 'دبي'],
    ['Kuwait', 'الكويت'],
    ['Qatar', 'قطر'],
    ['Singapore', 'سنغافورة'],
    ['Turkey', 'تركيا'],
    ['NorthAmerica', 'أمريكا الشمالية (ISNA)'],
    ['Tehran', 'طهران'],
    ['MoonsightingCommittee', 'لجنة رؤية الهلال']
  ];

  var state = {
    manifest: null,
    adhkar: null,
    offline: false,
    filter: 'all',
    query: '',
    currentSurah: null,
    adhkarSet: null,
    place: null,
    method: 'Egyptian',
    tafsirEd: 'ar.muyassar',
    timer: null
  };

  /* ============ تخزين ============ */
  var store = {
    get: function (k, def) {
      try {
        var v = localStorage.getItem(PREFIX + k);
        return v === null ? def : JSON.parse(v);
      } catch (e) { return def; }
    },
    set: function (k, v) {
      try {
        localStorage.setItem(PREFIX + k, JSON.stringify(v));
        return true;
      } catch (e) {
        pruneTextCache();
        try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); return true; } catch (e2) { return false; }
      }
    }
  };

  state.tafsirEd = store.get('tafsirEd', 'ar.muyassar') || 'ar.muyassar';

  function pruneTextCache() {
    var keys = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(PREFIX + 'text:') === 0) keys.push(k);
      }
    } catch (e) { return; }
    keys.slice(0, Math.ceil(keys.length / 3)).forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) {}
    });
  }

  /* ============ تحميل المحتوى ============ */
  function bust(url) {
    return url + (url.indexOf('?') === -1 ? '?' : '&') + 'v=' + Date.now();
  }

  function fetchJSON(url) {
    return fetch(bust(url), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  // يجيب الملف من الشبكة، ويحفظه، ولو فشل يرجع آخر نسخة محفوظة
  function loadContent(name, url) {
    return fetchJSON(url).then(function (data) {
      store.set('content:' + name, { t: Date.now(), data: data });
      return data;
    }).catch(function (err) {
      var cached = store.get('content:' + name, null);
      if (cached && cached.data) {
        state.offline = true;
        return cached.data;
      }
      throw err;
    });
  }

  /* ============ أدوات واجهة ============ */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function legacyCopy(t) {
    try {
      var ta = document.createElement('textarea');
      ta.value = t;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast('اتنسخ — ابعته لأي حد');
      return true;
    } catch (e) { return false; }
  }

  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { toast('اتنسخ — ابعته لأي حد'); })
        .catch(function () { if (!legacyCopy(t)) toast('مش قادر أنسخ — انسخ الرابط من فوق'); });
    } else if (!legacyCopy(t)) {
      toast('مش قادر أنسخ — انسخ الرابط من فوق');
    }
  }

  function netbar() {
    if (state.offline) $('#netbar').hidden = false;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  /* ============ التنبيهات ============ */
  function renderAnnouncements(list) {
    var dismissed = store.get('dismissed', []);
    var item = (list || []).filter(function (a) { return dismissed.indexOf(a.id) === -1; })[0];
    if (!item) { $('#banner').hidden = true; return; }
    $('#bannerText').textContent = item.text;
    $('#banner').hidden = false;
    $('#bannerClose').onclick = function () {
      dismissed.push(item.id);
      store.set('dismissed', dismissed);
      $('#banner').hidden = true;
    };
  }

  /* ============ التبويبات ============ */
  var ICONS = {
    quran: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v14.5H6.5A2.5 2.5 0 0 0 4 20V5.5z"/><path d="M4 20a2 2 0 0 1 2-2h13v3H6a2 2 0 0 1-2-1z"/>',
    adhkar: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/>',
    prayer: '<path d="M12 3l1.6 2A3.9 3.9 0 0 1 15 8H9a3.9 3.9 0 0 1 1.4-3L12 3z"/><path d="M6 21v-7a6 6 0 0 1 12 0v7"/><path d="M4 21h16"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>',
    hadith: '<path d="M6 3h12v18l-6-3-6 3V3z"/>',
    library: '<path d="M4 5a2 2 0 0 1 2-2h3v16H6a2 2 0 0 1-2-2V5z"/><path d="M11 3h3v16h-3z"/><path d="M16.6 4.5l2.9.8-3.2 14.4-2.9-.8z"/>'
  };
  function icon(id) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[id] || '') + '</svg>';
  }

  function renderTabs() {
    var bar = $('#tabbar');
    bar.innerHTML = '';
    (state.manifest.sections || []).forEach(function (s) {
      if (s.hidden) return;
      var b = el('button', 'tab');
      b.type = 'button';
      b.dataset.tab = s.id;
      b.innerHTML = '<span class="ico">' + icon(s.id) + '</span><span>' + s.title + '</span>';
      b.onclick = function () { location.hash = '#/' + s.id; };
      bar.appendChild(b);
    });
  }

  function setActiveTab(id) {
    $$('.tab').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === id); });
    ['quran', 'adhkar', 'prayer', 'hadith', 'library', 'radio'].forEach(function (v) {
      var node = $('#view-' + v);
      if (node) node.hidden = (v !== id);
    });
    if (id !== 'quran') { $('#view-reader').hidden = true; $('#view-quran').hidden = true; }
    if (id !== 'prayer') stopTimer();
  }

  /* ============ الراوتر ============ */
  function route() {
    if ($('#picker') && !$('#picker').hidden) closePicker();
    var h = (location.hash || '#/quran').replace(/^#\/?/, '');
    var parts = h.split('/');
    var tab = parts[0] || 'quran';
    var sub = parts[1] || '';

    setActiveTab(tab);

    if (tab === 'quran') {
      if (sub) {
        $('#view-quran').hidden = true;
        $('#view-reader').hidden = false;
        openSurah(parseInt(sub, 10));
      } else {
        $('#view-reader').hidden = true;
        $('#view-quran').hidden = false;
        $('#audio').pause();
      }
    } else if (tab === 'adhkar') {
      renderAdhkar(sub || state.adhkarSet || 'morning');
    } else if (tab === 'prayer') {
      renderPrayer();
    } else if (tab === 'radio') {
      loadRadio();
    } else if (tab === 'hadith') {
      loadHadith();
    } else if (tab === 'library') {
      loadLibrary();
    }
    window.scrollTo(0, 0);
  }

  /* ============ القرآن: القائمة ============ */
  function renderList() {
    var ul = $('#surahList');
    if (state.filter === 'juz') {
      var juzs = state.juzs || (state.manifest.quran && state.manifest.quran.juzs) || [];
      ul.innerHTML = '';
      juzs.forEach(function (j, i) {
        var meta = state.manifest.quran.surahs.filter(function (x) { return x.n === j[0]; })[0];
        var li = el('li', 'surah-item');
        li.dataset.n = j[0];
        var num = el('div', 'surah-num');
        num.appendChild(el('span', '', AR(i + 1)));
        var main = el('div', 'surah-main');
        main.appendChild(el('strong', '', 'الجزء ' + AR(i + 1)));
        main.appendChild(el('small', '', 'يبدأ من سورة ' + (meta ? meta.name : '') + ' — آية ' + AR(j[1])));
        li.appendChild(num);
        li.appendChild(main);
        li.onclick = function () {
          state.gotoAyah = { surah: j[0], ayah: j[1] };
          var target = '#/quran/' + j[0];
          if (location.hash === target) openSurah(j[0]);
          else location.hash = target;
        };
        ul.appendChild(li);
      });
      return;
    }
    var favs = store.get('favs', []);
    var q = state.query.trim();
    var surahs = state.manifest.quran.surahs.filter(function (s) {
      if (state.filter === 'fav' && favs.indexOf(s.n) === -1) return false;
      if (!q) return true;
      return s.name.indexOf(q) !== -1 || String(s.n) === q || AR(s.n) === q;
    });

    ul.innerHTML = '';
    surahs.forEach(function (s) {
      var li = el('li', 'surah-item');
      li.dataset.n = s.n;

      var num = el('div', 'surah-num');
      num.appendChild(el('span', '', AR(s.n)));

      var main = el('div', 'surah-main');
      main.appendChild(el('strong', '', s.name));
      main.appendChild(el('small', '', s.type + ' • ' + AR(s.ayahs) + ' آية'));

      var star = el('button', 'surah-star');
      star.type = 'button';
      star.setAttribute('aria-label', 'مفضلة');
      star.textContent = favs.indexOf(s.n) !== -1 ? '★' : '☆';
      star.onclick = function (ev) {
        ev.stopPropagation();
        toggleFav(s.n);
        renderList();
      };

      li.appendChild(num);
      li.appendChild(main);
      li.appendChild(star);
      li.onclick = function () { location.hash = '#/quran/' + s.n; };
      ul.appendChild(li);
    });

    $('#quranEmpty').hidden = surahs.length > 0;
    renderResume();
  }

  function renderResume() {
    var last = store.get('last', null);
    if (!last || !last.surah) { $('#resumeCard').hidden = true; return; }
    var s = state.manifest.quran.surahs.filter(function (x) { return x.n === last.surah; })[0];
    if (!s) { $('#resumeCard').hidden = true; return; }
    $('#resumeLabel').textContent = 'سورة ' + s.name + (last.ayah ? ' — آية ' + AR(last.ayah) : '');
    $('#resumeCard').hidden = false;
    $('#resumeBtn').onclick = function () { location.hash = '#/quran/' + s.n; };
  }

  function toggleFav(n) {
    var favs = store.get('favs', []);
    var i = favs.indexOf(n);
    if (i === -1) { favs.push(n); toast('اتضافت للمفضلة'); } else { favs.splice(i, 1); toast('اتشالت من المفضلة'); }
    store.set('favs', favs);
    var btn = $('#favBtn');
    btn.textContent = favs.indexOf(n) !== -1 ? '★' : '☆';
    btn.classList.toggle('on', favs.indexOf(n) !== -1);
  }

  /* ============ القرآن: القارئ ============ */
  var BISMILLAH = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

  function stripDiacritics(s) {
    return s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/ٱ/g, 'ا').trim();
  }

  function getSurahText(n) {
    var edition = state.manifest.quran.edition || 'quran-uthmani';
    var key = 'text:' + edition + ':' + n;
    var cached = store.get(key, null);
    var url = state.manifest.quran.api
      .replace('{surah}', n)
      .replace('{edition}', edition);

    return fetchJSON(url).then(function (d) {
      var ayahs = d.data.ayahs.map(function (a) { return a.text; });
      store.set(key, { t: Date.now(), data: ayahs });
      return ayahs;
    }).catch(function (err) {
      if (cached && cached.data) { state.offline = true; netbar(); return cached.data; }
      throw err;
    });
  }

  function openSurah(n) {
    var meta = state.manifest.quran.surahs.filter(function (s) { return s.n === n; })[0];
    if (!meta) { location.hash = '#/quran'; return; }
    state.currentSurah = n;

    $('#readerName').textContent = 'سورة ' + meta.name;
    $('#readerMeta').textContent = meta.type + ' • ' + AR(meta.ayahs) + ' آية';
    var favs = store.get('favs', []);
    var favBtn = $('#favBtn');
    favBtn.textContent = favs.indexOf(n) !== -1 ? '★' : '☆';
    favBtn.classList.toggle('on', favs.indexOf(n) !== -1);
    favBtn.onclick = function () { toggleFav(n); };
    $('#shareBtn').onclick = function () {
      var url = location.origin + location.pathname + '#/quran/' + n;
      var title = 'سورة ' + meta.name + ' — مجلس القراء';
      if (navigator.share) {
        navigator.share({ title: title, text: title, url: url }).catch(function () {});
        return;
      }
      copyText(title + '\n' + url);
    };
    $('#markBtn').onclick = function () {
      var marks = store.get('marks', []);
      var last = store.get('last', null);
      var ayah = last && last.surah === n ? last.ayah : 1;
      var label = 'سورة ' + meta.name + ' — آية ' + AR(ayah);
      if (marks.some(function (m) { return m.route === '#/quran/' + n; })) { toast('العلامة موجودة بالفعل'); return; }
      marks.push({ route: '#/quran/' + n, label: label, when: new Date().toLocaleDateString('ar-EG') });
      store.set('marks', marks);
      toast('اتحفظت علامة: ' + label);
    };

    var box = $('#quranText');
    box.innerHTML = '';
    box.appendChild(el('p', 'empty', 'بنجيب السورة…'));

    getSurahText(n).then(function (ayahs) {
      box.innerHTML = '';
      box.classList.remove('is-error');
      var showBismillah = (n !== 1 && n !== 9);
      $('#bismillah').hidden = !showBismillah;

      // بنشيل البسملة من أول آية لو جاية جوّه النص
      if (showBismillah && ayahs.length) {
        var first = ayahs[0].replace(/^\uFEFF/, '');
        if (first.indexOf(BISMILLAH) === 0) ayahs[0] = first.slice(BISMILLAH.length).trim();
        else if (stripDiacritics(first).indexOf(stripDiacritics(BISMILLAH)) === 0) {
          ayahs[0] = first.slice(first.indexOf(' ', BISMILLAH.length - 8) + 1).trim();
        }
      }

      state.ayahCount = ayahs.length;
      ayahs.forEach(function (text, i) {
        var span = el('span', 'ayah', text.replace(/^\uFEFF/, '') + ' ');
        span.dataset.n = i + 1;
        var num = el('span', 'num', AR(i + 1));
        span.appendChild(num);
        span.appendChild(document.createTextNode(' '));
        span.onclick = function () {
          $$('.ayah', box).forEach(function (x) { x.classList.remove('mark'); });
          span.classList.add('mark');
          if (sync.mode === 'ayah') { playAyahAt(i + 1); return; }
          if (sync.mode === 'timings' && sync.timings) {
            var hit = sync.timings.filter(function (x) { return x[0] === i + 1; })[0];
            if (hit) {
              var au = $('#audio');
              au.currentTime = hit[1] / 1000;
              au.play().catch(function () {});
              highlightAyah(i + 1, true);
              return;
            }
          }
          store.set('last', { surah: n, ayah: i + 1, t: Date.now() });
        };
        box.appendChild(span);
      });

      setupAudio(n);

      var goto = state.gotoAyah && state.gotoAyah.surah === n ? state.gotoAyah : null;
      if (goto) state.gotoAyah = null;
      var last = store.get('last', null);
      if (goto) {
        var g = box.querySelector('.ayah[data-n="' + goto.ayah + '"]');
        if (g) {
          g.classList.add('mark', 'flash');
          setTimeout(function () { g.scrollIntoView({ block: 'center' }); }, 120);
          setTimeout(function () { g.classList.remove('flash'); }, 3000);
        }
        store.set('last', { surah: n, ayah: goto.ayah, t: Date.now() });
      } else if (last && last.surah === n && last.ayah) {
        var target = box.querySelector('.ayah[data-n="' + last.ayah + '"]');
        if (target) {
          target.classList.add('mark');
          setTimeout(function () { target.scrollIntoView({ block: 'center' }); }, 120);
        }
      } else {
        store.set('last', { surah: n, ayah: 1, t: Date.now() });
      }

      if (state.tafsirOn) renderTafsir(n);
      $('#prevSurah').disabled = n <= 1;
      $('#nextSurah').disabled = n >= 114;
    }).catch(function () {
      box.innerHTML = '';
      box.appendChild(el('p', 'empty', 'مش قادر أجيب نص السورة. لو الصفحة فاتحة جوه تطبيق (تليجرام أو فيسبوك)، افتحها في كروم أو سفاري.'));
      box.classList.add('is-error');
      var retry = el('button', 'btn small', 'إعادة المحاولة');
      retry.type = 'button';
      retry.onclick = function () { openSurah(n); };
      box.appendChild(retry);
      $('#bismillah').hidden = true;
    });

    var moreBtn = $('#readerMore');
    var moreMenu = $('#readerMenu');
    if (moreBtn && moreMenu) {
      moreMenu.hidden = true;
      moreBtn.setAttribute('aria-expanded', 'false');
      moreBtn.onclick = function (ev) {
        ev.stopPropagation();
        var open = moreMenu.hidden;
        moreMenu.hidden = !open;
        moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
      if (!moreBtn.dataset.wired) {
        moreBtn.dataset.wired = '1';
        document.addEventListener('click', function (e) {
          if (!moreMenu.hidden && !moreMenu.contains(e.target) && e.target !== moreBtn) {
            moreMenu.hidden = true;
            moreBtn.setAttribute('aria-expanded', 'false');
          }
        });
      }
    }

    $('#prevSurah').onclick = function () { if (n > 1) location.hash = '#/quran/' + (n - 1); };
    $('#nextSurah').onclick = function () { if (n < 114) location.hash = '#/quran/' + (n + 1); };
  }

  var availCache = {};

  function rangesToSet(str) {
    var set = {};
    (str || '').split(',').forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var m = part.split('-');
      var a = parseInt(m[0], 10);
      var b = m[1] ? parseInt(m[1], 10) : a;
      for (var i = a; i <= b; i++) set[i] = 1;
    });
    return set;
  }

  function reciters() { return state.reciters || []; }

  // القارئ الحالي: الاختيار المحفوظ، وإلا القارئ الافتراضي الصغير اللي في المانيفست
  function currentReciter() {
    var saved = store.get('reciterSel', null);
    if (saved && saved.server) return saved;
    return (state.manifest && state.manifest.quran && state.manifest.quran.defaultReciter) || null;
  }

  // قائمة الـ281 قارئ بتتحمّل أول مرة يفتح فيها المستخدم قائمة القراء بس
  function loadReciters() {
    if (state.reciters && state.reciters.length) return Promise.resolve(state.reciters);
    var file = (state.manifest.quran && state.manifest.quran.recitersFile) || 'content/reciters.json';
    return loadContent('reciters', file).then(function (d) {
      state.reciters = (d && d.reciters) || [];
      return state.reciters;
    });
  }

  function surahAvailable(r, n) {
    if (!r) return false;
    if (!r.surahs) return true;
    if (!availCache[r.id]) availCache[r.id] = rangesToSet(r.surahs);
    return !!availCache[r.id][n];
  }

  function updateReciterButton() {
    var r = currentReciter();
    $('#reciterName').textContent = r ? r.name : '—';
  }

  var sync = { mode: 'plain', ayah: 0, timings: null, token: 0 };

  function syncMode(r) {
    if (r && r.ayah) return 'ayah';
    if (r && r.timingsId) return 'timings';
    return 'plain';
  }

  function syncNote(mode) {
    var node = $('#syncNote');
    if (!node) return;
    if (mode === 'ayah') node.textContent = 'تزامن الآيات شغال: الآية اللي بتتقرا بتتظلل لوحدها.';
    else if (mode === 'timings') node.textContent = 'تزامن الآيات شغال مع تلاوة السورة كاملة.';
    else node.textContent = 'القارئ ده مش متاح له تزامن آية — التلاوة كاملة بس.';
    node.hidden = false;
  }

  function clearPlaying() {
    $$('#quranText .ayah.playing').forEach(function (a) { a.classList.remove('playing'); });
  }

  function highlightAyah(n, scroll) {
    var box = $('#quranText');
    if (!box) return;
    clearPlaying();
    var cur = box.querySelector('.ayah[data-n="' + n + '"]');
    if (cur) {
      cur.classList.add('playing');
      if (scroll) {
        var rect = cur.getBoundingClientRect();
        if (rect.top < 130 || rect.bottom > window.innerHeight - 130) {
          try { cur.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { cur.scrollIntoView(); }
        }
      }
    }
    sync.ayah = n;
    if (state.currentSurah) {
      store.set('last', { surah: state.currentSurah, ayah: n, t: Date.now() });
      if (n !== state.lastCountedAyah) { state.lastCountedAyah = n; wirdAdd(); }
    }
  }

  function playAyahAt(k) {
    var r = currentReciter();
    var audio = $('#audio');
    if (!r || !r.ayah || !state.currentSurah) return;
    audio.src = 'https://everyayah.com/data/' + r.ayah + '/' + PAD3(state.currentSurah) + PAD3(k) + '.mp3';
    audio.play().catch(function () {});
    highlightAyah(k, true);
  }

  function loadTimings(r, surah) {
    var key = 'timings:' + r.timingsId + ':' + surah;
    var cached = store.get(key, null);
    // الواجهة بترفض أي باراميتر زيادة، فبنناديها من غير cache-buster
    return fetch('https://api.mp3quran.net/v4/recitations/' + r.timingsId + '/surahs/' + surah + '/ayah-timings')
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (d) {
        var data = d && d.data;
        if (data && data.ayahs && data.ayahs.length) {
          data.ayahs = normalizeTimings(data.ayahs, state.ayahCount || 0);
          store.set(key, data);
        }
        return data;
      })
      .catch(function () { return cached; });
  }

  // بعض التسجيلات بترقّم الآيات من صفر أو بتحط البسملة كعنصر زيادة
  function normalizeTimings(list, ayahCount) {
    if (!list || !list.length) return list;
    var zero = list[0][0] === 0;
    var arr = list.map(function (x, i) { return [zero ? i + 1 : i + 1, x[1], x[2]]; });
    if (ayahCount && arr.length === ayahCount + 1) arr = arr.slice(1);
    if (ayahCount && arr.length === ayahCount) {
      arr = arr.map(function (x, i) { return [i + 1, x[1], x[2]]; });
    }
    return arr;
  }

  function setAudio(n) {
    var audio = $('#audio');
    var r = currentReciter();
    var hint = $('#audioHint');
    if (!r) return;
    updateReciterButton();
    clearPlaying();

    if (!surahAvailable(r, n)) {
      audio.pause();
      audio.removeAttribute('src');
      try { audio.load(); } catch (e) {}
      hint.textContent = 'السورة دي مش متاحة عند القارئ ده — اختار قارئ تاني من القائمة.';
      hint.hidden = false;
      toast('السورة دي مش متاحة عند القارئ ده — اختار قارئ تاني');
      $('#syncNote').hidden = true;
      return;
    }

    sync.token++;
    var token = sync.token;
    sync.mode = syncMode(r);
    sync.ayah = 0;
    sync.timings = null;
    syncNote(sync.mode);

    hint.hidden = true;
    $('#audioRetry').hidden = true;

    audio.onerror = function () {
      hint.textContent = 'الصوت مش راضي يشتغل. لو الصفحة فاتحة جوه تطبيق، افتحها في كروم أو سفاري.';
      hint.hidden = false;
      $('#audioRetry').hidden = false;
    };

    audio.onended = function () {
      if (sync.mode === 'ayah' && sync.ayah && sync.ayah < (state.ayahCount || 0)) {
        playAyahAt(sync.ayah + 1);
      }
    };

    audio.ontimeupdate = function () {
      if (sync.mode !== 'timings' || !sync.timings) return;
      var ms = audio.currentTime * 1000;
      for (var i = 0; i < sync.timings.length; i++) {
        var t = sync.timings[i];
        if (ms >= t[1] && ms < t[2]) { if (t[0] !== sync.ayah) highlightAyah(t[0], true); break; }
      }
    };

    if (sync.mode === 'ayah') {
      audio.pause();
      audio.removeAttribute('src');
      try { audio.load(); } catch (e) {}
      highlightAyah(1, false);
      return;
    }

    audio.src = r.server + PAD3(n) + '.mp3';
    if (sync.mode === 'timings') {
      loadTimings(r, n).then(function (data) {
        if (token !== sync.token) return;
        if (data && data.ayahs && data.ayahs.length) {
          sync.timings = data.ayahs;
        } else {
          sync.mode = 'plain';
          syncNote('plain');
        }
      });
    }
  }

  var TAFSIR_EDS = {
    'ar.muyassar': 'الميسر', 'ar.jalalayn': 'الجلالين', 'ar.waseet': 'الوسيط',
    'ar.baghawi': 'البغوي', 'ar.qurtubi': 'القرطبي'
  };

  function loadTafsir(n) {
    var ed = state.tafsirEd || 'ar.muyassar';
    var key = 'tafsir:' + ed + ':' + n;
    var legacy = store.get('tafsir:' + n, null);
    return DB.get(key).catch(function () { return null; }).then(function (hit) {
      if (hit && hit.data && hit.data.length) return hit.data;
      if (ed === 'ar.muyassar' && legacy && legacy.data && legacy.data.length) return legacy.data;
      return fetchJSON('https://api.alquran.cloud/v1/surah/' + n + '/' + ed).then(function (d) {
        var arr = (d.data.ayahs || []).map(function (a) { return a.text; });
        DB.set(key, { t: Date.now(), data: arr }).catch(function () {});
        return arr;
      });
    }).catch(function () { return null; });
  }

  function renderTafsir(n) {
    var box = $('#quranText');
    var note = $('#tafsirNote');
    $$('.tafsir', box).forEach(function (x) { x.remove(); });
    if (note) { note.hidden = true; note.textContent = ''; }
    if (!state.tafsirOn) return;
    var ed = state.tafsirEd || 'ar.muyassar';
    if (note) { note.hidden = false; note.textContent = 'جارٍ تحميل تفسير ' + (TAFSIR_EDS[ed] || '') + '…'; }
    loadTafsir(n).then(function (arr) {
      if (!state.tafsirOn || state.currentSurah !== n || state.tafsirEd !== ed) return;
      if (!arr) {
        if (note) { note.hidden = false; note.textContent = 'التفسير مش راضي يفتح دلوقتي. جرّب تاني بعد شوية.'; }
        return;
      }
      if (note) { note.hidden = true; note.textContent = ''; }
      arr.forEach(function (text, i) {
        var ayah = box.querySelector('.ayah[data-n="' + (i + 1) + '"]');
        if (!ayah) return;
        var div = el('div', 'tafsir', text);
        ayah.insertAdjacentElement('afterend', div);
      });
    });
  }

  function setupAudio(n) {
    $('#reciterBtn').onclick = openPicker;
    $('#audioRetry').onclick = function () { setAudio(state.currentSurah); };
    var edSel = $('#tafsirEd');
    if (edSel) edSel.value = state.tafsirEd || 'ar.muyassar';
    $('#tafsirBtn').onclick = function () {
      state.tafsirOn = !state.tafsirOn;
      $('#tafsirBtn').textContent = state.tafsirOn ? 'إخفاء التفسير' : 'تفسير السورة';
      $('#tafsirBtn').classList.toggle('gold', state.tafsirOn);
      if (edSel) edSel.hidden = !state.tafsirOn;
      if (state.currentSurah) renderTafsir(state.currentSurah);
    };
    if (edSel) {
      edSel.onchange = function () {
        state.tafsirEd = edSel.value;
        store.set('tafsirEd', state.tafsirEd);
        if (state.tafsirOn && state.currentSurah) renderTafsir(state.currentSurah);
      };
    }
    setAudio(n);
  }

  /* ---- اختيار القارئ (281 قارئ) ---- */
  var SEARCH_DIAC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  function searchNorm(s) {
    return String(s || '')
      .replace(SEARCH_DIAC, '')
      .replace(/[\u0622\u0623\u0625\u0671]/g, 'ا')
      .replace(/[\u0649\u0626\u06CC]/g, 'ي')
      .replace(/\u0629/g, 'ه')
      .replace(/[^\u0621-\u064A0-9]/g, '');
  }

  function openPicker() {
    $('#picker').hidden = false;
    renderStyleChips();
    $('#reciterSearch').value = '';
    document.body.style.overflow = 'hidden';
    setTimeout(function () { try { $('#reciterSearch').focus(); } catch (e) {} }, 60);
    if (state.reciters && state.reciters.length) { renderReciterList(''); return; }
    $('#pickerCount').textContent = '';
    $('#reciterList').innerHTML = '<li class="picker-item"><span class="pi-name">بجيب قائمة القراء…</span></li>';
    loadReciters().then(function () { renderReciterList(''); })
      .catch(function () {
        var ul = $('#reciterList');
        ul.innerHTML = '';
        var li = el('li', 'picker-item');
        li.appendChild(el('span', 'pi-name', 'مش قادر أجيب قائمة القراء (content/reciters.json). لو الصفحة فاتحة جوه تطبيق، افتحها في كروم أو سفاري.'));
        ul.appendChild(li);
        var li2 = el('li', 'picker-item');
        var btn = el('button', 'btn small', 'إعادة المحاولة');
        btn.type = 'button';
        btn.onclick = function () { li.remove(); li2.remove(); openPicker(); };
        li2.appendChild(btn);
        ul.appendChild(li2);
      });
  }

  function closePicker() {
    $('#picker').hidden = true;
    document.body.style.overflow = '';
  }

  var STYLES = [
    ['all', 'الكل'],
    ['murattal', 'مرتَّل'],
    ['mujawwad', 'مجوَّد'],
    ['muallim', 'المصحف المعلِّم'],
    ['riwaya', 'روايات']
  ];

  function reciterStyle(r) {
    var t = (r.rewaya || '') + ' ' + (r.name || '');
    if (/ورش|قالون|الدوري|شعبة|شعبه|السوسي|خلف|هشام|ابن ذكوان|البزي|قنبل|رويس|روح |أبي الحارث|ابي الحارث/.test(t)) return 'riwaya';
    if (/مجود|مجوَّد/.test(t)) return 'mujawwad';
    if (/معلم|معلِّم/.test(t)) return 'muallim';
    return 'murattal';
  }

  function renderStyleChips() {
    var box = $('#reciterStyles');
    if (box.childNodes.length) return;
    STYLES.forEach(function (pair) {
      var c = el('button', 'chip' + (pair[0] === (state.reciterStyle || 'all') ? ' active' : ''), pair[1]);
      c.type = 'button';
      c.dataset.style = pair[0];
      c.onclick = function () {
        state.reciterStyle = pair[0];
        $$('#reciterStyles .chip').forEach(function (x) { x.classList.toggle('active', x === c); });
        renderReciterList($('#reciterSearch').value);
      };
      box.appendChild(c);
    });
  }

  function renderReciterList(q) {
    var ul = $('#reciterList');
    var cur = currentReciter();
    var nq = searchNorm(q);
    var style = state.reciterStyle || 'all';
    ul.innerHTML = '';
    var shown = 0;
    reciters().forEach(function (r) {
      if (nq && searchNorm(r.name).indexOf(nq) === -1) return;
      if (style !== 'all' && reciterStyle(r) !== style) return;
      shown++;
      var li = el('li', 'picker-item' + (cur && cur.id === r.id ? ' active' : ''));
      li.appendChild(el('span', 'pi-name', r.name));
      li.appendChild(el('span', 'pi-meta', r.total >= 114 ? '١١٤ سورة' : AR(r.total) + ' سورة'));
      li.onclick = function () {
        store.set('reciterSel', { id: r.id, name: r.name, server: r.server, total: r.total, surahs: r.surahs || null });
        closePicker();
        if (state.currentSurah) setAudio(state.currentSurah);
        toast('القارئ: ' + r.name);
      };
      ul.appendChild(li);
    });
    $('#pickerCount').textContent = shown + ' قارئ';
  }

  function wirePicker() {
    $('#pickerClose').onclick = closePicker;
    $('#picker').onclick = function (ev) { if (ev.target === $('#picker')) closePicker(); };
    $('#reciterSearch').oninput = function (ev) { renderReciterList(ev.target.value); };
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !$('#picker').hidden) closePicker();
    });
  }

  /* ============ الأذكار ============ */
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function renderAdhkar(setId) {
    var body = $('#adhkarBody');
    if (!state.adhkar) {
      body.innerHTML = '';
      body.appendChild(el('p', 'empty', 'بنجيب الأذكار…'));
      loadContent('adhkar', 'content/adhkar.json').then(function (data) {
        state.adhkar = data;
        renderAdhkar(setId);
      }).catch(function () {
        body.innerHTML = '';
        body.appendChild(el('p', 'empty', 'مش قادر أجيب الأذكار (content/adhkar.json). لو الصفحة فاتحة جوه تطبيق، افتحها في كروم أو سفاري.'));
        var r2 = el('button', 'btn small', 'إعادة المحاولة');
        r2.type = 'button';
        r2.onclick = function () { renderAdhkar(setId); };
        body.appendChild(r2);
      });
      return;
    }

    var sets = state.adhkar.sets || [];
    if (!sets.length) return;
    var set = sets.filter(function (s) { return s.id === setId; })[0] || sets[0];
    state.adhkarSet = set.id;

    var chips = $('#adhkarSets');
    chips.innerHTML = '';
    sets.forEach(function (s) {
      var b = el('button', 'chip' + (s.id === set.id ? ' active' : ''), s.title);
      b.type = 'button';
      b.onclick = function () { location.hash = '#/adhkar/' + s.id; };
      chips.appendChild(b);
    });

    var savedKey = 'adhkar:' + set.id + ':' + todayKey();
    var done = store.get(savedKey, null);
    if (!done || !done.length || done.length !== set.items.length) {
      done = set.items.map(function () { return 0; });
    }

    body.innerHTML = '';

    var head = el('div', 'set-head');
    var h = el('h2', '', set.title);
    if (set.subtitle) h.appendChild(el('small', '', set.subtitle));
    head.appendChild(h);
    var reset = el('button', 'btn ghost small', 'تصفير');
    reset.type = 'button';
    reset.onclick = function () {
      store.set(savedKey, set.items.map(function () { return 0; }));
      renderAdhkar(set.id);
    };
    head.appendChild(reset);
    body.appendChild(head);

    var prog = el('div', 'progress');
    var fill = el('i');
    prog.appendChild(fill);
    body.appendChild(prog);

    function refreshProgress() {
      var total = set.items.reduce(function (a, it) { return a + it.count; }, 0);
      var got = done.reduce(function (a, v, i) { return a + Math.min(v, set.items[i].count); }, 0);
      fill.style.width = total ? Math.round((got / total) * 100) + '%' : '0%';
    }
    refreshProgress();

    set.items.forEach(function (item, i) {
      var card = el('div', 'zekr');
      card.appendChild(el('p', '', item.text));
      if (item.note) card.appendChild(el('div', 'meta', item.note));

      var foot = el('div', 'zekr-foot');
      var btn = el('button', 'counter');
      btn.type = 'button';

      function paint() {
        var left = item.count - done[i];
        btn.textContent = left > 0 ? 'باقي ' + AR(left) + ' من ' + AR(item.count) : 'خلصت ✓';
        btn.classList.toggle('done', left <= 0);
      }
      btn.onclick = function () {
        if (done[i] < item.count) {
          done[i]++;
          store.set(savedKey, done);
          paint();
          refreshProgress();
          if (navigator.vibrate) navigator.vibrate(8);
        }
      };
      paint();

      foot.appendChild(btn);
      card.appendChild(foot);
      if (item.source) card.appendChild(el('p', 'src', item.source));
      body.appendChild(card);
    });
  }

  /* ============ مواقيت الصلاة ============ */
  function loadPlace() {
    var saved = store.get('place', null);
    if (saved && saved.lat) return saved;
    var c = (state.manifest.prayer.cities || [])[0];
    return c ? { name: c.name, lat: c.lat, lon: c.lon, tz: c.tz } : null;
  }

  function prayerFail() {
    var list = $('#prayerList');
    if (!list) return;
    list.innerHTML = '';
    var li = el('li');
    li.appendChild(el('span', 'p-name', 'مش قادر أحسب المواقيت دلوقتي — اتأكد من النت وجرّب تاني.'));
    var again = el('button', 'btn ghost small', 'إعادة المحاولة');
    again.type = 'button';
    again.onclick = function () { renderPrayer(); };
    li.appendChild(again);
    list.appendChild(li);
  }

  function ensureAdhan(cb) {
    if (window.adhan) { cb(); return; }
    if (state.adhanWait) { state.adhanWait.push(cb); return; }
    state.adhanWait = [cb];
    var sc = document.createElement('script');
    sc.src = 'adhan.umd.min.js';
    sc.onload = function () {
      var q = state.adhanWait || [];
      state.adhanWait = null;
      q.forEach(function (f) { f(); });
    };
    sc.onerror = function () {
      state.adhanWait = null;
      prayerFail();
    };
    document.head.appendChild(sc);
  }

  function renderPrayer() {
    if (!window.adhan) {
      $('#prayerList').innerHTML = '<li><span class="p-name">بحسب المواقيت…</span></li>';
      clearTimeout(state.adhanTimer);
      state.adhanTimer = setTimeout(function () {
        if (window.adhan) return;
        prayerFail();
      }, 8000);
      ensureAdhan(function () { clearTimeout(state.adhanTimer); renderPrayer(); });
      return;
    }
    var cities = state.manifest.prayer.cities || [];
    var citySel = $('#citySelect');
    if (!citySel.options.length) {
      cities.forEach(function (c, i) {
        var o = document.createElement('option');
        o.value = String(i);
        o.textContent = c.name;
        citySel.appendChild(o);
      });
      var methodSel = $('#methodSelect');
      METHODS.forEach(function (m) {
        if (!window.adhan || !adhan.CalculationMethod[m[0]]) return;
        var o = document.createElement('option');
        o.value = m[0];
        o.textContent = m[1];
        methodSel.appendChild(o);
      });
    }

    state.place = loadPlace();
    state.method = store.get('method', 'Egyptian');

    if (state.place && state.place.custom) {
      citySel.value = '';
    } else if (state.place) {
      var idx = cities.findIndex(function (c) { return c.name === state.place.name; });
      citySel.value = idx >= 0 ? String(idx) : '0';
    }
    $('#methodSelect').value = state.method;

    citySel.onchange = function () {
      var c = cities[parseInt(citySel.value, 10)];
      if (!c) return;
      state.place = { name: c.name, lat: c.lat, lon: c.lon, tz: c.tz };
      store.set('place', state.place);
      paintPrayer();
    };

    $('#methodSelect').onchange = function () {
      state.method = $('#methodSelect').value;
      store.set('method', state.method);
      paintPrayer();
    };

    $('#geoBtn').onclick = function () {
      if (!navigator.geolocation) { toast('جهازك مش بيدعم تحديد الموقع'); return; }
      toast('بجيب موقعك…');
      navigator.geolocation.getCurrentPosition(function (pos) {
        var tz = 'Africa/Cairo';
        try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (e) {}
        state.place = {
          name: 'موقعي',
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          tz: tz,
          custom: true
        };
        store.set('place', state.place);
        paintPrayer();
        toast('المواقيت بقت على موقعك');
      }, function () {
        toast('مش قادر أجيب الموقع — اختار مدينتك من القائمة');
      }, { timeout: 12000, maximumAge: 600000 });
    };

    paintPrayer();
  }

  function timesFor(date, place, method) {
    var params = adhan.CalculationMethod[method] ? adhan.CalculationMethod[method]() : adhan.CalculationMethod.Egyptian();
    params.madhab = adhan.Madhab.Shafi;
    var pt = new adhan.PrayerTimes(new adhan.Coordinates(place.lat, place.lon), date, params);
    var out = {};
    PRAYER_KEYS.forEach(function (k) { out[k] = pt[k]; });
    return out;
  }

  function fmtTime(d, tz) {
    if (!d) return '—';
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        hour: '2-digit', minute: '2-digit', hour12: true, timeZone: tz
      }).format(d);
    } catch (e) {
      return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
    }
  }

  function paintPrayer() {
    if (!window.adhan) {
      $('#prayerList').innerHTML = '<li><span class="p-name">مش قادر أحسب المواقيت</span></li>';
      return;
    }
    var place = state.place;
    if (!place) {
      $('#prayerPlace').textContent = 'اختار مدينتك';
      return;
    }
    var tz = place.tz || 'Africa/Cairo';
    var now = new Date();
    var today = timesFor(now, place, state.method);
    var tomorrow = timesFor(new Date(now.getTime() + 86400000), place, state.method);

    $('#prayerPlace').textContent = place.name + ' • ' + (state.method === 'Egyptian' ? 'الهيئة المصرية' : '');
    try {
      $('#prayerDate').textContent = new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz
      }).format(now);
    } catch (e) {
      $('#prayerDate').textContent = '';
    }

    var list = $('#prayerList');
    list.innerHTML = '';

    var next = null;
    var nextName = null;
    var seq = [];
    PRAYER_KEYS.forEach(function (k) { if (today[k]) seq.push([k, today[k]]); });
    if (tomorrow.fajr) seq.push(['fajr', tomorrow.fajr]);
    for (var i = 0; i < seq.length; i++) {
      if (seq[i][1] > now) { next = seq[i][1]; nextName = seq[i][0]; break; }
    }

    PRAYER_KEYS.forEach(function (k) {
      var li = el('li', k === 'sunrise' ? 'sunrise' : '');
      if (k === nextName && next && today[k] === next) li.classList.add('next');
      li.appendChild(el('span', 'p-name', PRAYER_NAMES[k]));
      li.appendChild(el('span', 'p-time', fmtTime(today[k], tz)));
      list.appendChild(li);
    });

    $('#nextName').textContent = nextName ? PRAYER_NAMES[nextName] + ' • ' + fmtTime(next, tz) : '—';
    startTimer(next);
  }

  function startTimer(next) {
    stopTimer();
    if (!next) { $('#nextCountdown').textContent = '—'; return; }
    function tick() {
      var diff = next - new Date();
      if (diff <= 0) { stopTimer(); paintPrayer(); return; }
      var h = Math.floor(diff / 3600000);
      var m = Math.floor((diff % 3600000) / 60000);
      var s = Math.floor((diff % 60000) / 1000);
      $('#nextCountdown').textContent =
        'باقي ' + (h ? AR(h) + ' س ' : '') + AR(m) + ' د ' + AR(s) + ' ث';
    }
    tick();
    state.timer = setInterval(tick, 1000);
  }

  function stopTimer() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
  }

  /* ============ الإذاعة ============ */
  function loadRadio() {
    if (state.radios) { renderRadio(); return; }
    var list = $('#radioList');
    list.innerHTML = '<p class="empty">بنجيب الإذاعات…</p>';
    loadContent('radios', 'content/radios.json').then(function (d) {
      state.radios = d.stations || [];
      renderRadio();
    }).catch(function () {
      list.innerHTML = '<p class="empty">مش قادر أجيب الإذاعات (content/radios.json). لو الصفحة فاتحة جوه تطبيق، افتحها في كروم أو سفاري.</p>';
    });
  }

  function renderRadio() {
    var list = $('#radioList');
    var q = searchNorm(state.radioQuery || '');
    list.innerHTML = '';
    (state.radios || []).forEach(function (st) {
      if (q && searchNorm(st.name).indexOf(q) === -1) return;
      var card = el('div', 'book-card');
      var main = el('div', 'book-main');
      main.appendChild(el('strong', '', st.name));
      main.appendChild(el('small', '', 'بث مباشر'));
      card.appendChild(main);
      card.appendChild(el('span', 'book-go', '▶'));
      card.onclick = function () { playRadio(st); };
      list.appendChild(card);
    });
    $('#radioSearch').oninput = function (e) { state.radioQuery = e.target.value; renderRadio(); };
  }

  function playRadio(st) {
    var a = $('#radioAudio');
    a.src = st.url;
    a.play().then(function () {
      $('#radioNowName').textContent = 'بيبثّ دلوقتي: ' + st.name;
      $('#radioNow').hidden = false;
    }).catch(function () {
      toast('الإذاعة مش راضية تفتح — جرّب قارئ تاني');
    });
    $('#radioStop').onclick = function () {
      a.pause();
      a.removeAttribute('src');
      try { a.load(); } catch (e) {}
      $('#radioNow').hidden = true;
    };
  }

  /* ============ ورد اليوم ============ */
  function wirdKey() {
    var d = new Date();
    return 'wird:' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function wirdPaint() {
    var target = store.get('wirdTarget', 20);
    var done = store.get(wirdKey(), 0);
    var node = $('#wirdText');
    if (node) node.textContent = AR(done) + ' من ' + AR(target) + ' آية';
    var sel = $('#wirdTarget');
    if (sel) sel.value = String(target);
  }

  function wirdAdd() {
    var done = store.get(wirdKey(), 0) + 1;
    store.set(wirdKey(), done);
    wirdPaint();
  }

  function wireWird() {
    var sel = $('#wirdTarget');
    if (!sel) return;
    sel.onchange = function () {
      store.set('wirdTarget', parseInt(sel.value, 10) || 20);
      wirdPaint();
    };
    $('#radioBtn').onclick = function () { location.hash = '#/radio'; };
    wirdPaint();
  }

  /* ============ الحديث الشريف ============ */
  var HADITH_PAGE = 25;

  // تخزين الملفات الكبيرة (كتب الحديث) في IndexedDB بدل localStorage
  var DB = (function () {
    var p = null;
    function open() {
      if (p) return p;
      p = new Promise(function (res, rej) {
        if (!window.indexedDB) { rej(new Error('no-indexeddb')); return; }
        var req = indexedDB.open('majlis', 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains('files')) db.createObjectStore('files');
        };
        req.onsuccess = function () { res(req.result); };
        req.onerror = function () { rej(req.error); };
      });
      return p;
    }
    return {
      get: function (k) {
        return open().then(function (db) {
          return new Promise(function (res, rej) {
            var r = db.transaction('files', 'readonly').objectStore('files').get(k);
            r.onsuccess = function () { res(r.result || null); };
            r.onerror = function () { rej(r.error); };
          });
        });
      },
      set: function (k, v) {
        return open().then(function (db) {
          return new Promise(function (res, rej) {
            var r = db.transaction('files', 'readwrite').objectStore('files').put(v, k);
            r.onsuccess = function () { res(true); };
            r.onerror = function () { rej(r.error); };
          });
        });
      }
    };
  })();

  function fetchBook(book) {
    var key = 'hadith:' + book.id;
    return DB.get(key).catch(function () { return null; }).then(function (cached) {
      if (cached && cached.items && cached.items.length === book.count) return cached;
      return fetchJSON(book.file).then(function (d) {
        DB.set(key, d).catch(function () {});
        return d;
      }).catch(function (err) {
        if (cached && cached.items) return cached;
        throw err;
      });
    });
  }

  function loadHadith() {
    if (state.hadithIndex) { renderHadithShell(); return; }
    var list = $('#hadithList');
    list.innerHTML = '';
    list.appendChild(el('p', 'empty', 'بنجيب فهرس الأحاديث…'));
    loadContent('hadith', 'content/hadith.json').then(function (d) {
      state.hadithIndex = d;
      renderHadithShell();
      if (!state.hadithBookId) renderHadithShelf();
    }).catch(function () {
      list.innerHTML = '';
      list.appendChild(el('p', 'empty', 'مش قادر أجيب فهرس الأحاديث (content/hadith.json). لو الصفحة فاتحة جوه تطبيق، افتحها في كروم أو سفاري.'));
      var b = el('button', 'btn small', 'إعادة المحاولة');
      b.type = 'button';
      b.onclick = function () { loadHadith(); };
      list.appendChild(b);
    });
  }

  function renderHadithShell() {
    var chips = $('#hadithBooks');
    if (chips.childNodes.length) return;
    var all = el('button', 'chip', 'كل الكتب');
    all.type = 'button';
    all.dataset.book = 'all';
    all.onclick = function () { setHadithBook('all'); };
    chips.appendChild(all);
    (state.hadithIndex.books || []).forEach(function (b) {
      var c = el('button', 'chip', b.name);
      c.type = 'button';
      c.dataset.book = b.id;
      c.onclick = function () { setHadithBook(b.id); };
      chips.appendChild(c);
    });
    $('#hadithSearch').oninput = function (e) {
      state.hadithQuery = e.target.value;
      state.hadithShown = HADITH_PAGE;
      clearTimeout(state.hadithTimer);
      state.hadithTimer = setTimeout(runHadithSearch, 220);
    };
    $('#hadithMore').onclick = function () {
      state.hadithShown = (state.hadithShown || HADITH_PAGE) + HADITH_PAGE * 2;
      renderHadithItems();
    };
  }

  function renderHadithShelf() {
    var list = $('#hadithList');
    var books = state.hadithIndex.books || [];
    list.innerHTML = '';
    $('#hadithCount').textContent = 'اختار كتاب، أو اكتب كلمة في البحث للدوران في كل الكتب';
    $('#hadithMore').hidden = true;
    books.forEach(function (b) {
      var card = el('div', 'book-card');
      var main = el('div', 'book-main');
      main.appendChild(el('strong', '', b.name));
      main.appendChild(el('small', '', (b.author ? b.author + ' · ' : '') + AR(b.count) + ' حديث'));
      card.appendChild(main);
      card.appendChild(el('span', 'book-go', '›'));
      card.onclick = function () { openHadithBook(b.id); };
      list.appendChild(card);
    });
  }

  function markBookChip(id) {
    $$('#hadithBooks .chip').forEach(function (c) {
      c.classList.toggle('active', c.dataset.book === id);
    });
  }

  function setHadithBook(id) {
    state.hadithBookId = id;
    state.hadithShown = HADITH_PAGE;
    markBookChip(id);
    if (id === 'all') {
      if (state.hadithQuery) runHadithSearch();
      else renderHadithShelf();
      return;
    }
    openHadithBook(id);
  }

  function openHadithBook(id) {
    var book = (state.hadithIndex.books || []).filter(function (b) { return b.id === id; })[0];
    if (!book) return;
    state.hadithBookId = id;
    markBookChip(id);
    if (state.books && state.books[id] && state.books[id].items) { renderHadithItems(); return; }
    var list = $('#hadithList');
    list.innerHTML = '';
    list.appendChild(el('p', 'empty', 'بنجيب ' + book.name + ' (' + AR(book.count) + ' حديث)…'));
    $('#hadithCount').textContent = '';
    fetchBook(book).then(function (d) {
      state.books = state.books || {};
      state.books[id] = d;
      renderHadithItems();
    }).catch(function () {
      list.innerHTML = '';
      list.appendChild(el('p', 'empty', 'مش قادر أجيب ' + book.name + ' دلوقتي. لو الصفحة جوه تطبيق، افتحها في كروم أو سفاري.'));
      var b = el('button', 'btn small', 'إعادة المحاولة');
      b.type = 'button';
      b.onclick = function () { openHadithBook(id); };
      list.appendChild(b);
    });
  }

  // بحث: في الكتاب المفتوح، أو في كل الكتب (بينزّلهم واحد ورا التاني)
  function runHadithSearch() {
    if (state.hadithBookId !== 'all') { renderHadithItems(); return; }
    var q = (state.hadithQuery || '').trim();
    if (!q) { renderHadithItems(); return; }
    var books = state.hadithIndex.books || [];
    state.books = state.books || {};
    var pending = books.filter(function (b) { return !(state.books[b.id] && state.books[b.id].items); });
    if (!pending.length) { renderHadithItems(); return; }

    state.searchToken = (state.searchToken || 0) + 1;
    var token = state.searchToken;
    var done = books.length - pending.length;
    $('#hadithCount').textContent = 'بدوّر في الكتب… (' + AR(done) + ' من ' + AR(books.length) + ')';
    renderHadithItems();

    (function next(i) {
      if (token !== state.searchToken || i >= pending.length) {
        if (token === state.searchToken) renderHadithItems();
        return;
      }
      fetchBook(pending[i]).then(function (d) {
        state.books[pending[i].id] = d;
        $('#hadithCount').textContent = 'بدوّر في الكتب… (' + AR(done + i + 1) + ' من ' + AR(books.length) + ')';
        next(i + 1);
      }).catch(function () { next(i + 1); });
    })(0);
  }

  function hadithSource() {
    var books = state.hadithIndex.books || [];
    if (state.hadithBookId === 'all') {
      return books.filter(function (b) { return state.books && state.books[b.id]; })
        .map(function (b) { return state.books[b.id]; });
    }
    var one = books.filter(function (b) { return b.id === state.hadithBookId; })[0];
    return one && state.books && state.books[one.id] ? [state.books[one.id]] : [];
  }

  function renderHadithItems() {
    var list = $('#hadithList');
    var shown = state.hadithShown || HADITH_PAGE;
    var nq = searchNorm(state.hadithQuery || '');
    var sets = hadithSource();
    var out = [];

    sets.forEach(function (b) {
      (b.items || []).forEach(function (it) {
        if (nq) {
          if (!it._n) it._n = searchNorm(it.text);
          if (it._n.indexOf(nq) === -1) return;
        }
        out.push({ it: it, b: b });
      });
    });

    list.innerHTML = '';
    if (state.hadithBookId === 'all' && !nq) {
      renderHadithShelf();
      return;
    }
    $('#hadithCount').textContent = out.length ? AR(out.length) + ' حديث' : 'مفيش نتائج — جرّب كلمة تانية';

    out.slice(0, shown).forEach(function (row) {
      var it = row.it;
      var card = el('div', 'hadith-card');
      var body = el('p', 'hadith-text', it.text);
      card.appendChild(body);

      if (it.text.length > 320) {
        var more = el('button', 'hadith-toggle', 'اقرأ الحديث كامل');
        more.type = 'button';
        more.onclick = function () {
          var open = body.classList.toggle('open');
          more.textContent = open ? 'اقصر' : 'اقرأ الحديث كامل';
        };
        card.appendChild(more);
      }

      var src = row.b.name + ' — حديث ' + AR(it.n) + (it.grade ? ' · ' + it.grade : '');
      var foot = el('div', 'hadith-foot');
      foot.appendChild(el('p', 'hadith-src', src));
      var favsH = store.get('hadithFavs', []);
      var key = row.b.id + ':' + it.n;
      var star = el('button', 'hadith-star' + (favsH.indexOf(key) !== -1 ? ' on' : ''), favsH.indexOf(key) !== -1 ? '★' : '☆');
      star.type = 'button';
      star.onclick = function () {
        var list = store.get('hadithFavs', []);
        var i = list.indexOf(key);
        if (i === -1) { list.push(key); star.textContent = '★'; star.classList.add('on'); toast('اتضاف للمفضلة'); }
        else { list.splice(i, 1); star.textContent = '☆'; star.classList.remove('on'); toast('اتشال من المفضلة'); }
        store.set('hadithFavs', list);
      };
      foot.appendChild(star);
      var shareH = el('button', 'hadith-star', '⤴');
      shareH.type = 'button';
      shareH.setAttribute('aria-label', 'مشاركة الحديث');
      shareH.onclick = function () {
        var url = location.origin + location.pathname + '#/hadith';
        var text = it.text + '\n— ' + src;
        if (navigator.share) { navigator.share({ title: src, text: text, url: url }).catch(function () {}); return; }
        copyText(text + '\n' + url);
      };
      foot.appendChild(shareH);
      card.appendChild(foot);
      list.appendChild(card);
    });
    $('#hadithMore').hidden = out.length <= shown;
  }

  /* ============ المكتبة ============ */
  function loadLibrary() {
    if (state.library) { renderLibrary(); return; }
    loadContent('library', 'content/library.json').then(function (d) {
      state.library = d;
      renderLibrary();
    }).catch(function () {
      $('#libInApp').innerHTML = '<p class="empty">مش قادر أجيب المكتبة (content/library.json). لو الصفحة فاتحة جوه تطبيق، افتحها في كروم أو سفاري.</p>';
      var b = el('button', 'btn small', 'إعادة المحاولة');
      b.type = 'button';
      b.onclick = function () { $('#libInApp').innerHTML = ''; loadLibrary(); };
      $('#libInApp').appendChild(b);
    });
  }

  function renderLibrary() {
    var d = state.library || {};
    $('#libraryNote').textContent = d.note || '';

    var inApp = $('#libInApp');
    inApp.innerHTML = '';
    (d.inApp || []).forEach(function (b) {
      var card = el('div', 'book-card');
      var main = el('div', 'book-main');
      main.appendChild(el('strong', '', b.title));
      main.appendChild(el('small', '', (b.author ? b.author + ' · ' : '') + (b.subtitle || '')));
      card.appendChild(main);
      card.appendChild(el('span', 'book-go', '›'));
      card.onclick = function () { location.hash = b.route; };
      inApp.appendChild(card);
    });

    var dl = $('#libDownloads');
    dl.innerHTML = '';
    (d.downloads || []).forEach(function (b) {
      var a = document.createElement('a');
      a.className = 'book-card';
      a.href = b.url;
      a.target = '_blank';
      a.rel = 'noopener';
      var main = el('div', 'book-main');
      main.appendChild(el('strong', '', b.title));
      main.appendChild(el('small', '', b.author || ''));
      a.appendChild(main);
      a.appendChild(el('span', 'book-go', '↓'));
      dl.appendChild(a);
    });

    $$('.tool-card').forEach(function (t) {
      t.onclick = function () { openTool(t.dataset.tool); };
    });
  }

  /* ---- الأدوات ---- */
  function openTool(id) {
    var panel = $('#toolPanel');
    panel.hidden = false;
    panel.innerHTML = '';
    if (id === 'tasbih') toolTasbih(panel);
    else if (id === 'qibla') toolQibla(panel);
    else if (id === 'date') toolDate(panel);
    else if (id === 'marks') toolMarks(panel);
    else if (id === 'favs') toolFavs(panel);
    else if (id === 'khatma') toolKhatma(panel);
    else if (id === 'ai') toolAi(panel);
    try {
      var head = document.querySelector('.topbar');
      var hh = head ? head.getBoundingClientRect().height : 0;
      var y = panel.getBoundingClientRect().top + window.pageYOffset - hh - 10;
      window.scrollTo({ top: y, behavior: 'smooth' });
    } catch (e) {}
  }

  function toolTasbih(panel) {
    var t = store.get('tasbih', { count: 0, target: 33, phrase: 'سبحان الله' });
    var countEl = el('div', 'tasbih-count', AR(t.count));
    var btn = el('button', 'tasbih-btn', t.phrase);
    btn.type = 'button';
    var targets = el('div', 'chips');
    [[33, '٣٣'], [99, '٩٩'], [100, '١٠٠'], [0, 'بلا حد']].forEach(function (pair) {
      var c = el('button', 'chip' + (t.target === pair[0] ? ' active' : ''), pair[1]);
      c.type = 'button';
      c.onclick = function () {
        t.target = pair[0];
        store.set('tasbih', t);
        $$('.chip', targets).forEach(function (x) { x.classList.remove('active'); });
        c.classList.add('active');
      };
      targets.appendChild(c);
    });
    var reset = el('button', 'btn ghost small', 'تصفير');
    reset.type = 'button';
    reset.onclick = function () {
      t.count = 0;
      store.set('tasbih', t);
      countEl.textContent = AR(0);
    };
    btn.onclick = function () {
      t.count++;
      countEl.textContent = AR(t.count);
      store.set('tasbih', t);
      if (navigator.vibrate) navigator.vibrate(12);
      if (t.target && t.count % t.target === 0) toast('خلصت ' + AR(t.target) + ' — تقبّل الله');
    };
    panel.appendChild(countEl);
    panel.appendChild(btn);
    panel.appendChild(targets);
    panel.appendChild(reset);
  }

  /* ---- المساعد الذكي (مكان محجوز، مش مفعّل) ---- */
  function toolAi(panel) {
    var box = el('div', 'ai-box');
    box.appendChild(el('p', 'tool-out', 'المساعد الذكي هيكون هنا: تسأله عن آية أو حديث أو حكم في المنصة وهو يجاوبك من محتواها.'));
    var ta = document.createElement('textarea');
    ta.className = 'ai-input';
    ta.rows = 2;
    ta.placeholder = 'اكتب سؤالك… (المساعد لسه مش مفعّل)';
    ta.disabled = true;
    var send = el('button', 'btn small', 'اسأل');
    send.type = 'button';
    send.disabled = true;
    box.appendChild(ta);
    box.appendChild(send);
    box.appendChild(el('p', 'hint', 'الخدمة محتاجة مفتاح تشغيل، ولسه ما وصلش. أول ما يوصل هيتفعّل من غير أي إعداد منك.'));
    panel.appendChild(box);
  }

  /* ---- خطة الختمة ---- */
  var KHATMA_DAYS = [7, 15, 30, 60, 90];

  function khatmaSurahs() {
    var q = state.manifest && state.manifest.quran;
    return (q && q.surahs) || [];
  }

  function khatmaTotal() {
    return khatmaSurahs().reduce(function (a, s) { return a + (s.ayahs || 0); }, 0);
  }

  function khatmaPoint(ord) {
    var list = khatmaSurahs(), acc = 0;
    for (var i = 0; i < list.length; i++) {
      var c = list[i].ayahs || 0;
      if (ord <= acc + c) return { n: list[i].n, name: list[i].name, ayah: ord - acc };
      acc += c;
    }
    return null;
  }

  function khatmaPortion(done, days) {
    var total = khatmaTotal() || 6236;
    var from = Math.floor(total * done / days) + 1;
    var to = Math.max(Math.floor(total * (done + 1) / days), from);
    return { from: khatmaPoint(from), to: khatmaPoint(to), count: to - from + 1 };
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function daysBetween(isoA, isoB) {
    var a = new Date(isoA + 'T00:00:00'), b = new Date(isoB + 'T00:00:00');
    if (isNaN(a) || isNaN(b)) return 0;
    return Math.floor((b - a) / 86400000);
  }

  function toolKhatma(panel) {
    var plan = store.get('khatma', null);
    var wrap = el('div', 'khatma');
    panel.appendChild(wrap);

    function save(p) { plan = p; store.set('khatma', p); paint(); }

    function paint() {
      wrap.innerHTML = '';
      if (!plan) {
        wrap.appendChild(el('p', 'tool-out', 'اختار مدة الختمة وأنا أقسم لك المصحف ورد يومي بالآيات، من أول الفاتحة لآخر الناس.'));
        var chips = el('div', 'chips');
        var picked = 30;
        KHATMA_DAYS.forEach(function (d) {
          var c = el('button', 'chip' + (d === picked ? ' active' : ''), AR(d) + ' يوم');
          c.type = 'button';
          c.onclick = function () {
            picked = d;
            $$('.chip', chips).forEach(function (x) { x.classList.remove('active'); });
            c.classList.add('active');
          };
          chips.appendChild(c);
        });
        var go = el('button', 'btn small', 'ابدأ الختمة');
        go.type = 'button';
        go.onclick = function () {
          save({ start: todayISO(), days: picked, done: 0 });
          toast('بدأنا الختمة — ' + AR(picked) + ' يوم');
        };
        wrap.appendChild(chips);
        wrap.appendChild(go);
        wrap.appendChild(el('p', 'hint', 'الخطة بتتحفظ على جهازك، وبتقدر تقف وترجع تكمل في أي وقت.'));
        return;
      }

      var days = plan.days || 30;
      var done = Math.min(plan.done || 0, days);
      if (done >= days) {
        wrap.appendChild(el('p', 'tool-out', 'خلّصت الختمة كاملة — تقبّل الله منك.'));
        var again = el('button', 'btn small', 'ابدأ ختمة جديدة');
        again.type = 'button';
        again.onclick = function () { save(null); };
        wrap.appendChild(again);
        return;
      }

      var p = khatmaPortion(done, days);
      var elapsed = daysBetween(plan.start, todayISO());
      var line = el('p', 'tool-out', '');
      line.textContent = 'ورد النهاردة (يوم ' + AR(done + 1) + ' من ' + AR(days) + '): ' +
        'من سورة ' + p.from.name + ' — آية ' + AR(p.from.ayah) + ' إلى سورة ' + p.to.name +
        ' — آية ' + AR(p.to.ayah) + ' (' + AR(p.count) + ' آية).';
      wrap.appendChild(line);

      var bar = el('div', 'khatma-bar');
      var fill = el('span', 'khatma-fill');
      fill.style.width = Math.round(done / days * 100) + '%';
      bar.appendChild(fill);
      wrap.appendChild(bar);
      wrap.appendChild(el('p', 'hint', 'خلصت ' + AR(done) + ' من ' + AR(days) + ' يوم — ' +
        AR(Math.round(done / days * 100)) + '٪ من المصحف.'));

      if (elapsed > done) {
        wrap.appendChild(el('p', 'hint', 'فاضل ' + AR(elapsed - done) + ' يوم على الجدول — مش مشكلة، كمّل من مكانك.'));
      }

      var open = el('button', 'btn small', 'افتح ورد النهاردة');
      open.type = 'button';
      open.onclick = function () { location.hash = '#/quran/' + p.from.n; };
      var doneBtn = el('button', 'btn ghost small', 'خلصت ورد النهاردة');
      doneBtn.type = 'button';
      doneBtn.onclick = function () {
        save({ start: plan.start, days: plan.days, done: done + 1 });
        toast('تمام — ورد بكرة جاهز');
      };
      var stop = el('button', 'btn ghost small', 'إلغاء الخطة');
      stop.type = 'button';
      stop.onclick = function () { save(null); };
      var row = el('div', 'khatma-actions');
      row.appendChild(open); row.appendChild(doneBtn); row.appendChild(stop);
      wrap.appendChild(row);
    }

    paint();
  }

  function qiblaBearing(lat, lon) {
    var kLat = 21.4225 * Math.PI / 180;
    var kLon = 39.8262;
    var p1 = lat * Math.PI / 180;
    var dLon = (kLon - lon) * Math.PI / 180;
    var y = Math.sin(dLon) * Math.cos(kLat);
    var x = Math.cos(p1) * Math.sin(kLat) - Math.sin(p1) * Math.cos(kLat) * Math.cos(dLon);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }

  function toolQibla(panel) {
    var out = el('p', 'tool-out', 'اضغط «حدد موقعي» وأنا أحسب اتجاه القبلة من مكانك.');
    var arrow = el('div', 'qibla-arrow', '➤');
    var btn = el('button', 'btn small', 'حدد موقعي');
    btn.type = 'button';
    var heading = null;

    function paint(bearing) {
      if (bearing === null) return;
      var deg = heading === null ? bearing : (bearing - heading + 360) % 360;
      arrow.style.transform = 'rotate(' + deg + 'deg)';
    }

    btn.onclick = function () {
      if (!navigator.geolocation) { toast('جهازك مش بيدعم تحديد الموقع'); return; }
      out.textContent = 'بجيب موقعك…';
      navigator.geolocation.getCurrentPosition(function (pos) {
        var bearing = qiblaBearing(pos.coords.latitude, pos.coords.longitude);
        out.textContent = 'اتجاه القبلة من مكانك: ' + AR(Math.round(bearing)) + '° من الشمال. ' +
          (heading === null ? 'لو مش عارف الشمال، وجّه السهم ناحية القبلة بالبوصلة.' : '');
        paint(bearing);
        window.__qiblaBearing = bearing;
      }, function () {
        out.textContent = 'مش قادر أجيب موقعك — اتأكد إنك سامح للموقع في المتصفح.';
      }, { timeout: 12000, maximumAge: 600000 });
    };

    window.addEventListener('deviceorientationabsolute', onOrient, true);
    window.addEventListener('deviceorientation', onOrient, true);
    function onOrient(e) {
      var h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.alpha != null ? 360 - e.alpha : null);
      if (h == null) return;
      heading = h;
      if (window.__qiblaBearing != null) paint(window.__qiblaBearing);
    }

    panel.appendChild(arrow);
    panel.appendChild(btn);
    panel.appendChild(out);
    panel.appendChild(el('p', 'hint', 'البوصلة بتشتغل على أندرويد في كروم. لو السهم مش بيتحرك، استخدم الأرقام: ٣٦٠° = الشمال.'));
  }

  function hijriParts(date) {
    try {
      var f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
      var parts = f.formatToParts(date);
      var o = {};
      parts.forEach(function (p) { if (p.type !== 'literal') o[p.type] = parseInt(p.value, 10); });
      return { y: o.year, m: o.month, d: o.day };
    } catch (e) { return null; }
  }

  function hijriToGregorian(hy, hm, hd) {
    var g = new Date(Date.UTC(622, 0, 1) + Math.round(((hy - 1) * 354.367 + (hm - 1) * 29.53 + (hd - 1)) * 86400000));
    for (var i = 0; i < 40; i++) {
      var p = hijriParts(g);
      if (!p) return null;
      if (p.y === hy && p.m === hm && p.d === hd) return g;
      var diff = (hy - p.y) * 354 + (hm - p.m) * 29.5 + (hd - p.d);
      if (Math.abs(diff) < 0.6) return g;
      g = new Date(g.getTime() + Math.round(diff * 86400000));
    }
    return g;
  }

  function toolDate(panel) {
    var now = new Date();
    var hp = hijriParts(now);
    var todayLine = el('p', 'tool-out');
    try {
      todayLine.textContent = 'النهاردة: ' +
        new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now) +
        ' — ' +
        new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(now) + ' م';
    } catch (e) { todayLine.textContent = ''; }

    var gregLabel = el('label', 'field');
    gregLabel.appendChild(el('span', '', 'تاريخ ميلادي'));
    var gregInput = document.createElement('input');
    gregInput.type = 'date';
    gregInput.value = now.toISOString().slice(0, 10);
    gregLabel.appendChild(gregInput);

    var out = el('p', 'tool-out', '');

    function fromGreg() {
      var v = gregInput.value;
      if (!v) return;
      var d = new Date(v + 'T12:00:00Z');
      var p = hijriParts(d);
      if (!p) { out.textContent = ''; return; }
      out.textContent = 'الموافق هجريًا: ' + AR(p.d) + ' / ' + AR(p.m) + ' / ' + AR(p.y) + ' هـ';
    }
    gregInput.onchange = fromGreg;

    var hRow = el('div', 'hijri-row');
    var hy = document.createElement('input'); hy.type = 'number'; hy.placeholder = 'سنة'; hy.value = hp ? hp.y : '';
    var hm = document.createElement('input'); hm.type = 'number'; hm.placeholder = 'شهر'; hm.value = hp ? hp.m : '';
    var hd = document.createElement('input'); hd.type = 'number'; hd.placeholder = 'يوم'; hd.value = hp ? hp.d : '';
    [hy, hm, hd].forEach(function (i) { i.className = 'hijri-in'; hRow.appendChild(i); });

    var hOut = el('p', 'tool-out', '');
    function fromHijri() {
      var y = parseInt(hy.value, 10), m = parseInt(hm.value, 10), d = parseInt(hd.value, 10);
      if (!y || !m || !d) { hOut.textContent = ''; return; }
      var g = hijriToGregorian(y, m, d);
      if (!g) { hOut.textContent = ''; return; }
      hOut.textContent = 'الموافق ميلاديًا: ' + new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(g);
    }
    [hy, hm, hd].forEach(function (i) { i.onchange = fromHijri; });

    panel.appendChild(todayLine);
    panel.appendChild(gregLabel);
    panel.appendChild(out);
    panel.appendChild(el('p', 'hint', 'أو حوّل من هجري لميلادي:'));
    panel.appendChild(hRow);
    panel.appendChild(hOut);
    fromGreg();
    fromHijri();
  }

  var BOOK_NAMES = { bukhari: 'صحيح البخاري', muslim: 'صحيح مسلم', abudawud: 'سنن أبي داود', tirmidhi: 'جامع الترمذي', nasai: 'سنن النسائي', ibnmajah: 'سنن ابن ماجه', malik: 'موطأ مالك', nawawi: 'الأربعون النووية', qudsi: 'الأحاديث القدسية', dehlawi: 'أربعون الدهلوي' };

  function toolFavs(panel) {
    var favs = store.get('favs', []);
    var hfavs = store.get('hadithFavs', []);
    if (!favs.length && !hfavs.length) {
      panel.appendChild(el('p', 'tool-out', 'مفيش مفضلة لسه. دوس ☆ جنب أي سورة أو أي حديث.'));
      return;
    }
    if (favs.length) {
      panel.appendChild(el('p', 'hint', 'سور'));
      favs.forEach(function (n) {
        var meta = (state.manifest.quran.surahs || []).filter(function (x) { return x.n === n; })[0];
        var card = el('div', 'book-card');
        var main = el('div', 'book-main');
        main.appendChild(el('strong', '', 'سورة ' + (meta ? meta.name : n)));
        main.appendChild(el('small', '', meta ? meta.type + ' • ' + AR(meta.ayahs) + ' آية' : ''));
        card.appendChild(main);
        card.appendChild(el('span', 'book-go', '›'));
        card.onclick = function () { location.hash = '#/quran/' + n; };
        panel.appendChild(card);
      });
    }
    if (hfavs.length) {
      panel.appendChild(el('p', 'hint', 'أحاديث'));
      hfavs.forEach(function (key) {
        var parts = key.split(':');
        var book = (state.hadithIndex && state.hadithIndex.books || []).filter(function (b) { return b.id === parts[0]; })[0];
        var card = el('div', 'book-card');
        var main = el('div', 'book-main');
        main.appendChild(el('strong', '', (book ? book.name : (BOOK_NAMES[parts[0]] || parts[0])) + ' — حديث ' + AR(parts[1])));
        main.appendChild(el('small', '', 'افتح الكتاب عشان تقرا الحديث'));
        card.appendChild(main);
        card.appendChild(el('span', 'book-go', '›'));
        card.onclick = function () {
          location.hash = '#/hadith';
          setTimeout(function () {
            if (!state.hadithIndex) { loadHadith(); return; }
            openHadithBook(parts[0]);
          }, 400);
        };
        panel.appendChild(card);
      });
    }
  }

  function toolMarks(panel) {
    var marks = store.get('marks', []);
    if (!marks.length) {
      panel.appendChild(el('p', 'tool-out', 'مفيش علامات محفوظة. افتح أي سورة واضغط ⚑ في الأعلى عشان تحفظ مكانك.'));
      return;
    }
    marks.slice().reverse().forEach(function (m, i) {
      var card = el('div', 'book-card');
      var main = el('div', 'book-main');
      main.appendChild(el('strong', '', m.label));
      main.appendChild(el('small', '', m.when || ''));
      card.appendChild(main);
      var del = el('button', 'icon-btn', '✕');
      del.type = 'button';
      del.style.cssText = 'background:var(--green-soft);color:var(--green);border-color:#cfe0d4;min-width:36px;height:34px';
      del.onclick = function (ev) {
        ev.stopPropagation();
        var all = store.get('marks', []);
        all.splice(all.length - 1 - i, 1);
        store.set('marks', all);
        openTool('marks');
      };
      card.appendChild(del);
      card.onclick = function () { location.hash = m.route; };
      panel.appendChild(card);
    });
  }

  /* ============ رسائل الأخطاء ============ */
  function showError(msg, retry) {
    $('#errText').textContent = msg;
    $('#errbar').hidden = false;
    $('#errRetry').onclick = retry || function () { location.reload(); };
  }

  function hideError() { $('#errbar').hidden = true; }

  /* ============ بيانات مدمجة في الصفحة ============ */
  function readBootstrap() {
    var node = document.getElementById('bootstrap');
    if (!node) return null;
    try { return JSON.parse(node.textContent); } catch (e) { return null; }
  }

  function applySite(m) {
    if (m.site && m.site.name) {
      $('#siteName').textContent = m.site.name;
      document.title = m.site.name + ' — القرآن والأذكار ومواقيت الصلاة';
    }
    if (m.site && m.site.tagline) $('#siteTag').textContent = m.site.tagline;
  }

  function bindListControls() {
    $('#search').oninput = function (e) { state.query = e.target.value; renderList(); };
    $$('#quranChips .chip').forEach(function (c) {
      c.onclick = function () {
        state.filter = c.dataset.filter;
        $$('#quranChips .chip').forEach(function (x) { x.classList.toggle('active', x === c); });
        renderList();
      };
    });
  }

  // بيعرض الشاشة الأولى من البيانات المدمجة، من غير أي طلب شبكة
  function applyBootstrap(b) {
    state.manifest = {
      site: b.site || {},
      sections: b.sections || [],
      quran: {
        surahs: b.surahs || [],
        defaultReciter: b.reciter || null,
        edition: b.edition || 'quran-uthmani',
        api: b.api || 'https://api.alquran.cloud/v1/surah/{surah}/{edition}',
        recitersFile: b.recitersFile || 'content/reciters.json',
        juzs: b.juzs || []
      },
      prayer: { cities: b.cities || [], methods: b.methods || [] }
    };
    applySite(state.manifest);
    renderTabs();
    bindListControls();
    renderList();
    updateReciterButton();
    try { performance.mark('mq-boot-list'); } catch (e) {}
  }

  function boot() {
    // حجم الخط
    var sizes = ['1.2rem', '1.35rem', '1.6rem'];
    var fi = store.get('font', 1);
    document.documentElement.style.setProperty('--quran-size', sizes[fi] || sizes[1]);
    $('#fontBtn').onclick = function () {
      fi = (fi + 1) % sizes.length;
      store.set('font', fi);
      document.documentElement.style.setProperty('--quran-size', sizes[fi]);
      toast(fi === 0 ? 'خط صغير' : fi === 1 ? 'خط وسط' : 'خط كبير');
    };

    wirePicker();

    var boot0 = readBootstrap();
    if (boot0) {
      applyBootstrap(boot0);
      wireWird();
      route();
      window.addEventListener('hashchange', route);
    }

    // مسار التحديث: بيجيب المانيفست من الشبكة، ولو فشل بيسيب اللي مدمج/محفوظ
    loadContent('manifest', 'content/manifest.json').then(function (m) {
      state.manifest = m;
      applySite(m);
      renderTabs();
      bindListControls();
      renderList();
      updateReciterButton();
      try { performance.mark('mq-list'); } catch (e) {}
      hideError();
      loadContent('announcements', 'content/announcements.json')
        .then(function (a) { renderAnnouncements((a && a.items) || []); })
        .catch(function () {});
      if (!boot0) {
        route();
        window.addEventListener('hashchange', route);
      }
      netbar();
    }).catch(function () {
      if (!state.manifest) {
        $('#fatal').hidden = false;
        showError('مش قادر أحمّل محتوى المنصة. لو الصفحة فاتحة جوه تطبيق زي تليجرام أو فيسبوك، افتحها في كروم أو سفاري.', function () { location.reload(); });
      } else {
        state.offline = true;
        netbar();
        showError('مش قادر أجيب آخر تحديث من الشبكة، واللي قدامك نسخة محفوظة على جهازك. لو الصفحة جوه تطبيق، افتحها في كروم أو سفاري.', function () { location.reload(); });
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
