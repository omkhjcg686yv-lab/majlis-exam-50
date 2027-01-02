/* مجلس القراء — وحدة «المجالس»
   مجتمع المنصة: حساب باسم وصورة (توكن محفوظ على الجهاز)، مجالس، منشورات،
   تعليقات، إعجاب، وبلاغ. السيرفر هو بوت مجلس القراء نفسه: /api/community
   القراءة مفتوحة للكل، والكتابة تحتاج حساب. */
(function () {
  'use strict';
  window.MajlisSystems = window.MajlisSystems || {};

  var HOST = 'https://majlis-al-qurra-production.up.railway.app';
  var API = HOST + '/api/community';

  /* ===== إضافات الغرفة: ردود، تفاعلات، حضور =====
     مبنيّة حرفيًا على عقد الـAPI المتفق عليه (راجع backlog.md).
     كل ميزة لوحدها: 404 على مسارها = مش منشورة → نقفلها ونكمل عادي. */
  var EX = {
    replies: {}, reactions: {}, mine: {}, presence: 0, names: [],
    off: { replies: false, reactions: false, presence: false },
    rSince: '', kSince: '', pingTimer: null, busy: false, cool: 0
  };
  var EX_EMOJI = { heart: '\u2665', dua: '\u062F\u0639\u0627\u0621', star: '\u2605' };

  function exCall(kind, path, body, cb) {
    if (kind && EX.off[kind]) { if (cb) cb(null); return; }
    if (EX.cool && Date.now() < EX.cool) { if (cb) cb(null); return; }
    var opt = { method: body ? 'POST' : 'GET', headers: {}, cache: 'no-store' };
    if (body) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    if (token) opt.headers['Authorization'] = 'Bearer ' + token;
    fetch(HOST + '/api/community' + path, opt).then(function (r) {
      if (r.status === 429) { EX.cool = Date.now() + 20000; return null; }
      /* الحذف: ٤٠٤ معناها «الرسالة مش موجودة» مش «الراوت مش موجود» - فمش بنقفل الزرار */
      if (r.status === 404 && kind === 'msgdel') {
        return r.json().catch(function () { return null; }).then(function (j) {
          if (j && j.error === 'not_found') return { ok: true, already: true };
          if (kind) EX.off[kind] = true;
          return null;
        });
      }
      if (r.status === 404 || r.status === 405 || r.status === 501) { if (kind) EX.off[kind] = true; return null; }
      return r.json().catch(function () { return null; });
    }).then(function (j) { if (cb) cb(j && j.ok ? j : null); }).catch(function () { if (cb) cb(null); });
  }

  function exMeId() { return me && me.id != null ? String(me.id) : ''; }

  function exReset() {
    EX.replies = {}; EX.reactions = {}; EX.mine = {}; EX.presence = 0;
    EX.rSince = ''; EX.kSince = ''; EX.cool = 0;
    if (EX.pingTimer) { clearInterval(EX.pingTimer); EX.pingTimer = null; }
  }

  function exChip() {
    var chip = document.getElementById('mjOnline');
    if (!chip) return;
    if (EX.presence > 1) chip.textContent = ar(EX.presence) + ' فاتحين دلوقتي';
    else if (EX.presence === 1) chip.textContent = token ? 'إنت لوحدك دلوقتي' : 'فاتح واحد دلوقتي';
    else chip.textContent = '';
  }

  /* نبضة حضور: نافذة السيرفر ٧٠ ثانية، والحد ٦ نبضات/دقيقة — فبنبعت كل ٣٠ ثانية */
  function exPing() {
    if (!token || !room) return;
    exCall('presence', '/presence', { room: room.id }, function () {});
    if (!EX.pingTimer) {
      EX.pingTimer = setInterval(function () {
        if (screen !== 'room' || document.hidden || !room) return;
        exCall('presence', '/presence', { room: room.id }, function () {});
        exSync(false);
      }, 30000);
    }
  }

  /* مزامنة بالـcursor: بنبعت since اللي معانا وناخد الجديد */
  function exSync(rerender) {
    if (!room) return;
    if (EX.busy) return;
    EX.busy = true;
    var rid = room.id, changed = false;
    /* السيرفر بيرجّع ١٠٠ بالكتير وبصمت — فمبنطلبش أكتر. ولما يدعم tail=1 بنستخدمه تلقائيًا. */
    var rq = '/rooms/' + rid + '/replies?limit=100'
      + (EX.rSince ? '&since=' + encodeURIComponent(EX.rSince) : '&tail=1');
    exCall('replies', rq, null, function (j) {
      if (j) {
        if (typeof j.has_older !== 'undefined') EX.hasOlder = !!j.has_older;
        if (j.replies && j.replies.length) {
          var oldest = EX.rOldest;
          j.replies.forEach(function (r) { if (!oldest || Number(r.id) < Number(oldest)) oldest = r.id; });
          EX.rOldest = oldest;
        }
        if (j.cursor) EX.rSince = j.cursor;
        var map = {};
        Object.keys(EX.replies || {}).forEach(function (k) {
          map[k] = (EX.replies[k] || []).slice();
        });
        (j.replies || []).forEach(function (r) {
          var k = String(r.message_id || '');
          if (!k) return;
          var arr = map[k] = map[k] || [];
          var hit = false;
          for (var qi = 0; qi < arr.length; qi++) {
            if (String(arr[qi].id) === String(r.id)) { arr[qi] = r; hit = true; break; }
          }
          if (!hit) arr.push(r);
        });
        if (JSON.stringify(map) !== JSON.stringify(EX.replies)) { EX.replies = map; changed = true; }
      }
      var kq = '/rooms/' + rid + '/reactions?limit=100' + (EX.kSince ? '&since=' + encodeURIComponent(EX.kSince) : '');
      exCall('reactions', kq, null, function (k) {
        if (k && k.reactions) {
          var rm = {};
          Object.keys(EX.reactions).forEach(function (mid) {
            rm[mid] = {};
            Object.keys(EX.reactions[mid]).forEach(function (e) { rm[mid][e] = EX.reactions[mid][e]; });
          });
          (k.reactions || []).forEach(function (x) {
            var mid = String(x.message_id || '');
            if (!mid) return;
            rm[mid] = rm[mid] || {};
            rm[mid][x.emoji] = x.count || 0;
          });
          if (k.cursor) EX.kSince = k.cursor;
          if (JSON.stringify(rm) !== JSON.stringify(EX.reactions)) { EX.reactions = rm; changed = true; }
        }
        exCall('presence', '/presence?room=' + rid, null, function (p) {
          EX.busy = false;
          if (p && typeof p.count === 'number') {
            if (p.count !== EX.presence) { EX.presence = p.count; changed = true; }
            var nm = (p.users || []).map(function (u) { return u.name || ''; }).filter(Boolean);
            if (nm.join('|') !== (EX.names || []).join('|')) { EX.names = nm; changed = true; }
            try {
              var nEl = document.getElementById('mjOnlineNames');
              if (nEl) nEl.textContent = (EX.names || []).join('، ');
              var cEl = document.getElementById('mjOnline');
              if (cEl) cEl.textContent = EX.presence > 0 ? ar(EX.presence) + ' فاتحين دلوقتي' : '';
            } catch (e2) {}
            exChip();
          }
          if (changed && rerender !== false && screen === 'room') renderRoomMessages();
        });
      });
    });
  }

  /* التفاعل: واحد لكل مستخدم لكل رسالة — نفس الإيموجي = إزالة، غيره = استبدال */
  /* تفاعلاتي محفوظة على الجهاز: السيرفر مش بيرجّع mine في القراءة، فده مصدرنا الوحيد بعد الريفريش */
  function reactStoreKey() { return 'reacts:' + ((room && room.id) || 'general'); }
  function reactLoad() {
    try { EX.mine = storeGet(reactStoreKey(), {}) || {}; } catch (e) { EX.mine = {}; }
  }
  function reactSave() {
    try { storeSet(reactStoreKey(), EX.mine || {}); } catch (e) {}
  }

  /* ── مسودات محفوظة على الجهاز + طابور إرسال ─────────────────────────
     الرد بيتحفظ وهو مكتوب، ولو الإرسال فشل بيفضل في طابور وبيتبعت لوحده
     بنفس client_id (السيرفر بيرجّع نفس الرد بدل ما يعمل واحد جديد). */
  function draftSet(k, v) { try { storeSet('draft:' + k, v || ''); } catch (e) {} }
  function draftGet(k) { try { return storeGet('draft:' + k, '') || ''; } catch (e) { return ''; } }
  function outqLoad() { try { var q = storeGet('outq', []); return (q && q.length ? q : []); } catch (e) { return []; } }
  function outqSave(q) { try { storeSet('outq', (q || []).slice(0, 8)); } catch (e) {} }
  function outqAdd(it) {
    var q = outqLoad();
    for (var i = 0; i < q.length; i++) { if (q[i].cid === it.cid) return; }
    q.push(it); outqSave(q);
  }
  function outqDel(cid) { outqSave(outqLoad().filter(function (x) { return x.cid !== cid; })); }
  var outqTimer = null;
  function outqRun() {
    var q = outqLoad();
    if (!q.length) { if (outqTimer) { clearInterval(outqTimer); outqTimer = null; } return; }
    if (!token) return;
    EX.outBusy = EX.outBusy || {};
    q.forEach(function (it) {
      if (!it || it.k !== 'reply' || !it.msg) return;
      if (EX.outBusy[it.cid]) return;          /* مش بنبعت نفس العنصر مرتين وهو في الطريق */
      EX.outBusy[it.cid] = true;
      fetch(HOST + '/api/community/messages/' + it.msg + '/reply', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ text: it.text, room: it.room, client_id: it.cid })
      }).then(function (r) {
        EX.outBusy[it.cid] = false;
        if (r.status === 200 || r.status === 201) {
          outqDel(it.cid);
          draftSet('reply:' + it.room + ':' + it.msg, '');
          if (screen === 'room' && room && String(room.id) === String(it.room)) { EX.rSince = ''; exSync(true); }
          toast('الرد اللي كان مستني النت اتبعت');
        }
      }).catch(function () { EX.outBusy[it.cid] = false; });
    });
  }
  function outqKick() {
    if (!outqLoad().length) return;
    outqRun();
    if (!outqTimer) outqTimer = setInterval(function () { outqRun(); }, 20000);
  }

  /* ── الردود الجديدة اللي لسه محدش شافها ─────────────────────────── */
  function seenGet(rid) { try { return Number(storeGet('seen:' + rid, 0)) || 0; } catch (e) { return 0; } }
  function seenSet(rid, v) { try { storeSet('seen:' + rid, Number(v) || 0); } catch (e) {} }
  function exNewInfo() {
    var rid = (room && room.id) || 'general';
    var seen = seenGet(rid);
    var count = 0, maxId = 0, firstRid = '', onMe = false;
    var mineId = exMeId();
    var mineMsg = {};
    (msgs || []).forEach(function (m) { if (m && (m.mine || (mineId && m.author && String(m.author.id) === mineId))) mineMsg[String(m.id)] = 1; });
    Object.keys(EX.replies || {}).forEach(function (mid) {
      (EX.replies[mid] || []).forEach(function (r) {
        if (!r || Number(r.id) <= seen) return;
        if (mineId && r.author && String(r.author.id) === mineId) return;
        count++;
        if (Number(r.id) > maxId) maxId = Number(r.id);
        if (!firstRid || Number(r.id) < Number(firstRid)) firstRid = String(r.id);
        if (mineMsg[mid]) onMe = true;
      });
    });
    return { count: count, maxId: maxId, firstRid: firstRid, onMe: onMe };
  }

  function exReact(id, emo) {
    if (!token) { toast('اعمل حساب عشان تتفاعل'); open('join'); return; }
    /* التفاعل تبديل ومالوش idempotency: دوسة مكررة بسرعة = بيتشال. بنقفل الطلب لحد ما يرد. */
    EX.reactBusy = EX.reactBusy || {};
    var key = String(id) + ':' + emo;
    if (EX.reactBusy[key]) return;
    EX.reactBusy[key] = true;
    exCall('reactions', '/messages/' + id + '/react', { emoji: emo }, function (j) {
      EX.reactBusy[key] = false;
      if (!j) { toast('التفاعل مش راضي يتبعت'); return; }
      var mid = String(id);
      if (Array.isArray(j.mine)) {
        EX.mine[mid] = j.mine.slice();
      } else {
        // السيرفر الحي بيرجّع {ok, room, reactions, changed, cursor} من غير mine/counts
        EX.mine[mid] = (EX.mine[mid] || []).indexOf(emo) === -1 ? [emo] : [];
      }
      if (j.counts) {
        EX.reactions[mid] = EX.reactions[mid] || {};
        ['heart', 'dua', 'star'].forEach(function (e) {
          if (typeof j.counts[e] === 'number') EX.reactions[mid][e] = j.counts[e];
        });
      }
      reactSave();
      EX.kSince = '';
      if (screen === 'room') renderRoomMessages();
      exSync(false);
    });
  }

  function exDelReply(id) {
    if (!token) { open('join'); return; }
    exCall('replies', '/replies/' + id + '/delete', {}, function (j) {
      if (!j) { toast('مش قادر أحذف الرد'); return; }
      EX.rSince = '';
      EX.replies = {};
      exSync(true);
    });
  }

  /* سحب لورا: الردود الأقدم من أقدم رد عندنا */
  function exLoadOlder(btn) {
    if (!room) return;
    var before = EX.rOldest;
    if (!before) return;
    if (btn) { btn.disabled = true; btn.textContent = 'بنجيب…'; }
    exCall('replies', '/rooms/' + room.id + '/replies?limit=100&before=' + encodeURIComponent(before), null, function (j) {
      if (btn) { btn.disabled = false; btn.textContent = 'شوف ردود أقدم'; }
      if (!j) { toast('مش قادر أجيب الأقدم دلوقتي'); return; }
      var map = {};
      Object.keys(EX.replies || {}).forEach(function (k) { map[k] = (EX.replies[k] || []).slice(); });
      (j.replies || []).forEach(function (r) {
        var k = String(r.message_id || '');
        if (!k) return;
        var arr = map[k] = map[k] || [];
        var hit = false;
        for (var i = 0; i < arr.length; i++) { if (String(arr[i].id) === String(r.id)) { hit = true; break; } }
        if (!hit) arr.unshift(r);
      });
      EX.replies = map;
      if (j.replies && j.replies.length) EX.rOldest = j.replies[0].id;
      EX.hasOlder = !!j.has_older;
      if (screen === 'room') renderRoomMessages();
    });
  }

  function exReplyForm(m, host) {
    if (!token) { toast('اعمل حساب عشان تردّ'); open('join'); return; }
    if (host.querySelector('.mj-reply-form')) return;
    var f = el('div', 'mj-reply-form');
    var inp = document.createElement('input');
    inp.type = 'text';
    inp.maxLength = 300;              // السيرفر بيقص عند ٣٠٠ بصمت — فبنمنع الزيادة من الأول
    inp.className = 'mj-input mj-reply-input';
    inp.placeholder = 'رد على ' + ((m.author && m.author.name) || 'الرسالة') + '\u2026';
    var dKey = 'reply:' + (room ? room.id : 'general') + ':' + m.id;
    var saved = draftGet(dKey);
    if (saved) inp.value = saved;
    var counter = el('small', 'mj-char-count', '');
    var paintCount = function () {
      var n = String(inp.value || '').length;
      counter.textContent = n >= 240 ? ar(n) + ' / ٣٠٠' : '';
      counter.classList.toggle('is-near', n >= 280);
    };
    inp.oninput = function () { paintCount(); noteActivity(); draftSet(dKey, inp.value); };
    var ok = el('button', 'mj-btn mj-btn-sm', 'ابعت');
    ok.type = 'button';
    ok.onclick = function () {
      var t = String(inp.value || '').trim();
      if (!t) return;
      ok.disabled = true; ok.textContent = 'بيبعت\u2026';
      var cid = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      draftSet(dKey, t);
      exCall('replies', '/messages/' + m.id + '/reply', { room: room.id, text: t, client_id: cid }, function (j) {
        ok.disabled = false; ok.textContent = 'ابعت';
        if (!j) {
          /* النص مبيضيعش: بنحفظه وبنحطه في طابور، والسيرفر بيمنع التكرار بالـclient_id */
          outqAdd({ k: 'reply', room: (room ? room.id : 'general'), msg: m.id, text: t, cid: cid, t: Date.now() });
          outqKick();
          toast('مش قادر أبعت دلوقتي \u2014 النص محفوظ وهيتابع لوحده');
          return;
        }
        outqDel(cid);
        draftSet(dKey, '');
        if (f.parentNode) f.parentNode.removeChild(f);
        toast('الرد اتبعت');
        try { if (j.reply && j.reply.id) seenSet(room.id, j.reply.id); } catch (e1) {}
        EX.rSince = '';
        EX.replies = {};
        exSync(true);
      });
    };
    var cancel = el('button', 'mj-btn-ghost mj-btn-sm', 'إلغاء');
    cancel.type = 'button';
    cancel.onclick = function () { if (f.parentNode) f.parentNode.removeChild(f); };
    f.appendChild(inp); f.appendChild(counter); f.appendChild(ok); f.appendChild(cancel);
    paintCount();
    host.appendChild(f);
    try { inp.focus(); } catch (e) {}
  }

  function exNode(m) {
    if (EX.off.replies && EX.off.reactions) return null;
    var wrap = el('div', 'mj-extra');
    var mid = String(m.id);
    var mineList = EX.mine[mid] || [];
    if (!EX.off.reactions) {
      ['heart', 'dua', 'star'].forEach(function (emo) {
        var n = (EX.reactions[mid] && EX.reactions[mid][emo]) || 0;
        var on = mineList.indexOf(emo) !== -1;
        var b = el('button', 'mj-react' + (on ? ' on' : ''), EX_EMOJI[emo] + (n ? ' ' + ar(n) : ''));
        b.type = 'button';
        b.onclick = function () { exReact(mid, emo); };
        wrap.appendChild(b);
      });
    }
    if (!EX.off.replies) {
      var rb = el('button', 'mj-reply-btn', '\u0631\u062F\u0651');
      rb.type = 'button';
      rb.onclick = function () { exReplyForm(m, wrap); };
      wrap.appendChild(rb);
      (EX.replies[mid] || []).forEach(function (r) {
        var line = el('div', 'mj-reply');
        try { line.setAttribute('data-rid', String(r.id)); } catch (e0) {}
        line.appendChild(el('strong', '', ((r.author && r.author.name) || 'عضو') + ': '));
        line.appendChild(el('span', '', String(r.text || '')));
        var myId = exMeId();
        var mineReply = !!r.mine || !!(myId && r.author && String(r.author.id) === String(myId));
        if (mineReply) {
          var del = el('button', 'mj-reply-del', '\u062D\u0630\u0641');
          del.type = 'button';
          del.onclick = function () { exDelReply(r.id); };
          line.appendChild(del);
        }
        wrap.appendChild(line);
      });
    }
    return wrap;
  }

  var root = null, ctx = null, body = null, titleEl = null, backBtn = null, refreshBtn = null;
  var token = '', me = null;
  var screen = 'boards';
  var khatma = null, khatmaErr = null, khatmaLoading = false, cert = null, certMonths = null;
  var khClosedInfo = null;   /* جزء من شهر سابق لسه مخلصش — بنفضل نقوله طول الجلسة */
  var recCode = '', recNote = '', recBack = 'boards';
  var boards = null, boardsErr = null, boardsLoading = false;
  var board = null, posts = [], postsLoaded = false, postsErr = null, postsLoading = false;
  var hasMore = false, nextBefore = 0;
  var post = null, comments = [], postErr = null, postLoading = false;
  var joinBusy = false, pendingAvatar = null, returnScreen = 'boards';
  var draft = { post: '', comment: '', name: '' };
  var pendingPostImage = '';
  var postsWrap = null, cardWrap = null, commentsWrap = null;
  var commentCountEl = null, commentInput = null;

  /* الغرفة: رسايل بتتسحب بالـpolling، ومؤشر (آخر id) يمنع التكرار */
  /* السحب بيبدأ كل ٤ ثواني، ولو الغرفة هادية بيباعد: ١٥ ثانية بعد ١٠ دقايق
     من غير تفاعل، و٣٠ ثانية بعد ٢٠ دقيقة — عشان البطارية والبيانات على
     الأجهزة القديمة. أي كتابة أو بعت أو رجوع للصفحة بيرجّعه ٤ ثواني فورًا. */
  var POLL_STEPS = [4000, 15000, 30000];
  var IDLE_MS = 600000;
  var TIMEOUT_MS = 12000;   /* بعد كده نعتبر الطلب فشل بدل ما الشاشة تفضل «بيحمّل» */
  var rooms = null, roomsErr = null;
  var room = null, msgs = [], msgCursor = 0, msgErr = null, msgLoading = false;
  var pollTimer = null, seenMsg = {};
  var pollStep = 0, lastActivity = 0, msgBusy = false;
  var chatWrap = null, chatInput = null, chatHintEl = null;

  // ── أدوات ──────────────────────────────────────────────────────────

  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }

  /* الردود بترجّع مسار نسبي زي /api/community/users/1/avatar — نكمّله بأصل السيرفر */
  function asset(path) {
    if (!path) return '';
    return path.charAt(0) === '/' ? HOST + path : path;
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }

  function storeGet(key, fallback) {
    try {
      if (ctx && ctx.store) return ctx.store.get(key, fallback);
      var raw = localStorage.getItem('majlis:majlis:' + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }

  function storeSet(key, value) {
    try {
      if (ctx && ctx.store) { ctx.store.set(key, value); return; }
      localStorage.setItem('majlis:majlis:' + key, JSON.stringify(value));
    } catch (e) { /* التخزين ممتلئ أو ممنوع — نتجاهل ونكمل */ }
  }

  function toast(msg) {
    if (ctx && ctx.toast) { ctx.toast(msg); return; }
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.hidden = false;
    setTimeout(function () { t.hidden = true; }, 2600);
  }

  /* الملف الشخصي القديم للمنصة (اسم وصورة) لو موجود، عشان المستخدم ميبدأش من الصفر */
  function globalProfile() {
    try {
      var raw = localStorage.getItem('majlis:profile');
      var obj = raw ? JSON.parse(raw) : null;
      return obj && obj.name ? obj : null;
    } catch (e) { return null; }
  }

  function when(iso) {
    var t = Date.parse(iso);
    if (!t) return '';
    var diff = Math.floor((Date.now() - t) / 1000);
    if (diff < 60) return 'دلوقتي';
    if (diff < 3600) return 'من ' + ar(Math.floor(diff / 60)) + ' دقيقة';
    if (diff < 86400) return 'من ' + ar(Math.floor(diff / 3600)) + ' ساعة';
    if (diff < 604800) return 'من ' + ar(Math.floor(diff / 86400)) + ' يوم';
    var d = new Date(t);
    return ar(d.getDate()) + '/' + ar(d.getMonth() + 1) + '/' + ar(d.getFullYear());
  }

  function clock(iso) {
    var t = Date.parse(iso);
    if (!t) return '';
    var d = new Date(t);
    var h = d.getHours(), m = d.getMinutes();
    var suffix = h < 12 ? 'ص' : 'م';
    var h12 = h % 12;
    if (!h12) h12 = 12;
    return ar(h12) + ':' + ar((m < 10 ? '0' : '') + m) + ' ' + suffix;
  }

  function errText(e) {
    var code = e && e.code;
    if (code === 'slow_down') return 'استنى شوية قبل ما تبعت تاني — رسالة كل ٣ ثواني في الغرفة، و٣ منشورات في الدقيقة.';
    if (code === 'busy') return 'في طلبات كتير دلوقتي. استنى دقيقة وجرّب تاني.';
    if (code === 'unauthorized') return 'حسابك على الجهاز مش مقبول. اكتب اسمك من تاني.';
    if (code === 'invalid_image') return 'الصورة كبيرة أو مش صورة. جرّب صورة أصغر.';
    if (code === 'invalid_avatar') return 'الصورة دي مش مقبولة. جرّب صورة تانية.';
    if (code === 'invalid_name') return 'اكتب اسم من حرفين على الأقل.';
    if (code === 'empty') return 'اكتب حاجة الأول.';
    if (code === 'timeout') return 'السيرفر اتأخر في الرد. اتأكد من النت وجرّب تاني.';
    if (code === 'own_post') return 'ده منشورك إنت — متقدرش تبلّغ عنه.';
    if (code === 'not_found') return 'الحاجة دي مش موجودة — يمكن اتمسحت.';
    return 'مش قادر أوصل للسيرفر. اتأكد من النت وجرّب تاني.';
  }

  // ── الاتصال بالسيرفر ───────────────────────────────────────────────

  /* مهلة للطلب: لو السيرفر اتعلّق، الشاشة تطلع حالة خطأ بدل «بيحمّل» للأبد */
  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        var err = new Error('timeout');
        err.code = 'timeout';
        reject(err);
      }, ms);
      promise.then(function (value) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(value);
      }, function (err) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function api(path, opts) {
    opts = opts || {};
    var headers = {};
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers['Authorization'] = 'Bearer ' + token;
    var init = { method: opts.method || 'GET', headers: headers, cache: 'no-store' };
    if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
    return withTimeout(fetch(API + path, init), TIMEOUT_MS).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.status === 401 && token) { forgetAccount(); }
        if (!res.ok || !data || data.ok !== true) {
          var err = new Error((data && data.error) || ('HTTP ' + res.status));
          err.status = res.status;
          err.code = data && data.error;
          throw err;
        }
        return data;
      });
    });
  }

  function forgetAccount() {
    token = ''; me = null;
    storeSet('token', '');
    storeSet('profile', null);
  }

  // ── الصور ──────────────────────────────────────────────────────────

  function shrink(dataUrl, maxSide, quality, done) {
    var img = new Image();
    img.onload = function () {
      try {
        var w = img.width, h = img.height;
        var scale = Math.min(1, maxSide / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale));
        var ch = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement('canvas');
        canvas.width = cw; canvas.height = ch;
        canvas.getContext('2d').drawImage(img, 0, 0, cw, ch);
        done(canvas.toDataURL('image/jpeg', quality));
      } catch (e) { done(''); }
    };
    img.onerror = function () { done(''); };
    img.src = dataUrl;
  }

  /* صورة صغيرة جاهزة للإرسال: نضغطها لحد ما تدخل في حد السيرفر */
  function prepareImage(file, maxSide, done) {
    var reader = new FileReader();
    reader.onload = function () {
      shrink(reader.result, maxSide, 0.8, function (first) {
        if (!first) { done(''); return; }
        if (first.length <= 180000) { done(first); return; }
        shrink(first, Math.round(maxSide * 0.7), 0.6, function (second) {
          done(second && second.length <= 220000 ? second : '');
        });
      });
    };
    reader.onerror = function () { done(''); };
    reader.readAsDataURL(file);
  }

  function pickFile(onPick) {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    input.onchange = function () {
      var file = input.files && input.files[0];
      if (file) onPick(file);
    };
    document.body.appendChild(input);
    input.click();
    setTimeout(function () {
      if (input.parentNode) input.parentNode.removeChild(input);
    }, 60000);
  }

  // ── أجزاء الواجهة ──────────────────────────────────────────────────

  function avatarNode(person, size) {
    var box = el('span', 'mj-av');
    box.style.width = size + 'px';
    box.style.height = size + 'px';
    if (person && person.avatar) {
      var img = document.createElement('img');
      img.src = asset(person.avatar);
      img.alt = '';
      img.width = size;
      img.height = size;
      box.appendChild(img);
    } else {
      box.className += ' mj-av-ico';
      box.appendChild(el('span', 'mj-av-letter', ((person && person.name) || '؟').slice(0, 1)));
    }
    return box;
  }

  function stateBox(text, retry) {
    var wrap = el('div', 'mj-state');
    wrap.appendChild(el('p', 'mj-state-text', text));
    if (retry) {
      var btn = el('button', 'mj-btn', 'جرّب تاني');
      btn.type = 'button';
      btn.onclick = retry;
      wrap.appendChild(btn);
    }
    return wrap;
  }

  function note(msg) {
    var p = el('p', 'mj-note', msg);
    return p;
  }

  function setHead(title, showBack) {
    if (titleEl) titleEl.textContent = title;
    if (backBtn) backBtn.hidden = !showBack;
    if (refreshBtn) refreshBtn.hidden = !(screen === 'boards' || screen === 'board');
  }

  // ── الشاشات ────────────────────────────────────────────────────────

  function render() {
    if (!body) return;
    clear(body);
    if (screen === 'board') setHead(board ? board.title : 'مجلس', true);
    else if (screen === 'room') setHead(room ? room.title : 'الغرفة', true);
    else if (screen === 'post') setHead('منشور', true);
    else if (screen === 'join') setHead(me ? 'بياناتك' : 'حسابك', true);
    else if (screen === 'khatma') setHead(khatmaIsRamadan() ? 'ختمة رمضان' : 'ختمة القرآن', true);
    else if (screen === 'code') setHead('كود الاسترجاع', true);
    else if (screen === 'recover') setHead('استرجاع حساب', true);
    else setHead('المجالس', false);

    if (screen === 'board') drawBoard();
    else if (screen === 'room') drawRoom();
    else if (screen === 'post') drawPost();
    else if (screen === 'join') drawJoin();
    else if (screen === 'khatma') drawKhatma();
    else if (screen === 'code') drawCode();
    else if (screen === 'recover') drawRecover();
    else drawBoards();
  }

  /* ── شاشة أول مرة ── */
  var ONB_STEPS = [
    { t: 'أهلًا في المجالس', d: 'مكان تكتب فيه مع اللي فاتح المنصة: رسالة في الغرفة العامة، أو سؤال في مجلس من المجالس.' },
    { t: 'حساب باسم وصورة', d: 'عشان تكتب أو تردّ، اعمل حساب — اسم وصورة بس، من غير إيميل ولا باسورد، وبيتحفظ على جهازك.' },
    { t: 'ختمة الشهر', d: '٣٠ جزء على الشهر. خد جزء فاضي، ولما تخلّص علّم عليه. الجزء الواحد لواحد بس.' }
  ];

  function onboardSeen() {
    try {
      if (localStorage.getItem('majalis:majalis:onboard') === '1') return true;
    } catch (e) { return true; }
    return storeGet('onboard', 0) === 1;
  }

  function markOnboard() {
    try { localStorage.setItem('majalis:majalis:onboard', '1'); } catch (e) {}
    storeSet('onboard', 1);
  }

  function showOnboard() {
    if (onboardSeen() || document.querySelector('.mj-onb')) return;
    var i = 0;
    var wrap = el('div', 'mj-onb');
    wrap.setAttribute('dir', 'rtl');
    var card = el('div', 'mj-onb-card');
    wrap.appendChild(card);
    function close() {
      markOnboard();
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    }
    function paint() {
      clear(card);
      card.appendChild(el('small', 'mj-onb-step', 'الخطوة ' + ar(i + 1) + ' من ' + ar(ONB_STEPS.length)));
      card.appendChild(el('strong', 'mj-onb-title', ONB_STEPS[i].t));
      card.appendChild(el('p', 'mj-onb-text', ONB_STEPS[i].d));
      if (i === 1) {
        var goAcc = el('button', 'mj-btn-ghost mj-btn-sm mj-onb-go', 'افتح حسابي دلوقتي');
        goAcc.type = 'button';
        goAcc.onclick = function () {
          close();
          try { location.hash = '#/account'; } catch (e) {}
        };
        card.appendChild(goAcc);
      }
      var dots = el('div', 'mj-onb-dots');
      dots.setAttribute('dir', 'rtl');
      ONB_STEPS.forEach(function (_, k) {
        dots.appendChild(el('span', 'mj-onb-dot' + (k === i ? ' on' : '')));
      });
      card.appendChild(dots);
      var row = el('div', 'mj-onb-actions');
      var skip = el('button', 'mj-btn-ghost mj-btn-sm', 'تخطي');
      skip.type = 'button';
      skip.onclick = close;
      var next = el('button', 'mj-btn mj-btn-gold', i === ONB_STEPS.length - 1 ? 'يلا نبدأ' : 'التالي');
      next.type = 'button';
      next.onclick = function () {
        if (i === ONB_STEPS.length - 1) { close(); return; }
        i++;
        paint();
      };
      row.appendChild(skip);
      row.appendChild(next);
      card.appendChild(row);
    }
    wrap.onclick = function (ev) { if (ev.target === wrap) close(); };
    paint();
    document.body.appendChild(wrap);
  }

  function drawBoards() {
    body.appendChild(el('p', 'mj-intro',
      'مجالس المنصة: اكتب في المجلس اللي يناسبك، علّق على اللي بيعجبك، واسأل. اللي بتكتبه بيوصل لكل اللي فاتح المنصة.'));
    /* المجالس للنقاش، والمحتوى نفسه في المكتبة — الفرق ده لازم يبان عشان حد ميفتكرش إن الحديث فاضي */
    body.appendChild(el('p', 'mj-intro-note',
      'المجالس هنا للنقاش. القرآن كامل والأحاديث نفسها في «المكتبة».'));
    body.appendChild(accountRow());

    /* السيرفر واقع أو بطّل يرد: رسالة واحدة للشاشة كلها، مش رسالة للمجالس
       ورسالة تانية للغرفة فوق بعض. */
    if (boardsErr) { body.appendChild(stateBox(errText(boardsErr), retryBoardsAndRooms)); return; }
    if (!boards) { body.appendChild(stateBox('بيحمّل المجالس…')); return; }

    body.appendChild(roomsCard());
    body.appendChild(khatmaEntry());
    var list = el('div', 'mj-boards');
    boards.forEach(function (b) {
      var item = el('button', 'mj-board');
      item.type = 'button';
      var main = el('span', 'mj-board-main');
      main.appendChild(el('strong', 'mj-board-title', b.title));
      main.appendChild(el('small', 'mj-board-note', b.note));
      item.appendChild(main);
      item.appendChild(el('span', 'mj-board-count', b.posts ? ar(b.posts) + (b.posts === 1 ? ' منشور' : ' منشور') : 'مفيش نقاش لسه'));
      /* المجالس دي نقاش — والمحتوى نفسه في المكتبة، فبنحط الطريق في نفس الكارت */
      var libRoute = { quran: '#/quran', hadith: '#/hadith' }[b.id];
      if (libRoute) {
        var lib = el('span', 'mj-board-lib', 'المكتبة ←');
        lib.onclick = function (ev) {
          if (ev && ev.stopPropagation) ev.stopPropagation();
          if (ev && ev.preventDefault) ev.preventDefault();
          location.hash = libRoute;
        };
        item.appendChild(lib);
      }
      item.onclick = function () { openBoard(b); };
      list.appendChild(item);
    });
    body.appendChild(list);
    showOnboard();
  }

  /* كارت الغرفة العامة: آخر رسالة وعدد الرسايل */
  function retryBoardsAndRooms() {
    boards = null; boardsErr = null; rooms = null; roomsErr = null;
    loadBoards();
    loadRooms();
  }

  /* علامة «ردود جديدة» على كارت الغرفة — بتتأكد مرة كل دقيقة بالكتير */
  function roomNewChip(card, r) {
    var seen = seenGet(r.id);
    if (!seen) return;
    var cache = (EX.boardNew || {})[r.id];
    if (cache && Date.now() - cache.at < 60000) {
      if (cache.n > 0) card.appendChild(el('span', 'mj-new-dot', 'ردود جديدة'));
      return;
    }
    fetch(HOST + '/api/community/rooms/' + r.id + '/replies?tail=1&limit=1', { cache: 'no-store' })
      .then(function (x) { return x.json(); })
      .then(function (j) {
        var arr = (j && j.replies) || [];
        var last = arr.length ? Number(arr[arr.length - 1].id) : 0;
        var n = last > seen ? 1 : 0;
        EX.boardNew = EX.boardNew || {};
        EX.boardNew[r.id] = { at: Date.now(), n: n };
        if (n && card && card.parentNode) card.appendChild(el('span', 'mj-new-dot', 'ردود جديدة'));
      }).catch(function () {});
  }

  function roomsCard() {
    var card = el('button', 'mj-room-card');
    card.type = 'button';
    if (roomsErr) {
      card.appendChild(el('strong', 'mj-room-title', 'الغرفة العامة'));
      card.appendChild(el('p', 'mj-room-last', 'الغرفة مش جاهزة دلوقتي — دوس لتجربة تانية.'));
      card.onclick = function () { rooms = null; roomsErr = null; loadRooms(); };
      return card;
    }
    if (!rooms || !rooms.length) {
      card.appendChild(el('strong', 'mj-room-title', 'الغرفة العامة'));
      card.appendChild(el('p', 'mj-room-last', 'بيحمّل الغرفة…'));
      return card;
    }
    var r = rooms[0];
    var top = el('span', 'mj-room-top');
    top.appendChild(el('strong', 'mj-room-title', r.title));
    var count = 'مفيش رسايل لسه';
    if (r.messages === 1) count = 'رسالة واحدة';
    else if (r.messages > 1) count = ar(r.messages) + ' رسايل';
    top.appendChild(el('span', 'mj-room-count', count));
    card.appendChild(top);
    var last = r.last;
    card.appendChild(el('p', 'mj-room-last', last ? (last.name + ': ' + last.text) : r.note));
    card.appendChild(el('span', 'mj-room-go', 'ادخل الغرفة ←'));
    roomNewChip(card, r);
    card.onclick = function () { openRoom(r); };
    return card;
  }

  function accountRow() {    var row = el('div', 'mj-account');
    if (me) {
      row.appendChild(avatarNode(me, 34));
      var who = el('div', 'mj-account-who');
      who.appendChild(el('strong', 'mj-account-name', me.name));
      who.appendChild(el('small', 'mj-account-hint', 'حسابك محفوظ على الجهاز'));
      var cAt = codeAtGet();
      who.appendChild(el('small', 'mj-account-code', cAt ? ('آخر مرة عملت كود: ' + fmtWhen(cAt)) : 'لسه معملتش كود من الجهاز ده'));
      row.appendChild(who);
      var acts = el('div', 'mj-account-acts');
      var edit = el('button', 'mj-btn mj-btn-ghost', 'تعديل');
      edit.type = 'button';
      edit.onclick = function () { returnScreen = screen; pendingAvatar = ''; open('join'); };
      acts.appendChild(edit);
      var newCode = el('button', 'mj-btn mj-btn-ghost', 'كود جديد');
      newCode.type = 'button';
      newCode.onclick = function () { rotateRecovery(newCode); };
      acts.appendChild(newCode);
      row.appendChild(acts);
    } else if (!me && token) {
      var who3 = el('div', 'mj-account-who');
      who3.appendChild(el('strong', 'mj-account-name', 'بيتحقق من حسابك…'));
      who3.appendChild(el('small', 'mj-account-hint', 'لحظة واحدة'));
      row.appendChild(who3);
    } else {
      var who2 = el('div', 'mj-account-who');
      who2.appendChild(el('strong', 'mj-account-name', 'بتتصفح من غير حساب'));
      who2.appendChild(el('small', 'mj-account-hint', 'عشان تكتب أو تعلّق، اعمل حساب باسم وصورة.'));
      row.appendChild(who2);
      var join = el('button', 'mj-btn', 'اعمل حساب');
      join.type = 'button';
      join.onclick = function () { returnScreen = 'boards'; pendingAvatar = ''; open('join'); };
      row.appendChild(join);
    }
    return row;
  }

  function drawJoin() {
    var editing = !!me;
    body.appendChild(el('p', 'mj-intro', editing
      ? 'غيّر اسمك أو صورتك. الاسم والصورة هما كل حاجة الناس هتشوفها.'
      : 'اسم وصورة بس — مفيش إيميل ولا باسورد. الحساب على الجهاز ده. لو مسحت بيانات المتصفح أو غيّرت الموبايل، هتحتاج تعمل حساب جديد.'));

    var form = el('div', 'mj-join');
    var avatar = avatarNode({ name: draft.name || '؟', avatar: pendingAvatar || (me && me.avatar) || '' }, 68);
    avatar.className += ' mj-av-pick';
    avatar.onclick = function () {
      pickFile(function (file) {
        prepareImage(file, 160, function (dataUrl) {
          if (!dataUrl) { toast('الصورة دي مش راضية تتظبط، جرّب صورة تانية'); return; }
          pendingAvatar = dataUrl;
          render();
        });
      });
    };
    form.appendChild(avatar);
    form.appendChild(el('small', 'mj-hint', 'دوس على الصورة تختار واحدة'));

    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'mj-input';
    input.maxLength = 24;
    input.placeholder = 'اسمك';
    input.value = draft.name || (me && me.name) || '';
    input.oninput = function () { draft.name = input.value; };
    form.appendChild(input);

    if (editing) {
      form.appendChild(el('small', 'mj-hint mj-hint-warn',
        'الحساب مربوط بالجهاز ده — مفيش استرجاع لو مسحت بيانات المتصفح. الاسم والصورة بيتغيروا هنا في أي وقت.'));
    }
    var save = el('button', 'mj-btn mj-btn-gold', editing ? 'حفظ' : 'ابدأ');
    save.type = 'button';
    save.onclick = function () { submitJoin(input.value, save); };
    form.appendChild(save);

    if (!editing) {
      var skip = el('button', 'mj-btn mj-btn-ghost', 'هتصفح بس');
      skip.type = 'button';
      skip.onclick = function () { open('boards'); };
      form.appendChild(skip);
      var have = el('button', 'mj-link-btn', 'معايا كود استرجاع');
      have.type = 'button';
      have.onclick = function () { open('recover'); };
      form.appendChild(have);
    } else {
      var rot = el('button', 'mj-btn mj-btn-ghost mj-btn-sm', 'كود استرجاع');
      rot.type = 'button';
      rot.onclick = function () { rotateRecovery(rot); };
      form.appendChild(rot);
    }
    body.appendChild(form);
  }

  /* ===== كود استرجاع الحساب ===== */
  function codeAtGet() { try { return Number(storeGet('codeAt', 0)) || 0; } catch (e) { return 0; } }
  function codeAtSet() { try { storeSet('codeAt', Date.now()); } catch (e) {} }
  function fmtWhen(ts) {
    if (!ts) return '';
    try {
      var d = new Date(ts);
      var days = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
      var months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
      var hh = d.getHours(), mm = d.getMinutes();
      var ap = hh < 12 ? 'ص' : 'م';
      var h12 = hh % 12; if (h12 === 0) h12 = 12;
      return days[d.getDay()] + ' ' + ar(d.getDate()) + ' ' + months[d.getMonth()] + ' ' + ar(d.getFullYear()) + ' — ' + ar(h12) + ':' + (mm < 10 ? '٠' : '') + ar(mm) + ' ' + ap;
    } catch (e) { return ''; }
  }
  /* نزّل الكود كملف نصي — عشان يتحفظ بره التطبيق */
  function saveCodeFile(code) {
    if (!code) return;
    var when = fmtWhen(Date.now());
    var txt = 'مجلس القراء — كود استرجاع حسابك\n\n'
      + 'الكود: ' + code + '\n'
      + 'تاريخ الإنشاء: ' + when + '\n\n'
      + 'ده مفتاح حسابك. متحتاجوش إلا لو مسحت التطبيق أو غيّرت الموبايل — ساعتها بترجّع حسابك بيه.\n'
      + 'متحطهوش في مكان حد يشوفه، ولو حسيت إن حد عرفه اعمل كود جديد من «بياناتك».\n';
    try {
      var blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'majlis-recovery-' + String(code).replace(/[^A-Za-z0-9]/g, '') + '.txt';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 1500);
      toast('اتحفظ ملف الكود على جهازك');
    } catch (e) { toast('مش قادر أنزّل الملف — انسخ الكود بزرار «انسخه»'); }
  }

  function copyText(t) {
    var done = function () { toast('اتنسخ'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(done, function () { toast('اضغط مطوّل على الكود عشان تنسخه'); });
        return;
      }
    } catch (e) {}
    toast('اضغط مطوّل على الكود عشان تنسخه');
  }

  function drawCode() {
    if (recCode) codeAtSet();
    var wrap = el('div', 'mj-rec');
    wrap.appendChild(el('p', 'mj-intro', recNote || 'الكود ده بيظهر مرة واحدة بس.'));
    var box = el('div', 'mj-rec-code');
    box.textContent = recCode || '';
    wrap.appendChild(box);
    wrap.appendChild(el('p', 'mj-rec-once', 'الكود ده مش هيظهر تاني — احفظه دلوقتي.'));
    var copy = el('button', 'mj-btn mj-btn-gold', 'انسخه');
    copy.type = 'button';
    copy.onclick = function () { copyText(recCode || ''); };
    wrap.appendChild(copy);
    var save = el('button', 'mj-btn mj-btn-gold', 'احفظ نسختي');
    save.type = 'button';
    save.onclick = function () { saveCodeFile(recCode || ''); };
    wrap.appendChild(save);
    var done = el('button', 'mj-btn mj-btn-ghost', 'حفظته — كمّل');
    done.type = 'button';
    done.onclick = function () { recCode = ''; recNote = ''; open(recBack || 'boards'); };
    wrap.appendChild(done);
    wrap.appendChild(el('small', 'mj-hint mj-hint-warn',
      'الكود ده لو ضاع، الحساب بيروح. صوره أو احفظه. ولو قفلت الشاشة قبل ما تحفظه، تقدر تعمل كود جديد من «بياناتك» في أي وقت.'));
    body.appendChild(wrap);
  }

  function drawRecover() {
    body.appendChild(el('p', 'mj-intro', 'اكتب كود الاسترجاع اللي حفظته، وهنرجّع حسابك على الجهاز ده.'));
    var form = el('div', 'mj-join');
    var inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'mj-input mj-rec-input';
    inp.placeholder = 'XXXX-XXXX-XX';
    inp.maxLength = 24;
    inp.setAttribute('autocapitalize', 'characters');
    form.appendChild(inp);
    var go = el('button', 'mj-btn mj-btn-gold', 'رجّع حسابي');
    go.type = 'button';
    go.onclick = function () { submitRecover(inp.value, go); };
    form.appendChild(go);
    var back = el('button', 'mj-btn mj-btn-ghost', 'رجوع');
    back.type = 'button';
    back.onclick = function () { open('join'); };
    form.appendChild(back);
    body.appendChild(form);
  }

  function submitRecover(code, btn) {
    var c = String(code || '').trim();
    if (c.replace(/[^A-Za-z0-9]/g, '').length < 8) { toast('الكود قصير — اكتبه زي ما هو'); return; }
    btn.disabled = true; btn.textContent = 'بندوّر…';
    api('/recover', { method: 'POST', body: { code: c } }).then(function (d) {
      if (d.token) { token = d.token; storeSet('token', token); }
      me = d.user;
      storeSet('profile', { name: me.name, avatar: me.avatar || '' });
      if (d.recovery_code) {
        recCode = d.recovery_code;
        recNote = 'رجعت لحسابك، وده الكود الجديد — الكود القديم بطّل شغال.';
        recBack = 'boards';
        screen = 'code';
        render();
        return;
      }
      toast('أهلًا تاني ' + me.name);
      open('boards');
    }).catch(function (e) {
      btn.disabled = false; btn.textContent = 'رجّع حسابي';
      var code = (e && e.code) || '';
      if (code === 'not_found') toast('الكود مش صح — راجع الحروف وجرّب تاني');
      else if (code === 'invalid_code') toast('صيغة الكود مش صح — شوفه تاني');
      else if (code === 'slow_down') toast('محاولات كتير — استنى شوية وجرّب');
      else toast(errText(e));
    });
  }

  function rotateRecovery(btn) {
    if (btn) { btn.disabled = true; btn.textContent = 'بنجهّز…'; }
    api('/recovery-code', { method: 'POST', body: {} }).then(function (d) {
      if (btn) { btn.disabled = false; btn.textContent = 'كود استرجاع'; }
      if (d && d.recovery_code) {
        recCode = d.recovery_code;
        recNote = 'ده كود جديد — الكود القديم بطّل شغاله.';
        /* نرجّعه للمكان اللي طلب منه: من «بياناتك» في الرئيسية، مش لشاشة التعديل */
        recBack = (screen === 'join') ? 'join' : 'boards';
        screen = 'code';
        render();
      }
    }).catch(function (e) {
      if (btn) { btn.disabled = false; btn.textContent = 'كود استرجاع'; }
      var code = (e && e.code) || '';
      if (code === 'slow_down') toast('عملت كود جديد كذا مرة — استنى شوية');
      else toast(errText(e));
    });
  }

  function submitJoin(name, button) {
    if (joinBusy) return;
    name = String(name || '').replace(/\s+/g, ' ').trim();
    if (name.length < 2) { toast('اكتب اسم من حرفين على الأقل'); return; }
    joinBusy = true;
    button.disabled = true;
    button.textContent = 'لحظة…';
    var payload = { name: name };
    var avatar = pendingAvatar || '';
    if (avatar) payload.avatar = avatar;

    var request = token
      ? api('/me', { method: 'POST', body: payload })
      : api('/register', { method: 'POST', body: payload });
    var wasEditing = !!token;

    request.then(function (data) {
      if (data.token) { token = data.token; storeSet('token', token); }
      me = data.user;
      storeSet('profile', { name: me.name, avatar: me.avatar || '' });
      draft.name = me.name;
      pendingAvatar = '';
      joinBusy = false;
      if (data.recovery_code) {
        recCode = data.recovery_code;
        recNote = 'دي أول وآخر مرة تظهر. صورها أو احفظها في مكان آمن.';
        recBack = returnScreen || 'boards';
        screen = 'code';
        render();
      } else {
        toast(wasEditing ? 'اتحفظ' : 'أهلًا ' + me.name);
        open(returnScreen || 'boards');
      }
      /* لو حساب المجالس لسه من غير صورة وعندك صورة في حساب التطبيق، نرفعها له */
      if (!me.avatar) {
        var appAv = '';
        try { appAv = (JSON.parse(localStorage.getItem('majlis:profile') || 'null') || {}).avatar || ''; } catch (e3) { appAv = ''; }
        if (appAv && appAv.indexOf('data:') === 0) {
          api('/me', { method: 'POST', body: { name: me.name, avatar: appAv } }).then(function (d2) {
            if (d2 && d2.user) {
              me = d2.user;
              storeSet('profile', { name: me.name, avatar: me.avatar || '' });
              if (screen === 'boards' || screen === 'join') render();
            }
          }).catch(function () {});
        }
      }
    }).catch(function (err) {
      joinBusy = false;
      button.disabled = false;
      button.textContent = wasEditing ? 'حفظ' : 'ابدأ';
      toast(errText(err));
    });
  }

  function drawBoard() {
    body.appendChild(el('p', 'mj-intro', board ? board.note : ''));

    if (!token) {
      var invite = el('div', 'mj-invite');
      invite.appendChild(el('p', 'mj-invite-text', 'اكتب في المجلس ده — حساب باسم وصورة بس.'));
      var joinBtn = el('button', 'mj-btn mj-btn-gold', 'اكتب باسمك');
      joinBtn.type = 'button';
      joinBtn.onclick = function () {
        returnScreen = screen;
        pendingAvatar = '';
        open('join');
      };
      invite.appendChild(joinBtn);
      body.appendChild(invite);
    } else {
      body.appendChild(composer());
    }

    postsWrap = el('div', 'mj-posts');
    body.appendChild(postsWrap);
    renderPosts();
  }

  /* القائمة وحدها: تحديثها مبيلمسش صندوق الكتابة اللي المستخدم بيكتب فيه */
  function renderPosts() {
    if (!postsWrap) return;
    clear(postsWrap);
    if (postsErr) {
      postsWrap.appendChild(stateBox(errText(postsErr), function () { loadPosts(true); }));
      return;
    }
    if (!postsLoaded) {
      postsWrap.appendChild(stateBox(postsLoading ? 'بيحمّل المنشورات…' : 'بيستنى…'));
      return;
    }
    if (!posts.length) {
      postsWrap.appendChild(stateBox('المجلس ده لسه فاضي. كن أول واحد يكتب فيه.', null));
      return;
    }
    posts.forEach(function (p) { postsWrap.appendChild(postCard(p, false)); });
    if (hasMore) {
      var more = el('button', 'mj-btn mj-btn-ghost mj-more', postsLoading ? 'بيحمّل…' : 'منشورات أقدم');
      more.type = 'button';
      more.disabled = !!postsLoading;
      more.onclick = function () { loadPosts(false); };
      postsWrap.appendChild(more);
    }
  }

  function composer() {
    var box = el('div', 'mj-composer');
    var area = document.createElement('textarea');
    area.className = 'mj-textarea';
    area.rows = 3;
    area.maxLength = 600;
    area.placeholder = 'اكتب منشورك…';
    area.value = draft.post || '';
    area.oninput = function () { draft.post = area.value; };
    box.appendChild(area);

    if (pendingPostImage) {
      var preview = el('div', 'mj-preview');
      var img = document.createElement('img');
      img.src = asset(pendingPostImage);
      img.alt = '';
      preview.appendChild(img);
      var drop = el('button', 'mj-btn mj-btn-ghost', 'شيل الصورة');
      drop.type = 'button';
      drop.onclick = function () { pendingPostImage = ''; render(); };
      preview.appendChild(drop);
      box.appendChild(preview);
    }

    var bar = el('div', 'mj-bar');
    var pic = el('button', 'mj-btn mj-btn-ghost', 'صورة');
    pic.type = 'button';
    pic.onclick = function () {
      pickFile(function (file) {
        prepareImage(file, 900, function (dataUrl) {
          if (!dataUrl) { toast('الصورة كبيرة أو مش مقبولة، جرّب صورة أصغر'); return; }
          pendingPostImage = dataUrl;
          render();
        });
      });
    };
    bar.appendChild(pic);

    var send = el('button', 'mj-btn mj-btn-gold', 'انشر');
    send.type = 'button';
    send.onclick = function () { submitPost(send); };
    bar.appendChild(send);
    box.appendChild(bar);
    return box;
  }

  function submitPost(button) {
    var text = String(draft.post || '').trim();
    if (!text && !pendingPostImage) { toast('اكتب حاجة أو ضيف صورة'); return; }
    button.disabled = true;
    button.textContent = 'بنشر…';
    var payload = { text: text };
    if (pendingPostImage) payload.image = pendingPostImage;
    api('/boards/' + board.id + '/posts', { method: 'POST', body: payload }).then(function (data) {
      draft.post = '';
      pendingPostImage = '';
      posts.unshift(data.post);
      postsLoaded = true;
      toast('اتنشر');
      render();
    }).catch(function (err) {
      button.disabled = false;
      button.textContent = 'انشر';
      toast(errText(err));
      if (err.code === 'unauthorized') open('join');
    });
  }

  /* ===== ختمة القرآن: ٣٠ جزء في الشهر الهجري ===== */
  var HIJRI_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];

  function monthLabel(m) {
    var s = String(m || '');
    var parts = s.split('-');
    var y = parseInt(parts[0], 10), mo = parseInt(parts[1], 10);
    if (!y || !mo || mo < 1 || mo > 12) return s;
    return HIJRI_MONTHS[mo - 1] + ' ' + ar(y);
  }

  /* آخر جزء كان مع المستخدم في الشهر اللي فات — محفوظ على الجهاز.
     السيرفر بيرجّع أجزاء الشهر الحالي بس، فده مصدرنا الوحيد للتذكير. */
  function khStateKey() { return 'khState:' + ((me && me.id) || 'me'); }
  function khStateGet() { try { return storeGet(khStateKey(), null); } catch (e) { return null; } }
  function khStateSet(v) { try { storeSet(khStateKey(), v || null); } catch (e) {} }

  /* إحنا في رمضان؟ (الشهر الهجري ٩) */
  function isRamadanNow() {
    try {
      var parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric' }).formatToParts(new Date());
      var m = parts.filter(function (x) { return x.type === 'month'; })[0];
      return !!m && parseInt(m.value, 10) === 9;
    } catch (e) { return false; }
  }

  /* اسم الختمة واسم الشهر لازم ييجوا من نفس المصدر:
     لو السيرفر باعت الشهر، بنحكم عليه هو — مش على ساعة الجهاز. */
  function khatmaIsRamadan() {
    if (khatma && khatma.month) return /-09$/.test(String(khatma.month));
    return isRamadanNow();
  }

  function khatmaEntry() {
    var card = el('button', 'mj-khatma-entry');
    card.type = 'button';
    var main = el('span', 'mj-board-main');
    var ram = khatmaIsRamadan();
    main.appendChild(el('strong', 'mj-board-title', ram ? 'ختمة رمضان' : 'ختمة القرآن'));
    main.appendChild(el('small', 'mj-board-note',
      khatma ? monthLabel(khatma.month) + ' · ' + ar(khatma.done_count || 0) + ' من ' + ar(khatma.total || 30) + ' جزء خلصوا'
             : (ram ? '٣٠ جزء على رمضان — خد جزء واقرأه' : '٣٠ جزء كل شهر — خد جزء واقرأه')));
    card.appendChild(main);
    card.appendChild(el('span', 'mj-board-count', 'افتح'));
    card.onclick = function () { openKhatma(); };
    return card;
  }

  function openKhatma() {
    screen = 'khatma'; cert = null; khatmaErr = null; certMonths = null;
    render(); loadKhatma();
  }

  function loadKhatma() {
    if (khatmaLoading) return;
    khatmaLoading = true;
    api('/khatma').then(function (d) {
      khatma = d; khatmaErr = null;
    }).catch(function (e) {
      khatmaErr = e;
    }).then(function () {
      khatmaLoading = false;
      if (screen === 'khatma') render();
      loadCertMonths();
    });
  }

  /* شهور فيها أجزاء أنا خلّصتها — عشان الشهادات القديمة تبقى ليها طريق */
  function loadCertMonths() {
    if (!token) return;
    api('/khatma/months').then(function (d) {
      certMonths = (d && d.months) || [];
      if (screen === 'khatma') render();
    }).catch(function () { certMonths = null; });
  }

  function myJuz() {
    if (!khatma || !me) return null;
    var t = khatma.taken || [];
    for (var i = 0; i < t.length; i++) {
      var u = t[i].user || {};
      if (u.id === me.id) return t[i];
    }
    return null;
  }

  function certNode() {
    var c = el('div', 'mj-kh-cert');
    c.appendChild(el('small', 'mj-kh-cert-mark', 'مجلس القراء'));
    c.appendChild(el('strong', 'mj-kh-cert-title', 'شهادة ختمة'));
    c.appendChild(el('strong', 'mj-kh-cert-name', cert.name || ''));
    c.appendChild(el('span', 'mj-kh-cert-line', 'أتمّ الجزء ' + ar(cert.juz) + ' من ختمة ' + monthLabel(cert.month)));
    var n = cert.done_count || 0;
    c.appendChild(el('small', 'mj-kh-cert-sub', n > 1
      ? 'مع ' + ar(n) + ' مشاركين خلّصوا في الختمة'
      : 'أول واحد يخلّص في ختمة الشهر'));
    return c;
  }

  function drawKhatma() {
    if (khatmaErr) { body.appendChild(stateBox(errText(khatmaErr), loadKhatma)); return; }
    if (!khatma) { body.appendChild(stateBox('بيحمّل الختمة…')); return; }

    var head = el('div', 'mj-kh-head');
    head.appendChild(el('strong', 'mj-kh-month', monthLabel(khatma.month)));
    head.appendChild(el('small', 'mj-kh-count',
      ar(khatma.done_count || 0) + ' من ' + ar(khatma.total || 30) + ' جزء خلصوا · ' +
      ar((khatma.taken || []).length) + ' جزء محجوز'));
    body.appendChild(head);
    body.appendChild(el('p', 'mj-intro',
      'خد جزء من الثلاثين، اقرأه في الشهر، ولما تخلص علّم عليه. الجزء الواحد لواحد بس — اللي بيحجزه بيسيبه لو مش قادر.'));
    body.appendChild(el('small', 'mj-kh-legend', 'متاح = تقدر تاخده · محجوز = حد أخده · خلصه = اتقرأ'));

    if (!token) {
      var inv = el('div', 'mj-invite');
      inv.appendChild(el('p', 'mj-invite-text', 'عشان تحجز جزء، اعمل حساب باسم وصورة.'));
      var jb = el('button', 'mj-btn mj-btn-gold', 'اعمل حساب');
      jb.type = 'button';
      jb.onclick = function () { returnScreen = 'khatma'; open('join'); };
      inv.appendChild(jb);
      body.appendChild(inv);
    }

    var mine = myJuz();
    /* الشهر اتغيّر ومعاك جزء لسه مخلصتوش؟ نقول له الحقيقة: الشهر خلص والجزء اتقفل */
    var prev = khStateGet();
    if (!khClosedInfo && prev && prev.m && khatma && khatma.month && prev.m !== khatma.month && prev.juz && !prev.done) {
      khClosedInfo = { m: prev.m, juz: prev.juz };
    }
    if (khClosedInfo) {
      var closedNote = el('div', 'mj-kh-last');
      closedNote.appendChild(el('strong', '', 'الشهر اللي فات (' + monthLabel(khClosedInfo.m) + ') كان معاك الجزء ' + ar(khClosedInfo.juz) + ' ولسه مخلصتوش.'));
      closedNote.appendChild(el('small', '', 'الشهر ده بدأ، والجزء القديم اتقفل — خد جزء جديد لو عايز.'));
      body.appendChild(closedNote);
    }
    khStateSet({ m: (khatma && khatma.month) || '', juz: mine ? mine.juz : 0, done: mine ? !!mine.done : false, at: Date.now() });
    if (cert) body.appendChild(certNode());
    var grid = el('div', 'mj-kh-grid');
    for (var n = 1; n <= (khatma.total || 30); n++) {
      (function (juz) {
        var entry = null;
        (khatma.taken || []).forEach(function (t) { if (t.juz === juz) entry = t; });
        var cell = el('button', 'mj-kh-cell');
        cell.type = 'button';
        var isMine = !!(entry && me && entry.user && entry.user.id === me.id);
        cell.appendChild(el('span', 'mj-kh-num', ar(juz)));
        if (entry && entry.done) {
          cell.className += ' done';
          cell.appendChild(el('span', 'mj-kh-state', 'خلصه ' + ((entry.user && entry.user.name) || 'عضو')));
        } else if (entry) {
          cell.className += isMine ? ' mine' : ' taken';
          cell.appendChild(el('span', 'mj-kh-state', isMine ? 'جزئك' : ((entry.user && entry.user.name) || 'محجوز')));
        } else {
          cell.className += ' free';
          cell.appendChild(el('span', 'mj-kh-state', 'متاح'));
        }
        cell.onclick = function () {
          if (!token) { toast('اعمل حساب الأول'); return; }
          if (entry && !isMine) { toast('الجزء ده محجوز لـ' + ((entry.user && entry.user.name) || 'عضو')); return; }
          if (isMine) return;
          takeJuz(juz, cell);
        };
        grid.appendChild(cell);
      })(n);
    }
    body.appendChild(grid);

    if (mine) {
      var box = el('div', 'mj-kh-mine');
      box.appendChild(el('strong', '', 'جزئك رقم ' + ar(mine.juz) + (mine.done ? ' — خلصته' : '')));
      if (!mine.done) {
        var doneBtn = el('button', 'mj-btn mj-btn-gold', 'خلصته');
        doneBtn.type = 'button';
        doneBtn.onclick = function () { doneJuz(mine.juz, doneBtn); };
        box.appendChild(doneBtn);
      } else {
        var certBtn = el('button', 'mj-btn mj-btn-gold', 'شهادتي');
        certBtn.type = 'button';
        certBtn.onclick = function () { loadCert(certBtn); };
        box.appendChild(certBtn);
      }
      var rel = el('button', 'mj-btn mj-btn-ghost', 'اتنازل عنه');
      rel.type = 'button';
      rel.onclick = function () { releaseJuz(mine.juz, rel); };
      box.appendChild(rel);
      body.appendChild(box);
    }

    /* شهادات الشهور اللي فاتت — بتظهر بس لو فيه أكتر من شهر */
    if (certMonths && certMonths.length > 1) {
      var cms = el('div', 'mj-kh-certs');
      cms.appendChild(el('strong', 'mj-kh-certs-t', 'شهاداتك'));
      certMonths.forEach(function (m) {
        var row = el('button', 'mj-kh-cert-row');
        row.type = 'button';
        row.appendChild(el('span', 'mj-kh-cert-m', monthLabel(m.month)));
        row.appendChild(el('small', 'mj-kh-cert-n', ar(m.done_count || 1) + ' جزء خلّصته'));
        row.onclick = function () { loadCert(null, m.month); };
        cms.appendChild(row);
      });
      body.appendChild(cms);
    }

  }

  function takeJuz(juz, btn) {
    if (!token) { toast('اعمل حساب الأول'); open('join'); return; }
    /* خد جزء انت صاحبه = بيصفّر «خلصته». لازم تأكيد. */
    var mineNow = myJuz();
    if (mineNow && Number(mineNow.juz) === Number(juz) && mineNow.done) {
      if (!btn || btn.dataset.armed !== '1') {
        if (btn) {
          btn.dataset.armed = '1';
          var old = btn.innerHTML;
          btn.innerHTML = '<strong>ده هيصفّر «خلصته»</strong><small>دوس تاني لو متأكد</small>';
          setTimeout(function () { if (btn && btn.dataset.armed === '1') { btn.dataset.armed = ''; btn.innerHTML = old; } }, 4000);
        }
        return;
      }
      btn.dataset.armed = '';
    }
    if (btn) { btn.disabled = true; }
    api('/khatma/take', { method: 'POST', body: { juz: juz } }).then(function () {
      khClosedInfo = null;   /* خد جزء جديد — مفيش داعي نفضل نذكّره بالقديم */
      toast('الجزء ' + ar(juz) + ' بقى ليك — ربنا يوفقك');
      loadKhatma();
    }).catch(function (e) {
      if (e.status === 409) { toast('الجزء ده محجوز'); loadKhatma(); return; }
      toast(errText(e));
      if (btn) { btn.disabled = false; }
    });
  }

  function doneJuz(juz, btn) {
    if (!token) { toast('اعمل حساب الأول'); open('join'); return; }
    if (btn) { btn.disabled = true; btn.textContent = 'بنعلّم…'; }
    api('/khatma/done', { method: 'POST', body: { juz: juz } }).then(function () {
      toast('مبروك — الجزء ' + ar(juz) + ' اتعلّم خلص');
      loadKhatma();
    }).catch(function (e) {
      toast(errText(e));
      if (btn) { btn.disabled = false; btn.textContent = 'خلصته'; }
    });
  }

  function releaseJuz(juz, btn) {
    if (!token) { toast('اعمل حساب الأول'); open('join'); return; }
    /* التنازل مبيرجعش — لازم تأكيد. الزرار بيفنك لوحده بعد ٤ ثواني. */
    if (!btn || btn.dataset.armed !== '1') {
      if (btn) {
        btn.dataset.armed = '1';
        var old = btn.innerHTML;
        var mj = myJuz();
        var loseCert = !!(mj && mj.done);
        btn.innerHTML = '<strong>هترجع الجزء ده للكل — متأكد؟</strong>' +
          (loseCert ? '<small class="mj-lose-cert">هتخسر شهادة الجزء ده</small>' : '') +
          '<small>دوس تاني</small>';
        setTimeout(function () { if (btn && btn.dataset.armed === '1') { btn.dataset.armed = ''; btn.innerHTML = old; } }, 4000);
      }
      return;
    }
    btn.dataset.armed = '';
    if (btn) { btn.disabled = true; btn.textContent = 'بنرجّع…'; }
    api('/khatma/release', { method: 'POST', body: { juz: juz } }).then(function () {
      toast('الجزء ' + ar(juz) + ' رجع متاح لغيره');
      loadKhatma();
    }).catch(function (e) {
      toast(errText(e));
      if (btn) { btn.disabled = false; }
    });
  }

  function loadCert(btn, month) {
    if (btn) { btn.disabled = true; btn.textContent = 'بنجهّز…'; }
    api('/khatma/certificate' + (month ? '?month=' + encodeURIComponent(month) : '')).then(function (d) {
      cert = d;
      if (screen === 'khatma') {
        render();
        var cEl = document.querySelector('.mj-kh-cert');
        if (cEl) { try { cEl.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e2) { cEl.scrollIntoView(); } }
      }
    }).catch(function (e) {
      toast(errText(e));
      if (btn) { btn.disabled = false; btn.textContent = 'شهادتي'; }
    });
  }

  function exDelMessage(id, btn) {
    var reset = function () {
      if (!btn) return;
      btn.disabled = false;
      btn.dataset.armed = '';
      btn.textContent = 'امسح';
    };
    exCall('msgdel', '/messages/' + id + '/delete', {}, function (j) {
      if (!j) {
        reset();
        toast('مش قادر أمسح الرسالة دلوقتي');
        return;
      }
      msgs = (msgs || []).filter(function (m) { return String(m.id) !== String(id); });
      EX.replies[String(id)] = [];
      toast('الرسالة اتمسحت');
      if (screen === 'room') renderRoomMessages();
    });
  }

  function drawRoom() {
    if (!room) { body.appendChild(stateBox('بيحمّل الغرفة…')); return; }

    var chip = el('small', 'mj-online');
    chip.id = 'mjOnline';
    chip.textContent = EX.presence > 0 ? ar(EX.presence) + ' فاتحين دلوقتي' : '';
    body.appendChild(chip);
    var nEl0 = el('small', 'mj-online-names', (EX.names || []).join('، '));
    nEl0.id = 'mjOnlineNames';
    body.appendChild(nEl0);
    /* غرفة هادية: بنقول له يعمل إيه بدل ما يقع في فراغ */
    var replyCount = 0;
    Object.keys(EX.replies || {}).forEach(function (k) { replyCount += (EX.replies[k] || []).length; });
    if ((msgs || []).length <= 2 && replyCount === 0) {
      var quiet = el('div', 'mj-room-prompt');
      quiet.appendChild(el('strong', '', 'الغرفة دي لكل اللي فاتح المنصة — ولسه هادية.'));
      quiet.appendChild(el('small', '', 'ابدأ بسطر بسيط: «أهلاً»، أو آية بتحبها، أو سؤال في بالك.'));
      body.appendChild(quiet);
    }
    chatWrap = el('div', 'mj-chat');
    body.appendChild(chatWrap);
    renderRoomMessages();

    if (token) {
      var form = el('div', 'mj-chat-form');
      chatInput = document.createElement('input');
      chatInput.type = 'text';
      chatInput.className = 'mj-input mj-chat-input';
      chatInput.maxLength = 400;
      chatInput.placeholder = 'اكتب رسالة…';
      var cKey = 'msg:' + (room ? room.id : 'general');
      var cSaved = draftGet(cKey);
      if (cSaved) chatInput.value = cSaved;
      chatInput.oninput = function () { noteActivity(); draftSet(cKey, chatInput.value); };
      chatInput.onkeydown = function (e) {
        if (e && e.key === 'Enter') {
          e.preventDefault();
          sendChat(chatInput.value, form.querySelector('.mj-btn'));
        }
      };
      form.appendChild(chatInput);
      var send = el('button', 'mj-btn mj-btn-gold', 'ابعت');
      send.type = 'button';
      send.onclick = function () { sendChat(chatInput.value, send); };
      form.appendChild(send);
      body.appendChild(form);
      chatHintEl = el('button', 'mj-chat-hint mj-chat-hint-btn', '');
      chatHintEl.type = 'button';
      chatHintEl.onclick = function () { refreshNow(); };
      body.appendChild(chatHintEl);
      updateHint();
    } else {
      var invite = el('div', 'mj-invite');
      invite.appendChild(el('p', 'mj-invite-text', 'القراءة من غير حساب خالص. عشان تكتب، محتاج اسم وصورة بس — مفيش إيميل ولا باسورد.'));
      var joinBtn = el('button', 'mj-btn mj-btn-gold', 'اعمل حساب');
      joinBtn.type = 'button';
      joinBtn.onclick = function () {
        returnScreen = 'room';
        pendingAvatar = '';
        open('join');
      };
      invite.appendChild(joinBtn);
      body.appendChild(invite);
    }
  }

  function renderRoomMessages() {
    if (!chatWrap) return;
    clear(chatWrap);
    if (msgErr && !msgs.length) {
      chatWrap.appendChild(stateBox(errText(msgErr), function () { loadRoom(true); }));
      return;
    }
    if (!msgs.length) {
      chatWrap.appendChild(stateBox(msgLoading ? 'بيحمّل الرسايل…' : 'مفيش رسايل لسه — ابدأ الكلام.', null));
      return;
    }
    var ni = exNewInfo();
    if (ni.count > 0) {
      var pill = el('button', 'mj-new-pill', 'فيه ' + ar(ni.count) + (ni.count === 1 ? ' رد جديد' : ' ردود جديدة') + (ni.onMe ? ' \u2014 منهم رد عليك' : ''));
      pill.type = 'button';
      pill.onclick = function () {
        seenSet(room.id, ni.maxId);
        renderRoomMessages();
        var t = ni.firstRid ? chatWrap.querySelector('[data-rid="' + ni.firstRid + '"]') : null;
        if (t) { try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e3) { t.scrollIntoView(); } }
      };
      chatWrap.appendChild(pill);
    }
    if (EX.hasOlder) {
      var older = el('button', 'mj-older-btn', 'شوف ردود أقدم');
      older.type = 'button';
      older.onclick = function () { exLoadOlder(older); };
      chatWrap.appendChild(older);
    }
    msgs.forEach(function (m) { chatWrap.appendChild(bubbleNode(m)); });
    trimChat();
    scrollChat();
  }

  function bubbleNode(m) {
    var row = el('div', 'mj-msg' + (m.mine ? ' mine' : ''));
    if (!m.mine) row.appendChild(avatarNode(m.author, 26));
    var wrap = el('div', 'mj-msg-body');
    var bubble = el('div', 'mj-bubble');
    if (!m.mine) bubble.appendChild(el('small', 'mj-msg-name', m.author.name));
    bubble.appendChild(el('p', 'mj-msg-text', m.text));
    bubble.appendChild(el('small', 'mj-msg-time', clock(m.created_at)));
    wrap.appendChild(bubble);
    if (m.hidden) wrap.appendChild(el('small', 'mj-msg-hidden', 'مخفي لحد ما الإدارة تراجعه'));
    var ex = exNode(m);
    if (ex) {
      if (token && !m.mine) {
        var rep = el('button', 'mj-msg-report', 'بلّغ');
        rep.type = 'button';
        rep.onclick = function () { reportMessage(m); };
        var anchor = null;
        for (var ci = 0; ci < ex.children.length; ci++) {
          var cn = ex.children[ci];
          if (cn.className === 'mj-reply' || cn.className === 'mj-reply-form') { anchor = cn; break; }
        }
        if (anchor) ex.insertBefore(rep, anchor); else ex.appendChild(rep);
      }
      if (token && m.mine) {
        var dbtn = el('button', 'mj-msg-del', 'امسح');
        dbtn.type = 'button';
        dbtn.onclick = function () {
          if (dbtn.dataset.armed !== '1') {
            dbtn.dataset.armed = '1';
            dbtn.textContent = 'متأكد؟';
            setTimeout(function () {
              if (dbtn.parentNode) { dbtn.dataset.armed = ''; dbtn.textContent = 'امسح'; }
            }, 4000);
            return;
          }
          dbtn.disabled = true;
          dbtn.textContent = 'بيمسح…';
          exDelMessage(m.id, dbtn);
        };
        ex.appendChild(dbtn);
      }
      bubble.appendChild(ex);
    } else if (token && !m.mine) {
      var rep2 = el('button', 'mj-msg-report', 'بلّغ');
      rep2.type = 'button';
      rep2.onclick = function () { reportMessage(m); };
      bubble.appendChild(rep2);
    }
    row.appendChild(wrap);
    return row;
  }

  function appendBubbles(list) {
    if (!chatWrap || !list.length) return;
    var near = nearBottom();
    var placeholder = chatWrap.querySelector('.mj-state');
    if (placeholder) clear(chatWrap);
    list.forEach(function (m) { chatWrap.appendChild(bubbleNode(m)); });
    trimChat();
    if (near) scrollChat();
  }

  function trimChat() {
    if (!chatWrap) return;
    while (chatWrap.children.length > 60) chatWrap.removeChild(chatWrap.firstChild);
  }

  function nearBottom() {
    try {
      var doc = document.documentElement;
      var height = Math.max(document.body.scrollHeight, doc.scrollHeight);
      return (window.pageYOffset + window.innerHeight) >= height - 140;
    } catch (e) { return true; }
  }

  function scrollChat() {
    try {
      var doc = document.documentElement;
      var height = Math.max(document.body.scrollHeight, doc.scrollHeight);
      window.scrollTo(0, height);
    } catch (e) { /* بعض المتصفحات القديمة بترفض — نتجاهل */ }
  }

  function hintText() {
    if (pollStep === 0) return 'الرسايل بتتحدّث لوحدها كل ٤ ثواني — دوس هنا للتحديث فورًا.';
    return 'الغرفة هادية، بنحدّث كل ' + ar(POLL_STEPS[pollStep] / 1000) + ' ثانية — دوس للتحديث فورًا.';
  }

  function updateHint() {
    if (chatHintEl) chatHintEl.textContent = hintText();
  }

  /* أي تفاعل من المستخدم بيرجّع الفترة لـ٤ ثواني على طول */
  function noteActivity() {
    lastActivity = Date.now();
    if (pollStep !== 0) {
      pollStep = 0;
      updateHint();
      if (screen === 'room' && !document.hidden) schedulePoll();
    }
  }

  function schedulePoll() {
    stopPolling();
    if (screen !== 'room' || !room || document.hidden) return;
    pollTimer = setTimeout(tick, POLL_STEPS[pollStep]);
  }

  function tick() {
    pollTimer = null;
    if (document.hidden || screen !== 'room' || !room) return;
    if (msgBusy) { schedulePoll(); return; }
    loadRoom(false, afterPoll);
  }

  function afterPoll() {
    if (screen !== 'room' || document.hidden) return;
    var idle = Date.now() - lastActivity;
    var next = idle >= IDLE_MS * 2 ? 2 : (idle >= IDLE_MS ? 1 : 0);
    if (next !== pollStep) { pollStep = next; updateHint(); }
    schedulePoll();
  }

  function startPolling() {
    pollStep = 0;
    lastActivity = Date.now();
    updateHint();
    schedulePoll();
  }

  function stopPolling() {
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
  }

  /* رجوع الصفحة للظهور: سحب فورًا وبعدها كل ٤ ثواني */
  function resumePolling() {
    if (document.hidden || screen !== 'room' || !room) return;
    pollStep = 0;
    lastActivity = Date.now();
    exPing();          // رجعت للتاب؟ خليني حاضر على طول بدل ما أستنى النبضة الجاية
    updateHint();
    if (!msgBusy) loadRoom(false);
    schedulePoll();
  }

  function onVisible() {
    if (!document.hidden) resumePolling();
  }

  function onPageHide() {
    stopPolling();
  }

  function onPageShow() {
    resumePolling();
  }

  function refreshNow() {
    lastActivity = Date.now();
    pollStep = 0;
    updateHint();
    if (msgBusy) { schedulePoll(); return; }
    loadRoom(false);
    schedulePoll();
  }

  function loadRoom(reset, done) {
    if (!room || msgBusy) { if (done) done(); return; }
    msgBusy = true;
    if (reset) { msgs = []; seenMsg = {}; msgCursor = 0; msgErr = null; }
    msgLoading = true;
    if (reset) renderRoomMessages();
    var path = '/rooms/' + room.id + '/messages?limit=50' + (reset ? '' : '&after=' + msgCursor);
    var finish = function () { msgBusy = false; if (done) done(); };
    api(path).then(function (data) {
      msgLoading = false;
      msgErr = null;
      var fresh = [];
      (data.messages || []).forEach(function (m) {
        if (seenMsg[m.id]) return;
        seenMsg[m.id] = 1;
        msgs.push(m);
        fresh.push(m);
      });
      if (data.cursor && data.cursor > msgCursor) msgCursor = data.cursor;
      if (reset) renderRoomMessages(); else appendBubbles(fresh);
      exSync(true);
      finish();
    }).catch(function (err) {
      msgLoading = false;
      msgErr = err;
      if (reset) renderRoomMessages();
      finish();
    });
  }

  function sendChat(text, button) {
    text = String(text || '').trim();
    if (!text) return;
    noteActivity();
    if (!token) { returnScreen = 'room'; pendingAvatar = ''; open('join'); return; }
    if (button) { button.disabled = true; button.textContent = 'بيبعت…'; }
    api('/rooms/' + room.id + '/messages', { method: 'POST', body: { text: text } }).then(function (data) {
      if (button) { button.disabled = false; button.textContent = 'ابعت'; }
      if (chatInput) chatInput.value = '';
      draftSet('msg:' + (room ? room.id : 'general'), '');
      var m = data.message;
      if (!seenMsg[m.id]) { seenMsg[m.id] = 1; msgs.push(m); }
      if (m.id > msgCursor) msgCursor = m.id;
      appendBubbles([m]);
      scrollChat();
      if (rooms && rooms.length) {
        rooms[0].messages = (rooms[0].messages || 0) + 1;
        rooms[0].last = { text: m.text, name: me ? me.name : '', created_at: m.created_at };
      }
    }).catch(function (err) {
      if (button) { button.disabled = false; button.textContent = 'ابعت'; }
      if (err && err.code === 'unauthorized') { open('join'); return; }
      /* الرسالة مش idempotent (مفيش client_id ليها) — فمش بنعيدها لوحدنا، بس النص بيفضل محفوظ */
      draftSet('msg:' + (room ? room.id : 'general'), text);
      toast('مش قادر أبعت دلوقتي \u2014 النص محفوظ، دوس ابعت تاني');
    });
  }

  function reportMessage(m) {
    var ok = window.confirm('تبلّغ عن الرسالة دي؟ البلاغات بتراجع من إدارة المجلس.');
    if (!ok) return;
    api('/messages/' + m.id + '/report', { method: 'POST', body: {} }).then(function (data) {
      m.hidden = !!data.hidden;
      toast(data.hidden ? 'الرسالة اتخفت لحد ما الإدارة تراجعها' : 'وصل البلاغ، شكرًا');
      renderRoomMessages();
    }).catch(function (err) { toast(errText(err)); });
  }

  function postCard(p, full) {
    var card = el('article', 'mj-post');
    var head = el('div', 'mj-post-head');
    head.appendChild(avatarNode(p.author, 32));
    var who = el('div', 'mj-who');
    who.appendChild(el('strong', 'mj-name', p.author.name));
    who.appendChild(el('small', 'mj-time', when(p.created_at)));
    head.appendChild(who);
    card.appendChild(head);

    if (p.text) {
      var text = el('p', 'mj-text', p.text);
      if (full) text.className += ' mj-text-full';
      card.appendChild(text);
    }
    if (p.image) {
      var img = document.createElement('img');
      img.className = 'mj-img';
      img.src = asset(p.image);
      img.alt = '';
      card.appendChild(img);
    }

    if (p.hidden) card.appendChild(note('المنشور ده مخفي لحد ما المالك يراجعه.'));

    var actions = el('div', 'mj-actions');
    var like = el('button', 'mj-act' + (p.liked ? ' on' : ''));
    like.type = 'button';
    like.appendChild(el('span', 'mj-act-ico', '♥'));
    like.appendChild(el('span', 'mj-act-num', ar(p.likes)));
    like.onclick = function () { toggleLike(p, like); };
    actions.appendChild(like);

    var commentsBtn = el('button', 'mj-act');
    commentsBtn.type = 'button';
    commentsBtn.appendChild(el('span', 'mj-act-label', 'تعليق'));
    commentsBtn.appendChild(el('span', 'mj-act-num', ar(p.comments)));
    commentsBtn.onclick = function () { openPost(p); };
    actions.appendChild(commentsBtn);

    if (!full) {
      var openBtn = el('button', 'mj-act mj-act-text', 'افتح');
      openBtn.type = 'button';
      openBtn.onclick = function () { openPost(p); };
      actions.appendChild(openBtn);
    }
    if (token && !p.mine) {
      var report = el('button', 'mj-act mj-act-text', 'بلّغ');
      report.type = 'button';
      report.onclick = function () { reportPost(p); };
      actions.appendChild(report);
    }
    card.appendChild(actions);
    return card;
  }

  function toggleLike(p, button) {
    if (!token) { returnScreen = screen; pendingAvatar = ''; open('join'); return; }
    button.disabled = true;
    api('/posts/' + p.id + '/like', { method: 'POST', body: {} }).then(function (data) {
      p.liked = data.liked;
      p.likes = data.likes;
      button.disabled = false;
      button.className = 'mj-act' + (data.liked ? ' on' : '');
      var num = button.querySelector('.mj-act-num');
      if (num) num.textContent = ar(data.likes);
    }).catch(function (err) {
      button.disabled = false;
      toast(errText(err));
    });
  }

  function reportPost(p) {
    if (!token) { returnScreen = screen; pendingAvatar = ''; open('join'); return; }
    var ok = window.confirm('تبلّغ عن المنشور ده؟ البلاغات بتراجع من إدارة المجلس.');
    if (!ok) return;
    api('/posts/' + p.id + '/report', { method: 'POST', body: {} }).then(function (data) {
      p.hidden = !!data.hidden;
      toast(data.hidden ? 'المنشور اتخفى لحد ما الإدارة تراجعه' : 'وصل البلاغ، شكرًا');
      render();
    }).catch(function (err) { toast(errText(err)); });
  }

  function drawPost() {
    if (postErr) {
      body.appendChild(stateBox(errText(postErr), function () {
        if (post) loadPost(post.id); else open('boards');
      }));
      return;
    }
    if (!post) { body.appendChild(stateBox('بيحمّل المنشور…')); return; }

    cardWrap = el('div', 'mj-post-full');
    body.appendChild(cardWrap);
    renderPostCard();

    var head = el('div', 'mj-sub-head');
    head.appendChild(el('h2', 'mj-sub', 'التعليقات'));
    commentCountEl = el('span', 'mj-sub-count', '');
    head.appendChild(commentCountEl);
    body.appendChild(head);

    commentsWrap = el('div', 'mj-comments');
    body.appendChild(commentsWrap);
    renderComments();

    if (token) {
      var form = el('div', 'mj-comment-form');
      commentInput = document.createElement('input');
      commentInput.type = 'text';
      commentInput.className = 'mj-input';
      commentInput.maxLength = 300;
      commentInput.placeholder = 'اكتب تعليق…';
      commentInput.value = draft.comment || '';
      commentInput.oninput = function () { draft.comment = commentInput.value; };
      form.appendChild(commentInput);
      var send = el('button', 'mj-btn mj-btn-gold', 'علّق');
      send.type = 'button';
      send.onclick = function () { submitComment(commentInput.value, send); };
      form.appendChild(send);
      body.appendChild(form);
    } else {
      var invite = el('div', 'mj-invite');
      invite.appendChild(el('p', 'mj-invite-text', 'عشان تعلّق، اعمل حساب باسم وصورة.'));
      var joinBtn = el('button', 'mj-btn mj-btn-gold', 'اعمل حساب');
      joinBtn.type = 'button';
      joinBtn.onclick = function () {
        returnScreen = 'post';
        pendingAvatar = '';
        open('join');
      };
      invite.appendChild(joinBtn);
      body.appendChild(invite);
    }
  }

  function renderPostCard() {
    if (!cardWrap) return;
    clear(cardWrap);
    cardWrap.appendChild(postCard(post, true));
  }

  function renderComments() {
    if (!commentsWrap) return;
    clear(commentsWrap);
    if (postLoading && !comments.length) {
      commentsWrap.appendChild(stateBox('بيحمّل التعليقات…'));
    } else if (!comments.length) {
      commentsWrap.appendChild(el('p', 'mj-empty', 'مفيش تعليقات لسه — ابدأ إنت.'));
    } else {
      comments.forEach(function (c) {
        var row = el('div', 'mj-comment');
        row.appendChild(avatarNode(c.author, 28));
        var main = el('div', 'mj-comment-main');
        var top = el('div', 'mj-comment-top');
        top.appendChild(el('strong', 'mj-name', c.author.name));
        top.appendChild(el('small', 'mj-time', when(c.created_at)));
        main.appendChild(top);
        main.appendChild(el('p', 'mj-text', c.text));
        row.appendChild(main);
        commentsWrap.appendChild(row);
      });
    }
    if (commentCountEl) commentCountEl.textContent = comments.length ? ar(comments.length) : '';
  }

  function submitComment(text, button) {
    text = String(text || '').trim();
    if (!text) { toast('اكتب تعليق الأول'); return; }
    button.disabled = true;
    button.textContent = 'بيبعت…';
    api('/posts/' + post.id + '/comments', { method: 'POST', body: { text: text } }).then(function (data) {
      comments.push(data.comment);
      draft.comment = '';
      post.comments = comments.length;
      toast('وصل تعليقك');
      if (commentInput) commentInput.value = '';
      button.disabled = false;
      button.textContent = 'علّق';
      renderComments();
      renderPostCard();
    }).catch(function (err) {
      button.disabled = false;
      button.textContent = 'علّق';
      toast(errText(err));
      if (err.code === 'unauthorized') open('join');
    });
  }

  // ── التنقّل والتحميل ───────────────────────────────────────────────

  function open(name, data) {
    if (screen === 'room' && name !== 'room') stopPolling();
    screen = name;
    chatWrap = null; chatInput = null; chatHintEl = null;
    postsWrap = null; cardWrap = null; commentsWrap = null;
    commentCountEl = null; commentInput = null;
    if (data && data.board) board = data.board;
    if (data && data.post) post = data.post;
    window.scrollTo(0, 0);
    render();
  }

  function openRoom(r) {
    room = r;
    msgs = [];
    seenMsg = {};
    msgCursor = 0;
    msgErr = null;
    msgLoading = true;
    exReset();
    reactLoad();
    open('room');
    loadRoom(true);
    startPolling();
    exPing();
  }

  function openBoard(b) {
    board = b;
    posts = [];
    postsLoaded = false;
    postsErr = null;
    hasMore = false;
    nextBefore = 0;
    draft.post = '';
    pendingPostImage = '';
    open('board');
    loadPosts(true);
  }

  function openPost(p) {
    post = p;
    comments = [];
    postErr = null;
    postLoading = true;
    open('post');
    loadPost(p.id);
  }

  function loadRooms() {
    api('/rooms').then(function (data) {
      rooms = data.rooms || [];
      roomsErr = null;
      if (screen === 'boards') render();
    }).catch(function (err) {
      roomsErr = err;
      if (screen === 'boards') render();
    });
  }

  function loadBoards() {
    if (boardsLoading) return;
    boardsLoading = true;
    boardsErr = null;
    render();
    api('/boards').then(function (data) {
      boards = data.boards || [];
      boardsLoading = false;
      render();
    }).catch(function (err) {
      boardsErr = err;
      boardsLoading = false;
      render();
    });
  }

  function loadPosts(reset) {
    if (postsLoading) return;
    postsLoading = true;
    postsErr = null;
    if (reset) { posts = []; postsLoaded = false; nextBefore = 0; hasMore = false; }
    if (screen === 'board') renderPosts();
    var path = '/boards/' + board.id + '/posts?limit=20' + (nextBefore && !reset ? '&before=' + nextBefore : '');
    api(path).then(function (data) {
      var fresh = data.posts || [];
      if (reset) posts = fresh; else posts = posts.concat(fresh);
      nextBefore = data.next_before || 0;
      hasMore = !!data.has_more && nextBefore > 0;
      postsLoaded = true;
      postsLoading = false;
      if (screen === 'board') renderPosts();
    }).catch(function (err) {
      postsErr = err;
      postsLoading = false;
      if (screen === 'board') renderPosts();
    });
  }

  function loadPost(id) {
    postLoading = true;
    postErr = null;
    if (screen === 'post') renderComments();
    api('/posts/' + id).then(function (data) {
      post = data.post;
      comments = data.comments || [];
      postLoading = false;
      if (screen === 'post') { renderPostCard(); renderComments(); }
    }).catch(function (err) {
      postErr = err;
      postLoading = false;
      if (screen === 'post') render();
    });
  }

  function loadMe() {
    if (!token) return;
    api('/me').then(function (data) {
      me = data.user;
      draft.name = me.name;
      storeSet('profile', { name: me.name, avatar: me.avatar || '' });
      if (screen === 'boards') render();
    }).catch(function (err) {
      if (err && err.code === 'unauthorized') {
        forgetAccount();
        if (screen === 'boards') render();
      }
    });
  }

  // ── العقد ──────────────────────────────────────────────────────────

  function mount(container, context) {
    ctx = context || {};
    token = storeGet('token', '') || '';
    me = null;
    var profile = storeGet('profile', null) || globalProfile() || null;
    draft = { post: '', comment: '', name: (profile && profile.name) || '' };
    pendingPostImage = '';
    pendingAvatar = '';
    boards = null; boardsErr = null; boardsLoading = false;
    posts = []; postsLoaded = false; postsErr = null; postsLoading = false;
    hasMore = false; nextBefore = 0;
    post = null; comments = []; postErr = null; postLoading = false;
    rooms = null; roomsErr = null; room = null; msgs = []; msgCursor = 0;
    msgErr = null; msgLoading = false; seenMsg = {}; chatWrap = null; chatInput = null;
    chatHintEl = null; pollStep = 0; lastActivity = 0; msgBusy = false;
    stopPolling();
    if (document.addEventListener) {
      document.addEventListener('visibilitychange', onVisible);
      document.addEventListener('pagehide', onPageHide);
      document.addEventListener('pageshow', onPageShow);
    }
    if (window.addEventListener) window.addEventListener('online', outqKick);
    outqKick();
    khClosedInfo = null;
    screen = 'boards';

    root = document.createElement('div');
    root.className = 'mj-wrap';

    var head = el('div', 'mj-head');
    backBtn = el('button', 'mj-icon-btn', '→');
    backBtn.type = 'button';
    backBtn.setAttribute('aria-label', 'رجوع');
    backBtn.onclick = function () {
      if (screen === 'post' && board) open('board');
      else if (screen === 'join') open(returnScreen);
      else open('boards');
    };
    head.appendChild(backBtn);

    titleEl = el('h1', 'mj-title', 'المجالس');
    head.appendChild(titleEl);

    refreshBtn = el('button', 'mj-icon-btn', '⟳');
    refreshBtn.type = 'button';
    refreshBtn.setAttribute('aria-label', 'تحديث');
    refreshBtn.onclick = function () {
      if (screen === 'board' && board) loadPosts(true);
      else { boards = null; rooms = null; loadBoards(); loadRooms(); }
    };
    head.appendChild(refreshBtn);

    root.appendChild(head);

    body = el('div', 'mj-body');
    root.appendChild(body);
    container.appendChild(root);

    render();
    loadBoards();
    loadRooms();
    loadMe();
    try {
      if (/#\/majalis\/khatma/.test(location.hash || '')) setTimeout(openKhatma, 0);
    } catch (e) {}
  }

  function unmount() {
    stopPolling();
    if (document.removeEventListener) {
      document.removeEventListener('visibilitychange', onVisible);
      document.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('pageshow', onPageShow);
    }
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null; ctx = null; body = null; titleEl = null; backBtn = null; refreshBtn = null;
    boards = null; board = null; posts = []; comments = []; post = null;
    postsWrap = null; cardWrap = null; commentsWrap = null;
    commentCountEl = null; commentInput = null;
    rooms = null; room = null; msgs = []; seenMsg = {}; chatWrap = null; chatInput = null;
    me = null;
  }

  window.MajlisSystems['majlis'] = {
    id: 'majlis',
    title: 'المجالس',
    icon: 'chat',
    mount: mount,
    unmount: unmount
  };
})();
