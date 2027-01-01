/* ============================================================
   عالم القرآن — quran.js  (يُبنى من src/*.js بالترتيب)
   وحدة مستقلة: تسجّل نفسها في window.MajlisSystems["quran"]
   ============================================================ */
(function () {
  'use strict';

  var ID = 'quran';
  // مسار البيانات يُحسب من مكان تحميل الملف نفسه، فيشتغل من أي مجلد
  var SCRIPT_SRC = (document.currentScript && document.currentScript.src) || '';
  var BASE = SCRIPT_SRC ? SCRIPT_SRC.replace(/[^/]*$/, '') : 'systems/quran/';
  var DATA_PATH = BASE + 'data/';
  var PAGE_IMG = 'https://cdn.jsdelivr.net/gh/tarekeldeeb/madina_images@w1024/w1024_page';
  var TAF_BASE = 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/';
  var TOTAL_PAGES = 604;

  /* ---------------- أدوات ---------------- */
  var DIAC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  var AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

  function pad3(n) { n = String(n); while (n.length < 3) n = '0' + n; return n; }

  function ar(n) {
    return String(n).replace(/\d/g, function (d) { return AR_DIGITS[+d]; });
  }

  function norm(s) {
    if (!s) return '';
    return s
      .replace(DIAC, '')
      .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/\u0624/g, '\u0648')
      .replace(/\u0626/g, '\u064A')
      .replace(/\u064B/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }

  var ICONS = {
    book: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5A2.5 2.5 0 0 1 4 20.5z"/><path d="M9 7h6"/></svg>',
    mic: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/><path d="M8.5 21h7"/></svg>',
    tafsir: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C10.5 4.9 8.4 4 5.5 4H3v14h2.5c2.9 0 5 .9 6.5 2.5"/><path d="M12 6.5C13.5 4.9 15.6 4 18.5 4H21v14h-2.5c-2.9 0-5 .9-6.5 2.5"/><path d="M12 6.5v14"/></svg>',
    target: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></svg>',
    search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
    play: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2c0-.9 1-1.4 1.7-.9l9 6.1c.7.5.7 1.5 0 2l-9 6.1c-.7.5-1.7 0-1.7-.9z"/></svg>',
    pause: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.4"/><rect x="13.5" y="5" width="4" height="14" rx="1.4"/></svg>',
    next: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    prev: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5L8 12l6.5 6.5"/></svg>',
    star: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.6l2.6 5.3 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.8z"/></svg>',
    copy: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.4"/><path d="M15 6.5A2.5 2.5 0 0 0 12.5 4H6.4A2.4 2.4 0 0 0 4 6.4v6.1A2.5 2.5 0 0 0 6.5 15"/></svg>',
    share: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v11"/><path d="M8.5 7L12 3.5 15.5 7"/><path d="M5 13v5.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V13"/></svg>',
    bookmark: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4h11v17l-5.5-4-5.5 4z"/></svg>',
    speed: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17a8.5 8.5 0 1 1 16 0"/><path d="M12 13l4-3.5"/></svg>',
    timer: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.8l2.4 1.6"/><path d="M9 2.5h6"/></svg>',
    list: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6.5h12M8 12h12M8 17.5h12"/><circle cx="4.2" cy="6.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.2" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.2" cy="17.5" r="1.1" fill="currentColor" stroke="none"/></svg>',
    check: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    plus: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    pages: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3.5" width="16" height="17" rx="2.2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    text: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 6.5h14M5 11h14M5 15.5h9M5 20h6"/></svg>',
    moon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>',
    zoomIn: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M11 8v6M8 11h6M20 20l-3.6-3.6"/></svg>',
    zoomOut: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M8 11h6M20 20l-3.6-3.6"/></svg>',
    arrow: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l-6 6 6 6"/></svg>',
    playCircle: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.6"/><path d="M10.2 9.2l4.6 2.8-4.6 2.8z" fill="currentColor" stroke="none"/></svg>',
    clock: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.5V12l3 1.8"/></svg>',
    sparkle: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>'
  };

  function icon(id) { return ICONS[id] || ICONS.book; }

  /* ---------------- الحالة والتخزين ---------------- */
  var ctx = null;
  var root = null;
  var bodyEl = null;
  var playerEl = null;
  var D = null;
  var RECITERS = [];
  var fallbackStore = {};
  var loadFailed = false;

  var S = {
    tab: 'mushaf',
    stack: [{ v: 'mushaf' }],
    fontSize: 26,
    night: false,
    lastPos: null,
    lastAudio: null,
    searchQuery: '',
    searchResults: null,
    reciterQuery: '',
    tafsirSrc: 'muyassar',
    hifz: null,
    bookmarks: [],
    playlists: [],
    loaded: false
  };

  function storeGet(k, d) {
    try {
      if (ctx && ctx.store && typeof ctx.store.get === 'function') {
        var v = ctx.store.get('quran:' + k, d);
        return (v === undefined || v === null) ? d : v;
      }
      var raw = window.localStorage.getItem('majlis:quran:' + k);
      return raw === null ? d : JSON.parse(raw);
    } catch (e) { return d; }
  }

  function storeSet(k, v) {
    try {
      if (ctx && ctx.store && typeof ctx.store.set === 'function') { ctx.store.set('quran:' + k, v); return; }
      window.localStorage.setItem('majlis:quran:' + k, JSON.stringify(v));
    } catch (e) { /* تجاهل */ }
  }

  function loadPrefs() {
    S.fontSize = storeGet('fontSize', 26) || 26;
    S.night = !!storeGet('night', false);
    S.lastPos = storeGet('lastPos', null);
    S.lastAudio = storeGet('lastAudio', null);
    S.tafsirSrc = storeGet('tafsirSrc', 'muyassar');
    S.bookmarks = storeGet('bookmarks', []) || [];
    S.playlists = storeGet('playlists', []) || [];
    S.hifz = storeGet('hifz', null);
  }

  function fetchJSON(url) {
    if (ctx && typeof ctx.fetchJSON === 'function') return ctx.fetchJSON(url);
    return fetch(url, { cache: 'force-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function toast(msg) {
    if (ctx && typeof ctx.toast === 'function') { try { ctx.toast(msg); return; } catch (e) {} }
    var t = el('div', 'qw-toast', msg);
    t.style.cssText = 'position:fixed;inset-inline:0;bottom:96px;margin:auto;width:max-content;max-width:80%;' +
      'background:#0f3a2c;color:#fff;padding:10px 16px;border-radius:12px;font-size:13px;z-index:200;' +
      'box-shadow:0 8px 24px rgba(0,0,0,.3);font-family:inherit';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  /* ---------------- التنقل ---------------- */
  function top() { return S.stack[S.stack.length - 1]; }

  function push(view) {
    S.stack.push(view);
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function replace(view) {
    S.stack[S.stack.length - 1] = view;
    render();
  }

  function back() {
    if (S.stack.length > 1) S.stack.pop();
    else S.stack = [{ v: baseViewOf(S.tab) }];
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function baseViewOf(tab) {
    if (tab === 'tilawa') return { v: 'reciters' };
    if (tab === 'tafsir') return { v: 'tafsir', s: (S.lastPos && S.lastPos.s) || 1, a: (S.lastPos && S.lastPos.a) || 1, src: S.tafsirSrc };
    if (tab === 'hifz') return { v: 'hifz' };
    return { v: 'mushaf' };
  }

  function goTab(tab) {
    if (S.tab === tab && S.stack.length === 1 && top().v === baseViewOf(tab).v) return;
    S.tab = tab;
    S.stack = [baseViewOf(tab)];
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ---------------- الرسم العام ---------------- */
  function render() {
    if (!root) return;
    var tabs = root.querySelector('.qw-tabs');
    if (tabs) {
      Array.prototype.forEach.call(tabs.children, function (b) {
        b.classList.toggle('on', b.getAttribute('data-tab') === S.tab);
      });
    }
    var titles = { mushaf: 'المصحف الشريف', tilawa: 'التلاوات والقراء', tafsir: 'التفسير وأسباب النزول', hifz: 'رحلة الحفظ' };
    var sub = root.querySelector('.qw-sub');
    if (sub) sub.textContent = titles[S.tab] || 'المصحف الشريف';
    renderBody();
  }

  function renderBody() {
    if (!bodyEl) return;
    var scrollY = window.scrollY;
    if (typeof detachReadScroll === 'function') detachReadScroll();
    clear(bodyEl);
    if (!S.loaded) { bodyEl.appendChild(loadingCard()); return; }
    var v = top();
    var node;
    try {
      switch (v.v) {
        case 'mushaf': node = viewMushaf(); break;
        case 'read': node = viewRead(v.s, v.a); break;
        case 'page': node = viewPage(v.p); break;
        case 'search': node = viewSearch(v.q); break;
        case 'reciters': node = viewReciters(); break;
        case 'reciter': node = viewReciter(v.id); break;
        case 'tafsir': node = viewTafsir(v.s, v.a, v.src); break;
        case 'hifz': node = viewHifz(); break;
        case 'hifzSetup': node = viewHifzSetup(); break;
        case 'hifzTest': node = viewHifzTest(); break;
        case 'bookmarks': node = viewBookmarks(); break;
        default: node = viewMushaf();
      }
    } catch (e) {
      node = el('div', 'qw-empty', 'حصل خطأ في العرض. جرّب الرجوع ثم فتح القسم تاني.');
    }
    if (node) bodyEl.appendChild(node);
    if (v.v === 'read' && v.restore) {
      window.scrollTo({ top: scrollY, behavior: 'auto' });
      v.restore = false;
    }
  }

  function loadingCard() {
    var c = el('div', 'qw-card');
    var l = el('div', 'qw-load');
    l.appendChild(el('span', 'qw-spin'));
    l.appendChild(el('span', '', loadFailed ? 'مش قادر أحمّل بيانات المصحف. تأكد من الاتصال وجرّب تاني.' : 'بيت حمّل المصحف…'));
    c.appendChild(l);
    if (loadFailed) {
      var b = el('button', 'qw-btn ghost sm block', 'إعادة المحاولة');
      b.style.marginTop = '10px';
      b.onclick = function () { loadFailed = false; S.loaded = false; render(); boot(); };
      c.appendChild(b);
    }
    return c;
  }

  function boot() {
    if (S.loaded) { render(); return; }
    Promise.all([
      fetchJSON(DATA_PATH + 'quran.json'),
      fetchJSON(DATA_PATH + 'reciters.json').catch(function () { return { reciters: [] }; })
    ]).then(function (res) {
      D = res[0];
      RECITERS = (res[1] && res[1].reciters) || [];
      buildSearchIndex();
      S.loaded = true;
      loadFailed = false;
      render();
    }).catch(function () {
      loadFailed = true;
      S.loaded = false;
      render();
    });
  }

  /* ---------------- بيانات مساعدة ---------------- */
  function surahMeta(n) { return D.surahs[n - 1]; }
  function verseText(s, a) { var v = D.v[s]; return v && v.t[a - 1] ? v.t[a - 1] : ''; }
  function versePage(s, a) { var v = D.v[s]; return v && v.p[a - 1] ? v.p[a - 1] : 1; }
  function verseJuz(s, a) { var v = D.v[s]; return v && v.j[a - 1] ? v.j[a - 1] : 1; }
  function verseHizb(s, a) { var v = D.v[s]; return v && v.h[a - 1] ? v.h[a - 1] : 1; }
  function surahName(n) { var m = surahMeta(n); return m ? m.name : ''; }
  function ayahRef(s, a) { return surahName(s) + ' • ' + ar(a); }

  var searchIndex = null;
  function buildSearchIndex() {
    if (searchIndex) return;
    var idx = [];
    for (var s = 1; s <= 114; s++) {
      var v = D.v[s];
      if (!v) continue;
      for (var i = 0; i < v.t.length; i++) {
        idx.push({ s: s, a: i + 1, n: norm(v.t[i]), t: v.t[i] });
      }
    }
    searchIndex = idx;
  }

  /* ---------------- تحميل تدريجي للقوائم الطويلة ---------------- */
  var ioList = [];

  function lazyChunk(cfg) {
    var made = 0;
    var io = null;
    var done = false;
    function fill() {
      if (done) return;
      var end = Math.min(made + cfg.chunk, cfg.total);
      for (var i = made; i < end; i++) cfg.container.appendChild(cfg.make(i));
      made = end;
      if (made >= cfg.total) {
        done = true;
        if (cfg.moreBtn && cfg.moreBtn.parentNode) cfg.moreBtn.parentNode.removeChild(cfg.moreBtn);
        if (cfg.sentinel && cfg.sentinel.parentNode) cfg.sentinel.parentNode.removeChild(cfg.sentinel);
        if (io) { io.disconnect(); io = null; }
      }
    }
    if (cfg.moreBtn) cfg.moreBtn.onclick = fill;
    fill();
    if ('IntersectionObserver' in window && cfg.sentinel) {
      try {
        io = new IntersectionObserver(function (entries) {
          if (entries[0] && entries[0].isIntersecting) fill();
        }, { root: cfg.root || null, rootMargin: '400px' });
        io.observe(cfg.sentinel);
        ioList.push(io);
      } catch (e) { io = null; }
    }
  }

  /* ---------------- نافذة سفلية ---------------- */
  var sheetNode = null;
  function closeSheet() {
    if (sheetNode && sheetNode.parentNode) sheetNode.parentNode.removeChild(sheetNode);
    sheetNode = null;
  }

  function openSheet(title, buildFn) {
    closeSheet();
    var wrap = el('div', 'qw-sheet');
    var card = el('div', 'qw-sheet-card');
    card.appendChild(el('div', 'qw-sheet-grip'));
    if (title) card.appendChild(el('div', 'qw-sheet-ttl', title));
    var inner = el('div');
    card.appendChild(inner);
    buildFn(inner, closeSheet);
    wrap.appendChild(card);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) closeSheet(); });
    (root || document.body).appendChild(wrap);
    sheetNode = wrap;
    return wrap;
  }

  function actRow(iconId, label, onClick) {
    var b = el('button', 'qw-act');
    var i = document.createElement('span');
    i.innerHTML = icon(iconId);
    i.style.display = 'inline-flex';
    b.appendChild(i);
    b.appendChild(el('span', '', label));
    b.onclick = onClick;
    return b;
  }

  /* ---------------- النسخ والمشاركة ---------------- */
  function ayahPlain(s, a) {
    return verseText(s, a) + ' ﴿' + ar(a) + '﴾ — سورة ' + surahName(s);
  }

  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast('تم النسخ'); },
        function () { legacyCopy(txt); });
    } else legacyCopy(txt);
  }

  function legacyCopy(txt) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.cssText = 'position:fixed;opacity:0;top:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('تم النسخ'); } catch (e) { toast('مش قادر أنسخ'); }
    ta.remove();
  }

  function shareText(txt, title) {
    if (navigator.share) {
      navigator.share({ title: title || 'عالم القرآن', text: txt }).catch(function () {});
    } else copyText(txt);
  }

  /* ---------------- تنظيف ---------------- */
  var leaveHooks = [];
  function cleanupAll() {
    for (var i = 0; i < leaveHooks.length; i++) { try { leaveHooks[i](); } catch (e) {} }
    leaveHooks = [];
    for (var j = 0; j < ioList.length; j++) { try { ioList[j].disconnect(); } catch (e) {} }
    ioList = [];
    closeSheet();
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null; bodyEl = null; playerEl = null;
  }
  /* ============================================================
     المصحف: الرئيسية، القراءة النصية، صفحات المصحف، البحث، العلامات
     ============================================================ */

  function pageFirstVerse(p) {
    for (var s = 1; s <= 114; s++) {
      var v = D.v[s];
      if (!v) continue;
      for (var i = 0; i < v.p.length; i++) {
        if (v.p[i] === p) return { s: s, a: i + 1 };
      }
    }
    return { s: 1, a: 1 };
  }

  function juzFirstVerse(j) {
    for (var s = 1; s <= 114; s++) {
      var v = D.v[s];
      if (!v) continue;
      for (var i = 0; i < v.j.length; i++) {
        if (v.j[i] === j) return { s: s, a: i + 1 };
      }
    }
    return { s: 1, a: 1 };
  }

  function hizbFirstVerse(h) {
    for (var s = 1; s <= 114; s++) {
      var v = D.v[s];
      if (!v) continue;
      for (var i = 0; i < v.h.length; i++) {
        if (v.h[i] === h) return { s: s, a: i + 1 };
      }
    }
    return { s: 1, a: 1 };
  }

  function viewMushaf() {
    var frag = document.createDocumentFragment();

    if (S.lastPos && S.lastPos.s) {
      var lp = S.lastPos;
      var card = el('div', 'qw-resume');
      var txt = el('div', 'qw-resume-txt');
      txt.appendChild(el('div', 'qw-resume-lbl', 'كمّل من حيث وقفت'));
      txt.appendChild(el('div', 'qw-resume-ttl', 'سورة ' + surahName(lp.s)));
      txt.appendChild(el('div', 'qw-resume-meta', 'الآية ' + ar(lp.a) + ' • الجزء ' + ar(verseJuz(lp.s, lp.a)) + ' • صفحة ' + ar(versePage(lp.s, lp.a))));
      card.appendChild(txt);
      var gb = el('button', 'qw-resume-go');
      gb.innerHTML = icon('play');
      gb.setAttribute('aria-label', 'متابعة القراءة');
      gb.onclick = function () { push({ v: 'read', s: lp.s, a: lp.a }); };
      card.appendChild(gb);
      frag.appendChild(card);
    }

    /* بحث */
    var search = el('div', 'qw-search');
    var si = document.createElement('span');
    si.innerHTML = icon('search');
    si.style.display = 'inline-flex';
    search.appendChild(si);
    var input = document.createElement('input');
    input.type = 'search';
    input.placeholder = 'ابحث عن آية أو كلمة…';
    input.setAttribute('enterkeyhint', 'search');
    input.value = S.searchQuery || '';
    input.onkeydown = function (e) {
      if (e.key === 'Enter') {
        var q = input.value.trim();
        if (q) { S.searchQuery = q; push({ v: 'search', q: q }); }
      }
    };
    search.appendChild(input);
    frag.appendChild(search);

    /* وضع القراءة */
    var seg = el('div', 'qw-seg');
    var b1 = el('button', '', 'قراءة بالآيات');
    var b2 = el('button', '', 'صفحات المصحف');
    b1.onclick = function () {
      var p = S.lastPos || { s: 1, a: 1 };
      push({ v: 'read', s: p.s, a: p.a });
    };
    b2.onclick = function () {
      var p = S.lastPos ? versePage(S.lastPos.s, S.lastPos.a) : 1;
      push({ v: 'page', p: p });
    };
    seg.appendChild(b1); seg.appendChild(b2);
    frag.appendChild(seg);

    /* تنقل سريع */
    var navCard = el('div', 'qw-card');
    navCard.appendChild(el('div', 'qw-card-title', ''));
    navCard.querySelector('.qw-card-title').innerHTML = icon('list') + '<span>انتقال سريع</span>';
    var row = el('div', 'qw-inline');
    [['الجزء', function () { openNumberSheet('اختر الجزء', 30, 'جزء', function (n) { var f = juzFirstVerse(n); push({ v: 'read', s: f.s, a: f.a }); }); }],
     ['الحزب', function () { openNumberSheet('اختر الحزب', 60, 'حزب', function (n) { var f = hizbFirstVerse(n); push({ v: 'read', s: f.s, a: f.a }); }); }],
     ['الصفحة', function () { openNumberSheet('اختر الصفحة', TOTAL_PAGES, 'صفحة', function (n) { push({ v: 'page', p: n }); }); }]
    ].forEach(function (it) {
      var b = el('button', 'qw-btn ghost sm', it[0]);
      b.onclick = it[1];
      row.appendChild(b);
    });
    var bmBtn = el('button', 'qw-btn ghost sm', 'علاماتي' + (S.bookmarks.length ? ' (' + ar(S.bookmarks.length) + ')' : ''));
    bmBtn.onclick = function () { push({ v: 'bookmarks' }); };
    row.appendChild(bmBtn);
    navCard.appendChild(row);
    frag.appendChild(navCard);

    /* السور */
    var listCard = el('div', 'qw-card');
    var hd = el('div', 'qw-card-title');
    hd.innerHTML = icon('book') + '<span>السور — ' + ar(114) + '</span>';
    listCard.appendChild(hd);
    var grid = el('div', 'qw-grid');
    var gridWrap = el('div');
    gridWrap.appendChild(grid);
    var sentinel = el('div');
    gridWrap.appendChild(sentinel);
    var moreSurahs = el('button', 'qw-btn ghost sm block', 'عرض المزيد من السور');
    moreSurahs.style.marginTop = '10px';
    gridWrap.appendChild(moreSurahs);
    listCard.appendChild(gridWrap);
    frag.appendChild(listCard);
    lazyChunk({
      container: grid, total: 114, chunk: 24, sentinel: sentinel, moreBtn: moreSurahs,
      make: function (i) { return surahTile(i + 1); }
    });

    var wrap = el('div');
    wrap.appendChild(frag);
    return wrap;
  }

  function surahTile(n) {
    var m = surahMeta(n);
    var b = el('button', 'qw-surah');
    b.appendChild(el('div', 'qw-surah-num', ar(n)));
    var t = el('div', 'qw-surah-txt');
    t.appendChild(el('div', 'qw-surah-name', m.name));
    t.appendChild(el('div', 'qw-surah-meta', m.type + ' • ' + ar(m.ayahs) + ' آية'));
    b.appendChild(t);
    var star = el('button', 'qw-surah-star' + (isFav(n) ? ' on' : ''));
    star.innerHTML = '★';
    star.setAttribute('aria-label', 'مفضلة');
    star.onclick = function (e) {
      e.stopPropagation();
      toggleFav(n);
      star.classList.toggle('on', isFav(n));
    };
    b.appendChild(star);
    b.onclick = function () { push({ v: 'read', s: n, a: 1 }); };
    return b;
  }

  function isFav(n) { return (storeGet('favs', []) || []).indexOf(n) >= 0; }
  function toggleFav(n) {
    var f = storeGet('favs', []) || [];
    var i = f.indexOf(n);
    if (i >= 0) f.splice(i, 1); else f.push(n);
    storeSet('favs', f);
  }

  function openNumberSheet(title, count, unit, cb) {
    openSheet(title, function (inner, close) {
      var jumpRow = el('div', 'qw-inline');
      jumpRow.style.marginBottom = '10px';
      var inp = document.createElement('input');
      inp.type = 'number';
      inp.min = '1';
      inp.max = String(count);
      inp.placeholder = 'انتقل إلى ' + unit + ' رقم…';
      inp.style.cssText = 'flex:1;padding:10px 12px;border-radius:12px;border:1px solid rgba(15,58,44,.18);' +
        'font-family:inherit;font-size:13px;background:transparent;color:inherit';
      var goBtn = el('button', 'qw-btn gold sm', 'انتقال');
      goBtn.onclick = function () {
        var n = parseInt(inp.value, 10);
        if (n >= 1 && n <= count) { close(); cb(n); }
        else toast('اكتب رقم بين ١ و' + ar(count));
      };
      jumpRow.appendChild(inp);
      jumpRow.appendChild(goBtn);
      inner.appendChild(jumpRow);

      var grid = el('div', 'qw-numgrid');
      var sentinel = el('div');
      var moreBtn = el('button', 'qw-btn ghost sm block', 'عرض المزيد');
      moreBtn.style.marginTop = '10px';
      inner.appendChild(grid);
      inner.appendChild(sentinel);
      inner.appendChild(moreBtn);
      lazyChunk({
        container: grid, total: count, chunk: 60, sentinel: sentinel, moreBtn: moreBtn,
        root: inner.closest('.qw-sheet-card') || null,
        make: function (i) {
          var n = i + 1;
          var b = el('button', '', ar(n));
          b.onclick = function () { close(); cb(n); };
          return b;
        }
      });
    });
  }

  /* ---------------- القراءة النصية ---------------- */
  var scrollTimer = null;

  function viewRead(s, a) {
    var m = surahMeta(s);
    var wrap = el('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '10px';

    var hd = el('div', 'qw-read-hd');
    var backBtn = el('button', 'qw-icobtn');
    backBtn.innerHTML = icon('back');
    backBtn.setAttribute('aria-label', 'رجوع');
    backBtn.onclick = back;
    hd.appendChild(backBtn);

    var tt = el('div', 'qw-read-ttl');
    tt.appendChild(el('b', '', 'سورة ' + m.name));
    tt.appendChild(el('span', '', m.type + ' • ' + ar(m.ayahs) + ' آية • الجزء ' + ar(m.juz)));
    hd.appendChild(tt);

    var fMinus = el('button', 'qw-icobtn', '');
    fMinus.textContent = 'A-';
    fMinus.style.fontSize = '11px';
    fMinus.style.fontWeight = '700';
    fMinus.onclick = function () { setFont(S.fontSize - 2); };
    hd.appendChild(fMinus);

    var fPlus = el('button', 'qw-icobtn', '');
    fPlus.textContent = 'A+';
    fPlus.style.fontSize = '13px';
    fPlus.style.fontWeight = '700';
    fPlus.onclick = function () { setFont(S.fontSize + 2); };
    hd.appendChild(fPlus);

    var playBtn = el('button', 'qw-icobtn on');
    playBtn.innerHTML = icon('play');
    playBtn.setAttribute('aria-label', 'استمع للسورة');
    playBtn.onclick = function () {
      var r = defaultReciter();
      if (!r) { toast('اختار قارئ الأول من زرار القارئ'); return; }
      playSurah(r.id, s, 1);
    };
    hd.appendChild(playBtn);

    var bm = el('button', 'qw-icobtn');
    bm.innerHTML = icon('bookmark');
    bm.setAttribute('aria-label', 'علامة');
    bm.onclick = function () {
      addBookmark(s, a);
      toast('تم حفظ العلامة عند ' + ayahRef(s, a));
    };
    hd.appendChild(bm);
    wrap.appendChild(hd);

    var paper = el('div', 'qw-mushaf');
    if (s !== 1 && s !== 9) {
      paper.appendChild(el('div', 'qw-basmala', 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'));
    }
    var ayahs = el('div', 'qw-ayahs');
    ayahs.style.fontSize = S.fontSize + 'px';
    var v = D.v[s];
    for (var i = 0; i < v.t.length; i++) {
      (function (num) {
        var sp = el('span', 'qw-ayah', v.t[num - 1] + ' ');
        sp.setAttribute('data-a', num);
        sp.onclick = function () { openAyahSheet(s, num); };
        ayahs.appendChild(sp);
        var badge = el('span', 'qw-ayah-num', ar(num));
        badge.setAttribute('data-badge', num);
        badge.onclick = function (e) { e.stopPropagation(); openAyahSheet(s, num); };
        ayahs.appendChild(badge);
        ayahs.appendChild(document.createTextNode(' '));
      })(i + 1);
    }
    paper.appendChild(ayahs);
    wrap.appendChild(paper);

    var foot = el('div', 'qw-read-foot');
    if (s > 1) {
      var pb = el('button', 'qw-btn ghost sm', 'السابقة: ' + surahName(s - 1));
      pb.onclick = function () { replace({ v: 'read', s: s - 1, a: 1 }); window.scrollTo(0, 0); };
      foot.appendChild(pb);
    }
    var pgBtn = el('button', 'qw-btn gold sm', 'صفحة ' + ar(versePage(s, 1)));
    pgBtn.onclick = function () { push({ v: 'page', p: versePage(s, 1) }); };
    foot.appendChild(pgBtn);
    if (s < 114) {
      var nb = el('button', 'qw-btn ghost sm', 'التالية: ' + surahName(s + 1));
      nb.onclick = function () { replace({ v: 'read', s: s + 1, a: 1 }); window.scrollTo(0, 0); };
      foot.appendChild(nb);
    }
    wrap.appendChild(foot);

    // حفظ الموضع + التمرير للآية المطلوبة
    setTimeout(function () {
      if (a && a > 1) {
        var target = ayahs.querySelector('[data-a="' + a + '"]');
        if (target) {
          target.classList.add('on');
          var y = target.getBoundingClientRect().top + window.scrollY - 120;
          window.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
          setTimeout(function () { target.classList.remove('on'); }, 2400);
        }
      }
      savePosition(s, a);
    }, 40);

    attachReadScroll(s);
    return wrap;
  }

  var readScrollHandler = null;
  function attachReadScroll(s) {
    detachReadScroll();
    var last = 0;
    readScrollHandler = function () {
      var now = Date.now();
      if (now - last < 600) return;
      last = now;
      if (!bodyEl) return;
      var spans = bodyEl.querySelectorAll('.qw-ayah');
      for (var i = 0; i < spans.length; i++) {
        if (spans[i].getBoundingClientRect().bottom > 150) {
          savePosition(s, +spans[i].getAttribute('data-a'));
          break;
        }
      }
    };
    window.addEventListener('scroll', readScrollHandler, { passive: true });
  }

  function detachReadScroll() {
    if (readScrollHandler) {
      window.removeEventListener('scroll', readScrollHandler);
      readScrollHandler = null;
    }
  }

  function setFont(px) {
    px = Math.max(18, Math.min(42, px));
    S.fontSize = px;
    storeSet('fontSize', px);
    var ay = bodyEl.querySelector('.qw-ayahs');
    if (ay) ay.style.fontSize = px + 'px';
  }

  function savePosition(s, a) {
    S.lastPos = { s: s, a: a, ts: Date.now() };
    storeSet('lastPos', S.lastPos);
  }

  function addBookmark(s, a) {
    var list = S.bookmarks || [];
    for (var i = 0; i < list.length; i++) if (list[i].s === s && list[i].a === a) return;
    list.unshift({ s: s, a: a, ts: Date.now() });
    S.bookmarks = list.slice(0, 60);
    storeSet('bookmarks', S.bookmarks);
  }

  /* ---------------- ورقة الآية ---------------- */
  function openAyahSheet(s, a) {
    var title = 'سورة ' + surahName(s) + ' • الآية ' + ar(a);
    openSheet(title, function (inner, close) {
      inner.appendChild(actRow('play', 'تشغيل التلاوة من هنا', function () {
        close();
        playFromVerse(s, a);
      }));
      inner.appendChild(actRow('tafsir', 'التفسير وأسباب النزول', function () {
        close();
        push({ v: 'tafsir', s: s, a: a, src: S.tafsirSrc });
      }));
      inner.appendChild(actRow('copy', 'نسخ الآية', function () {
        close();
        copyText(ayahPlain(s, a));
      }));
      inner.appendChild(actRow('share', 'مشاركة', function () {
        close();
        shareText(ayahPlain(s, a), 'سورة ' + surahName(s));
      }));
      inner.appendChild(actRow('bookmark', 'حفظ علامة هنا', function () {
        close();
        addBookmark(s, a);
        toast('تم حفظ العلامة');
      }));
      inner.appendChild(actRow('target', 'أضِفها لرحلة الحفظ', function () {
        close();
        addToHifz(s, a);
      }));
      inner.appendChild(el('div', 'qw-act-sep'));
      inner.appendChild(actRow('pages', 'افتح صفحة المصحف', function () {
        close();
        push({ v: 'page', p: versePage(s, a) });
      }));
    });
  }

  /* ---------------- صفحات المصحف ---------------- */
  function viewPage(p) {
    p = Math.max(1, Math.min(TOTAL_PAGES, p || 1));
    var wrap = el('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '10px';

    var hd = el('div', 'qw-read-hd');
    var backBtn = el('button', 'qw-icobtn');
    backBtn.innerHTML = icon('back');
    backBtn.onclick = back;
    hd.appendChild(backBtn);
    var tt = el('div', 'qw-read-ttl');
    var fv = pageFirstVerse(p);
    tt.appendChild(el('b', '', 'صفحة ' + ar(p)));
    tt.appendChild(el('span', '', 'سورة ' + surahName(fv.s) + ' • الجزء ' + ar(verseJuz(fv.s, fv.a))));
    hd.appendChild(tt);

    var jump = el('button', 'qw-icobtn');
    jump.innerHTML = icon('list');
    jump.onclick = function () {
      openNumberSheet('انتقل إلى صفحة', TOTAL_PAGES, 'صفحة', function (n) { replace({ v: 'page', p: n }); });
    };
    hd.appendChild(jump);
    var toText = el('button', 'qw-icobtn');
    toText.innerHTML = icon('text');
    toText.onclick = function () { push({ v: 'read', s: fv.s, a: fv.a }); };
    hd.appendChild(toText);
    wrap.appendChild(hd);

    var card = el('div', 'qw-page-wrap');
    var img = document.createElement('img');
    img.className = 'qw-page-img';
    img.loading = 'eager';
    img.decoding = 'async';
    img.alt = 'صفحة ' + p + ' من المصحف';
    img.src = PAGE_IMG + pad3(p) + '.png';
    card.appendChild(img);
    wrap.appendChild(card);

    var bar = el('div', 'qw-page-bar');
    var prev = el('button', 'qw-icobtn');
    prev.innerHTML = icon('prev');
    prev.disabled = p <= 1;
    prev.onclick = function () { if (p > 1) replace({ v: 'page', p: p - 1 }); };
    bar.appendChild(prev);
    var info = el('div', 'qw-page-info');
    info.appendChild(el('b', '', 'صفحة ' + ar(p) + ' من ' + ar(TOTAL_PAGES)));
    info.appendChild(el('span', '', 'الجزء ' + ar(verseJuz(fv.s, fv.a)) + ' • الحزب ' + ar(verseHizb(fv.s, fv.a))));
    bar.appendChild(info);
    var next = el('button', 'qw-icobtn');
    next.innerHTML = icon('next');
    next.disabled = p >= TOTAL_PAGES;
    next.onclick = function () { if (p < TOTAL_PAGES) replace({ v: 'page', p: p + 1 }); };
    bar.appendChild(next);
    wrap.appendChild(bar);

    wrap.appendChild(el('div', 'qw-hint', 'صور صفحات مصحف المدينة (٦٠٤ صفحة) — Madina Mushaf Images'));

    // تحميل الصفحة التالية مقدمًا
    if (p < TOTAL_PAGES) {
      var pre = new Image();
      pre.src = PAGE_IMG + pad3(p + 1) + '.png';
    }
    savePosition(fv.s, fv.a);
    return wrap;
  }

  /* ---------------- البحث ---------------- */
  function viewSearch(q) {
    var wrap = el('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '10px';

    var hd = el('div', 'qw-read-hd');
    var backBtn = el('button', 'qw-icobtn');
    backBtn.innerHTML = icon('back');
    backBtn.onclick = back;
    hd.appendChild(backBtn);
    var box = el('div', 'qw-search');
    box.style.flex = '1';
    box.style.boxShadow = 'none';
    box.style.border = '0';
    box.style.padding = '4px 6px';
    box.style.background = 'transparent';
    var si = document.createElement('span');
    si.innerHTML = icon('search');
    si.style.display = 'inline-flex';
    box.appendChild(si);
    var input = document.createElement('input');
    input.type = 'search';
    input.value = q || '';
    input.placeholder = 'ابحث عن آية أو كلمة…';
    input.onkeydown = function (e) { if (e.key === 'Enter') { doSearch(input.value.trim()); } };
    box.appendChild(input);
    hd.appendChild(box);
    wrap.appendChild(hd);

    var res = el('div', 'qw-list');
    wrap.appendChild(res);

    function doSearch(term) {
      term = term || '';
      S.searchQuery = term;
      clear(res);
      var nq = norm(term);
      if (!nq) { res.appendChild(el('div', 'qw-empty', 'اكتب كلمة أو جزء من آية.')); return; }
      var words = nq.split(' ').filter(Boolean);
      var out = [];
      for (var i = 0; i < searchIndex.length && out.length < 80; i++) {
        var it = searchIndex[i];
        var ok = true;
        for (var w = 0; w < words.length; w++) {
          if (it.n.indexOf(words[w]) < 0) { ok = false; break; }
        }
        if (ok) out.push(it);
      }
      if (!out.length) {
        res.appendChild(el('div', 'qw-empty', 'مفيش نتائج لكلمة «' + term + '». جرّب كلمة تانية أو جذر أقصر.'));
        return;
      }
      var head = el('div', 'qw-hint', 'عدد النتائج: ' + ar(out.length) + (out.length >= 80 ? ' (أول ٨٠)' : ''));
      res.appendChild(head);
      out.forEach(function (it) {
        var row = el('button', 'qw-row');
        var t = el('div', 'qw-row-txt');
        var ttl = el('div', 'qw-row-ttl');
        highlightInto(ttl, it.t, words);
        t.appendChild(ttl);
        t.appendChild(el('div', 'qw-row-sub', 'سورة ' + surahName(it.s) + ' • الآية ' + ar(it.a)));
        row.appendChild(t);
        row.onclick = function () { push({ v: 'read', s: it.s, a: it.a }); };
        res.appendChild(row);
      });
    }

    function highlightInto(node, text, words) {
      var tokens = text.split(/\s+/);
      for (var i = 0; i < tokens.length; i++) {
        var tok = tokens[i];
        var nt = norm(tok);
        var hit = false;
        for (var w = 0; w < words.length; w++) {
          if (words[w] && nt.indexOf(words[w]) >= 0) { hit = true; break; }
        }
        if (i) node.appendChild(document.createTextNode(' '));
        if (hit) node.appendChild(el('span', 'qw-marks', tok));
        else node.appendChild(document.createTextNode(tok));
      }
    }

    doSearch(q);
    setTimeout(function () { input.focus(); }, 120);
    return wrap;
  }

  /* ---------------- العلامات ---------------- */
  function viewBookmarks() {
    var wrap = el('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '10px';
    var hd = el('div', 'qw-read-hd');
    var backBtn = el('button', 'qw-icobtn');
    backBtn.innerHTML = icon('back');
    backBtn.onclick = back;
    hd.appendChild(backBtn);
    var tt = el('div', 'qw-read-ttl');
    tt.appendChild(el('b', '', 'علاماتي'));
    tt.appendChild(el('span', '', ar(S.bookmarks.length) + ' علامة محفوظة'));
    hd.appendChild(tt);
    wrap.appendChild(hd);

    if (!S.bookmarks.length) {
      wrap.appendChild(el('div', 'qw-empty', 'مفيش علامات لسه. اضغط على أي آية في القراءة واختار «حفظ علامة هنا».'));
      return wrap;
    }
    var list = el('div', 'qw-list');
    S.bookmarks.forEach(function (bm, i) {
      var row = el('button', 'qw-row');
      var t = el('div', 'qw-row-txt');
      t.appendChild(el('div', 'qw-row-ttl', 'سورة ' + surahName(bm.s) + ' • الآية ' + ar(bm.a)));
      t.appendChild(el('div', 'qw-row-sub', verseText(bm.s, bm.a).slice(0, 70) + '…'));
      row.appendChild(t);
      var del = el('button', 'qw-icobtn');
      del.innerHTML = icon('close');
      del.onclick = function (e) {
        e.stopPropagation();
        S.bookmarks.splice(i, 1);
        storeSet('bookmarks', S.bookmarks);
        render();
      };
      row.appendChild(del);
      row.onclick = function () { push({ v: 'read', s: bm.s, a: bm.a }); };
      list.appendChild(row);
    });
    wrap.appendChild(list);
    return wrap;
  }
  /* ============================================================
     التلاوات: مكتبة القراء، صفحة القارئ، قوائم التشغيل
     ============================================================ */

  function reciterById(id) {
    for (var i = 0; i < RECITERS.length; i++) if (RECITERS[i].id === id) return RECITERS[i];
    return null;
  }

  function defaultReciter() {
    var saved = storeGet('reciter', null);
    if (saved && reciterById(saved)) return reciterById(saved);
    return RECITERS[0] || null;
  }

  function viewReciters() {
    var wrap = el('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '10px';

    if (S.lastAudio) {
      var la = S.lastAudio;
      var r = reciterById(la.reciter);
      if (r) {
        var card = el('div', 'qw-resume');
        var txt = el('div', 'qw-resume-txt');
        txt.appendChild(el('div', 'qw-resume-lbl', 'آخر تلاوة'));
        txt.appendChild(el('div', 'qw-resume-ttl', 'سورة ' + surahName(la.s) + ' — ' + r.name));
        txt.appendChild(el('div', 'qw-resume-meta', 'من الآية ' + ar(la.a || 1)));
        card.appendChild(txt);
        var gb = el('button', 'qw-resume-go');
        gb.innerHTML = icon('play');
        gb.onclick = function () { playSurah(r.id, la.s, la.a || 1); };
        card.appendChild(gb);
        wrap.appendChild(card);
      }
    }

    var search = el('div', 'qw-search');
    var si = document.createElement('span');
    si.innerHTML = icon('search');
    si.style.display = 'inline-flex';
    search.appendChild(si);
    var input = document.createElement('input');
    input.type = 'search';
    input.placeholder = 'ابحث عن قارئ…';
    input.value = S.reciterQuery || '';
    search.appendChild(input);
    wrap.appendChild(search);

    var listCard = el('div', 'qw-card');
    var hd = el('div', 'qw-card-title');
    hd.innerHTML = icon('mic') + '<span>' + ar(RECITERS.length) + ' قارئًا متاحًا</span>';
    listCard.appendChild(hd);
    var list = el('div', 'qw-list');
    listCard.appendChild(list);
    wrap.appendChild(listCard);

    function paint() {
      clear(list);
      var q = norm(S.reciterQuery || '');
      var shown = 0;
      RECITERS.forEach(function (r) {
        if (q && norm(r.name).indexOf(q) < 0) return;
        shown++;
        var row = el('button', 'qw-row');
        var t = el('div', 'qw-row-txt');
        t.appendChild(el('div', 'qw-row-ttl', r.name));
        t.appendChild(el('div', 'qw-row-sub', r.rewaya + (r.total < 114 ? ' • ' + ar(r.total) + ' سورة' : '')));
        row.appendChild(t);
        row.appendChild(el('span', 'qw-row-badge', r.ayah ? 'آية بآية' : 'سورة كاملة'));
        row.onclick = function () { push({ v: 'reciter', id: r.id }); };
        list.appendChild(row);
      });
      if (!shown) list.appendChild(el('div', 'qw-empty', 'مفيش قارئ بالاسم ده.'));
    }
    input.oninput = function () { S.reciterQuery = input.value; paint(); };
    paint();

    wrap.appendChild(el('div', 'qw-hint', 'العدد ده هو القراء اللي صوتهم متحقَّق وشغال هنا (تلاوة آية بآية أو سورة كاملة)، من مكتبتي EveryAyah و mp3quran المفتوحتين.'));

    var plCard = el('div', 'qw-card');
    var plHd = el('div', 'qw-card-title');
    plHd.innerHTML = icon('list') + '<span>قوائم التشغيل</span>';
    plCard.appendChild(plHd);
    plCard.appendChild(playlistsBlock());
    wrap.appendChild(plCard);

    return wrap;
  }

  function viewReciter(id) {
    var r = reciterById(id);
    var wrap = el('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '10px';
    if (!r) { wrap.appendChild(el('div', 'qw-empty', 'القارئ غير موجود.')); return wrap; }

    var hd = el('div', 'qw-read-hd');
    var backBtn = el('button', 'qw-icobtn');
    backBtn.innerHTML = icon('back');
    backBtn.onclick = back;
    hd.appendChild(backBtn);
    var tt = el('div', 'qw-read-ttl');
    tt.appendChild(el('b', '', r.name));
    tt.appendChild(el('span', '', r.rewaya + ' • ' + (r.ayah ? 'تلاوة آية بآية' : 'السورة كاملة')));
    hd.appendChild(tt);
    var playAll = el('button', 'qw-icobtn on');
    playAll.innerHTML = icon('play');
    playAll.onclick = function () { playSurah(r.id, (S.lastAudio && S.lastAudio.s) || 1, 1); };
    hd.appendChild(playAll);
    wrap.appendChild(hd);

    var list = el('div', 'qw-list');
    var sentinel = el('div');
    var moreBtn = el('button', 'qw-btn ghost sm block', 'عرض المزيد من السور');
    moreBtn.style.marginTop = '10px';
    wrap.appendChild(list);
    wrap.appendChild(sentinel);
    wrap.appendChild(moreBtn);
    lazyChunk({
      container: list, total: 114, chunk: 20, sentinel: sentinel, moreBtn: moreBtn,
      make: function (i) {
        var n = i + 1;
        var m = surahMeta(n);
        var row = el('button', 'qw-row');
        row.appendChild(el('div', 'qw-surah-num', ar(n)));
        var t = el('div', 'qw-row-txt');
        t.appendChild(el('div', 'qw-row-ttl', 'سورة ' + m.name));
        t.appendChild(el('div', 'qw-row-sub', m.type + ' • ' + ar(m.ayahs) + ' آية • صفحة ' + ar(m.page)));
        row.appendChild(t);
        var pb = el('button', 'qw-icobtn');
        pb.innerHTML = icon('playCircle');
        pb.onclick = function (e) { e.stopPropagation(); playSurah(r.id, n, 1); };
        row.appendChild(pb);
        row.onclick = function () { playSurah(r.id, n, 1); };
        return row;
      }
    });
    return wrap;
  }

  /* ---------------- قوائم التشغيل ---------------- */
  function playlistsBlock() {
    var box = el('div');
    var list = el('div', 'qw-list');
    if (!S.playlists.length) {
      list.appendChild(el('div', 'qw-hint', 'مفيش قوائم لسه. اعمل قائمة واجمع فيها السور اللي بتحب تسمعها ورا بعض.'));
    }
    S.playlists.forEach(function (pl) {
      var row = el('button', 'qw-row');
      var t = el('div', 'qw-row-txt');
      t.appendChild(el('div', 'qw-row-ttl', pl.name));
      t.appendChild(el('div', 'qw-row-sub', ar(pl.items.length) + ' عنصر'));
      row.appendChild(t);
      row.appendChild(el('span', 'qw-row-badge', 'تشغيل'));
      row.onclick = function () { playPlaylist(pl.id); };
      list.appendChild(row);
    });
    box.appendChild(list);
    var add = el('button', 'qw-btn ghost sm block', 'قائمة جديدة');
    add.style.marginTop = '10px';
    add.onclick = function () {
      openSheet('قائمة تشغيل جديدة', function (inner, close) {
        var inp = document.createElement('input');
        inp.type = 'text';
        inp.placeholder = 'اسم القائمة';
        inp.style.cssText = 'width:100%;padding:12px;border-radius:12px;border:1px solid rgba(15,58,44,.18);' +
          'font-family:inherit;font-size:14px;margin-bottom:10px;background:transparent;color:inherit';
        inner.appendChild(inp);
        var ok = el('button', 'qw-btn gold block', 'إنشاء');
        ok.onclick = function () {
          var name = inp.value.trim() || ('قائمة ' + ar(S.playlists.length + 1));
          S.playlists.push({ id: 'pl' + Date.now(), name: name, items: [] });
          storeSet('playlists', S.playlists);
          close();
          render();
          toast('اتعملت القائمة');
        };
        inner.appendChild(ok);
        setTimeout(function () { inp.focus(); }, 100);
      });
    };
    box.appendChild(add);
    return box;
  }

  function playPlaylist(id) {
    var pl = null;
    for (var i = 0; i < S.playlists.length; i++) if (S.playlists[i].id === id) pl = S.playlists[i];
    if (!pl || !pl.items.length) { toast('القائمة فاضية'); return; }
    var first = pl.items[0];
    playSurah(first.reciter || (defaultReciter() || {}).id, first.s, first.a || 1, pl.items);
  }

  function addCurrentToPlaylist() {
    var cur = A.current;
    if (!cur) { toast('مفيش تلاوة شغالة'); return; }
    openSheet('أضِف إلى قائمة', function (inner, close) {
      if (!S.playlists.length) {
        inner.appendChild(el('div', 'qw-hint', 'مفيش قوائم. اعمل قائمة الأول من تبويب التلاوات.'));
      }
      S.playlists.forEach(function (pl) {
        inner.appendChild(actRow('plus', pl.name + ' (' + ar(pl.items.length) + ')', function () {
          pl.items.push({ reciter: cur.reciter, s: cur.s, a: cur.from });
          storeSet('playlists', S.playlists);
          close();
          toast('اتضافت للقائمة');
        }));
      });
    });
  }

  /* ============================================================
     المشغل
     ============================================================ */

  var A = {
    audio: null,
    current: null,       // {reciter, s, from, ayah, mode}
    queue: null,         // قائمة آيات [{s,a}]
    qi: 0,
    playing: false,
    speed: 1,
    sleepAt: 0,
    sleepTimer: null,
    loading: false
  };

  function playerToast(msg) {
    toast(msg);
    if (playerEl && playerEl.classList.contains('on')) {
      var sub = playerEl.querySelector('.qw-pl-sub');
      if (sub) sub.textContent = msg;
    }
  }

  function ensureAudio() {
    if (A.audio) return A.audio;
    var au = document.createElement('audio');
    au.preload = 'auto';
    au.setAttribute('playsinline', '');
    au.addEventListener('ended', function () { onAudioEnded(); });
    au.addEventListener('timeupdate', function () { updatePlayerProgress(); });
    au.addEventListener('play', function () { A.playing = true; updatePlayerButtons(); });
    au.addEventListener('pause', function () { A.playing = false; updatePlayerButtons(); });
    au.addEventListener('error', function () { onAudioError(); });
    au.style.display = 'none';
    au.setAttribute('data-qw-audio', '1');
    A.audio = au;
    try { (root || document.body).appendChild(au); } catch (e) {}
    return au;
  }

  function reciterAyahUrl(r, s, a) {
    if (!r || !r.ayah) return null;
    return r.ayah + pad3(s) + pad3(a) + '.mp3';
  }

  function reciterSurahUrl(r, s) {
    if (!r || !r.full) return null;
    return r.full + pad3(s) + '.mp3';
  }

  function playSurah(reciterId, s, fromAyah, playlistItems) {
    var r = reciterById(reciterId) || defaultReciter();
    if (!r) { playerToast('اختار قارئ الأول من زرار القارئ'); return; }
    if (!s || !D.v[s]) { playerToast('اختار سورة الأول'); return; }
    storeSet('reciter', r.id);
    s = Math.max(1, Math.min(114, s || 1));
    fromAyah = Math.max(1, Math.min(surahMeta(s).ayahs, fromAyah || 1));

    if (playlistItems && playlistItems.length) {
      A.queue = playlistItems.map(function (it) { return { s: it.s, a: it.a || 1, reciter: it.reciter || r.id }; });
      A.qi = 0;
      A.current = { reciter: r.id, s: A.queue[0].s, from: A.queue[0].a, ayah: A.queue[0].a, mode: 'playlist', playlist: playlistItems };
      loadQueueItem();
      return;
    }

    var useAyah = !!r.ayah;
    if (!useAyah && !r.full) { playerToast('القارئ ده مش متاح حاليًا — جرّب قارئ تاني'); return; }

    A.current = { reciter: r.id, s: s, from: fromAyah, ayah: fromAyah, mode: useAyah ? 'ayah' : 'full' };
    if (useAyah) {
      A.queue = [];
      for (var a = fromAyah; a <= surahMeta(s).ayahs; a++) A.queue.push({ s: s, a: a, reciter: r.id });
      A.qi = 0;
      loadQueueItem();
    } else {
      if (fromAyah > 1) toast('القارئ ده متاح للسورة كاملة، هنبدأ من أولها');
      A.queue = null;
      var url = reciterSurahUrl(r, s);
      playUrl(url);
      saveAudioPos(r.id, s, 1);
      renderPlayer();
      setMedia(r.name, 'سورة ' + surahName(s));
    }
  }

  function playFromVerse(s, a) {
    var r = defaultReciter();
    if (!r) { playerToast('اختار قارئ الأول من زرار القارئ'); return; }
    if (!s || !D.v[s]) { playerToast('اختار سورة الأول'); return; }
    playSurah(r.id, s, a);
  }

  function loadQueueItem() {
    if (!A.queue || A.qi >= A.queue.length) { playerToast('خلصت الآيات المتاحة'); stopAudio(true); return; }
    var it = A.queue[A.qi];
    var r = reciterById(it.reciter);
    var url = reciterAyahUrl(r, it.s, it.a);
    if (!url) { playerToast('القارئ ده مالوش تلاوة للآية دي'); onAudioError(); return; }
    if (A.current) { A.current.ayah = it.a; A.current.s = it.s; }
    playUrl(url);
    saveAudioPos(it.reciter, it.s, it.a);
    highlightAyah(it.s, it.a);
    renderPlayer();
    setMedia(r.name, 'سورة ' + surahName(it.s) + ' • آية ' + ar(it.a));
  }

  function playUrl(url) {
    var au = ensureAudio();
    if (!url) { playerToast('مفيش رابط تلاوة للاختيار ده'); return; }
    try {
      au.src = url;
      au.playbackRate = A.speed;
    } catch (e) {
      playerToast('مش قادر أحمّل التلاوة (' + ((e && e.name) || 'خطأ') + ')');
      return;
    }
    var p = null;
    try { p = au.play(); } catch (e2) {
      playerToast('التشغيل ما بدأش (' + ((e2 && e2.name) || 'خطأ') + ')');
      return;
    }
    if (p && p.catch) {
      p.catch(function (err) {
        var name = (err && err.name) || 'خطأ';
        playerToast('التشغيل ما بدأش (' + name + ') — دوس تشغيل تاني');
      });
    }
    updatePlayerButtons();
  }

  function onAudioEnded() {
    if (A.queue && A.qi < A.queue.length - 1) {
      A.qi++;
      loadQueueItem();
    } else {
      stopAudio(true);
      toast('خلصت التلاوة');
    }
  }

  function onAudioError() {
    if (A.queue && A.qi < A.queue.length - 1) {
      A.qi++;
      playerToast('الملف مش راضي يتحمّل — بنجرّب اللي بعده');
      setTimeout(loadQueueItem, 250);
      return;
    }
    playerToast('حصلت مشكلة في تحميل التلاوة — اتأكد من الاتصال وجرّب تاني');
    stopAudio(true);
  }

  function togglePlay() {
    if (!A.current) {
      // مفيش تلاوة محمّلة: نكمّل آخر تلاوة، وإلا نوضّح المطلوب
      var la = S.lastAudio;
      if (la && reciterById(la.reciter) && la.s && D.v[la.s]) {
        playSurah(la.reciter, la.s, la.a || 1);
        return;
      }
      var r = defaultReciter();
      if (!r) { playerToast('اختار قارئ الأول من زرار القارئ'); return; }
      var lp = S.lastPos;
      if (!lp || !lp.s) { playerToast('اختار سورة الأول'); return; }
      playSurah(r.id, lp.s, lp.a || 1);
      return;
    }
    var au = ensureAudio();
    if (au.paused) {
      var p = null;
      try { p = au.play(); } catch (e) {
        playerToast('التشغيل ما بدأش (' + ((e && e.name) || 'خطأ') + ')');
        return;
      }
      if (p && p.catch) {
        p.catch(function (err) {
          playerToast('التشغيل ما بدأش (' + ((err && err.name) || 'خطأ') + ') — دوس تاني');
        });
      }
    } else {
      au.pause();
    }
  }

  function nextAyah() {
    if (!A.current) { playerToast('مفيش تلاوة شغالة — اختار قارئ وسورة الأول'); return; }
    if (A.queue && A.qi < A.queue.length - 1) { A.qi++; loadQueueItem(); return; }
    if (A.current.mode === 'full') {
      var s = A.current.s;
      if (s < 114) { playSurah(A.current.reciter, s + 1, 1); return; }
      playerToast('دي آخر سورة في المصحف');
      return;
    }
    if (A.queue && A.qi >= A.queue.length - 1) {
      if (A.current.s < 114) { playSurah(A.current.reciter, A.current.s + 1, 1); return; }
      playerToast('خلصت المصحف — ما شاء الله');
    }
  }

  function prevAyah() {
    if (!A.current) { playerToast('مفيش تلاوة شغالة — اختار قارئ وسورة الأول'); return; }
    if (A.queue && A.qi > 0) { A.qi--; loadQueueItem(); return; }
    if (A.current.mode === 'full') {
      var s = A.current.s;
      if (s > 1) { playSurah(A.current.reciter, s - 1, 1); return; }
      playerToast('دي أول سورة في المصحف');
      return;
    }
    if (A.audio) { A.audio.currentTime = 0; }
    else { playerToast('مفيش صوت محمّل'); }
  }

  function stopAudio(silent) {
    if (A.audio) { try { A.audio.pause(); } catch (e) {} }
    A.queue = null; A.qi = 0;
    A.playing = false;
    clearSleep();
    if (A.current) A.current.ayah = A.current.ayah;
    if (playerEl) playerEl.classList.remove('on');
    if (ctx && ctx.media && typeof ctx.media.clear === 'function') { try { ctx.media.clear(); } catch (e) {} }
    if (ctx && ctx.native && typeof ctx.native.stopped === 'function') { try { ctx.native.stopped(); } catch (e) {} }
    clearAyahHighlight();
    A.current = null;
    if (!silent) toast('اتوقفت التلاوة');
  }

  function saveAudioPos(reciterId, s, a) {
    S.lastAudio = { reciter: reciterId, s: s, a: a, ts: Date.now() };
    storeSet('lastAudio', S.lastAudio);
  }

  function setMedia(artist, title) {
    var au = A.audio;
    if (ctx && ctx.media && typeof ctx.media.set === 'function' && au) {
      try { ctx.media.set(title, artist, au); } catch (e) {}
    }
    if (ctx && ctx.native) {
      try {
        if (typeof ctx.native.audio === 'function') ctx.native.audio();
        if (typeof ctx.native.now === 'function') ctx.native.now(title, artist);
      } catch (e) {}
    }
  }

  function highlightAyah(s, a) {
    clearAyahHighlight();
    if (!bodyEl) return;
    var cur = top();
    if (cur.v !== 'read' || cur.s !== s) return;
    var node = bodyEl.querySelector('.qw-ayah[data-a="' + a + '"]');
    if (node) {
      node.classList.add('on');
      var y = node.getBoundingClientRect().top + window.scrollY - 140;
      if (Math.abs(node.getBoundingClientRect().top - 140) > 80) {
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    }
  }

  function clearAyahHighlight() {
    if (!bodyEl) return;
    var on = bodyEl.querySelectorAll('.qw-ayah.on');
    for (var i = 0; i < on.length; i++) on[i].classList.remove('on');
  }

  /* ---------------- واجهة المشغل ---------------- */
  function buildPlayer() {
    playerEl = el('div', 'qw-player');
    playerEl.innerHTML =
      '<div class="qw-pl-top">' +
      '  <div class="qw-pl-art">' + icon('mic') + '</div>' +
      '  <div class="qw-pl-meta"><div class="qw-pl-ttl"></div><div class="qw-pl-sub"></div></div>' +
      '  <div class="qw-pl-ctrl">' +
      '    <button class="qw-pl-btn" data-act="prev" aria-label="السابق">' + icon('prev') + '</button>' +
      '    <button class="qw-pl-btn main" data-act="toggle" aria-label="تشغيل">' + icon('play') + '</button>' +
      '    <button class="qw-pl-btn" data-act="next" aria-label="التالي">' + icon('next') + '</button>' +
      '    <button class="qw-pl-btn" data-act="close" aria-label="إغلاق">' + icon('close') + '</button>' +
      '  </div>' +
      '</div>' +
      '<div class="qw-pl-bar"><i></i></div>' +
      '<div class="qw-pl-opts">' +
      '  <button class="qw-pl-opt" data-act="speed">' + icon('speed') + '<span>١×</span></button>' +
      '  <button class="qw-pl-opt" data-act="sleep">' + icon('timer') + '<span>مؤقت</span></button>' +
      '  <button class="qw-pl-opt" data-act="add">' + icon('plus') + '<span>قائمة</span></button>' +
      '</div>';
    playerEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'toggle') togglePlay();
      else if (act === 'prev') prevAyah();
      else if (act === 'next') nextAyah();
      else if (act === 'close') stopAudio();
      else if (act === 'speed') openSpeedSheet();
      else if (act === 'sleep') openSleepSheet();
      else if (act === 'add') addCurrentToPlaylist();
    });
    root.appendChild(playerEl);
  }

  function renderPlayer() {
    if (!playerEl || !A.current) return;
    var r = reciterById(A.current.reciter);
    playerEl.classList.add('on');
    playerEl.querySelector('.qw-pl-ttl').textContent = 'سورة ' + surahName(A.current.s);
    var sub = r ? r.name : '';
    if (A.current.mode === 'ayah' || A.current.mode === 'playlist') sub += ' • آية ' + ar(A.current.ayah);
    if (A.current.mode === 'playlist') sub += ' (قائمة)';
    playerEl.querySelector('.qw-pl-sub').textContent = sub;
    updatePlayerButtons();
  }

  function updatePlayerButtons() {
    if (!playerEl) return;
    var b = playerEl.querySelector('[data-act="toggle"]');
    if (b) b.innerHTML = A.playing ? icon('pause') : icon('play');
    var sp = playerEl.querySelector('[data-act="speed"] span');
    if (sp) sp.textContent = (A.speed === 1 ? '١' : String(A.speed).replace('.', '٫')) + '×';
    var sl = playerEl.querySelector('[data-act="sleep"] span');
    if (sl) sl.textContent = A.sleepAt ? 'مؤقت' : 'مؤقت';
  }

  function updatePlayerProgress() {
    if (!playerEl || !A.audio) return;
    var bar = playerEl.querySelector('.qw-pl-bar i');
    if (!bar) return;
    var d = A.audio.duration || 0;
    if (d > 0) bar.style.width = Math.min(100, (A.audio.currentTime / d) * 100) + '%';
  }

  function openSpeedSheet() {
    openSheet('سرعة التلاوة', function (inner, close) {
      [0.75, 1, 1.25, 1.5, 1.75, 2].forEach(function (v) {
        var b = el('button', 'qw-act' + (A.speed === v ? '' : ''));
        b.innerHTML = icon('speed') + '<span>سرعة ' + String(v).replace('.', '٫') + '×</span>';
        if (A.speed === v) b.style.background = 'rgba(194,161,101,.16)';
        b.onclick = function () {
          A.speed = v;
          if (A.audio) A.audio.playbackRate = v;
          updatePlayerButtons();
          close();
          toast('السرعة ' + String(v).replace('.', '٫') + '×');
        };
        inner.appendChild(b);
      });
    });
  }

  function openSleepSheet() {
    openSheet('مؤقت الإيقاف', function (inner, close) {
      inner.appendChild(el('div', 'qw-hint', 'هيتوقف التشغيل لوحده بعد المدة اللي تختارها.'));
      var wrap = el('div', 'qw-inline');
      wrap.style.marginTop = '10px';
      [10, 20, 30, 45, 60, 90].forEach(function (m) {
        var b = el('button', 'qw-btn ghost sm', ar(m) + ' دقيقة');
        b.onclick = function () { setSleep(m); close(); };
        wrap.appendChild(b);
      });
      inner.appendChild(wrap);
      var stop = el('button', 'qw-btn block', 'إلغاء المؤقت');
      stop.style.marginTop = '12px';
      stop.onclick = function () { clearSleep(); close(); toast('اتلغى المؤقت'); };
      inner.appendChild(stop);
    });
  }

  function setSleep(minutes) {
    clearSleep();
    A.sleepAt = Date.now() + minutes * 60000;
    A.sleepTimer = setTimeout(function () {
      if (A.audio) A.audio.pause();
      A.sleepAt = 0;
      A.sleepTimer = null;
      toast('اتوقف التشغيل بعد ' + ar(minutes) + ' دقيقة');
    }, minutes * 60000);
    toast('هيتوقف التشغيل بعد ' + ar(minutes) + ' دقيقة');
  }

  function clearSleep() {
    if (A.sleepTimer) { clearTimeout(A.sleepTimer); A.sleepTimer = null; }
    A.sleepAt = 0;
  }
  /* ============================================================
     التفسير: ابن كثير، الطبري، السعدي، الميسر + أسباب النزول + معاني الكلمات
     كل النصوص من مصادر منشورة، تُجلب من واجهة tafsir_api (quran.com / altafsir)
     ============================================================ */

  var SOURCES = [
    { id: 'muyassar', name: 'الميسر', slug: 'ar-tafsir-muyassar', note: 'التفسير الميسر — مجمع الملك فهد لطباعة المصحف الشريف', link: 'https://quran.com' },
    { id: 'saadi', name: 'السعدي', slug: 'ar-tafsir-as-saadi', note: 'تيسير الكريم الرحمن — عبد الرحمن بن ناصر السعدي', link: 'https://quran.com' },
    { id: 'ibnkathir', name: 'ابن كثير', slug: 'ar-tafsir-ibn-kathir', note: 'تفسير القرآن العظيم — إسماعيل بن عمر ابن كثير', link: 'https://quran.com' },
    { id: 'tabari', name: 'الطبري', slug: 'ar-tafsir-al-tabari', note: 'جامع البيان عن تأويل آي القرآن — محمد بن جرير الطبري', link: 'https://quran.com' },
    { id: 'asbab', name: 'أسباب النزول', slug: 'ar-asbab-al-nuzul-al-wahidi', note: 'أسباب نزول القرآن — علي بن أحمد الواحدي', link: 'https://quran.com' },
    { id: 'gharib', name: 'معاني الكلمات', slug: 'al-muyassar-fi-al-gharib', note: 'الميسر في غريب القرآن — معاني المفردات القرآنية', link: 'https://quran.com' }
  ];

  var tafCache = {};

  function sourceById(id) {
    for (var i = 0; i < SOURCES.length; i++) if (SOURCES[i].id === id) return SOURCES[i];
    return SOURCES[0];
  }

  function viewTafsir(s, a, src) {
    s = Math.max(1, Math.min(114, s || 1));
    a = Math.max(1, Math.min(surahMeta(s).ayahs, a || 1));
    src = src || S.tafsirSrc || 'muyassar';

    var wrap = el('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '10px';

    var hd = el('div', 'qw-read-hd');
    var backBtn = el('button', 'qw-icobtn');
    backBtn.innerHTML = icon('back');
    backBtn.onclick = back;
    hd.appendChild(backBtn);
    var tt = el('div', 'qw-read-ttl');
    tt.appendChild(el('b', '', 'سورة ' + surahName(s)));
    tt.appendChild(el('span', '', 'الآية ' + ar(a) + ' من ' + ar(surahMeta(s).ayahs)));
    hd.appendChild(tt);
    var pick = el('button', 'qw-icobtn');
    pick.innerHTML = icon('list');
    pick.setAttribute('aria-label', 'اختر آية');
    pick.onclick = function () { openAyahPicker(s, a, function (ns, na) { replace({ v: 'tafsir', s: ns, a: na, src: src }); }); };
    hd.appendChild(pick);
    wrap.appendChild(hd);

    var ayahCard = el('div', 'qw-taf-ayah');
    ayahCard.textContent = verseText(s, a) + ' ﴿' + ar(a) + '﴾';
    wrap.appendChild(ayahCard);

    var nav = el('div', 'qw-inline');
    var prev = el('button', 'qw-btn ghost sm', 'الآية السابقة');
    prev.onclick = function () {
      if (a > 1) replace({ v: 'tafsir', s: s, a: a - 1, src: src });
      else if (s > 1) replace({ v: 'tafsir', s: s - 1, a: surahMeta(s - 1).ayahs, src: src });
    };
    var next = el('button', 'qw-btn ghost sm', 'الآية التالية');
    next.onclick = function () {
      if (a < surahMeta(s).ayahs) replace({ v: 'tafsir', s: s, a: a + 1, src: src });
      else if (s < 114) replace({ v: 'tafsir', s: s + 1, a: 1, src: src });
    };
    nav.appendChild(prev); nav.appendChild(next);
    wrap.appendChild(nav);

    var tabs = el('div', 'qw-taf-tabs');
    SOURCES.forEach(function (so) {
      var c = el('button', 'qw-chip' + (so.id === src ? ' on' : ''), so.name);
      c.onclick = function () {
        S.tafsirSrc = so.id;
        storeSet('tafsirSrc', so.id);
        replace({ v: 'tafsir', s: s, a: a, src: so.id });
      };
      tabs.appendChild(c);
    });
    wrap.appendChild(tabs);
    wrap.appendChild(el('div', 'qw-hint', 'كل النصوص منقولة كما هي من كتب التفسير المنشورة، ولا يُولَّد تفسير آليًا.'));

    var card = el('div', 'qw-card');
    var bodyBox = el('div', 'qw-taf-body');
    var srcLine = el('div', 'qw-src');
    card.appendChild(bodyBox);
    card.appendChild(srcLine);
    wrap.appendChild(card);

    var so = sourceById(src);
    srcLine.innerHTML = icon('sparkle') + '<span>المصدر: ' + esc(so.note) + ' — عبر <a href="' + so.link + '" target="_blank" rel="noopener">quran.com</a></span>';

    bodyBox.appendChild(loadingLine('بيت حمّل التفسير…'));

    var key = src + ':' + s + ':' + a;
    if (tafCache[key]) {
      paintTafsir(bodyBox, tafCache[key]);
    } else {
      fetchJSON(TAF_BASE + so.slug + '/' + s + '/' + a + '.json')
        .then(function (j) {
          var txt = (j && j.text ? String(j.text) : '').trim();
          tafCache[key] = txt;
          paintTafsir(bodyBox, txt);
        })
        .catch(function () {
          clear(bodyBox);
          bodyBox.appendChild(el('div', 'qw-hint', 'مش قادر أجيب التفسير دلوقتي. اتأكد من الاتصال وجرّب تاني.'));
          var retry = el('button', 'qw-btn ghost sm', 'إعادة المحاولة');
          retry.style.marginTop = '10px';
          retry.onclick = function () { delete tafCache[key]; replace({ v: 'tafsir', s: s, a: a, src: src }); };
          bodyBox.appendChild(retry);
        });
    }

    return wrap;
  }

  function paintTafsir(box, txt) {
    clear(box);
    if (!txt) {
      box.appendChild(el('div', 'qw-hint', 'مفيش نص لهذه الآية في هذا المصدر. جرّب مصدر تاني.'));
      return;
    }
    box.textContent = txt;
  }

  function loadingLine(msg) {
    var l = el('div', 'qw-load');
    l.appendChild(el('span', 'qw-spin'));
    l.appendChild(el('span', '', msg));
    return l;
  }

  function openAyahPicker(s, a, cb) {
    openSheet('اختر السورة والآية', function (inner, close) {
      var search = el('div', 'qw-search');
      var si = document.createElement('span');
      si.innerHTML = icon('search');
      si.style.display = 'inline-flex';
      search.appendChild(si);
      var inp = document.createElement('input');
      inp.type = 'search';
      inp.placeholder = 'ابحث باسم السورة…';
      search.appendChild(inp);
      inner.appendChild(search);
      var list = el('div', 'qw-list');
      list.style.marginTop = '10px';
      inner.appendChild(list);

      function paint(q) {
        clear(list);
        for (var n = 1; n <= 114; n++) {
          var m = surahMeta(n);
          if (q && norm(m.name).indexOf(norm(q)) < 0 && String(n) !== q) continue;
          (function (num) {
            var row = el('button', 'qw-row');
            row.appendChild(el('div', 'qw-surah-num', ar(num)));
            var t = el('div', 'qw-row-txt');
            t.appendChild(el('div', 'qw-row-ttl', 'سورة ' + surahMeta(num).name));
            t.appendChild(el('div', 'qw-row-sub', ar(surahMeta(num).ayahs) + ' آية'));
            row.appendChild(t);
            row.onclick = function () {
              clear(list);
              list.appendChild(el('div', 'qw-hint', 'اختر الآية من سورة ' + surahMeta(num).name + ':'));
              var grid = el('div', 'qw-numgrid');
              grid.style.marginTop = '8px';
              for (var i = 1; i <= surahMeta(num).ayahs; i++) {
                (function (an) {
                  var b = el('button', '', ar(an));
                  b.onclick = function () { close(); cb(num, an); };
                  grid.appendChild(b);
                })(i);
              }
              list.appendChild(grid);
            };
            list.appendChild(row);
          })(n);
        }
      }
      inp.oninput = function () { paint(inp.value.trim()); };
      paint('');
    });
  }
  /* ============================================================
     رحلة الحفظ: خطة يومية، مراجعة متباعدة، اختبار، إحصائيات
     كل البيانات على الجهاز فقط (بدون حسابات)
     ============================================================ */

  var REVIEW_STEPS = [1, 2, 4, 7, 14, 30];

  function dayKey(d) {
    d = d || new Date();
    var m = String(d.getMonth() + 1); if (m.length < 2) m = '0' + m;
    var dd = String(d.getDate()); if (dd.length < 2) dd = '0' + dd;
    return d.getFullYear() + '-' + m + '-' + dd;
  }

  function addDaysKey(n) {
    var d = new Date();
    d.setDate(d.getDate() + n);
    return dayKey(d);
  }

  function today() { return dayKey(); }

  function keyOf(s, a) { return s + ':' + a; }

  function hifzList() {
    if (!S.hifz) return [];
    var sc = S.hifz.scope;
    var out = [];
    for (var s = sc.s1; s <= sc.s2; s++) {
      var from = (s === sc.s1) ? sc.a1 : 1;
      var to = (s === sc.s2) ? sc.a2 : surahMeta(s).ayahs;
      for (var a = from; a <= to; a++) out.push({ s: s, a: a });
    }
    return out;
  }

  function memCount() {
    if (!S.hifz) return 0;
    return Object.keys(S.hifz.mem || {}).length;
  }

  function dueList() {
    if (!S.hifz) return [];
    var t = today();
    var out = [];
    Object.keys(S.hifz.mem).forEach(function (k) {
      var it = S.hifz.mem[k];
      if (it.next && it.next <= t) {
        var p = k.split(':');
        out.push({ s: +p[0], a: +p[1], lv: it.lv || 0 });
      }
    });
    out.sort(function (x, y) { return x.s - y.s || x.a - y.a; });
    return out;
  }

  function newList(limit) {
    if (!S.hifz) return [];
    var list = hifzList();
    var out = [];
    for (var i = 0; i < list.length && out.length < limit; i++) {
      if (!S.hifz.mem[keyOf(list[i].s, list[i].a)]) out.push(list[i]);
    }
    return out;
  }

  function logToday(field, n) {
    if (!S.hifz) return;
    var t = today();
    S.hifz.log = S.hifz.log || {};
    S.hifz.log[t] = S.hifz.log[t] || { n: 0, r: 0, t: 0 };
    S.hifz.log[t][field] = (S.hifz.log[t][field] || 0) + (n || 1);
    saveHifz();
  }

  function saveHifz() { storeSet('hifz', S.hifz); }

  function streak() {
    if (!S.hifz || !S.hifz.log) return 0;
    var n = 0;
    for (var i = 0; i < 400; i++) {
      var k = addDaysKey(-i);
      var e = S.hifz.log[k];
      var has = e && ((e.n || 0) + (e.r || 0) + (e.t || 0)) > 0;
      if (has) n++;
      else if (i === 0) continue;
      else break;
    }
    return n;
  }

  function markMemorized(s, a, viaTest) {
    if (!S.hifz) return;
    var k = keyOf(s, a);
    var cur = S.hifz.mem[k];
    var lv = cur ? Math.min((cur.lv || 0) + 1, REVIEW_STEPS.length - 1) : 1;
    S.hifz.mem[k] = { lv: lv, next: addDaysKey(REVIEW_STEPS[lv]) };
    logToday('n', 1);
    saveHifz();
    if (!viaTest) toast('سجّلنا حفظ ' + ayahRef(s, a) + ' — مراجعته بعد ' + ar(REVIEW_STEPS[lv]) + ' يوم');
  }

  function markReview(s, a, ok) {
    if (!S.hifz) return;
    var k = keyOf(s, a);
    var cur = S.hifz.mem[k] || { lv: 0 };
    var lv = ok ? Math.min((cur.lv || 0) + 1, REVIEW_STEPS.length - 1) : 1;
    S.hifz.mem[k] = { lv: lv, next: addDaysKey(ok ? REVIEW_STEPS[lv] : 1) };
    logToday('r', 1);
    saveHifz();
  }

  function addToHifz(s, a) {
    if (!S.hifz) {
      S.hifz = {
        createdAt: Date.now(),
        scope: { s1: s, a1: a, s2: s, a2: a },
        perDay: 5,
        mem: {},
        log: {}
      };
    }
    var k = keyOf(s, a);
    if (!S.hifz.mem[k]) {
      S.hifz.mem[k] = { lv: 0, next: today(), added: 1 };
      saveHifz();
      toast('اتضافت للرحلة: ' + ayahRef(s, a));
    } else {
      toast('الآية موجودة في الرحلة بالفعل');
    }
  }

  /* ---------------- الشاشة الرئيسية للحفظ ---------------- */
  function viewHifz() {
    var wrap = el('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '10px';

    if (!S.hifz) {
      var c = el('div', 'qw-card gold');
      var t = el('div', 'qw-card-title');
      t.innerHTML = icon('target') + '<span>ابدأ رحلة الحفظ</span>';
      c.appendChild(t);
      c.appendChild(el('div', 'qw-hint', 'اختار الجزء اللي عايز تحفظه، وحدّد وِردك اليومي. المنصة هتفكرك بالمراجعة في وقتها، وكل حاجة بتتحفظ على جهازك.'));
      var b = el('button', 'qw-btn gold block', 'اعمل خطتي');
      b.style.marginTop = '12px';
      b.onclick = function () { push({ v: 'hifzSetup' }); };
      c.appendChild(b);
      wrap.appendChild(c);

      var c2 = el('div', 'qw-card');
      var t2 = el('div', 'qw-card-title');
      t2.innerHTML = icon('sparkle') + '<span>إزاي بتشتغل؟</span>';
      c2.appendChild(t2);
      ['خطة يومية بمقدار ثابت من الآيات', 'مراجعة متباعدة: ١ ثم ٢ ثم ٤ ثم ٧ ثم ١٤ ثم ٣٠ يوم', 'اختبار حفظ بستر الآية وإظهارها بالتدريج', 'إحصائيات وسلسلة أيام تشجعك تكمل'].forEach(function (line) {
        var r = el('div', 'qw-task');
        r.appendChild(el('span', 'qw-task-dot'));
        r.appendChild(el('div', 'qw-row-txt', line));
        r.style.marginBottom = '7px';
        c2.appendChild(r);
      });
      wrap.appendChild(c2);
      return wrap;
    }

    var list = hifzList();
    var total = list.length;
    var mem = memCount();
    var pct = total ? Math.round((mem / total) * 100) : 0;
    var due = dueList();
    var todays = (S.hifz.log && S.hifz.log[today()]) || { n: 0, r: 0 };
    var newToday = newList(S.hifz.perDay || 5);

    var hero = el('div', 'qw-hero');
    var ring = el('div', 'qw-ring');
    var C = 2 * Math.PI * 32;
    ring.innerHTML =
      '<svg width="76" height="76" viewBox="0 0 76 76"><circle class="bg" cx="38" cy="38" r="32"></circle>' +
      '<circle class="fg" cx="38" cy="38" r="32" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - pct / 100)).toFixed(1) + '"></circle></svg>' +
      '<div class="qw-ring-txt">' + ar(pct) + '٪</div>';
    hero.appendChild(ring);
    var htxt = el('div', 'qw-hero-txt');
    htxt.appendChild(el('div', 'qw-hero-ttl', 'سورة ' + surahName(S.hifz.scope.s1) + (S.hifz.scope.s2 !== S.hifz.scope.s1 ? ' — ' + surahName(S.hifz.scope.s2) : '')));
    htxt.appendChild(el('div', 'qw-hero-sub', 'محفوظ ' + ar(mem) + ' من ' + ar(total) + ' آية • وِردك ' + ar(S.hifz.perDay) + ' آية يوميًا'));
    hero.appendChild(htxt);
    wrap.appendChild(hero);

    var stats = el('div', 'qw-stat-grid');
    [[ar(mem), 'آية محفوظة'], [ar(due.length), 'مراجعة اليوم'], [ar(streak()), 'يوم متواصل']].forEach(function (p) {
      var s2 = el('div', 'qw-stat');
      s2.appendChild(el('b', '', p[0]));
      s2.appendChild(el('span', '', p[1]));
      stats.appendChild(s2);
    });
    wrap.appendChild(stats);

    /* مهام اليوم */
    var tasks = el('div', 'qw-card');
    var th = el('div', 'qw-card-title');
    th.innerHTML = icon('check') + '<span>مهام اليوم</span>';
    tasks.appendChild(th);

    var allDone = !newToday.length && !due.length;

    if (newToday.length) {
      tasks.appendChild(el('div', 'qw-hint', 'الحفظ الجديد — ' + ar(newToday.length) + ' آية:'));
      newToday.forEach(function (it) {
        var row = el('div', 'qw-task');
        row.style.marginTop = '7px';
        var chk = el('button', 'qw-check');
        chk.innerHTML = icon('check');
        chk.onclick = function () {
          chk.classList.add('on');
          row.classList.add('done');
          markMemorized(it.s, it.a);
          setTimeout(render, 450);
        };
        row.appendChild(chk);
        var tx = el('div', 'qw-row-txt');
        tx.appendChild(el('div', 'qw-row-ttl', ayahRef(it.s, it.a)));
        tx.appendChild(el('div', 'qw-row-sub', verseText(it.s, it.a).slice(0, 80) + '…'));
        row.appendChild(tx);
        var open = el('button', 'qw-icobtn');
        open.innerHTML = icon('playCircle');
        open.onclick = function () { playFromVerse(it.s, it.a); };
        row.appendChild(open);
        tasks.appendChild(row);
      });
    }

    if (due.length) {
      tasks.appendChild(el('div', 'qw-hint', 'المراجعة — ' + ar(due.length) + ' آية مستحقة:'));
      var shown = due.slice(0, 12);
      shown.forEach(function (it) {
        var row = el('div', 'qw-task');
        row.style.marginTop = '7px';
        row.appendChild(el('span', 'qw-task-dot'));
        var tx = el('div', 'qw-row-txt');
        tx.appendChild(el('div', 'qw-row-ttl', ayahRef(it.s, it.a)));
        tx.appendChild(el('div', 'qw-row-sub', 'المستوى ' + ar(it.lv) + ' • ' + verseText(it.s, it.a).slice(0, 60) + '…'));
        row.appendChild(tx);
        var ok = el('button', 'qw-btn ghost sm', 'راجعتها');
        ok.onclick = function () { markReview(it.s, it.a, true); row.classList.add('done'); setTimeout(render, 300); };
        row.appendChild(ok);
        var bad = el('button', 'qw-icobtn');
        bad.innerHTML = icon('clock');
        bad.onclick = function () { markReview(it.s, it.a, false); toast('هنراجعها بكرة'); setTimeout(render, 300); };
        row.appendChild(bad);
        tasks.appendChild(row);
      });
      if (due.length > shown.length) {
        tasks.appendChild(el('div', 'qw-hint', '+ ' + ar(due.length - shown.length) + ' آية مراجعة كمان'));
      }
    }

    if (allDone) {
      tasks.appendChild(el('div', 'qw-empty', 'خلصت مهام النهارده. بارك الله فيك 🌿'));
    }
    wrap.appendChild(tasks);

    /* أزرار */
    var actions = el('div', 'qw-inline');
    var testBtn = el('button', 'qw-btn gold sm', 'اختبار الحفظ');
    testBtn.onclick = function () { push({ v: 'hifzTest' }); };
    actions.appendChild(testBtn);
    var editBtn = el('button', 'qw-btn ghost sm', 'تعديل الخطة');
    editBtn.onclick = function () { push({ v: 'hifzSetup', edit: true }); };
    actions.appendChild(editBtn);
    wrap.appendChild(actions);

    /* آخر ١٤ يوم */
    var chart = el('div', 'qw-card');
    var ch = el('div', 'qw-card-title');
    ch.innerHTML = icon('clock') + '<span>آخر ١٤ يوم</span>';
    chart.appendChild(ch);
    var bars = el('div', 'qw-bars');
    var maxV = 1;
    var days = [];
    for (var i = 13; i >= 0; i--) {
      var k = addDaysKey(-i);
      var e = (S.hifz.log && S.hifz.log[k]) || { n: 0, r: 0 };
      var v = (e.n || 0) + (e.r || 0);
      days.push({ k: k, v: v });
      if (v > maxV) maxV = v;
    }
    days.forEach(function (d, idx) {
      var bar = el('div', 'qw-bar');
      var fill = el('i');
      fill.style.height = Math.max(3, Math.round((d.v / maxV) * 46)) + 'px';
      if (!d.v) fill.style.background = 'rgba(15,58,44,.12)';
      bar.appendChild(fill);
      bar.appendChild(el('span', '', idx % 2 === 0 ? ar(d.k.slice(8)) : ''));
      bars.appendChild(bar);
    });
    chart.appendChild(bars);
    wrap.appendChild(chart);

    /* تقدم السور */
    if (S.hifz.scope.s2 > S.hifz.scope.s1) {
      var prog = el('div', 'qw-card');
      var ph = el('div', 'qw-card-title');
      ph.innerHTML = icon('book') + '<span>تقدّم السور</span>';
      prog.appendChild(ph);
      for (var s = S.hifz.scope.s1; s <= S.hifz.scope.s2; s++) {
        var tot = 0, got = 0;
        var from = (s === S.hifz.scope.s1) ? S.hifz.scope.a1 : 1;
        var to = (s === S.hifz.scope.s2) ? S.hifz.scope.a2 : surahMeta(s).ayahs;
        for (var a = from; a <= to; a++) {
          tot++;
          if (S.hifz.mem[keyOf(s, a)]) got++;
        }
        var row = el('div');
        row.style.marginBottom = '9px';
        var lbl = el('div');
        lbl.style.cssText = 'display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:4px';
        lbl.appendChild(el('span', '', 'سورة ' + surahName(s)));
        lbl.appendChild(el('span', '', ar(got) + '/' + ar(tot)));
        row.appendChild(lbl);
        var track = el('div');
        track.style.cssText = 'height:6px;border-radius:6px;background:rgba(15,58,44,.10);overflow:hidden';
        var fill2 = el('i');
        fill2.style.cssText = 'display:block;height:100%;border-radius:6px;background:linear-gradient(90deg,#c2a165,#e2cd9a);width:' + (tot ? (got / tot * 100) : 0) + '%';
        track.appendChild(fill2);
        row.appendChild(track);
        prog.appendChild(row);
      }
      wrap.appendChild(prog);
    }

    return wrap;
  }

  /* ---------------- إعداد الخطة ---------------- */
  function viewHifzSetup() {
    var wrap = el('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '10px';

    var hd = el('div', 'qw-read-hd');
    var backBtn = el('button', 'qw-icobtn');
    backBtn.innerHTML = icon('back');
    backBtn.onclick = back;
    hd.appendChild(backBtn);
    var tt = el('div', 'qw-read-ttl');
    tt.appendChild(el('b', '', 'خطة الحفظ'));
    tt.appendChild(el('span', '', 'اختار النطاق والوِرد اليومي'));
    hd.appendChild(tt);
    wrap.appendChild(hd);

    var draft = {
      s1: (S.hifz && S.hifz.scope.s1) || 1,
      a1: (S.hifz && S.hifz.scope.a1) || 1,
      s2: (S.hifz && S.hifz.scope.s2) || 1,
      a2: (S.hifz && S.hifz.scope.a2) || surahMeta((S.hifz && S.hifz.scope.s1) || 1).ayahs,
      perDay: (S.hifz && S.hifz.perDay) || 5
    };

    var card = el('div', 'qw-card gold');
    var ch = el('div', 'qw-card-title');
    ch.innerHTML = icon('target') + '<span>النطاق</span>';
    card.appendChild(ch);

    var rangeInfo = el('div', 'qw-hint');
    function paintRange() {
      rangeInfo.textContent = 'من سورة ' + surahName(draft.s1) + ' آية ' + ar(draft.a1) + ' إلى سورة ' + surahName(draft.s2) + ' آية ' + ar(draft.a2);
    }
    paintRange();
    card.appendChild(rangeInfo);

    var row1 = el('div', 'qw-inline');
    row1.style.marginTop = '10px';
    var bS1 = el('button', 'qw-btn ghost sm', 'سورة البداية');
    bS1.onclick = function () {
      openNumberSheet('سورة البداية', 114, 'سورة', function (n) {
        draft.s1 = n; draft.a1 = 1;
        if (draft.s2 < n) { draft.s2 = n; draft.a2 = surahMeta(n).ayahs; }
        paintRange();
      });
    };
    row1.appendChild(bS1);
    var bS2 = el('button', 'qw-btn ghost sm', 'سورة النهاية');
    bS2.onclick = function () {
      openNumberSheet('سورة النهاية', 114, 'سورة', function (n) {
        draft.s2 = Math.max(n, draft.s1);
        draft.a2 = surahMeta(draft.s2).ayahs;
        paintRange();
      });
    };
    row1.appendChild(bS2);
    var bA1 = el('button', 'qw-btn ghost sm', 'آية البداية');
    bA1.onclick = function () {
      openNumberSheet('آية البداية في ' + surahName(draft.s1), surahMeta(draft.s1).ayahs, 'آية', function (n) { draft.a1 = n; paintRange(); });
    };
    row1.appendChild(bA1);
    var bA2 = el('button', 'qw-btn ghost sm', 'آية النهاية');
    bA2.onclick = function () {
      openNumberSheet('آية النهاية في ' + surahName(draft.s2), surahMeta(draft.s2).ayahs, 'آية', function (n) { draft.a2 = n; paintRange(); });
    };
    row1.appendChild(bA2);
    card.appendChild(row1);
    wrap.appendChild(card);

    var card2 = el('div', 'qw-card');
    var ch2 = el('div', 'qw-card-title');
    ch2.innerHTML = icon('clock') + '<span>الوِرد اليومي</span>';
    card2.appendChild(ch2);
    var seg = el('div', 'qw-seg');
    [3, 5, 10, 15, 20].forEach(function (n) {
      var b = el('button', '', ar(n) + ' آية');
      if (draft.perDay === n) b.classList.add('on');
      b.onclick = function () {
        draft.perDay = n;
        Array.prototype.forEach.call(seg.children, function (c) { c.classList.remove('on'); });
        b.classList.add('on');
      };
      seg.appendChild(b);
    });
    card2.appendChild(seg);
    wrap.appendChild(card2);

    var start = el('button', 'qw-btn gold block', S.hifz ? 'تحديث الخطة' : 'ابدأ الخطة');
    start.onclick = function () {
      if (!S.hifz) S.hifz = { createdAt: Date.now(), mem: {}, log: {} };
      S.hifz.scope = { s1: draft.s1, a1: draft.a1, s2: draft.s2, a2: draft.a2 };
      S.hifz.perDay = draft.perDay;
      saveHifz();
      toast('اتظبطت الخطة: ' + ar(draft.perDay) + ' آية يوميًا');
      S.stack = [{ v: 'hifz' }];
      S.tab = 'hifz';
      render();
    };
    wrap.appendChild(start);

    if (S.hifz) {
      var reset = el('button', 'qw-btn ghost block', 'مسح الخطة والبدء من جديد');
      reset.onclick = function () {
        openSheet('متأكد؟', function (inner, close) {
          inner.appendChild(el('div', 'qw-hint', 'هيتم مسح الخطة وسجل المراجعة بالكامل من جهازك.'));
          var yes = el('button', 'qw-btn block', 'امسح');
          yes.style.marginTop = '12px';
          yes.onclick = function () {
            S.hifz = null;
            storeSet('hifz', null);
            close();
            render();
            toast('اتمسحت الخطة');
          };
          inner.appendChild(yes);
        });
      };
      wrap.appendChild(reset);
    }

    return wrap;
  }

  /* ---------------- اختبار الحفظ ---------------- */
  var testState = { pool: null, idx: 0, revealed: false, right: 0, wrong: 0 };

  function viewHifzTest() {
    var wrap = el('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '10px';

    var hd = el('div', 'qw-read-hd');
    var backBtn = el('button', 'qw-icobtn');
    backBtn.innerHTML = icon('back');
    backBtn.onclick = back;
    hd.appendChild(backBtn);
    var tt = el('div', 'qw-read-ttl');
    tt.appendChild(el('b', '', 'اختبار الحفظ'));
    tt.appendChild(el('span', '', 'أول كلمات… والباقي عليك'));
    hd.appendChild(tt);
    wrap.appendChild(hd);

    if (!S.hifz) {
      wrap.appendChild(el('div', 'qw-empty', 'مفيش خطة حفظ لسه. ابدأ الخطة الأول.'));
      return wrap;
    }

    if (!testState.pool) {
      var pool = [];
      Object.keys(S.hifz.mem).forEach(function (k) {
        if ((S.hifz.mem[k].lv || 0) >= 1) {
          var p = k.split(':');
          pool.push({ s: +p[0], a: +p[1] });
        }
      });
      testState.pool = pool.sort(function () { return Math.random() - 0.5 });
      testState.idx = 0;
    }
    if (!testState.pool.length) {
      wrap.appendChild(el('div', 'qw-empty', 'لسه مفيش آيات محفوظة. سجّل أول آية في «مهام اليوم» وبعدين اختبر نفسك.'));
      return wrap;
    }

    var item = testState.pool[testState.idx % testState.pool.length];
    var words = verseText(item.s, item.a).split(/\s+/);

    var card = el('div', 'qw-test-card');
    var q = el('div', 'qw-test-q');
    var shown = words.slice(0, 3).join(' ');
    var rest = words.slice(3).join(' ');
    q.appendChild(document.createTextNode(shown + ' '));
    var hidden = el('span', 'qw-test-hidden', rest || '…');
    q.appendChild(hidden);
    card.appendChild(q);
    card.appendChild(el('div', 'qw-test-hint', ayahRef(item.s, item.a) + ' — أكمل الآية من ذاكرتك'));

    var reveal = el('button', 'qw-btn ghost sm block', 'أظهر الباقي');
    reveal.style.marginTop = '12px';
    reveal.onclick = function () {
      hidden.classList.remove('qw-test-hidden');
      testState.revealed = true;
    };
    card.appendChild(reveal);
    wrap.appendChild(card);

    var score = el('div', 'qw-inline');
    score.appendChild(el('span', 'qw-tag', 'صح: ' + ar(testState.right)));
    score.appendChild(el('span', 'qw-tag', 'يحتاج مراجعة: ' + ar(testState.wrong)));
    score.appendChild(el('span', 'qw-tag', 'الآية ' + ar((testState.idx % testState.pool.length) + 1) + ' من ' + ar(testState.pool.length)));
    wrap.appendChild(score);

    var actions = el('div', 'qw-inline');
    var good = el('button', 'qw-btn sm', 'حفظتها');
    good.onclick = function () {
      markReview(item.s, item.a, true);
      testState.right++;
      testState.idx++;
      testState.revealed = false;
      render();
    };
    actions.appendChild(good);
    var bad = el('button', 'qw-btn ghost sm', 'محتاج مراجعة');
    bad.onclick = function () {
      markReview(item.s, item.a, false);
      testState.wrong++;
      testState.idx++;
      testState.revealed = false;
      render();
    };
    actions.appendChild(bad);
    var skip = el('button', 'qw-btn ghost sm', 'آية تانية');
    skip.onclick = function () { testState.idx++; testState.revealed = false; render(); };
    actions.appendChild(skip);
    wrap.appendChild(actions);

    var playBtn = el('button', 'qw-btn ghost sm block', 'اسمع الآية');
    playBtn.onclick = function () { playFromVerse(item.s, item.a); };
    wrap.appendChild(playBtn);

    return wrap;
  }
  /* ============================================================
     التركيب والتنظيف والتسجيل
     ============================================================ */

  var fontsInjected = false;
  function injectFonts() {
    if (fontsInjected || document.getElementById('qw-fonts')) { fontsInjected = true; return; }
    var l = document.createElement('link');
    l.id = 'qw-fonts';
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Cairo:wght@400;600;700&display=swap';
    document.head.appendChild(l);
    fontsInjected = true;
  }

  function buildShell() {
    root = el('div', 'qw');
    root.setAttribute('data-module', ID);
    if (S.night) root.setAttribute('data-night', '1');

    var hd = el('div', 'qw-hd');
    var topRow = el('div', 'qw-hd-top');
    var mark = el('div', 'qw-hd-mark');
    mark.innerHTML = icon('book');
    topRow.appendChild(mark);

    var titles = el('div', 'qw-hd-titles');
    titles.appendChild(el('div', 'qw-title', 'عالم القرآن'));
    titles.appendChild(el('div', 'qw-sub', 'المصحف الشريف'));
    topRow.appendChild(titles);

    var nightBtn = el('button', 'qw-hd-btn');
    nightBtn.innerHTML = icon('moon');
    nightBtn.setAttribute('aria-label', 'الوضع الليلي');
    nightBtn.onclick = function () {
      S.night = !S.night;
      if (S.night) root.setAttribute('data-night', '1');
      else root.removeAttribute('data-night');
      storeSet('night', S.night);
      toast(S.night ? 'الوضع الليلي' : 'الوضع النهاري');
    };
    topRow.appendChild(nightBtn);
    hd.appendChild(topRow);

    var tabs = el('div', 'qw-tabs');
    [['mushaf', 'المصحف'], ['tilawa', 'التلاوات'], ['tafsir', 'التفسير'], ['hifz', 'رحلة الحفظ']].forEach(function (t) {
      var b = el('button', 'qw-tab' + (S.tab === t[0] ? ' on' : ''), t[1]);
      b.setAttribute('data-tab', t[0]);
      b.onclick = function () { goTab(t[0]); };
      tabs.appendChild(b);
    });
    hd.appendChild(tabs);
    root.appendChild(hd);

    bodyEl = el('div', 'qw-body');
    root.appendChild(bodyEl);

    buildPlayer();
    return root;
  }

  function mount(container, context) {
    ctx = context || {};
    if (!container) return;
    // تنظيف أي نسخة قديمة
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null; bodyEl = null; playerEl = null;
    A.current = null;
    S.stack = [{ v: baseViewOf(S.tab) }];

    loadPrefs();
    injectFonts();
    container.appendChild(buildShell());
    render();

    if (ctx && typeof ctx.onLeave === 'function') {
      try { ctx.onLeave(unmount); } catch (e) {}
    }

    boot();
  }

  function unmount() {
    stopAudio(true);
    clearSleep();
    if (typeof detachReadScroll === 'function') detachReadScroll();
    if (scrollTimer) { clearInterval(scrollTimer); scrollTimer = null; }
    if (A.audio) {
      try { A.audio.pause(); } catch (e) {}
      A.audio.removeAttribute('src');
      try { A.audio.load(); } catch (e) {}
      A.audio = null;
    }
    testState.pool = null;
    cleanupAll();
  }

  var API = {
    id: ID,
    title: 'عالم القرآن',
    icon: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5A2.5 2.5 0 0 1 4 20.5z"/><path d="M12 6.2l.9 2 2.2.3-1.6 1.5.4 2.2-1.9-1-1.9 1 .4-2.2L8.9 8.5l2.2-.3z"/></svg>',
    mount: mount,
    unmount: unmount
  };

  window.MajlisSystems = window.MajlisSystems || {};
  window.MajlisSystems[ID] = API;
})();
