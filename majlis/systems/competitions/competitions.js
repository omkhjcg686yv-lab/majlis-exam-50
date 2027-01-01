/* مجلس القراء — وحدة «المسابقات»
   كل حاجة على الجهاز: سؤال يومي من content/quiz.json، نقاط، سلسلة أيام، إنجازات.
   مفيش ترتيب بين المستخدمين (محتاج سيرفر) — ده مرحلة تانية. */
(function () {
  'use strict';
  window.MajlisSystems = window.MajlisSystems || {};

  var root = null, ctxRef = null, data = null, st = null;

  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dayNo() { return Math.floor(Date.now() / 86400000); }

  function load() {
    st = (ctxRef.store.get('state', null)) || { points: 0, streak: 0, best: 0, last: '', done: {}, badges: [] };
    if (!st.done) st.done = {};
    if (!st.badges) st.badges = [];
    return st;
  }
  function save() { ctxRef.store.set('state', st); }

  function badge(id, title) {
    if (st.badges.indexOf(id) !== -1) return null;
    st.badges.push(id);
    return title;
  }

  function pickDay() {
    var qs = (data && data.questions) || [];
    if (!qs.length) return null;
    return qs[dayNo() % qs.length];
  }

  function streakUp() {
    var t = today();
    if (st.last === t) return;
    var y = new Date(Date.now() - 86400000);
    var ystr = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
    st.streak = (st.last === ystr) ? (st.streak + 1) : 1;
    st.last = t;
    if (st.streak > st.best) st.best = st.streak;
  }

  function draw() {
    if (!root) return;
    var q = pickDay();
    var body = root.querySelector('.cp-body');
    body.innerHTML = '';

    var head = document.createElement('div');
    head.className = 'cp-stats';
    head.innerHTML =
      '<div class="cp-stat"><strong>' + ar(st.points) + '</strong><small>نقطة</small></div>' +
      '<div class="cp-stat"><strong>' + ar(st.streak) + '</strong><small>سلسلة أيام</small></div>' +
      '<div class="cp-stat"><strong>' + ar(st.best) + '</strong><small>أطول سلسلة</small></div>' +
      '<div class="cp-stat"><strong>' + ar(st.badges.length) + '</strong><small>إنجاز</small></div>';
    body.appendChild(head);

    if (!q) {
      var e = document.createElement('p');
      e.className = 'cp-empty';
      e.textContent = 'أسئلة النهاردة لسه بتتحمّل. جرّب تفتح الصفحة تاني بعد شوية.';
      body.appendChild(e);
      return;
    }

    var card = document.createElement('div');
    card.className = 'cp-card';
    var answered = st.done[today()];
    var qEl = document.createElement('p');
    qEl.className = 'cp-q';
    qEl.textContent = q.q;
    card.appendChild(qEl);

    var opts = document.createElement('div');
    opts.className = 'cp-opts';
    q.options.forEach(function (o, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cp-opt';
      b.textContent = o;
      if (answered) {
        b.disabled = true;
        if (i === q.answer) b.classList.add('right');
        else if (i === answered.pick) b.classList.add('wrong');
      } else {
        b.addEventListener('click', function () { answer(q, i); });
      }
      opts.appendChild(b);
    });
    card.appendChild(opts);

    var ref = document.createElement('p');
    ref.className = 'cp-ref';
    ref.textContent = ar(q.ref || '');
    card.appendChild(ref);

    if (answered) {
      var res = document.createElement('p');
      res.className = 'cp-res ' + (answered.ok ? 'ok' : 'no');
      res.textContent = answered.ok ? 'إجابة صح — النهاردة خلص. ارجع بكره لسؤال جديد.' : 'الإجابة الصح معلّمة فوق. بكره سؤال جديد.';
      card.appendChild(res);
    }
    body.appendChild(card);

    if (st.badges.length) {
      var bd = document.createElement('div');
      bd.className = 'cp-badges';
      st.badges.forEach(function (id) {
        var s = document.createElement('span');
        s.className = 'cp-badge';
        s.textContent = data.badges[id] || id;
        bd.appendChild(s);
      });
      body.appendChild(bd);
    }
  }

  function answer(q, pick) {
    if (st.done[today()]) return;
    var ok = pick === q.answer;
    streakUp();
    if (ok) st.points += 10;
    st.done[today()] = { pick: pick, ok: ok };
    var got = [];
    var b1 = badge('first', 'أول إجابة');
    if (b1) got.push(b1);
    if (ok && st.streak >= 3) { var b2 = badge('streak3', '٣ أيام ورا بعض'); if (b2) got.push(b2); }
    if (ok && st.streak >= 7) { var b3 = badge('streak7', 'أسبوع كامل'); if (b3) got.push(b3); }
    if (ok && st.points >= 100) { var b4 = badge('p100', '١٠٠ نقطة'); if (b4) got.push(b4); }
    save();
    draw();
    if (got.length && ctxRef.toast) ctxRef.toast('إنجاز جديد: ' + got.join(' • '));
  }

  function mount(container, ctx) {
    ctxRef = ctx || {};
    root = document.createElement('div');
    root.className = 'cp-wrap';
    root.innerHTML =
      '<div class="cp-head">' +
        '<h1>المسابقات</h1>' +
        '<p>سؤال كل يوم من نص القرآن والحديث. النقاط والسلسلة محفوظين على جهازك.</p>' +
      '</div>' +
      '<div class="cp-body"><p class="cp-empty">بيحمّل…</p></div>';
    container.appendChild(root);
    load();
    ctxRef.fetchJSON('content/quiz.json').then(function (d) {
      data = d;
      draw();
    }).catch(function () {
      var b = root && root.querySelector('.cp-body');
      if (b) b.innerHTML = '<p class="cp-empty">مش قادر أجيب الأسئلة دلوقتي. اتأكد من النت وجرّب تاني.</p>';
    });
  }

  function unmount() {
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null; ctxRef = null; data = null; st = null;
  }

  window.MajlisSystems['competitions'] = {
    id: 'competitions', title: 'المسابقات', icon: 'hadith', mount: mount, unmount: unmount
  };
})();
