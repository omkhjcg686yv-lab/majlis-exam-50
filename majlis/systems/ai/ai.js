/* مجلس القراء — وحدة «عالم الذكاء»
   بتستخدم سيرفر المنصة: POST /api/ai  {question, session_id} → {ok, answer}
   مفيش مفتاح هنا؛ المفتاح على السيرفر. */
(function () {
  'use strict';
  window.MajlisSystems = window.MajlisSystems || {};

  var API = 'https://majlis-al-qurra-production.up.railway.app/api/ai';
  var MIN = 3, MAX = 600;
  var root = null, ctxRef = null, busy = false, log = [];

  var SUGGEST = [
    'إيه الفرق بين الحمد لله والشكر لله؟',
    'اذكر آية عن الصبر ومعناها',
    'إيه أفضل وقت لصلاة الوتر؟',
    'حديث عن بر الوالدين'
  ];

  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }

  function sessionId() {
    var k = 'ai:session';
    var v = null;
    try { v = localStorage.getItem('majlis:' + k); } catch (e) {}
    if (!v) {
      v = 's-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem('majlis:' + k, v); } catch (e) {}
    }
    return v;
  }

  // الردود بتيجي أحيانًا فيها نجوم ماركداون — بنشيلها عشان تطلع نص نضيف
  function cleanAnswer(t) {
    return String(t)
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^\s*[-*]\s+/gm, '• ')
      .trim();
  }

  function addMsg(who, text) {
    var wrap = document.createElement('div');
    wrap.className = 'ai-msg ' + who;
    var b = document.createElement('div');
    b.className = 'ai-bubble';
    b.textContent = text;
    wrap.appendChild(b);
    root.querySelector('.ai-log').appendChild(wrap);
    root.querySelector('.ai-log').scrollTop = 1e6;
    log.push({ who: who, text: text });
    return wrap;
  }

  function status(t) {
    var s = root.querySelector('.ai-status');
    if (s) s.textContent = t || '';
  }

  function ask(q) {
    if (busy) return;
    q = String(q || '').trim();
    if (q.length < MIN) { status('اكتب سؤال من ' + ar(MIN) + ' حروف على الأقل'); return; }
    if (q.length > MAX) { status('السؤال طويل — خليه ' + ar(MAX) + ' حرف بالكتير'); return; }
    busy = true;
    status('');
    addMsg('me', q);
    var input = root.querySelector('.ai-input');
    if (input) input.value = '';
    var btn = root.querySelector('.ai-send');
    if (btn) btn.disabled = true;
    var pending = addMsg('bot', 'بفكر…');
    pending.classList.add('pending');

    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: q, session_id: sessionId() })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { return { code: r.status, d: d }; });
    }).then(function (res) {
      pending.remove();
      log.pop();
      var a = res.d && res.d.answer;
      if (res.code === 429) { addMsg('bot', 'في طلبات كتير في وقت واحد — استنى دقيقة وجرّب تاني.'); return; }
      if (res.code === 400) { addMsg('bot', 'السؤال مش مقبول من السيرفر. جرّب تصيغه تاني.'); return; }
      if (!res.d || res.d.ok !== true || !a) { addMsg('bot', 'مش قادر أجاوب دلوقتي. جرّب تاني بعد شوية.'); return; }
      addMsg('bot', cleanAnswer(String(a)));
    }).catch(function () {
      pending.remove();
      log.pop();
      addMsg('bot', 'مفيش اتصال بالسيرفر. اتأكد من النت وجرّب تاني.');
    }).then(function () {
      busy = false;
      if (btn) btn.disabled = false;
      if (root) root.querySelector('.ai-log').scrollTop = 1e6;
    });
  }

  function mount(container, ctx) {
    ctxRef = ctx || {};
    busy = false; log = [];
    root = document.createElement('div');
    root.className = 'ai-wrap';
    root.innerHTML =
      '<div class="sys-head">' +
        '<h1>عالم الذكاء</h1>' +
        '<p>اسأل في القرآن والحديث والفقه العام — الإجابات استرشادية، وارجع لأهل العلم في الفتوى.</p>' +
      '</div>' +
      '<div class="ai-log" aria-live="polite"></div>' +
      '<div class="ai-suggest"></div>' +
      '<div class="ai-bar">' +
        '<textarea class="ai-input" rows="1" maxlength="600" placeholder="اكتب سؤالك…" aria-label="سؤالك"></textarea>' +
        '<button class="ai-send" type="button">إرسال</button>' +
      '</div>' +
      '<p class="ai-status"></p>';
    container.appendChild(root);

    var sug = root.querySelector('.ai-suggest');
    SUGGEST.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ai-chip';
      b.textContent = s;
      b.addEventListener('click', function () { ask(s); });
      sug.appendChild(b);
    });

    var input = root.querySelector('.ai-input');
    var send = root.querySelector('.ai-send');
    send.addEventListener('click', function () { ask(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value); }
    });
    addMsg('bot', 'أهلًا بيك. اسألني في القرآن وعلومه، وأنا أجاوبك بقدر ما أعرف.');
  }

  function unmount() {
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null; ctxRef = null; log = []; busy = false;
  }

  window.MajlisSystems['ai'] = {
    id: 'ai', title: 'الذكاء', icon: 'library', mount: mount, unmount: unmount
  };
})();
