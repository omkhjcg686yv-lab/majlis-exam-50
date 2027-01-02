/* عالم العلم — وحدة الحديث والمكتبة الإسلامية لمنصة مجلس القراء
 * id: ilm — لا تعتمد على أي مكتبة خارجية، وكل النصوص من مصادر منشورة.
 */
(function () {
  "use strict";

  var ID = "ilm";
  var CDN_HADITH = "https://cdn.jsdelivr.net/gh/AhmedBaset/hadith-json@v1.2.0/db/by_chapter/";
  var CDN_TAFSIR = "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/";
  var HDITH = "https://hdith.com/api/v1/";
  var HADEETHENC = "https://hadeethenc.com/api/v1/";
  var CACHE = "ilm-v1";

  var root = null, ctx = null, cleanup = [];
  var mem = {};                 // ذاكرة مؤقتة للطلبات
  var data = { hadith: null, library: null, surahs: null };
  var view = { name: "home", stack: [] };

  /* ------------------------------ أدوات صغيرة ------------------------------ */

  function h(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined && txt !== null) e.textContent = txt;
    return e;
  }
  function svgIcon(paths, size) {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) +
      '" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + paths + "</svg>";
    var d = document.createElement("span");
    d.className = "ilm-ico";
    d.innerHTML = s;
    return d;
  }
  var ICONS = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 5.5V20.5"/><path d="M8 7.5h7"/><path d="M8 11h7"/>',
    hadith: '<path d="M12 3l2.3 5.6L20 11l-5.7 2.4L12 19l-2.3-5.6L4 11l5.7-2.4z"/>',
    star: '<path d="M12 4l2.2 4.9 5.3.6-4 3.6 1.1 5.2L12 15.9 7.4 18.3l1.1-5.2-4-3.6 5.3-.6z"/>',
    share: '<path d="M12 16V4"/><path d="M8 8l4-4 4 4"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    page: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/>',
    bookmark: '<path d="M6 3h12v18l-6-4.5L6 21z"/>',
    text: '<path d="M5 6h14"/><path d="M5 12h14"/><path d="M5 18h9"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>',
    close: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>'
  };
  function ico(name, size) { return svgIcon(ICONS[name] || "", size); }

  function toast(msg) {
    if (ctx && ctx.toast) { try { ctx.toast(msg); return; } catch (e) {} }
  }

  function storeGet(key, dflt) {
    try {
      var v = ctx && ctx.store ? ctx.store.get(key, dflt) : null;
      return v === undefined || v === null ? dflt : v;
    } catch (e) { return dflt; }
  }
  function storeSet(key, val) {
    try { if (ctx && ctx.store) ctx.store.set(key, val); } catch (e) {}
  }

  function dataURL(p) { return "systems/" + ID + "/data/" + p; }

  function fetchJSON(url) {
    if (mem[url]) return Promise.resolve(mem[url]);
    var fromCache = null;
    if (window.caches && caches.open) {
      fromCache = caches.open(CACHE).then(function (c) {
        return c.match(url).then(function (r) { return r ? r.json() : null; }).catch(function () { return null; });
      }).catch(function () { return null; });
    } else {
      fromCache = Promise.resolve(null);
    }
    return fromCache.then(function (cached) {
      if (cached) { mem[url] = cached; return cached; }
      return (ctx && ctx.fetchJSON ? ctx.fetchJSON(url) : fetch(url).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })).then(function (j) {
        mem[url] = j;
        if (window.caches && caches.open) {
          caches.open(CACHE).then(function (c) {
            c.put(url, new Response(JSON.stringify(j), { headers: { "Content-Type": "application/json" } }));
          }).catch(function () {});
        }
        return j;
      });
    });
  }

  function fetchText(url) {
    if (mem["txt:" + url]) return Promise.resolve(mem["txt:" + url]);
    var p = window.caches && caches.open ? caches.open(CACHE).then(function (c) {
      return c.match(url).then(function (r) { return r ? r.text() : null; }).catch(function () { return null; });
    }).catch(function () { return null; }) : Promise.resolve(null);
    return p.then(function (cached) {
      if (cached) { mem["txt:" + url] = cached; return cached; }
      return fetch(url).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.text();
      }).then(function (t) {
        mem["txt:" + url] = t;
        if (window.caches && caches.open) {
          caches.open(CACHE).then(function (c) {
            c.put(url, new Response(t, { headers: { "Content-Type": "text/plain; charset=utf-8" } }));
          }).catch(function () {});
        }
        return t;
      });
    });
  }

  function arNum(n) {
    try { if (ctx && ctx.ar) return ctx.ar(n); } catch (e) {}
    return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; });
  }
  function fmtBytes(b) {
    if (!b) return "";
    if (b < 1024 * 1024) return arNum(Math.round(b / 1024)) + " كيلو";
    return arNum((b / (1024 * 1024)).toFixed(1)).replace(".", "٫") + " ميجا";
  }
  function normalizeAr(s) {
    return (s || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[^\u0621-\u064A0-9a-zA-Z\s]/g, " ").replace(/\s+/g, " ").trim();
  }

  /* ------------------------------ تنقّل ------------------------------ */

  function setScreen(name, params, push) {
    if (push !== false && view.name) view.stack.push({ name: view.name, params: view.params });
    view.name = name; view.params = params || {};
    render();
  }
  function back() {
    var prev = view.stack.pop();
    if (!prev) { view.name = "home"; view.params = {}; }
    else { view.name = prev.name; view.params = prev.params; }
    render();
  }
  function render() {
    if (!root) return;
    root.innerHTML = "";
    var fn = SCREENS[view.name] || SCREENS.home;
    var node = fn(view.params || {});
    root.appendChild(node);
    root.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function topBar(title, sub, opts) {
    opts = opts || {};
    var bar = h("div", "ilm-top");
    var b = h("button", "ilm-back");
    b.type = "button";
    b.setAttribute("aria-label", "رجوع");
    b.appendChild(ico("back", 20));
    b.addEventListener("click", function () { if (opts.onBack) opts.onBack(); else back(); });
    bar.appendChild(b);
    var t = h("div", "ilm-top-t");
    t.appendChild(h("strong", null, title));
    if (sub) t.appendChild(h("small", null, sub));
    bar.appendChild(t);
    if (opts.action) bar.appendChild(opts.action);
    return bar;
  }

  function emptyBox(text, sub) {
    var e = h("div", "ilm-empty");
    e.appendChild(ico("book", 26));
    e.appendChild(h("p", null, text));
    if (sub) e.appendChild(h("small", null, sub));
    return e;
  }
  function loadingBox(text) {
    var e = h("div", "ilm-loading");
    e.appendChild(h("span", "ilm-spin"));
    e.appendChild(h("span", null, text || "بيحمّل…"));
    return e;
  }

  /* ------------------------------ الشاشات ------------------------------ */

  var SCREENS = {};

  SCREENS.home = function () {
    var w = h("div", "ilm-wrap");

    var hero = h("div", "ilm-hero");
    hero.appendChild(svgIcon(ICONS.hadith, 30));
    hero.appendChild(h("h1", null, "عالم العلم"));
    hero.appendChild(h("p", null, "سُنّةٌ مرويّة، وتفسيرٌ موثوق، وكتابٌ يُقرأ على مهل."));
    w.appendChild(hero);

    var resume = storeGet("ilm:resume", null);
    if (resume && resume.title) {
      var r = h("button", "ilm-resume");
      r.type = "button";
      r.appendChild(ico("book", 20));
      var rt = h("span");
      rt.appendChild(h("small", null, "كمّل من حيث وقفت"));
      rt.appendChild(h("strong", null, resume.title + " — صفحة " + arNum(resume.page)));
      r.appendChild(rt);
      r.addEventListener("click", function () { openResume(resume); });
      w.appendChild(r);
    }

    var tiles = h("div", "ilm-tiles");
    var t1 = tile("الحديث الشريف", "بالنص ورقم الحديث", "hadith", function () {
      setScreen("hadith");
    });
    tiles.appendChild(t1);
    tiles.appendChild(tile("المكتبة الإسلامية", "تفسير وسيرة وفقه وتزكية ولغة", "book", function () {
      setScreen("library");
    }));
    w.appendChild(tiles);
    /* الأرقام من نفس مصدر الشريط (content/hadith.json) — مش من رقم مكتوب هنا */
    fetchJSON("content/hadith.json").then(function (m) {
      if (!m || !m.total || !m.books || !m.books.length) throw new Error("no-manifest");
      var s = t1.querySelector("small");
      if (s) s.textContent = arNum(m.books.length) + " كتب · " + arNum(m.total) + " حديثًا";
    }).catch(function () {
      ensureHadith().then(function (d) {
        var total = 0;
        d.books.forEach(function (b) { total += b.count; });
        var s = t1.querySelector("small");
        if (s) s.textContent = arNum(d.books.length) + " كتب · " + arNum(total) + " حديثًا";
      }).catch(function () {});
    });

    var quick = h("div", "ilm-quick");
    quick.appendChild(chip("أحاديث مشروحة", function () { setScreen("sharh"); }));
    quick.appendChild(chip("المحفوظات", function () { setScreen("saved"); }));
    quick.appendChild(chip("آخر ما قرأت", function () {
      var r2 = storeGet("ilm:resume", null);
      if (r2) openResume(r2); else toast("لسه ما قريتش حاجة");
    }));
    w.appendChild(quick);

    var src = h("p", "ilm-note");
    src.textContent = "النصوص كلها من مصادر منشورة: sunnah.com عبر بيانات hadith-json المفتوحة، وquran.com للتفسير، ومشروع OpenITI لكتب المكتبة. مفيش نص واحد مكتوب من عندنا.";
    w.appendChild(src);
    return w;
  };

  function tile(title, sub, iconName, onClick) {
    var b = h("button", "ilm-tile");
    b.type = "button";
    b.appendChild(ico(iconName, 26));
    b.appendChild(h("strong", null, title));
    b.appendChild(h("small", null, sub));
    b.addEventListener("click", onClick);
    return b;
  }
  function chip(label, onClick) {
    var b = h("button", "ilm-chip");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function openResume(r) {
    if (r.kind === "tafsir") setScreen("tafsirSurah", { id: r.id, n: r.surah });
    else if (r.kind === "text") setScreen("reader", { id: r.id, page: r.page });
  }

  /* --------------------------- عالم الحديث --------------------------- */

  function ensureHadith() {
    if (data.hadith) return Promise.resolve(data.hadith);
    return fetchJSON(dataURL("hadith.json")).then(function (d) { data.hadith = d; return d; });
  }

  SCREENS.hadith = function () {
    var w = h("div", "ilm-wrap");
    w.appendChild(topBar("الحديث الشريف", "بالنص ورقم الحديث", { onBack: function () { view.stack = []; setScreen("home", {}, false); } }));
    var grid = h("div", "ilm-grid");
    w.appendChild(grid);
    grid.appendChild(loadingBox("بيجهّز الكتب…"));
    ensureHadith().then(function (d) {
      grid.innerHTML = "";
      var total = 0;
      d.books.forEach(function (b) { total += b.count; });
      var sub = w.querySelector(".ilm-top-t small");
      if (sub) sub.textContent = arNum(d.books.length) + " كتابًا";
      /* مبنبعتش أرقام ilm للشريط — الشريط بيقرا من content/hadith.json،
         وأرقام ilm من مجموعة بيانات تانية (١١ كتابًا · ٣٩٨٧٧) فمكانها مش هنا. */
      d.books.forEach(function (b) {
        var c = h("button", "ilm-book");
        c.type = "button";
        c.appendChild(h("strong", null, b.name));
        c.appendChild(h("small", null, b.author));
        c.appendChild(h("span", "ilm-count", arNum(b.count) + " حديثًا"));
        c.addEventListener("click", function () { setScreen("hbook", { id: b.id }); });
        grid.appendChild(c);
      });
    }).catch(function () {
      grid.innerHTML = "";
      grid.appendChild(emptyBox("مش قادر أجيب بيانات الحديث", "اتأكد من النت وجرّب تاني"));
    });
    return w;
  };

  function bookById(id) {
    var list = (data.hadith && data.hadith.books) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  SCREENS.hbook = function (p) {
    var w = h("div", "ilm-wrap");
    ensureHadith();
    var b = bookById(p.id);
    w.appendChild(topBar(b ? b.name : "كتاب", b ? b.author : "", {
      onBack: function () { setScreen("hadith", {}, false); },
      action: (function () {
        var btn = h("button", "ilm-iconbtn");
        btn.type = "button";
        btn.setAttribute("aria-label", "بحث في الكتاب");
        btn.appendChild(ico("search", 20));
        btn.addEventListener("click", function () { setScreen("hsearch", { id: p.id }); });
        return btn;
      })()
    }));
    if (!b) return w;

    var info = h("div", "ilm-bookinfo");
    info.appendChild(h("span", null, arNum(b.count) + " حديثًا"));
    info.appendChild(h("span", null, arNum(b.chapters.length) + " بابًا"));
    w.appendChild(info);

    if (b.note) {
      var nt = h("p", "ilm-note", b.note);
      w.appendChild(nt);
    }
    if (b.full) {
      var fullBtn = h("button", "ilm-btn", "المسند الكامل على موسوعة الحديث ↗");
      fullBtn.type = "button";
      fullBtn.addEventListener("click", function () { openExternal(b.full); });
      w.appendChild(fullBtn);
    }

    var list = h("div", "ilm-chapters");
    b.chapters.forEach(function (c) {
      var row = h("button", "ilm-row");
      row.type = "button";
      var n = h("span", "ilm-rownum", c.n === 0 ? "مق" : arNum(c.n));
      row.appendChild(n);
      var tx = h("span", "ilm-rowtx");
      tx.appendChild(h("strong", null, c.t));
      tx.appendChild(h("small", null, arNum(c.c) + " حديثًا"));
      row.appendChild(tx);
      row.appendChild(ico("chev", 18));
      row.addEventListener("click", function () { setScreen("chapter", { id: p.id, n: c.n }); });
      list.appendChild(row);
    });
    w.appendChild(list);
    return w;
  };

  function chapterURL(book, n) {
    if (n === 0) return CDN_HADITH + book.dir + "/introduction.json";
    return CDN_HADITH + book.dir + "/" + n + ".json";
  }

  function loadChapter(book, n) {
    if (book.remote === "hdith") {
      return fetchJSON(HDITH + "books/" + book.hid + "/chapters/" + n + "/hadiths?per_page=100&page=1")
        .then(function (j) {
          var items = (j.data || []).map(function (x) {
            return { n: x.number, text: String(x.text || "").replace(/^[\d\s.\-]+-\s*/, "").replace(/^[\d\s.\-]+\s/, "") };
          });
          return { hadiths: items, total: j.meta ? j.meta.total : items.length, page: 1, last: j.meta ? j.meta.last_page : 1 };
        });
    }
    return fetchJSON(chapterURL(book, n)).then(function (j) {
      return { hadiths: (j.hadiths || []).map(function (x) { return { n: x.idInBook, text: x.arabic }; }), total: (j.hadiths || []).length };
    }).catch(function () {
      if (n === 0) return { hadiths: [], total: 0 };
      return fetchJSON(CDN_HADITH + book.dir + "/" + n + "b.json").then(function (j) {
        return { hadiths: (j.hadiths || []).map(function (x) { return { n: x.idInBook, text: x.arabic }; }), total: (j.hadiths || []).length };
      });
    });
  }

  SCREENS.chapter = function (p) {
    var w = h("div", "ilm-wrap");
    ensureHadith();
    var b = bookById(p.id);
    var chap = null;
    if (b) b.chapters.forEach(function (c) { if (c.n === p.n) chap = c; });
    w.appendChild(topBar(chap ? chap.t : "باب", b ? b.name : "", {
      onBack: function () { setScreen("hbook", { id: p.id }, false); }
    }));
    var body = h("div", "ilm-hadiths");
    w.appendChild(body);
    body.appendChild(loadingBox());
    if (!b) return w;

    var shown = 0, all = [], total = 0, remotePage = 1, lastPage = 1;
    function renderMore() {
      var slice = all.slice(shown, shown + 12);
      slice.forEach(function (it) { body.appendChild(hadithCard(it, b, chap)); });
      shown += slice.length;
      var more = body.querySelector(".ilm-more");
      if (more) more.remove();
      var left = all.length - shown;
      if (left > 0 || remotePage < lastPage) {
        var m = h("button", "ilm-more");
        m.type = "button";
        m.textContent = "اعرض المزيد (" + arNum(Math.max(left, 0)) + ")";
        m.addEventListener("click", function () {
          if (shown >= all.length && remotePage < lastPage && b.remote === "hdith") {
            m.textContent = "بيحمّل…";
            remotePage++;
            fetchJSON(HDITH + "books/" + b.hid + "/chapters/" + p.n + "/hadiths?per_page=100&page=" + remotePage)
              .then(function (j) {
                (j.data || []).forEach(function (x) {
                  all.push({ n: x.number, text: String(x.text || "").replace(/^[\d\s.\-]+-\s*/, "") });
                });
                lastPage = j.meta ? j.meta.last_page : lastPage;
                renderMore();
              }).catch(function () { toast("مش قادر أجيب المزيد"); });
          } else {
            renderMore();
          }
        });
        body.appendChild(m);
      }
    }

    loadChapter(b, p.n).then(function (res) {
      body.innerHTML = "";
      all = res.hadiths; total = res.total; lastPage = res.last || 1;
      if (!all.length) { body.appendChild(emptyBox("الباب ده فاضي في النسخة المتاحة")); return; }
      renderMore();
    }).catch(function () {
      body.innerHTML = "";
      body.appendChild(emptyBox("مش قادر أجيب أحاديث الباب", "جرّب تاني بعد شوية"));
    });
    return w;
  };

  function hadithKey(bookId, n) { return bookId + ":" + n; }

  function hadithCard(item, book, chap) {
    var card = h("article", "ilm-hadith");
    var head = h("div", "ilm-hadith-head");
    head.appendChild(h("span", "ilm-badge", "حديث " + arNum(item.n)));
    head.appendChild(h("span", "ilm-src", book.name));
    card.appendChild(head);
    card.appendChild(h("p", "ilm-hadith-text", String(item.text || "").replace(/\s+/g, " ").trim()));

    if (chap) card.appendChild(h("div", "ilm-chapname", chap.t));

    var acts = h("div", "ilm-acts");
    var key = hadithKey(book.id, item.n);
    var favs = storeGet("ilm:favs", {});
    var isFav = !!favs[key];

    acts.appendChild(actBtn(isFav ? "star" : "star", isFav ? "محفوظ" : "حفظ", isFav ? "on" : "", function () {
      var f = storeGet("ilm:favs", {});
      if (f[key]) { delete f[key]; toast("اتشال من المحفوظات"); }
      else { f[key] = { b: book.id, n: item.n, c: chap ? chap.t : "", t: item.text.slice(0, 120) }; toast("اتحفظ"); }
      storeSet("ilm:favs", f);
      render();
    }));

    acts.appendChild(actBtn("share", "مشاركة", "", function () {
      shareText(item.text + "\n\n— " + book.name + "، حديث " + item.n);
    }));
    acts.appendChild(actBtn("copy", "نسخ", "", function () {
      copyText(item.text).then(function () { toast("اتنسخ"); }, function () { toast("مش قادر أنسخ"); });
    }));
    acts.appendChild(actBtn("check", "الدرجة", "", function () {
      openExternal("https://dorar.net/hadith/search?q=" + encodeURIComponent(item.text.slice(0, 220)));
    }));
    card.appendChild(acts);
    return card;
  }

  function actBtn(iconName, label, on, fn) {
    var b = h("button", "ilm-act" + (on ? " on" : ""));
    b.type = "button";
    b.appendChild(ico(iconName, 17));
    b.appendChild(h("span", null, label));
    b.addEventListener("click", fn);
    return b;
  }

  function openExternal(url) {
    var a = document.createElement("a");
    a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
    document.body.appendChild(a); a.click(); a.remove();
  }
  function shareText(text) {
    if (navigator.share) {
      navigator.share({ text: text }).catch(function () { copyText(text).then(function () { toast("اتنسخ"); }); });
    } else {
      copyText(text).then(function () { toast("اتنسخ"); }, function () { toast("مش قادر أنسخ"); });
    }
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); res();
      } catch (e) { rej(e); }
    });
  }

  SCREENS.hsearch = function (p) {
    var w = h("div", "ilm-wrap");
    ensureHadith();
    var b = bookById(p.id);
    w.appendChild(topBar("بحث في " + (b ? b.name : ""), "بيدوّر في كل أبواب الكتاب", {
      onBack: function () { setScreen("hbook", { id: p.id }, false); }
    }));
    var form = h("div", "ilm-search");
    var input = h("input");
    input.type = "search";
    input.placeholder = "اكتب كلمة من الحديث…";
    input.setAttribute("inputmode", "search");
    var btn = h("button", "ilm-search-btn");
    btn.type = "button";
    btn.appendChild(ico("search", 18));
    form.appendChild(input); form.appendChild(btn);
    w.appendChild(form);
    var out = h("div", "ilm-hadiths");
    w.appendChild(out);
    var status = h("p", "ilm-note");
    w.appendChild(status);

    var cancelled = false;
    function run() {
      var q = normalizeAr(input.value);
      if (q.length < 3) { toast("اكتب ٣ حروف على الأقل"); return; }
      out.innerHTML = ""; out.appendChild(loadingBox("بيدوّر…"));
      var chapters = b.chapters.filter(function (c) { return c.n !== 0; });
      var found = 0, i = 0, done = 0;
      cancelled = false;
      function next() {
        if (cancelled) return;
        if (i >= chapters.length) {
          out.querySelectorAll(".ilm-loading").forEach(function (n) { n.remove(); });
          status.textContent = found ? "لقيت " + arNum(found) + " نتيجة" : "مفيش نتائج بكلمة «" + input.value + "»";
          return;
        }
        var batch = chapters.slice(i, i + 6); i += 6;
        Promise.all(batch.map(function (c) {
          return loadChapter(b, c.n).then(function (r) { return { c: c, r: r }; }).catch(function () { return null; });
        })).then(function (res) {
          var l = out.querySelector(".ilm-loading");
          if (l) l.remove();
          res.forEach(function (x) {
            if (!x) return;
            x.r.hadiths.forEach(function (it) {
              if (found >= 60) return;
              if (normalizeAr(it.text).indexOf(q) >= 0) {
                found++;
                var card = hadithCard(it, b, x.c);
                card.classList.add("ilm-hit");
                out.appendChild(card);
              }
            });
          });
          done += batch.length;
          status.textContent = "اتفحص " + arNum(done) + " من " + arNum(chapters.length) + " بابًا — النتائج: " + arNum(found);
          next();
        });
      }
      next();
    }
    btn.addEventListener("click", run);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });
    cleanup.push(function () { cancelled = true; });
    return w;
  };

  SCREENS.saved = function () {
    var w = h("div", "ilm-wrap");
    w.appendChild(topBar("المحفوظات", "الأحاديث اللي حفظتها", { onBack: function () { setScreen("home", {}, false); } }));
    ensureHadith();
    var favs = storeGet("ilm:favs", {});
    var keys = Object.keys(favs);
    if (!keys.length) {
      w.appendChild(emptyBox("لسه ما حفظتش حديثًا", "دوس «حفظ» على أي حديث وهتلاقيه هنا"));
      return w;
    }
    var list = h("div", "ilm-hadiths");
    keys.reverse().forEach(function (k) {
      var f = favs[k];
      var b = bookById(f.b);
      var card = h("article", "ilm-hadith");
      var head = h("div", "ilm-hadith-head");
      head.appendChild(h("span", "ilm-badge", "حديث " + arNum(f.n)));
      head.appendChild(h("span", "ilm-src", b ? b.name : ""));
      card.appendChild(head);
      card.appendChild(h("p", "ilm-hadith-text", f.t + "…"));
      if (f.c) card.appendChild(h("div", "ilm-chapname", f.c));
      var acts = h("div", "ilm-acts");
      acts.appendChild(actBtn("book", "افتح الباب", "", function () { setScreen("chapter", { id: f.b, n: 0 }); }));
      acts.appendChild(actBtn("close", "شيل", "", function () {
        var f2 = storeGet("ilm:favs", {}); delete f2[k]; storeSet("ilm:favs", f2); render();
      }));
      card.appendChild(acts);
      list.appendChild(card);
    });
    w.appendChild(list);
    return w;
  };

  /* --------------------------- المكتبة --------------------------- */

  function ensureLibrary() {
    if (data.library) return Promise.resolve(data.library);
    return fetchJSON(dataURL("library.json")).then(function (d) {
      data.library = d;
      var cats = d.categories.length, books = d.books.length;
      publishStats({ categories: cats, libraryBooks: books });
      return d;
    });
  }

  // أرقام الوحدة الحقيقية، عشان الشل يقدر يعرضها في البانر بدل أرقام قديمة
  function publishStats(extra) {
    try {
      var sys = window.MajlisSystems && window.MajlisSystems[ID];
      if (!sys) return;
      sys.stats = sys.stats || {};
      for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) sys.stats[k] = extra[k];
    } catch (e) {}
  }
  function ensureSurahs() {
    if (data.surahs) return Promise.resolve(data.surahs);
    return fetchJSON(dataURL("surahs.json")).then(function (d) { data.surahs = d; return d; });
  }

  SCREENS.library = function () {
    var w = h("div", "ilm-wrap");
    w.appendChild(topBar("المكتبة الإسلامية", "تفسير وسيرة وفقه وتزكية ولغة", { onBack: function () { setScreen("home", {}, false); } }));
    var grid = h("div", "ilm-grid");
    w.appendChild(grid);
    grid.appendChild(loadingBox("بيجهّز المكتبة…"));
    ensureLibrary().then(function (d) {
      grid.innerHTML = "";
      d.categories.forEach(function (c) {
        var count = c.id === "hadith" ? 11 : d.books.filter(function (b) { return b.cat === c.id; }).length;
        var card = h("button", "ilm-cat");
        card.type = "button";
        card.appendChild(h("strong", null, c.name));
        card.appendChild(h("small", null, count === 11 && c.id === "hadith" ? "أحد عشر كتابًا" : arNum(count) + " كتابًا"));
        card.addEventListener("click", function () {
          if (c.id === "hadith") setScreen("hadith");
          else setScreen("cat", { id: c.id });
        });
        grid.appendChild(card);
      });
    }).catch(function () {
      grid.innerHTML = "";
      grid.appendChild(emptyBox("مش قادر أجيب المكتبة", "جرّب تاني"));
    });
    return w;
  };

  SCREENS.cat = function (p) {
    var w = h("div", "ilm-wrap");
    ensureLibrary();
    var cat = null, d = data.library;
    if (d) d.categories.forEach(function (c) { if (c.id === p.id) cat = c; });
    w.appendChild(topBar(cat ? cat.name : "قسم", "اختر كتابًا", {
      onBack: function () { setScreen("library", {}, false); }
    }));
    var list = h("div", "ilm-books");
    w.appendChild(list);
    if (!d) return w;
    var books = d.books.filter(function (b) { return b.cat === p.id; });
    books.forEach(function (b) {
      var card = h("button", "ilm-bookrow");
      card.type = "button";
      var top = h("div", "ilm-bookrow-top");
      top.appendChild(h("strong", null, b.title));
      if (b.type === "tafsir") top.appendChild(h("span", "ilm-tag", "تفسير"));
      else if (b.bytes > 4000000) top.appendChild(h("span", "ilm-tag big", fmtBytes(b.bytes)));
      card.appendChild(top);
      card.appendChild(h("small", null, b.author + (b.publisher ? " — " + b.publisher : "")));
      if (b.note) card.appendChild(h("em", null, b.note));
      card.addEventListener("click", function () {
        if (b.type === "tafsir") setScreen("tafsirBook", { id: b.id });
        else setScreen("reader", { id: b.id });
      });
      list.appendChild(card);
    });
    if (!books.length) list.appendChild(emptyBox("القسم ده لسه فاضي"));
    return w;
  };

  function libBook(id) {
    var d = data.library;
    if (!d) return null;
    for (var i = 0; i < d.books.length; i++) if (d.books[i].id === id) return d.books[i];
    return null;
  }

  /* ---- قارئ الكتب (OpenITI mARkdown) ---- */

  var readerState = { pages: [], headings: [], book: null, page: 1, fontSize: 18, query: "" };

  function parseMarkdown(text) {
    var lines = String(text || "").split(/\r?\n/);
    var pages = [], headings = [], cur = { blocks: [] }, meta = {}, inMeta = false;
    function newPage() {
      var hasText = false;
      for (var k = 0; k < cur.blocks.length; k++) if (cur.blocks[k].t === "p") { hasText = true; break; }
      if (hasText) { pages.push(cur); cur = { blocks: [] }; }
    }
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (line.indexOf("#META#Header#End#") === 0) { inMeta = false; continue; }
      if (line.indexOf("#META#") === 0) {
        inMeta = true;
        var m = line.match(/#META#\s+([0-9A-Za-z.]+)\s+::\s*(.*)/);
        if (m) meta[m[1]] = m[2];
        continue;
      }
      if (inMeta) continue;
      if (!line.trim()) continue;
      if (/^#{2,}\s*OpenITI/.test(line)) continue;

      var segs = line.split(/(PageV\d+P\d+)/);
      for (var s = 0; s < segs.length; s++) {
        var seg = segs[s];
        if (!seg) continue;
        if (/^PageV\d+P\d+$/.test(seg)) { newPage(); continue; }
        if (!seg.trim()) continue;
        var hm = seg.match(/^(#{1,5})\s*(.*)$/);
        if (hm) {
          var lvl = hm[1].length;
          var raw = hm[2];
          var isHead = lvl >= 2 || /^\s*\|/.test(raw);
          var title = raw.replace(/^[|#\s]+/, "").replace(/\s+#+\s*$/, "").trim();
          if (!title) continue;
          if (isHead) {
            headings.push({ level: lvl, title: title, page: pages.length + 1 });
            cur.blocks.push({ t: "h", level: lvl, text: title });
          } else {
            cur.blocks.push({ t: "p", text: title });
          }
          continue;
        }
        var t = seg.replace(/^~~\s?/, "").replace(/@[A-Z]{1,3}@/g, "").trim();
        if (t) cur.blocks.push({ t: "p", text: t });
      }
    }
    if (cur.blocks.length) pages.push(cur);
    return { pages: pages, headings: headings, meta: meta };
  }

  function readerLoad(book) {
    return fetchText(book.url).then(function (txt) {
      var body = txt;
      if (txt.charAt(0) === "{") {
        try { var j = JSON.parse(txt); body = j.text || j.content || txt; } catch (e) {}
      }
      return parseMarkdown(body);
    });
  }

  SCREENS.reader = function (p) {
    var w = h("div", "ilm-wrap");
    ensureLibrary();
    var book = libBook(p.id);
    w.appendChild(topBar(book ? book.title : "كتاب", book ? book.author : "", {
      onBack: function () { setScreen("cat", { id: book ? book.cat : "aqidah" }, false); }
    }));
    var body = h("div", "ilm-reader");
    w.appendChild(body);

    var BIG = 4 * 1024 * 1024;
    var already = !!(mem["txt:" + book.url]);
    if (book.bytes && book.bytes > BIG && !already) {
      var warn = h("div", "ilm-empty");
      warn.appendChild(ico("page", 26));
      warn.appendChild(h("p", null, "الكتاب ده " + fmtBytes(book.bytes) + " — هيتحمّل مرة واحدة بس وبعدها يفضل على جهازك."));
      var goBtn = h("button", "ilm-btn gold", "حمّل الكتاب وافتحه");
      goBtn.type = "button";
      goBtn.addEventListener("click", function () { body.innerHTML = ""; body.appendChild(loadingBox("بيحمّل الكتاب…")); start(); });
      warn.appendChild(goBtn);
      body.appendChild(warn);
      return w;
    }
    body.appendChild(loadingBox("بيفتح الكتاب…"));
    start();

    function start() {
    readerLoad(book).then(function (parsed) {
      body.innerHTML = "";
      readerState = { pages: parsed.pages, headings: parsed.headings, book: book, page: p.page || 1, fontSize: storeGet("ilm:fs", 18), query: "" };

      var meta = parsed.meta || {};
      var card = h("div", "ilm-bookcard");
      card.appendChild(h("strong", null, meta["020.BookTITLE"] || book.title));
      card.appendChild(h("small", null, (meta["010.AuthorNAME"] || book.author || "").split("(المتوفى")[0]));
      var line2 = [];
      if (meta["040.EdEDITOR"] && meta["040.EdEDITOR"] !== "NODATA") line2.push("تحقيق: " + meta["040.EdEDITOR"]);
      if (meta["043.EdPUBLISHER"] && meta["043.EdPUBLISHER"] !== "NODATA") line2.push(meta["043.EdPUBLISHER"]);
      if (meta["045.EdYEAR"] && meta["045.EdYEAR"] !== "NODATA") line2.push(meta["045.EdYEAR"]);
      if (line2.length) card.appendChild(h("small", null, line2.join(" · ")));
      card.appendChild(h("small", "ilm-dim", "المصدر الرقمي: مشروع OpenITI — " + arNum(parsed.pages.length) + " صفحة"));
      body.appendChild(card);

      var bar = h("div", "ilm-toolbar");
      var idxBtn = toolBtn("menu", "الفهرس", function () { toggleIndex(); });
      var searchBtn = toolBtn("search", "بحث", function () { toggleSearch(); });
      var markBtn = toolBtn("bookmark", "علامة", function () { toggleMark(); });
      var fontBtn = toolBtn("text", "خط", function () { cycleFont(); });
      bar.appendChild(idxBtn); bar.appendChild(searchBtn); bar.appendChild(markBtn); bar.appendChild(fontBtn);
      body.appendChild(bar);

      var panel = h("div", "ilm-panel");
      panel.hidden = true;
      body.appendChild(panel);

      var pageBox = h("article", "ilm-page");
      body.appendChild(pageBox);

      var nav = h("div", "ilm-pagenav");
      var prev = h("button", "ilm-pgbtn"); prev.type = "button"; prev.appendChild(ico("back", 18)); prev.appendChild(h("span", null, "السابق"));
      var pos = h("div", "ilm-pgpos");
      var next = h("button", "ilm-pgbtn"); next.type = "button"; next.appendChild(h("span", null, "التالي")); next.appendChild(ico("chev", 18));
      nav.appendChild(prev); nav.appendChild(pos); nav.appendChild(next);
      body.appendChild(nav);

      function cycleFont() {
        var sizes = [17, 19, 21, 23];
        var i = sizes.indexOf(readerState.fontSize);
        readerState.fontSize = sizes[(i + 1) % sizes.length];
        storeSet("ilm:fs", readerState.fontSize);
        paint();
        toast("حجم الخط: " + arNum(readerState.fontSize));
      }

      function marks() { return storeGet("ilm:marks", {}); }
      function toggleMark() {
        var m = marks();
        var key = book.id + ":" + readerState.page;
        if (m[key]) { delete m[key]; toast("اتشالت العلامة"); }
        else { m[key] = { id: book.id, title: book.title, page: readerState.page, t: pageSnippet() }; toast("اتحطت علامة على الصفحة " + arNum(readerState.page)); }
        storeSet("ilm:marks", m);
        paint();
      }
      function pageSnippet() {
        var pg = readerState.pages[readerState.page - 1];
        if (!pg) return "";
        for (var i = 0; i < pg.blocks.length; i++) if (pg.blocks[i].t === "p") return pg.blocks[i].text.slice(0, 90);
        return "";
      }

      function toggleIndex() {
        if (!panel.hidden && panel.dataset.mode === "idx") { panel.hidden = true; return; }
        panel.hidden = false; panel.dataset.mode = "idx";
        panel.innerHTML = "";
        panel.appendChild(h("strong", "ilm-panel-t", "فهرس الكتاب"));
        var hs = readerState.headings;
        if (!hs.length) { panel.appendChild(h("small", null, "النسخة دي مفيهاش عناوين.")); return; }
        hs.slice(0, 400).forEach(function (x) {
          var b = h("button", "ilm-idx lvl" + Math.min(x.level, 4));
          b.type = "button";
          b.textContent = x.title + " · " + arNum(x.page);
          b.addEventListener("click", function () { go(x.page); panel.hidden = true; });
          panel.appendChild(b);
        });
      }

      function toggleSearch() {
        if (!panel.hidden && panel.dataset.mode === "search") { panel.hidden = true; return; }
        panel.hidden = false; panel.dataset.mode = "search";
        panel.innerHTML = "";
        panel.appendChild(h("strong", "ilm-panel-t", "بحث في الكتاب"));
        var inp = h("input", "ilm-input");
        inp.type = "search"; inp.placeholder = "كلمة أو جزء من جملة…"; inp.value = readerState.query || "";
        var go2 = h("button", "ilm-btn gold", "دوّر");
        go2.type = "button";
        panel.appendChild(inp); panel.appendChild(go2);
        var res = h("div", "ilm-results");
        panel.appendChild(res);
        function doSearch() {
          var q = normalizeAr(inp.value);
          readerState.query = inp.value;
          res.innerHTML = "";
          if (q.length < 3) { res.appendChild(h("small", null, "اكتب ٣ حروف على الأقل")); return; }
          var hits = 0;
          readerState.pages.forEach(function (pg, i) {
            if (hits >= 80) return;
            var txt = pg.blocks.map(function (b) { return b.text; }).join(" ");
            if (normalizeAr(txt).indexOf(q) >= 0) {
              hits++;
              var b2 = h("button", "ilm-hit-row");
              b2.type = "button";
              var idx = normalizeAr(txt).indexOf(q);
              b2.textContent = "ص " + arNum(i + 1) + " — …" + txt.slice(Math.max(0, idx - 40), idx + 60).trim() + "…";
              b2.addEventListener("click", function () { go(i + 1); panel.hidden = true; });
              res.appendChild(b2);
            }
          });
          if (!hits) res.appendChild(h("small", null, "مفيش نتائج"));
        }
        go2.addEventListener("click", doSearch);
        inp.addEventListener("keydown", function (e) { if (e.key === "Enter") doSearch(); });
      }

      function go(n) {
        n = Math.max(1, Math.min(readerState.pages.length, n));
        readerState.page = n;
        paint();
        var top = pageBox.getBoundingClientRect().top + window.scrollY - 70;
        window.scrollTo({ top: top, behavior: "smooth" });
      }

      function paint() {
        var pg = readerState.pages[readerState.page - 1];
        pageBox.innerHTML = "";
        pageBox.style.fontSize = readerState.fontSize + "px";
        if (!pg) { pageBox.appendChild(h("p", null, "الصفحة دي مش موجودة")); return; }
        var buf = [];
        function flush() {
          if (!buf.length) return;
          var pr = h("p", "ilm-pp");
          pr.textContent = buf.join(" ");
          pageBox.appendChild(pr);
          buf = [];
        }
        pg.blocks.forEach(function (b) {
          if (b.t === "h") {
            flush();
            var hd = h("h" + Math.min(4, Math.max(2, b.level)), "ilm-ph");
            hd.textContent = b.text;
            pageBox.appendChild(hd);
          } else {
            buf.push(b.text);
          }
        });
        flush();
        pos.textContent = arNum(readerState.page) + " / " + arNum(readerState.pages.length);
        prev.disabled = readerState.page <= 1;
        next.disabled = readerState.page >= readerState.pages.length;
        var m = marks();
        markBtn.classList.toggle("on", !!m[book.id + ":" + readerState.page]);
        storeSet("ilm:resume", { kind: "text", id: book.id, page: readerState.page, title: book.title });
      }

      prev.addEventListener("click", function () { go(readerState.page - 1); });
      next.addEventListener("click", function () { go(readerState.page + 1); });

      go(readerState.page || 1);
    }).catch(function () {
      body.innerHTML = "";
      var e = emptyBox("الكتاب مش راضي يفتح", "يمكن النت قطع — جرّب تاني");
      var btn = h("button", "ilm-btn gold", "جرّب تاني");
      btn.type = "button";
      btn.addEventListener("click", function () { setScreen("reader", { id: p.id }, false); });
      e.appendChild(btn);
      body.appendChild(e);
    });
    }
    return w;
  };

  function toolBtn(iconName, label, fn) {
    var b = h("button", "ilm-tool");
    b.type = "button";
    b.appendChild(ico(iconName, 18));
    b.appendChild(h("span", null, label));
    b.addEventListener("click", fn);
    return b;
  }

  /* ---- قارئ التفسير ---- */

  SCREENS.tafsirBook = function (p) {
    var w = h("div", "ilm-wrap");
    ensureLibrary(); ensureSurahs();
    var book = libBook(p.id);
    w.appendChild(topBar(book ? book.title : "تفسير", book ? book.author : "", {
      onBack: function () { setScreen("cat", { id: "tafsir" }, false); }
    }));
    var list = h("div", "ilm-chapters");
    w.appendChild(list);
    if (book && book.note) w.appendChild(h("p", "ilm-note", book.note));
    if (!data.surahs) {
      list.appendChild(loadingBox("بيجهّز السور…"));
      ensureSurahs().then(function () { setScreen("tafsirBook", { id: p.id }, false); });
      return w;
    }
    list.innerHTML = "";
    data.surahs.surahs.forEach(function (s) {
      var row = h("button", "ilm-row");
      row.type = "button";
      row.appendChild(h("span", "ilm-rownum", arNum(s.n)));
      var tx = h("span", "ilm-rowtx");
      tx.appendChild(h("strong", null, "سورة " + s.name));
      tx.appendChild(h("small", null, arNum(s.ayahs) + " آية · " + s.type));
      row.appendChild(tx);
      row.appendChild(ico("chev", 18));
      row.addEventListener("click", function () { setScreen("tafsirSurah", { id: p.id, n: s.n }); });
      list.appendChild(row);
    });
    return w;
  };

  SCREENS.tafsirSurah = function (p) {
    var w = h("div", "ilm-wrap");
    ensureLibrary(); ensureSurahs();
    var book = libBook(p.id);
    var surah = null;
    if (data.surahs) data.surahs.surahs.forEach(function (s) { if (s.n === p.n) surah = s; });
    w.appendChild(topBar(surah ? "سورة " + surah.name : "سورة", book ? book.title : "", {
      onBack: function () { setScreen("tafsirBook", { id: p.id }, false); }
    }));
    var body = h("div", "ilm-hadiths");
    w.appendChild(body);
    body.appendChild(loadingBox("بيجيب التفسير…"));
    if (!book) return w;
    fetchJSON(CDN_TAFSIR + book.slug + "/" + p.n + ".json").then(function (arr) {
      body.innerHTML = "";
      if (!arr || !arr.length) {
        body.appendChild(emptyBox("مفيش نص في السورة دي عند " + book.author, "الكتاب بيذكر الآيات اللي ليها كلام فقط"));
        return;
      }
      arr.forEach(function (a) {
        var card = h("article", "ilm-tafsir");
        var head = h("div", "ilm-hadith-head");
        head.appendChild(h("span", "ilm-badge", "آية " + arNum(a.ayah)));
        head.appendChild(h("span", "ilm-src", book.title));
        card.appendChild(head);
        var t = h("div", "ilm-tafsir-text");
        t.textContent = a.text;
        card.appendChild(t);
        var acts = h("div", "ilm-acts");
        var key = p.id + ":" + p.n + ":" + a.ayah;
        var marks = storeGet("ilm:marks", {});
        acts.appendChild(actBtn("bookmark", marks[key] ? "محفوظ" : "علامة", marks[key] ? "on" : "", function () {
          var m = storeGet("ilm:marks", {});
          if (m[key]) { delete m[key]; toast("اتشالت"); }
          else { m[key] = { id: p.id, title: book.title, surah: p.n, ayah: a.ayah, t: a.text.slice(0, 90) }; toast("اتحفظت علامة"); }
          storeSet("ilm:marks", m);
          render();
        }));
        acts.appendChild(actBtn("share", "مشاركة", "", function () {
          shareText(a.text + "\n\n— " + book.title + "، سورة " + (surah ? surah.name : p.n) + "، آية " + a.ayah);
        }));
        card.appendChild(acts);
        body.appendChild(card);
      });
      storeSet("ilm:resume", { kind: "tafsir", id: p.id, surah: p.n, title: book.title + " — سورة " + (surah ? surah.name : p.n) });
    }).catch(function () {
      body.innerHTML = "";
      body.appendChild(emptyBox("مش قادر أجيب التفسير", "جرّب تاني"));
    });
    return w;
  };

  /* ---- أحاديث مشروحة (hadeethenc) ---- */

  var sharhCats = null;

  SCREENS.sharh = function () {
    var w = h("div", "ilm-wrap");
    w.appendChild(topBar("أحاديث مشروحة", "النص والدرجة والتخريج والشرح", { onBack: function () { setScreen("home", {}, false); } }));
    var list = h("div", "ilm-chapters");
    w.appendChild(list);
    list.appendChild(loadingBox("بيجيب الأقسام…"));
    var p = sharhCats ? Promise.resolve(sharhCats) : fetchJSON(HADEETHENC + "categories/list/?language=ar").then(function (c) {
      sharhCats = c.filter(function (x) { return (x.hadeeths_count || 0) >= 40; }).sort(function (a, b) { return (b.hadeeths_count || 0) - (a.hadeeths_count || 0); });
      return sharhCats;
    });
    p.then(function (cats) {
      list.innerHTML = "";
      cats.forEach(function (c) {
        var row = h("button", "ilm-row");
        row.type = "button";
        var tx = h("span", "ilm-rowtx");
        tx.appendChild(h("strong", null, c.title));
        tx.appendChild(h("small", null, arNum(c.hadeeths_count) + " حديثًا"));
        row.appendChild(tx);
        row.appendChild(ico("chev", 18));
        row.addEventListener("click", function () { setScreen("sharhCat", { id: c.id, title: c.title }); });
        list.appendChild(row);
      });
    }).catch(function () {
      list.innerHTML = "";
      list.appendChild(emptyBox("مش قادر أجيب الأقسام", "جرّب تاني"));
    });
    return w;
  };

  SCREENS.sharhCat = function (p) {
    var w = h("div", "ilm-wrap");
    w.appendChild(topBar(p.title || "قسم", "أحاديث مشروحة", { onBack: function () { setScreen("sharh", {}, false); } }));
    var body = h("div", "ilm-hadiths");
    w.appendChild(body);
    body.appendChild(loadingBox());
    var page = 1, last = 1;
    function load() {
      fetchJSON(HADEETHENC + "hadeeths/list/?language=ar&category_id=" + p.id + "&page=" + page + "&per_page=20")
        .then(function (j) {
          body.querySelectorAll(".ilm-loading, .ilm-more").forEach(function (n) { n.remove(); });
          last = j.meta ? parseInt(j.meta.last_page, 10) : 1;
          (j.data || []).forEach(function (x) {
            var card = h("button", "ilm-sharhcard");
            card.type = "button";
            card.appendChild(h("strong", null, x.title));
            card.appendChild(h("small", null, "افتح الشرح والدرجة"));
            card.addEventListener("click", function () { setScreen("sharhOne", { id: x.id }); });
            body.appendChild(card);
          });
          if (page < last) {
            var m = h("button", "ilm-more", "اعرض المزيد");
            m.type = "button";
            m.addEventListener("click", function () { page++; m.textContent = "بيحمّل…"; load(); });
            body.appendChild(m);
          }
        }).catch(function () {
          body.querySelectorAll(".ilm-loading").forEach(function (n) { n.remove(); });
          body.appendChild(emptyBox("مش قادر أجيب الأحاديث"));
        });
    }
    load();
    return w;
  };

  SCREENS.sharhOne = function (p) {
    var w = h("div", "ilm-wrap");
    w.appendChild(topBar("شرح الحديث", "", { onBack: function () { back(); } }));
    var body = h("div", "ilm-hadiths");
    w.appendChild(body);
    body.appendChild(loadingBox());
    fetchJSON(HADEETHENC + "hadeeths/one/?language=ar&id=" + p.id).then(function (x) {
      body.innerHTML = "";
      var card = h("article", "ilm-hadith");
      var head = h("div", "ilm-hadith-head");
      if (x.grade) head.appendChild(h("span", "ilm-badge gold", x.grade));
      if (x.attribution) head.appendChild(h("span", "ilm-src", x.attribution));
      card.appendChild(head);
      card.appendChild(h("p", "ilm-hadith-text", x.hadeeth || x.title || ""));
      if (x.explanation) {
        card.appendChild(h("div", "ilm-subhead", "الشرح"));
        card.appendChild(h("p", "ilm-hadith-text", x.explanation));
      }
      if (x.hints && x.hints.length) {
        card.appendChild(h("div", "ilm-subhead", "من الفوائد"));
        x.hints.forEach(function (hh) {
          card.appendChild(h("p", "ilm-hint", "• " + (hh.hint || hh)));
        });
      }
      var acts = h("div", "ilm-acts");
      acts.appendChild(actBtn("share", "مشاركة", "", function () {
        shareText((x.hadeeth || "") + "\n\n" + (x.explanation || "") + "\n\n— الموسوعة الحديثية (hadeethenc.com)");
      }));
      acts.appendChild(actBtn("copy", "نسخ", "", function () {
        copyText(x.hadeeth || "").then(function () { toast("اتنسخ"); });
      }));
      card.appendChild(acts);
      body.appendChild(card);
      var src = h("p", "ilm-note", "المصدر: الموسوعة الحديثية hadeethenc.com — الدرجة والتخريج والشرح منقولين زي ما هم.");
      body.appendChild(src);
    }).catch(function () {
      body.innerHTML = "";
      body.appendChild(emptyBox("مش قادر أجيب الحديث"));
    });
    return w;
  };

  /* ------------------------------ التركيب ------------------------------ */

  function mount(container, context) {
    root = container;
    ctx = context || {};
    root.classList.add("ilm-root");
    if (isLegacy()) root.classList.add("legacy");
    view = { name: "home", stack: [] };
    mem = {};
    render();
  }

  // الأجهزة القديمة: مفيش grid أو الشل قال إنه legacy
  function isLegacy() {
    try {
      if (window.MajlisLegacy === true) return true;
      if (document.documentElement.classList.contains("legacy")) return true;
      if (location.search.indexOf("legacy=1") >= 0) return true;
      if (!window.CSS || !CSS.supports) return true;
      if (!CSS.supports("display", "grid")) return true;
      if (!CSS.supports("display", "flex")) return true;
      return false;
    } catch (e) { return true; }
  }

  function unmount() {
    cleanup.forEach(function (fn) { try { fn(); } catch (e) {} });
    cleanup = [];
    if (root) root.innerHTML = "";
    root = null;
    ctx = null;
  }

  window.MajlisSystems = window.MajlisSystems || {};
  window.MajlisSystems[ID] = {
    id: ID,
    title: "عالم العلم",
    icon: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 5.5V20.5"/><path d="M8 7.5h7"/><path d="M8 11h7"/><path d="M18 13.5l1.2 2.6 2.8.4-2 2 .5 2.8-2.5-1.4-2.5 1.4.5-2.8-2-2 2.8-.4z"/></svg>',
    mount: mount,
    unmount: unmount
  };
})();
