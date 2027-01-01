/* مجلس القراء — وحدة «المجالس»
   مجتمع المنصة: حساب باسم وصورة (توكن محفوظ على الجهاز)، مجالس، منشورات،
   تعليقات، إعجاب، وبلاغ. السيرفر هو بوت مجلس القراء نفسه: /api/community
   القراءة مفتوحة للكل، والكتابة تحتاج حساب. */
(function () {
  'use strict';
  window.MajlisSystems = window.MajlisSystems || {};

  var HOST = 'https://majlis-al-qurra-production.up.railway.app';
  var API = HOST + '/api/community';

  var root = null, ctx = null, body = null, titleEl = null, backBtn = null, refreshBtn = null;
  var token = '', me = null;
  var screen = 'boards';
  var boards = null, boardsErr = null, boardsLoading = false;
  var board = null, posts = [], postsLoaded = false, postsErr = null, postsLoading = false;
  var hasMore = false, nextBefore = 0;
  var post = null, comments = [], postErr = null, postLoading = false;
  var joinBusy = false, pendingAvatar = null, returnScreen = 'boards';
  var draft = { post: '', comment: '', name: '' };
  var pendingPostImage = '';
  var postsWrap = null, cardWrap = null, commentsWrap = null;
  var commentCountEl = null, commentInput = null;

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

  function errText(e) {
    var code = e && e.code;
    if (code === 'slow_down') return 'استنى شوية قبل ما تكتب تاني — ٣ منشورات في الدقيقة بالكتير.';
    if (code === 'busy') return 'في طلبات كتير دلوقتي. استنى دقيقة وجرّب تاني.';
    if (code === 'unauthorized') return 'حسابك على الجهاز مش مقبول. اكتب اسمك من تاني.';
    if (code === 'invalid_image') return 'الصورة كبيرة أو مش صورة. جرّب صورة أصغر.';
    if (code === 'invalid_avatar') return 'الصورة دي مش مقبولة. جرّب صورة تانية.';
    if (code === 'invalid_name') return 'اكتب اسم من حرفين على الأقل.';
    if (code === 'empty') return 'اكتب حاجة الأول.';
    if (code === 'own_post') return 'ده منشورك إنت — متقدرش تبلّغ عنه.';
    if (code === 'not_found') return 'الحاجة دي مش موجودة — يمكن اتمسحت.';
    return 'مش قادر أوصل للسيرفر. اتأكد من النت وجرّب تاني.';
  }

  // ── الاتصال بالسيرفر ───────────────────────────────────────────────

  function api(path, opts) {
    opts = opts || {};
    var headers = {};
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers['Authorization'] = 'Bearer ' + token;
    var init = { method: opts.method || 'GET', headers: headers, cache: 'no-store' };
    if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
    return fetch(API + path, init).then(function (res) {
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
    else if (screen === 'post') setHead('منشور', true);
    else if (screen === 'join') setHead(me ? 'بياناتك' : 'حسابك', true);
    else setHead('المجالس', false);

    if (screen === 'board') drawBoard();
    else if (screen === 'post') drawPost();
    else if (screen === 'join') drawJoin();
    else drawBoards();
  }

  function drawBoards() {
    body.appendChild(el('p', 'mj-intro',
      'مجالس المنصة: اكتب في المجلس اللي يناسبك، علّق على اللي بيعجبك، واسأل. اللي بتكتبه بيوصل لكل اللي فاتح المنصة.'));
    body.appendChild(accountRow());

    if (boardsErr) { body.appendChild(stateBox(errText(boardsErr), loadBoards)); return; }
    if (!boards) { body.appendChild(stateBox('بيحمّل المجالس…')); return; }

    var list = el('div', 'mj-boards');
    boards.forEach(function (b) {
      var item = el('button', 'mj-board');
      item.type = 'button';
      var main = el('span', 'mj-board-main');
      main.appendChild(el('strong', 'mj-board-title', b.title));
      main.appendChild(el('small', 'mj-board-note', b.note));
      item.appendChild(main);
      item.appendChild(el('span', 'mj-board-count', b.posts ? ar(b.posts) + ' منشور' : 'لسه فاضي'));
      item.onclick = function () { openBoard(b); };
      list.appendChild(item);
    });
    body.appendChild(list);
  }

  function accountRow() {
    var row = el('div', 'mj-account');
    if (me) {
      row.appendChild(avatarNode(me, 34));
      var who = el('div', 'mj-account-who');
      who.appendChild(el('strong', 'mj-account-name', me.name));
      who.appendChild(el('small', 'mj-account-hint', 'حسابك محفوظ على الجهاز'));
      row.appendChild(who);
      var edit = el('button', 'mj-btn mj-btn-ghost', 'تعديل');
      edit.type = 'button';
      edit.onclick = function () { returnScreen = screen; pendingAvatar = ''; open('join'); };
      row.appendChild(edit);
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
      : 'اسم وصورة بس — مفيش إيميل ولا باسورد. الحساب بيتحفظ على الجهاز ده، وتقدر تغيّره في أي وقت.'));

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

    var save = el('button', 'mj-btn mj-btn-gold', editing ? 'حفظ' : 'ابدأ');
    save.type = 'button';
    save.onclick = function () { submitJoin(input.value, save); };
    form.appendChild(save);

    if (!editing) {
      var skip = el('button', 'mj-btn mj-btn-ghost', 'هتصفح بس');
      skip.type = 'button';
      skip.onclick = function () { open('boards'); };
      form.appendChild(skip);
    }
    body.appendChild(form);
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
      toast(wasEditing ? 'اتحفظ' : 'أهلًا ' + me.name);
      open(returnScreen || 'boards');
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
    screen = name;
    postsWrap = null; cardWrap = null; commentsWrap = null;
    commentCountEl = null; commentInput = null;
    if (data && data.board) board = data.board;
    if (data && data.post) post = data.post;
    window.scrollTo(0, 0);
    render();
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
      else { boards = null; loadBoards(); }
    };
    head.appendChild(refreshBtn);

    root.appendChild(head);

    body = el('div', 'mj-body');
    root.appendChild(body);
    container.appendChild(root);

    render();
    loadBoards();
    loadMe();
  }

  function unmount() {
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null; ctx = null; body = null; titleEl = null; backBtn = null; refreshBtn = null;
    boards = null; board = null; posts = []; comments = []; post = null;
    postsWrap = null; cardWrap = null; commentsWrap = null;
    commentCountEl = null; commentInput = null;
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
