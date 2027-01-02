/* عالم العبادة — مجلس القراء
   وحدة مستقلة تُسجّل نفسها في window.MajlisSystems["worship"].
   كل الحسابات (المواقيت، التقويم الهجري، القبلة، الفرائض) على الجهاز.
   النصوص الشرعية منقولة من مصادر منشورة، وكل نص مذكور معه مصدره. */
(function () {
  'use strict';

  var BASE = 'systems/worship/';
  try {
    if (document.currentScript && document.currentScript.src) {
      BASE = new URL('.', document.currentScript.src).href;
    }
  } catch (e) {}

  var ID = 'worship';
  var VERSION = '1.0.0';

  /* ===================== أدوات عامة ===================== */
  var AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function ar(x) {
    return String(x == null ? '' : x).replace(/[0-9]/g, function (d) { return AR_DIGITS[+d]; });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(n, a, b) { return n < a ? a : (n > b ? b : n); }
  function dayKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), d.getSeconds()); }
  function fmtClock(d) {
    if (!d) return '—';
    var h = d.getHours(), m = d.getMinutes();
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return ar(h12) + ':' + ar(pad2(m)) + ' ' + (h < 12 ? 'ص' : 'م');
  }
  function fmtClock24(d) {
    if (!d) return '—';
    return ar(pad2(d.getHours()) + ':' + pad2(d.getMinutes()));
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function svg(path, size) {
    return '<svg viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) +
      '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }
  var ICONS = {
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>'),
    moon: svg('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
    compass: svg('<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
    beads: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="5" r="1.4"/><circle cx="18" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/><circle cx="6" cy="12" r="1.4"/>'),
    calc: svg('<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 7h8M8 11h2M12 11h2M16 11h.01M8 15h2M12 15h2M16 15h.01M8 18h6"/>'),
    cal: svg('<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
    book: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 5.5v15"/>'),
    check: svg('<path d="M20 6L9 17l-5-5"/>'),
    star: svg('<path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/>'),
    bell: svg('<path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6"/><path d="M10.5 20a2 2 0 0 0 3 0"/>'),
    pin: svg('<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>'),
    leaf: svg('<path d="M4 20c0-8 5-13 16-14 1 11-4 16-12 16H4z"/><path d="M4 20c3-6 7-9 12-10"/>'),
    heart: svg('<path d="M12 20s-7-4.4-7-9.3A4 4 0 0 1 12 8a4 4 0 0 1 7 2.7C19 15.6 12 20 12 20z"/>'),
    scale: svg('<path d="M12 3v18M7 21h10M4 8h16M7 8l-3 6h6zM17 8l-3 6h6z"/>'),
    share: svg('<path d="M8 12l8-4M8 12l8 4"/><circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="7" r="2.4"/><circle cx="18" cy="17" r="2.4"/>'),
    refresh: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>')
  };

  /* ===================== محرك مواقيت الصلاة ===================== */
  /* حساب فلكي قياسي (زوايا الفجر والعشاء، معامل ظل العصر) — يعمل بدون نت. */
  var METHODS = {
    Egyptian: { name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5, adj: { dhuhr: 1 } },
    UmmAlQura: { name: 'أم القرى — مكة المكرمة', fajr: 18.5, ishaMin: 90 },
    MuslimWorldLeague: { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17, adj: { dhuhr: 1 } },
    Karachi: { name: 'جامعة العلوم الإسلامية — كراتشي', fajr: 18, isha: 18, adj: { dhuhr: 1 } },
    Dubai: { name: 'دبي', fajr: 18.2, isha: 18.2, adj: { sunrise: -3, dhuhr: 3, asr: 3, maghrib: 3 } },
    Kuwait: { name: 'الكويت', fajr: 18, isha: 17.5 },
    Qatar: { name: 'قطر', fajr: 18, ishaMin: 90 },
    Singapore: { name: 'سنغافورة', fajr: 20, isha: 18, adj: { dhuhr: 1 } },
    Turkey: { name: 'تركيا', fajr: 18, isha: 17, adj: { sunrise: -7, dhuhr: 5, asr: 4, maghrib: 7 } },
    NorthAmerica: { name: 'أمريكا الشمالية (ISNA)', fajr: 15, isha: 15, adj: { dhuhr: 1 } },
    Tehran: { name: 'طهران', fajr: 17.7, isha: 14, maghribAngle: 4.5 }
  };
  var PRAYER_NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  var PRAYER_ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function sin(d) { return Math.sin(d * D2R); }
  function cos(d) { return Math.cos(d * D2R); }
  function tan(d) { return Math.tan(d * D2R); }
  function asin(x) { return Math.asin(x) * R2D; }
  function acos(x) { return Math.acos(x) * R2D; }
  function atan2(y, x) { return Math.atan2(y, x) * R2D; }
  function fixAngle(a) { a = a - 360 * Math.floor(a / 360); return a < 0 ? a + 360 : a; }

  function julianDay(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100);
    var B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sunPosition(jd) {
    var D = jd - 2451545.0;
    var g = fixAngle(357.529 + 0.98560028 * D);
    var q = fixAngle(280.459 + 0.98564736 * D);
    var L = fixAngle(q + 1.915 * sin(g) + 0.020 * sin(2 * g));
    var e = 23.439 - 0.00000036 * D;
    var RA = fixAngle(atan2(cos(e) * sin(L), cos(L))) / 15;
    var decl = asin(sin(e) * sin(L));
    var eqt = q / 15 - RA;
    if (eqt > 12) eqt -= 24;
    if (eqt < -12) eqt += 24;
    return { decl: decl, eqt: eqt };
  }
  /* فرق الساعات من الظهر للزاوية المطلوبة (null لو الشمس لا تصلها) */
  function hourAngle(angle, lat, decl) {
    var c = (sin(angle) - sin(lat) * sin(decl)) / (cos(lat) * cos(decl));
    if (c > 1 || c < -1) return null;
    return acos(c) / 15;
  }
  function asrAngle(shadow, lat, decl) {
    /* ارتفاع الشمس وقت العصر: ظل المثل (أو المثلين) */
    return Math.atan(1 / (shadow + tan(Math.abs(lat - decl)))) * R2D;
  }
  /* يرجع {fajr,sunrise,dhuhr,asr,maghrib,isha} كائنات Date بالتوقيت المحلي للجهاز */
  function prayerTimes(date, lat, lng, methodId, asrShadow) {
    var m = METHODS[methodId] || METHODS.Egyptian;
    var shadow = asrShadow === 'hanafi' ? 2 : 1;
    var jd = julianDay(date.getFullYear(), date.getMonth() + 1, date.getDate());
    var sp = sunPosition(jd);
    var decl = sp.decl, eqt = sp.eqt;
    var noonUTC = 12 - lng / 15 - eqt; // ساعات UTC
    var night = null;
    function at(h) { return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) + h * 3600000); }
    function fromAngle(angle, sign) {
      var H = hourAngle(angle, lat, decl);
      if (H == null) return null;
      return noonUTC + sign * H;
    }
    var sunriseH = fromAngle(-0.833, -1);
    var maghribH = fromAngle(-(m.maghribAngle || 0.833), 1);
    var fajrH = fromAngle(-(m.fajr || 18), -1);
    var ishaH = m.isha ? fromAngle(-m.isha, 1) : null;
    var asrH = fromAngle(asrAngle(shadow, lat, decl), 1);
    /* خطوط العرض العالية: توزيع نسبي لو تعذّر الحساب (نصف الليل) */
    if (sunriseH == null || maghribH == null) {
      sunriseH = noonUTC - 6; maghribH = noonUTC + 6;
    }
    var nightLen = 24 - (maghribH - sunriseH);
    if (fajrH == null) fajrH = sunriseH - nightLen / 2;
    if (ishaH == null && !m.ishaMin) ishaH = maghribH + nightLen / 2;
    var maghrib = at(maghribH);
    var isha = m.ishaMin ? new Date(maghrib.getTime() + m.ishaMin * 60000) : at(ishaH);
    function round(d, extra) {
      if (!d) return null;
      var t = new Date(d.getTime() + (extra || 0) * 60000);
      t.setSeconds(0, 0);
      var add = d.getSeconds() >= 30 ? 1 : 0;
      return new Date(t.getTime() + add * 60000);
    }
    var adj = m.adj || {};
    return {
      fajr: round(at(fajrH), adj.fajr),
      sunrise: round(at(sunriseH), adj.sunrise),
      dhuhr: round(at(noonUTC), adj.dhuhr),
      asr: round(at(asrH), adj.asr),
      maghrib: round(maghrib, adj.maghrib),
      isha: round(isha, adj.isha),
      method: m.name,
      shadow: shadow === 2 ? 'الحنفي' : 'الشافعي'
    };
  }

  /* القبلة: اتجاه الدائرة العظمى إلى الكعبة */
  var KAABA = { lat: 21.4225, lng: 39.8262 };
  function qiblaBearing(lat, lng) {
    var dL = (KAABA.lng - lng) * D2R;
    var y = Math.sin(dL);
    var x = cos(lat) * tan(KAABA.lat) - sin(lat) * Math.cos(dL);
    var b = atan2(y, x);
    return (b + 360) % 360;
  }
  function distanceToKaaba(lat, lng) {
    var R = 6371.0088;
    var dLat = (KAABA.lat - lat) * D2R, dLng = (KAABA.lng - lng) * D2R;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat * D2R) * Math.cos(KAABA.lat * D2R) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  /* ===================== التقويم الهجري ===================== */
  var HIJRI_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  var WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var hijriFmt = null;
  function hijriSupported() {
    try {
      if (!hijriFmt) {
        hijriFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
          day: 'numeric', month: 'numeric', year: 'numeric'
        });
      }
      return true;
    } catch (e) { return false; }
  }
  function tabularFromJD(jd) {
    var z = Math.floor(jd + 0.5), a = z;
    if (z >= 2299161) {
      var alpha = Math.floor((z - 1867216.25) / 36524.25);
      a = z + 1 + alpha - Math.floor(alpha / 4);
    }
    var b = a + 1524, c = Math.floor((b - 122.1) / 365.25), d = Math.floor(365.25 * c),
      e = Math.floor((b - d) / 30.6001);
    var day = b - d - Math.floor(30.6001 * e);
    var month = e < 14 ? e - 1 : e - 13;
    var year = month > 2 ? c - 4716 : c - 4715;
    return { y: year, m: month, d: day };
  }
  function tabularJD(y, m, d) {
    return d + Math.ceil(29.5 * (m - 1)) + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + 1948440 - 385;
  }
  /* الهجري من التاريخ الميلادي (أم القرى عبر Intl، وبديل حسابي) */
  function hijriOf(date) {
    if (hijriSupported()) {
      try {
        var parts = hijriFmt.formatToParts(date);
        var o = {};
        for (var i = 0; i < parts.length; i++) {
          if (parts[i].type === 'day' || parts[i].type === 'month' || parts[i].type === 'year') {
            o[parts[i].type] = parseInt(parts[i].value.replace(/[^0-9]/g, ''), 10);
          }
        }
        if (o.year && o.month && o.day) return { y: o.year, m: o.month, d: o.day };
      } catch (e) {}
    }
    var jd = julianDay(date.getFullYear(), date.getMonth() + 1, date.getDate());
    var iso = tabularFromJD(jd);
    var days = Math.floor(jd - tabularJD(622, 1, 1));
    var hy = Math.floor(days / 354.367) + 1;
    var jdFirst = tabularJD(hy, 1, 1);
    if (jd < jdFirst) { hy -= 1; jdFirst = tabularJD(hy, 1, 1); }
    var rem = jd - jdFirst;
    var hm = Math.min(12, Math.floor(rem / 29.5) + 1);
    var jdM = tabularJD(hy, hm, 1);
    if (jd < jdM) { hm -= 1; jdM = tabularJD(hy, hm, 1); }
    return { y: hy, m: hm, d: Math.floor(jd - jdM) + 1 };
  }
  /* ميلادي من الهجري: تقدير حسابي ثم تصحيح بمطابقة التقويم */
  function gregorianFromHijri(hy, hm, hd) {
    var jd = tabularJD(hy, hm, hd);
    var g = tabularFromJD(jd);
    var d = new Date(g.y, g.m - 1, g.d, 12, 0, 0, 0);
    for (var i = 0; i < 6; i++) {
      var h = hijriOf(d);
      var diff = (h.y - hy) * 354 + (h.m - hm) * 29.5 + (h.d - hd);
      if (Math.abs(diff) < 0.6) break;
      d = new Date(d.getTime() - Math.round(diff) * 86400000);
    }
    return startOfDay(d);
  }
  function hijriLabel(h, withDay) {
    return (withDay ? ar(h.d) + ' ' : '') + HIJRI_MONTHS[h.m - 1] + ' ' + ar(h.y) + ' هـ';
  }
  function gregLabel(d) {
    var months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return ar(d.getDate()) + ' ' + months[d.getMonth()] + ' ' + ar(d.getFullYear());
  }
  /* ===================== حساب الفرائض ===================== */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a || 1; }
  function F(n, d) {
    if (d < 0) { n = -n; d = -d; }
    if (n === 0) return { n: 0, d: 1 };
    var g = gcd(n, d);
    return { n: n / g, d: d / g };
  }
  function fAdd(a, b) { return F(a.n * b.d + b.n * a.d, a.d * b.d); }
  function fSub(a, b) { return F(a.n * b.d - b.n * a.d, a.d * b.d); }
  function fMul(a, b) { return F(a.n * b.n, a.d * b.d); }
  function fDiv(a, b) { return F(a.n * b.d, a.d * b.n); }
  function fCmp(a, b) { return a.n * b.d - b.n * a.d; }
  function fNum(a) { return a.n / a.d; }
  function fText(a) { return a.n === 0 ? '٠' : ar(a.n) + (a.d === 1 ? '' : '/' + ar(a.d)); }

  var HEIR_NAMES = {
    husband: 'الزوج', wives: 'الزوجة', father: 'الأب', mother: 'الأم',
    sons: 'الابن', daughters: 'البنت', grandsons: 'ابن الابن', granddaughters: 'بنت الابن',
    grandpa: 'الجد (أبو الأب)', grandmaP: 'الجدة (أم الأب)', grandmaM: 'الجدة (أم الأم)',
    fullBrothers: 'الأخ الشقيق', fullSisters: 'الأخت الشقيقة',
    patBrothers: 'الأخ لأب', patSisters: 'الأخت لأب', matSiblings: 'الأخ/الأخت لأم'
  };

  function computeFaraid(input, estate) {
    var h = {
      husband: 0, wives: 0, father: 0, mother: 0, sons: 0, daughters: 0,
      grandsons: 0, granddaughters: 0, grandpa: 0, grandmaP: 0, grandmaM: 0,
      fullBrothers: 0, fullSisters: 0, patBrothers: 0, patSisters: 0, matSiblings: 0
    };
    for (var k in h) if (input && input[k]) h[k] = Math.max(0, Math.floor(input[k]));
    var notes = [], blocked = [], shares = {};

    function give(key, f) {
      if (!f || f.n === 0) return;
      shares[key] = shares[key] ? fAdd(shares[key], f) : f;
    }
    function block(key, why) { if (h[key]) blocked.push({ key: key, name: HEIR_NAMES[key], why: why }); }

    var sons = h.sons, daughters = h.daughters, grandsons = h.grandsons, gdaughters = h.granddaughters;
    var maleDesc = sons > 0 || grandsons > 0;
    var anyDesc = maleDesc || daughters > 0 || gdaughters > 0;
    var sibTotal = h.fullBrothers + h.fullSisters + h.patBrothers + h.patSisters + h.matSiblings;

    /* ---- الحجب ---- */
    if (sons > 0 && (grandsons || gdaughters)) {
      block('grandsons', 'محجوب بالابن'); block('granddaughters', 'محجوبة بالابن');
      grandsons = 0; gdaughters = 0;
    }
    if (maleDesc) {
      ['fullBrothers', 'fullSisters', 'patBrothers', 'patSisters', 'matSiblings'].forEach(function (k) {
        block(k, 'محجوب بالفرع الوارث الذكر');
      });
      h.fullBrothers = h.fullSisters = h.patBrothers = h.patSisters = h.matSiblings = 0;
    }
    if (h.father) { block('grandpa', 'محجوب بالأب'); block('grandmaP', 'محجوبة بالأب'); h.grandpa = 0; h.grandmaP = 0; }
    if (h.mother) { block('grandmaP', 'محجوبة بالأم'); block('grandmaM', 'محجوبة بالأم'); h.grandmaP = 0; h.grandmaM = 0; }
    if (anyDesc) {
      ['matSiblings'].forEach(function (k) { block(k, 'محجوب بالفرع الوارث'); });
      h.matSiblings = 0;
    }
    if (h.fullBrothers > 0 && (h.patBrothers || h.patSisters)) {
      block('patBrothers', 'محجوب بالأخ الشقيق'); block('patSisters', 'محجوبة بالأخ الشقيق');
      h.patBrothers = 0; h.patSisters = 0;
    }
    if (h.grandpa && (h.fullBrothers + h.fullSisters + h.patBrothers + h.patSisters + h.matSiblings) > 0) {
      notes.push('الجد مع الإخوة مسألة خلافية بين المذاهب: حسبناها على مذهب الحنفية (الجد يحجب الإخوة)، والجمهور (مالك والشافعي وأحمد) يشاركونه بالمقاسمة. اعرض المسألة على عالم.');
    }
    if (daughters >= 2 && grandsons === 0 && gdaughters > 0) {
      block('granddaughters', 'محجوبة باستكمال البنات الثلثين');
      gdaughters = 0;
    }

    sibTotal = h.fullBrothers + h.fullSisters + h.patBrothers + h.patSisters + h.matSiblings;
    anyDesc = maleDesc || daughters > 0 || gdaughters > 0;

    /* ---- الفروض ---- */
    if (h.husband) give('husband', anyDesc ? F(1, 4) : F(1, 2));
    if (h.wives) give('wives', anyDesc ? F(1, 8) : F(1, 4));

    if (h.mother) {
      if (anyDesc || sibTotal >= 2) give('mother', F(1, 6));
      else if ((h.husband || h.wives) && (h.father || h.grandpa)) {
        /* العمريتان: ثلث الباقي */
        var spouse = h.husband ? F(1, 2) : F(1, 4);
        give('mother', fDiv(fSub(F(1, 1), spouse), F(3, 1)));
        notes.push('مسألة «العمريتين»: الأم تأخذ ثلث الباقي بعد نصيب الزوج/الزوجة.');
      } else give('mother', F(1, 3));
    }

    var fatherResiduary = false;
    if (h.father) {
      if (maleDesc) give('father', F(1, 6));
      else { if (anyDesc) give('father', F(1, 6)); fatherResiduary = true; }
    }
    var grandpaResiduary = false;
    if (h.grandpa && !h.father) {
      if (maleDesc) give('grandpa', F(1, 6));
      else { if (anyDesc) give('grandpa', F(1, 6)); grandpaResiduary = true; }
    }

    if (daughters > 0 && sons === 0) give('daughters', daughters === 1 ? F(1, 2) : F(2, 3));
    if (gdaughters > 0 && grandsons === 0) {
      if (daughters === 0) give('granddaughters', gdaughters === 1 ? F(1, 2) : F(2, 3));
      else if (daughters === 1) give('granddaughters', F(1, 6));
    }

    var sistersResiduaryWithOthers = false;
    if (h.fullSisters > 0 && h.fullBrothers === 0) {
      if (!anyDesc) give('fullSisters', h.fullSisters === 1 ? F(1, 2) : F(2, 3));
      else sistersResiduaryWithOthers = true;
    }
    if (h.patSisters > 0 && h.patBrothers === 0 && h.fullBrothers === 0) {
      if (!anyDesc) {
        if (h.fullSisters === 0) give('patSisters', h.patSisters === 1 ? F(1, 2) : F(2, 3));
        else if (h.fullSisters === 1) give('patSisters', F(1, 6));
      } else if (h.fullSisters === 0) sistersResiduaryWithOthers = true;
    }
    if (h.matSiblings > 0) give('matSiblings', h.matSiblings === 1 ? F(1, 6) : F(1, 3));
    if (h.grandmaP || h.grandmaM) {
      var gcount = (h.grandmaP ? 1 : 0) + (h.grandmaM ? 1 : 0);
      var gshare = gcount === 2 ? F(1, 12) : F(1, 6);
      if (h.grandmaP) give('grandmaP', gshare);
      if (h.grandmaM) give('grandmaM', gshare);
    }

    /* ---- العصبة ---- */
    function residuaryGroup() {
      if (sons > 0) return [{ k: 'sons', w: 2 * sons }, { k: 'daughters', w: daughters }];
      if (grandsons > 0) return [{ k: 'grandsons', w: 2 * grandsons }, { k: 'granddaughters', w: gdaughters }];
      if (h.father) return [{ k: 'father', w: 1 }];
      if (h.grandpa) return [{ k: 'grandpa', w: 1 }];
      if (h.fullBrothers > 0) return [{ k: 'fullBrothers', w: 2 * h.fullBrothers }, { k: 'fullSisters', w: h.fullSisters }];
      if (h.fullSisters > 0 && sistersResiduaryWithOthers && h.patBrothers === 0 && h.patSisters === 0)
        return [{ k: 'fullSisters', w: h.fullSisters }];
      if (h.patBrothers > 0) return [{ k: 'patBrothers', w: 2 * h.patBrothers }, { k: 'patSisters', w: h.patSisters }];
      if (h.patSisters > 0 && sistersResiduaryWithOthers) return [{ k: 'patSisters', w: h.patSisters }];
      return null;
    }

    function sumShares() {
      var s = F(0, 1);
      for (var k in shares) s = fAdd(s, shares[k]);
      return s;
    }

    var sum = sumShares();
    var base = sum;
    var res = residuaryGroup();
    var awl = false, radd = false;

    if (fCmp(sum, F(1, 1)) > 0) {
      awl = true;
    } else if (res) {
      var rem = fSub(F(1, 1), sum);
      if (rem.n > 0) {
        var wsum = 0;
        res.forEach(function (g) { wsum += g.w; });
        res.forEach(function (g) {
          if (!g.w) return;
          give(g.k, fMul(rem, F(g.w, wsum)));
        });
      }
    } else if (fCmp(sum, F(1, 1)) < 0) {
      radd = true;
    }

    /* العول: توزيع نسبي */
    if (awl) {
      var total = sumShares();
      var scaled = {};
      for (var k2 in shares) scaled[k2] = fDiv(shares[k2], total);
      shares = scaled;
      notes.push('المسألة فيها عول: مجموع الفروض أكبر من واحد، فقُسّمت التركة على مجموع السهام (' + fText(total) + ').');
    }

    /* الرد: الباقي على أصحاب الفروض غير الزوجين */
    if (radd) {
      var left = fSub(F(1, 1), sumShares());
      var elig = [];
      for (var k3 in shares) if (k3 !== 'husband' && k3 !== 'wives') elig.push(k3);
      var eligSum = F(0, 1);
      elig.forEach(function (k) { eligSum = fAdd(eligSum, shares[k]); });
      if (elig.length && eligSum.n > 0) {
        elig.forEach(function (k) { shares[k] = fAdd(shares[k], fMul(left, fDiv(shares[k], eligSum))); });
        notes.push('في المسألة رد: الباقي بعد الفروض رجع على أصحاب الفروض (غير الزوجين) بنسبة فروضهم.');
      } else if (h.husband || h.wives) {
        notes.push('الباقي بعد نصيب الزوج/الزوجة: لا يرد على الزوجين عند جمهور الفقهاء، فيكون لبيت المال أو لذوي الأرحام.');
      }
    }

    /* ---- الصياغة ---- */
    var rows = [];
    var order = ['husband', 'wives', 'mother', 'father', 'grandpa', 'grandmaP', 'grandmaM',
      'sons', 'daughters', 'grandsons', 'granddaughters',
      'fullBrothers', 'fullSisters', 'patBrothers', 'patSisters', 'matSiblings'];
    var totalEstate = Math.max(0, Number(estate) || 0);
    var sumAll = sumShares();
    order.forEach(function (key) {
      var f = shares[key];
      if (!f || f.n === 0) return;
      var count = h[key] || 1;
      if (key === 'sons' || key === 'daughters' || key === 'grandsons' || key === 'granddaughters' ||
        key === 'fullBrothers' || key === 'fullSisters' || key === 'patBrothers' || key === 'patSisters' ||
        key === 'matSiblings') count = h[key];
      var per = count > 1 ? fDiv(f, F(count, 1)) : null;
      rows.push({
        key: key,
        name: HEIR_NAMES[key],
        count: count,
        fraction: fText(f),
        perFraction: per ? fText(per) : '',
        pct: (fNum(fDiv(f, sumAll)) * 100),
        amount: totalEstate * fNum(fDiv(f, sumAll)),
        perAmount: 0
      });
    });

    /* ضبط الكسور: تقريب القروش مع تصحيح الفرق على أكبر نصيب حتى يساوي المجموع التركة بالضبط */
    if (totalEstate > 0 && rows.length) {
      var rounded = [], sumR = 0, bigI = 0, bigV = -1;
      rows.forEach(function (r, i) {
        var v = Math.round(r.amount * 100) / 100;
        rounded.push(v);
        sumR += v;
        if (v > bigV) { bigV = v; bigI = i; }
      });
      var diff = Math.round((totalEstate - sumR) * 100) / 100;
      if (diff !== 0) rounded[bigI] = Math.round((rounded[bigI] + diff) * 100) / 100;
      rows.forEach(function (r, i) {
        r.amount = rounded[i];
        r.perAmount = r.count > 1 ? Math.round(r.amount / r.count * 100) / 100 : 0;
      });
    }

    var blockedOut = [];
    var seen = {};
    blocked.forEach(function (b) { if (!seen[b.key]) { seen[b.key] = 1; blockedOut.push(b); } });

    if (!rows.length && !blockedOut.length) {
      notes.push('لا يوجد وارث من الأسماء المدخلة. التركة في هذه الحالة لذوي الأرحام أو بيت المال — راجع عالمًا.');
    }
    return {
      ok: rows.length > 0,
      rows: rows,
      blocked: blockedOut,
      notes: notes,
      awl: awl,
      radd: radd,
      asl: fText(base),
      hasEstate: totalEstate > 0
    };
  }

  /* ===================== الزكاة ===================== */
  /* النصاب: ٨٥ جرام ذهب أو ٥٩٥ جرام فضة، ومقدار الزكاة ربع العشر (٢٫٥٪) */
  var NISAB_GOLD_G = 85, NISAB_SILVER_G = 595, ZAKAT_RATE = 0.025;
  function computeZakat(v) {
    v = v || {};
    var cash = Number(v.cash) || 0, bank = Number(v.bank) || 0, gold = Number(v.gold) || 0,
      silver = Number(v.silver) || 0, invest = Number(v.invest) || 0, stock = Number(v.stock) || 0,
      receivables = Number(v.receivables) || 0, debts = Number(v.debts) || 0;
    var goldPrice = Number(v.goldPrice) || 0, silverPrice = Number(v.silverPrice) || 0;
    var goldValue = gold * goldPrice, silverValue = silver * silverPrice;
    var assets = cash + bank + goldValue + silverValue + invest + stock + receivables;
    var net = assets - debts;
    var nisabGold = NISAB_GOLD_G * goldPrice;
    var nisabSilver = NISAB_SILVER_G * silverPrice;
    var nisab = 0, basis = '';
    if (nisabGold > 0 && nisabSilver > 0) {
      nisab = Math.min(nisabGold, nisabSilver);
      basis = nisabSilver < nisabGold ? 'الفضة (أحظّ للفقراء)' : 'الذهب';
    } else if (nisabGold > 0) { nisab = nisabGold; basis = 'الذهب'; }
    else if (nisabSilver > 0) { nisab = nisabSilver; basis = 'الفضة'; }
    var due = (nisab > 0 && net >= nisab) ? net * ZAKAT_RATE : 0;
    return {
      assets: assets, net: net, nisab: nisab, basis: basis,
      due: due, reached: nisab > 0 && net >= nisab,
      goldValue: goldValue, silverValue: silverValue,
      gap: Math.max(0, nisab - net)
    };
  }
  function computeFitr(people, pricePerKg) {
    people = Number(people) || 0; pricePerKg = Number(pricePerKg) || 0;
    var kg = people * 2.5; /* صاع = ٤ أمداد ≈ ٢٫٥ كجم من غالب طعام البلد */
    return { kg: kg, amount: kg * pricePerKg, people: people };
  }
  /* ===================== التخزين والسياق ===================== */
  var api = null, root = null, state = null, timers = [], listeners = [], dataCache = {};
  var DEFAULTS = {
    v: 1,
    place: { name: 'القاهرة', lat: 30.0444, lng: 31.2357, source: 'city' },
    method: 'Egyptian', asr: 'shafi',
    tab: 'today',
    tasbih: { dhikr: 0, count: 0, target: 33, day: '', total: 0 },
    adhkar: { done: {}, fav: [], last: '' },
    wird: { items: null, log: {} },
    fast: {},
    zakat: { goldPrice: 0, silverPrice: 0 },
    faraid: { estate: 0 },
    remind: { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false, morning: false, evening: false, wird: false },
    fired: {}
  };
  function xhrJSON(url, ok, fail) {
    try {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        if (x.status >= 200 && x.status < 300) {
          try { ok(JSON.parse(x.responseText)); } catch (e) { fail(e); }
        } else fail(new Error('HTTP ' + x.status));
      };
      x.send();
    } catch (e) { fail(e); }
  }
  function makeApi(ctx) {
    ctx = ctx || {};
    var memory = {};
    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    return {
      ctx: ctx,
      store: {
        get: function (k, d) {
          try {
            if (ctx.store && typeof ctx.store.get === 'function') {
              var v = ctx.store.get(k, null);
              if (v != null) return v;
              return d;
            }
            var raw = localStorage.getItem('majlis:worship:' + k);
            return raw == null ? d : JSON.parse(raw);
          } catch (e) { return k in memory ? memory[k] : d; }
        },
        set: function (k, v) {
          memory[k] = v;
          try {
            if (ctx.store && typeof ctx.store.set === 'function') return ctx.store.set(k, v);
            localStorage.setItem('majlis:worship:' + k, JSON.stringify(v));
          } catch (e) {}
        }
      },
      toast: function (msg) {
        try {
          if (ctx.toast) return ctx.toast(msg);
          if (api.onToast) return api.onToast(msg);
        } catch (e) {}
      },
      load: function (file, ok, fail) {
        if (dataCache[file]) { if (ok) ok(dataCache[file]); return; }
        var url = BASE + 'data/' + file;
        function done(json) { dataCache[file] = json; if (ok) ok(json); }
        function bad(e) { if (fail) fail(e); }
        function viaXhr() { xhrJSON(url, done, bad); }
        try {
          if (ctx.fetchJSON) {
            var p = ctx.fetchJSON(url);
            if (p && typeof p.then === 'function') { p.then(done, viaXhr); return; }
          }
        } catch (e) {}
        if (typeof fetch === 'function' && typeof Promise !== 'undefined') {
          fetch(url).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
          }).then(done, viaXhr);
          return;
        }
        viaXhr();
      }
    };
  }
  function loadState() {
    var s = api.store.get('state', null);
    if (!s || typeof s !== 'object') s = {};
    var out = JSON.parse(JSON.stringify(DEFAULTS));
    for (var k in out) if (s[k] !== undefined) out[k] = s[k];
    return out;
  }
  function save() { api.store.set('state', state); }
  function today() { return dayKey(new Date()); }

  /* ===================== بيانات ثابتة ===================== */
  var CITIES = [
    ['القاهرة', 30.0444, 31.2357], ['الجيزة', 29.9871, 31.2118], ['الإسكندرية', 31.1992, 29.8952],
    ['طنطا', 30.7834, 30.9983], ['المنصورة', 31.0408, 31.3581], ['الزقازيق', 30.5853, 31.5035],
    ['بنها', 30.4625, 31.1841], ['دمياط', 31.4167, 31.8214], ['بورسعيد', 31.2632, 32.3055],
    ['الإسماعيلية', 30.6044, 32.2771], ['السويس', 29.9745, 32.5371], ['الفيوم', 29.3407, 30.6201],
    ['بني سويف', 28.8383, 30.8545], ['المنيا', 28.2125, 30.9124], ['أسيوط', 27.1833, 31.1854],
    ['سوهاج', 26.5591, 31.6957], ['قنا', 26.2408, 32.9084], ['الأقصر', 25.7021, 32.6472],
    ['أسوان', 24.0911, 32.8973], ['الغردقة', 27.2226, 33.8307], ['مرسى مطروح', 31.3529, 27.2395],
    ['مكة المكرمة', 21.4208, 39.8269], ['المدينة المنورة', 24.4712, 39.6111], ['الرياض', 24.6389, 46.716],
    ['جدة', 21.5504, 39.1742], ['دبي', 25.0743, 55.1886], ['أبوظبي', 24.4538, 54.3774],
    ['الدوحة', 25.3109, 51.5082], ['الكويت', 29.3797, 47.9734], ['المنامة', 26.2235, 50.5822],
    ['مسقط', 23.6124, 58.5938], ['عمّان', 31.9516, 35.924], ['بيروت', 33.8892, 35.5026],
    ['بغداد', 33.3062, 44.3872], ['الخرطوم', 15.5636, 32.5349], ['تونس', 36.8065, 10.1815],
    ['الجزائر', 36.7729, 3.0588], ['الدار البيضاء', 33.5945, -7.62], ['طرابلس', 32.8967, 13.1778],
    ['إستانبول', 41.0064, 28.9759], ['لندن', 51.5074, -0.1278], ['باريس', 48.8589, 2.32],
    ['برلين', 52.5174, 13.3951], ['نيويورك', 40.7127, -74.006], ['تورونتو', 43.6535, -79.3839]
  ];
  var OCCASIONS = [
    { m: 1, d: 1, title: 'رأس السنة الهجرية', note: 'أول أيام شهر محرم' },
    { m: 1, d: 9, title: 'تاسوعاء', note: 'صيامه مستحب' },
    { m: 1, d: 10, title: 'عاشوراء', note: 'صيامه يكفّر سنة ماضية' },
    { m: 3, d: 12, title: 'المولد النبوي', note: 'ذكرى مولد النبي ﷺ' },
    { m: 7, d: 27, title: 'الإسراء والمعراج', note: '' },
    { m: 8, d: 15, title: 'ليلة النصف من شعبان', note: '' },
    { m: 9, d: 1, title: 'أول رمضان', note: 'بداية الصيام' },
    { m: 9, d: 21, title: 'ليلة ٢١ من رمضان', note: 'من ليالي التماس ليلة القدر' },
    { m: 9, d: 23, title: 'ليلة ٢٣ من رمضان', note: 'من ليالي التماس ليلة القدر' },
    { m: 9, d: 25, title: 'ليلة ٢٥ من رمضان', note: 'من ليالي التماس ليلة القدر' },
    { m: 9, d: 27, title: 'ليلة ٢٧ من رمضان', note: 'أرجى ليالي ليلة القدر' },
    { m: 9, d: 29, title: 'ليلة ٢٩ من رمضان', note: 'من ليالي التماس ليلة القدر' },
    { m: 10, d: 1, title: 'عيد الفطر', note: 'أول شوال — لا صيام فيه' },
    { m: 10, d: 2, title: 'صيام الست من شوال', note: 'من ٢ إلى ٦ شوال، من صامها بعد رمضان فكأنما صام الدهر' },
    { m: 12, d: 9, title: 'يوم عرفة', note: 'صيامه يكفّر سنتين لغير الحاج' },
    { m: 12, d: 10, title: 'عيد الأضحى', note: 'يوم النحر' },
    { m: 12, d: 11, title: 'أيام التشريق', note: '١١–١٣ ذو الحجة، لا تُصام إلا للحاج' }
  ];
  var TASBIH_LIST = [
    { text: 'سُبْحَانَ اللَّهِ', target: 33 },
    { text: 'الْحَمْدُ لِلَّهِ', target: 33 },
    { text: 'اللَّهُ أَكْبَرُ', target: 34 },
    { text: 'لَا إِلَهَ إِلَّا اللَّهُ', target: 100 },
    { text: 'أَسْتَغْفِرُ اللَّهَ', target: 100 },
    { text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', target: 100 },
    { text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ', target: 100 }
  ];
  var WIRD_DEFAULT = [
    { id: 'quran', label: 'ورد القرآن', target: 1, unit: 'صفحة' },
    { id: 'morning', label: 'أذكار الصباح', target: 1, unit: 'مرة' },
    { id: 'evening', label: 'أذكار المساء', target: 1, unit: 'مرة' },
    { id: 'kursi', label: 'آية الكرسي', target: 1, unit: 'مرة' },
    { id: 'istighfar', label: 'استغفار', target: 100, unit: 'مرة' },
    { id: 'salawat', label: 'الصلاة على النبي ﷺ', target: 100, unit: 'مرة' }
  ];

  /* ===================== بناء الواجهة ===================== */
  var TABS = [
    { id: 'today', label: 'اليوم', icon: 'sun' },
    { id: 'prayer', label: 'الصلاة', icon: 'clock' },
    { id: 'qibla', label: 'القبلة', icon: 'compass' },
    { id: 'adhkar', label: 'الأذكار', icon: 'book' },
    { id: 'tasbih', label: 'المسبحة', icon: 'beads' },
    { id: 'calc', label: 'الحاسبات', icon: 'calc' },
    { id: 'calendar', label: 'التقويم', icon: 'cal' },
    { id: 'wird', label: 'وردي', icon: 'leaf' }
  ];

  function place() { return state.place || DEFAULTS.place; }
  function times(offsetDays) {
    var d = offsetDays ? addDays(new Date(), offsetDays) : new Date();
    return prayerTimes(d, place().lat, place().lng, state.method, state.asr);
  }
  function nextPrayer() {
    var t = times(0), now = new Date();
    for (var i = 0; i < PRAYER_ORDER.length; i++) {
      var id = PRAYER_ORDER[i];
      if (t[id] && t[id].getTime() > now.getTime()) return { id: id, at: t[id], today: true, times: t };
    }
    var tm = times(1);
    return { id: 'fajr', at: tm.fajr, today: false, times: t, tomorrowTimes: tm };
  }
  function prevPrayer(t) {
    var now = new Date(), last = null;
    for (var i = 0; i < PRAYER_ORDER.length; i++) {
      var id = PRAYER_ORDER[i];
      if (t[id] && t[id].getTime() <= now.getTime()) last = { id: id, at: t[id] };
    }
    if (!last) {
      var y = times(-1);
      last = { id: 'isha', at: y.isha };
    }
    return last;
  }
  function countdown(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    if (h > 0) return ar(h) + ' س ' + ar(pad2(m)) + ' د';
    return ar(m) + ' د ' + ar(pad2(s % 60)) + ' ث';
  }

  function card(title, iconKey, extraCls) {
    var c = el('section', 'mw-card' + (extraCls ? ' ' + extraCls : ''));
    if (title) {
      var hd = el('div', 'mw-card-h');
      if (iconKey) {
        var ic = el('span', 'mw-ic');
        ic.innerHTML = ICONS[iconKey] || ICONS.star;
        hd.appendChild(ic);
      }
      hd.appendChild(el('h3', null, title));
      c.appendChild(hd);
    }
    return c;
  }
  function btn(label, cls, onClick) {
    var b = el('button', 'mw-btn' + (cls ? ' ' + cls : ''));
    b.type = 'button';
    b.textContent = label;
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }
  function chip(text, cls) {
    var s = el('span', 'mw-chip' + (cls ? ' ' + cls : ''));
    s.textContent = text;
    return s;
  }
  function pctBar(p) {
    var w = el('div', 'mw-bar');
    var i = el('i');
    i.style.width = clamp(p, 0, 100) + '%';
    w.appendChild(i);
    return w;
  }

  function buildShell() {
    root.innerHTML = '';
    var head = el('header', 'mw-head');
    var top = el('div', 'mw-head-top');
    var left = el('div', 'mw-brand');
    var mark = el('span', 'mw-mark');
    mark.innerHTML = svg('<path d="M12 3v18M5 21h14M4 7h16M7 7l-3 6h6zM17 7l-3 6h6z"/>', 20);
    left.appendChild(mark);
    var tt = el('div', 'mw-brand-t');
    tt.appendChild(el('b', null, 'عالم العبادة'));
    var sub = el('small', null, '');
    sub.id = 'mwSubDate';
    tt.appendChild(sub);
    left.appendChild(tt);
    top.appendChild(left);
    var placeBtn = el('button', 'mw-place');
    placeBtn.type = 'button';
    placeBtn.id = 'mwPlaceBtn';
    placeBtn.innerHTML = ICONS.pin + '<span>' + (place().name || 'موقعي') + '</span>';
    placeBtn.addEventListener('click', function () { state.tab = 'prayer'; render(); });
    top.appendChild(placeBtn);
    head.appendChild(top);

    var navWrap = el('div', 'mw-tabs-wrap');
    navWrap.id = 'mwTabsWrap';
    var nav = el('nav', 'mw-tabs');
    nav.id = 'mwTabs';
    /* مفيش قصّ على الحرف ومفيش سهم فوق التابات */
    nav.style.webkitMaskImage = 'none';
    nav.style.maskImage = 'none';
    nav.style.paddingLeft = '14px';
    nav.style.paddingRight = '14px';
    TABS.forEach(function (t) {
      var b = el('button', 'mw-tab' + (state.tab === t.id ? ' on' : ''));
      b.type = 'button';
      b.dataset.tab = t.id;
      b.innerHTML = ICONS[t.icon] + '<span>' + t.label + '</span>';
      b.addEventListener('click', function () {
        if (state.tab === t.id) return;
        state.tab = t.id;
        state.ui = {};
        save();
        render();
      });
      nav.appendChild(b);
    });
    navWrap.appendChild(nav);
    var more = el('button', 'mw-tabs-more');
    more.type = 'button';
    more.id = 'mwTabsMore';
    more.setAttribute('aria-label', 'باقي الأقسام');
    more.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
    more.addEventListener('click', function () { scrollTabs(nav, -1); });
    /* الأسهم مش بندخلها الشريط: كانت دايرة غامقة فوق أول تاب. الشريط بيتزحلق باللمس. */
    more.style.display = 'none';
    var prev = el('button', 'mw-tabs-more mw-tabs-prev');
    prev.type = 'button';
    prev.id = 'mwTabsPrev';
    prev.setAttribute('aria-label', 'الأقسام السابقة');
    prev.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';
    prev.addEventListener('click', function () { scrollTabs(nav, 1); });
    prev.style.display = 'none';
    nav.addEventListener('scroll', updateTabsMore, false);
    if (window.addEventListener) {
      var onResize = function () { updateTabsMore(); };
      window.addEventListener('resize', onResize, false);
      listeners.push(function () { window.removeEventListener('resize', onResize, false); });
    }
    head.appendChild(navWrap);
    root.appendChild(head);
    var body = el('div', 'mw-body');
    body.id = 'mwBody';
    body.setAttribute('role', 'main');
    root.appendChild(body);
    var toastWrap = el('div', 'mw-toast');
    toastWrap.id = 'mwToast';
    root.appendChild(toastWrap);
  }
  function scrollTabs(nav, dir) {
    var before = nav.scrollLeft || 0;
    var step = 150;
    nav.scrollLeft = before + dir * step;
    if ((nav.scrollLeft || 0) === before) nav.scrollLeft = before - dir * step;
    updateTabsMore();
  }
  var tabsSig = '', centeredFor = null, scrollOpts = null;
  function contentWidth(nav, st) {
    var kids = nav.children, w = 0, i;
    for (i = 0; i < kids.length; i++) {
      var r = kids[i].getBoundingClientRect ? kids[i].getBoundingClientRect() : null;
      if (r) w += r.width;
    }
    if (st) w += (parseFloat(st.paddingLeft) || 0) + (parseFloat(st.paddingRight) || 0);
    return w;
  }
  function updateTabsMore() {
    var nav = document.getElementById('mwTabs');
    var wrap = document.getElementById('mwTabsWrap');
    var btn = document.getElementById('mwTabsMore');
    var prv = document.getElementById('mwTabsPrev');
    if (!nav || !btn || !wrap) return;
    var cw = nav.clientWidth || 0;
    var sw = nav.scrollWidth || 0;
    /* لو التنسيقات وصلت لكن scrollWidth مش دقيق، نقيس عرض المحتوى — بس بعد ما flex يبقى مطبّق */
    var st = window.getComputedStyle ? window.getComputedStyle(nav) : null;
    var disp = st ? st.display : '';
    if ((disp === 'flex' || disp === '-webkit-flex' || disp === 'inline-flex') && sw - cw < 1) {
      var cwid = contentWidth(nav, st);
      if (cwid - cw > 8) sw = cwid;
    }
    var max = sw - cw;
    var pos = Math.abs(nav.scrollLeft || 0);
    var showMore = cw > 0 && max > 8 && pos < max - 8;
    var showPrev = cw > 0 && max > 8 && pos > 8;
    btn.style.display = showMore ? 'flex' : 'none';
    if (prv) prv.style.display = showPrev ? 'flex' : 'none';
    wrap.className = 'mw-tabs-wrap' + (showMore ? ' more' : '') + (showPrev ? ' back' : '');
    return showMore || showPrev;
  }
  function supportsScrollOpts() {
    if (scrollOpts !== null) return scrollOpts;
    scrollOpts = false;
    try {
      var o = {};
      Object.defineProperty(o, 'block', { get: function () { scrollOpts = true; return 'nearest'; } });
      var d = document.createElement('div');
      if (d.scrollIntoView) d.scrollIntoView(o);
    } catch (e) { scrollOpts = false; }
    return scrollOpts;
  }
  function centerTab(nav) {
    nav = nav || document.getElementById('mwTabs');
    if (!nav) return;
    var btn = nav.querySelector ? nav.querySelector('.mw-tab.on') : null;
    if (!btn || !nav.getBoundingClientRect) return;
    if (supportsScrollOpts()) {
      try { btn.scrollIntoView({ block: 'nearest', inline: 'center' }); updateTabsMore(); return; } catch (e) {}
    }
    var nr = nav.getBoundingClientRect(), br = btn.getBoundingClientRect();
    if (!nr.width) return;
    var delta = (br.left + br.width / 2) - (nr.left + nr.width / 2);
    if (Math.abs(delta) < 3) return;
    var start = nav.scrollLeft || 0;
    nav.scrollLeft = start + delta;
    var nr2 = nav.getBoundingClientRect(), br2 = btn.getBoundingClientRect();
    if (br2.left < nr2.left - 2 || br2.right > nr2.right + 2) nav.scrollLeft = start - delta;
    updateTabsMore();
  }
  function maybeCenter(nav) {
    if (centeredFor === state.tab) return;
    centeredFor = state.tab;
    centerTab(nav);
  }
  /* مراقبة مقاس الشريط: التنسيقات بتوصل بعد التركيب، والأجهزة القديمة مش فيها ResizeObserver */
  function startTabsWatch() {
    var nav = document.getElementById('mwTabs');
    if (!nav) return;
    function check() {
      var n = document.getElementById('mwTabs');
      if (!n) return;
      var sig = (n.clientWidth || 0) + 'x' + (n.scrollWidth || 0);
      if (sig === tabsSig) return;
      tabsSig = sig;
      updateTabsMore();
      centeredFor = null;
      maybeCenter(n);
    }
    if (window.ResizeObserver) {
      try {
        var ro = new window.ResizeObserver(check);
        ro.observe(nav);
        listeners.push(function () { try { ro.disconnect(); } catch (e) {} });
      } catch (e) {}
    }
    var n = 0, slow = null;
    var iv = setInterval(function () {
      check();
      if (++n > 30) {
        clearInterval(iv);
        /* مرحلة تانية أبطأ: لو الصفحة كانت مخفية وقت التركيب أو المستخدم فتحها متأخر */
        var m = 0;
        slow = setInterval(function () { check(); if (++m > 40) clearInterval(slow); }, 2000);
        timers.push(slow);
      }
    }, 400);
    timers.push(iv);
    listeners.push(function () { clearInterval(iv); if (slow) clearInterval(slow); });
    if (document.addEventListener) {
      var onVis = function () { if (!document.hidden) check(); };
      document.addEventListener('visibilitychange', onVis, false);
      listeners.push(function () { document.removeEventListener('visibilitychange', onVis, false); });
    }
    if (document.readyState !== 'complete' && window.addEventListener) {
      var onLoad = function () { check(); };
      window.addEventListener('load', onLoad, false);
      listeners.push(function () { window.removeEventListener('load', onLoad, false); });
    }
    try {
      if (document.fonts && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(function () { check(); });
    } catch (e) {}
    check();
  }
  function setSubDate() {
    var s = document.getElementById('mwSubDate');
    if (!s) return;
    var h = hijriOf(new Date());
    s.textContent = hijriLabel(h, true) + ' • ' + WEEKDAYS[new Date().getDay()];
  }
  function render() {
    var body = document.getElementById('mwBody');
    if (!body) return;
    body.innerHTML = '';
    body.scrollTop = 0;
    setSubDate();
    var nav = document.getElementById('mwTabs');
    if (nav) {
      Array.prototype.forEach.call(nav.children, function (b) {
        b.classList.toggle('on', b.dataset.tab === state.tab);
      });
    }
    var fn = {
      today: renderToday, prayer: renderPrayer, qibla: renderQibla,
      adhkar: renderAdhkar, tasbih: renderTasbih, calc: renderCalc,
      calendar: renderCalendar, wird: renderWird
    }[state.tab] || renderToday;
    var frag = fn();
    if (frag) body.appendChild(frag);
    updateTabsMore();
    maybeCenter();
  }
  function toast(msg) {
    var w = document.getElementById('mwToast');
    if (!w) { api.toast(msg); return; }
    var t = el('div', 'mw-toast-i', msg);
    w.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 2200);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2700);
  }

  /* ===================== اليوم ===================== */
  function renderToday() {
    var f = document.createDocumentFragment();
    var np = nextPrayer();
    var t = np.times;
    var hero = el('section', 'mw-hero');
    var hTop = el('div', 'mw-hero-top');
    hTop.appendChild(el('span', 'mw-hero-k', np.id === 'sunrise' ? 'الشروق' : 'الصلاة القادمة'));
    hTop.appendChild(chip(place().name || 'موقعي', 'ghost'));
    hero.appendChild(hTop);
    var hName = el('div', 'mw-hero-name');
    hName.textContent = PRAYER_NAMES[np.id] + (np.today ? '' : ' (بكرة)');
    hero.appendChild(hName);
    var hTime = el('div', 'mw-hero-time');
    hTime.textContent = fmtClock(np.at);
    hero.appendChild(hTime);
    var hCd = el('div', 'mw-hero-cd');
    hCd.id = 'mwCountdown';
    hCd.textContent = 'باقي ' + countdown(np.at.getTime() - Date.now());
    hero.appendChild(hCd);
    var prev = prevPrayer(t);
    var span = Math.max(1, np.at.getTime() - prev.at.getTime());
    var done = clamp((Date.now() - prev.at.getTime()) / span * 100, 0, 100);
    hero.appendChild(pctBar(done));
    var hFoot = el('div', 'mw-hero-foot');
    hFoot.appendChild(el('span', null, 'من ' + PRAYER_NAMES[prev.id] + ' ' + fmtClock(prev.at)));
    hFoot.appendChild(el('span', null, 'إلى ' + PRAYER_NAMES[np.id] + ' ' + fmtClock(np.at)));
    hero.appendChild(hFoot);
    f.appendChild(hero);

    var timesCard = card('مواقيت اليوم', 'clock');
    var list = el('div', 'mw-ptimes');
    PRAYER_ORDER.forEach(function (id) {
      var row = el('div', 'mw-ptime' + (id === np.id ? ' next' : ''));
      row.appendChild(el('span', 'mw-ptime-n', PRAYER_NAMES[id]));
      row.appendChild(el('span', 'mw-ptime-t', fmtClock(t[id])));
      list.appendChild(row);
    });
    timesCard.appendChild(list);
    var note = el('p', 'mw-note');
    note.textContent = 'حساب فلكي على جهازك — ' + (METHODS[state.method] || METHODS.Egyptian).name +
      ' • العصر: مذهب ' + (state.asr === 'hanafi' ? 'الحنفي' : 'الشافعي');
    timesCard.appendChild(note);
    f.appendChild(timesCard);

    var hCard = card('التاريخ الهجري', 'moon');
    var hn = hijriOf(new Date());
    var hRow = el('div', 'mw-hijri-row');
    hRow.appendChild(el('b', null, hijriLabel(hn, true)));
    hRow.appendChild(el('span', null, WEEKDAYS[new Date().getDay()] + ' • ' + gregLabel(new Date())));
    hCard.appendChild(hRow);
    var occ = occasionOn(hn.m, hn.d);
    if (occ) {
      var oc = el('div', 'mw-occ-inline');
      oc.appendChild(chip('مناسبة', 'gold'));
      oc.appendChild(el('span', null, occ.title + (occ.note ? ' — ' + occ.note : '')));
      hCard.appendChild(oc);
    }
    f.appendChild(hCard);

    /* الورد */
    var w = wirdProgress();
    var wCard = card('ورد اليوم', 'leaf');
    var wRow = el('div', 'mw-wird-mini');
    var ring = el('div', 'mw-ring');
    ring.style.setProperty('--p', w.pct.toFixed(1));
    ring.innerHTML = '<b>' + ar(Math.round(w.pct)) + '٪</b>';
    wRow.appendChild(ring);
    var wTxt = el('div', 'mw-wird-txt');
    wTxt.appendChild(el('b', null, ar(w.done) + ' من ' + ar(w.total) + ' ورد'));
    wTxt.appendChild(el('small', null, w.pct >= 100 ? 'تم ورد اليوم — تقبل الله' : 'لسه فاضل ' + ar(w.total - w.done)));
    wRow.appendChild(wTxt);
    wCard.appendChild(wRow);
    wCard.appendChild(btn('افتح وردي', 'ghost full', function () { state.tab = 'wird'; save(); render(); }));
    f.appendChild(wCard);

    /* الأذكار السريعة */
    var aCard = card('أذكار دلوقتي', 'book');
    var h = new Date().getHours();
    var quick = (h >= 4 && h < 15) ? 'morning' : 'evening';
    var qWrap = el('div', 'mw-quick');
    [['morning', 'أذكار الصباح'], ['evening', 'أذكار المساء'], ['sleep', 'أذكار النوم'], ['after_prayer', 'أذكار بعد الصلاة']].forEach(function (pair) {
      var b = el('button', 'mw-quick-b' + (pair[0] === quick ? ' hot' : ''));
      b.type = 'button';
      b.textContent = pair[1];
      b.addEventListener('click', function () { openSet(pair[0]); });
      qWrap.appendChild(b);
    });
    aCard.appendChild(qWrap);
    f.appendChild(aCard);

    var fCard = card('الصيام', 'leaf');
    var fRow = el('div', 'mw-fast-mini');
    var ft = fastInfo(new Date());
    fRow.appendChild(el('b', null, ft.title));
    fRow.appendChild(el('small', null, ft.note));
    fCard.appendChild(fRow);
    fCard.appendChild(btn(ft.isFasted ? 'مسجّل صيام اليوم ✓' : 'سجّل صيام اليوم', ft.isFasted ? 'ghost full' : 'gold full', function () {
      toggleFast(new Date(), ft.type || 'sunnah');
      render();
    }));
    f.appendChild(fCard);

    return f;
  }

  /* ===================== الصلاة ===================== */
  function renderPrayer() {
    var f = document.createDocumentFragment();
    var c = card('الموقع والحساب', 'pin');
    var sel = el('select', 'mw-select');
    var optGps = el('option', null, 'موقعي الحالي (GPS)');
    optGps.value = '__gps';
    sel.appendChild(optGps);
    CITIES.forEach(function (ci) {
      var o = el('option', null, ci[0]);
      o.value = ci[0];
      sel.appendChild(o);
    });
    sel.value = place().source === 'gps' ? '__gps' : (place().name || 'القاهرة');
    sel.addEventListener('change', function () {
      if (sel.value === '__gps') { useGps(); return; }
      var ci = CITIES.filter(function (x) { return x[0] === sel.value; })[0];
      if (ci) {
        state.place = { name: ci[0], lat: ci[1], lng: ci[2], source: 'city' };
        save(); render();
      }
    });
    c.appendChild(sel);

    var row2 = el('div', 'mw-two');
    var mSel = el('select', 'mw-select');
    Object.keys(METHODS).forEach(function (k) {
      var o = el('option', null, METHODS[k].name);
      o.value = k;
      mSel.appendChild(o);
    });
    mSel.value = state.method;
    mSel.addEventListener('change', function () { state.method = mSel.value; save(); render(); });
    row2.appendChild(mSel);
    var aSel = el('select', 'mw-select');
    [['shafi', 'العصر: الشافعي'], ['hanafi', 'العصر: الحنفي']].forEach(function (p) {
      var o = el('option', null, p[1]); o.value = p[0]; aSel.appendChild(o);
    });
    aSel.value = state.asr;
    aSel.addEventListener('change', function () { state.asr = aSel.value; save(); render(); });
    row2.appendChild(aSel);
    c.appendChild(row2);
    c.appendChild(btn('تحديث الموقع من الـGPS', 'ghost full', useGps));
    f.appendChild(c);

    var t = times(0);
    var np = nextPrayer();
    var tc = card('مواقيت اليوم', 'clock');
    var grid = el('div', 'mw-ptimes big');
    PRAYER_ORDER.forEach(function (id) {
      var row = el('div', 'mw-ptime' + (id === np.id ? ' next' : ''));
      row.appendChild(el('span', 'mw-ptime-n', PRAYER_NAMES[id]));
      row.appendChild(el('span', 'mw-ptime-t', fmtClock(t[id])));
      if (id !== 'sunrise') {
        var bell = el('button', 'mw-bell' + (state.remind[id] ? ' on' : ''));
        bell.type = 'button';
        bell.title = 'تنبيه ' + PRAYER_NAMES[id];
        bell.innerHTML = ICONS.bell;
        bell.addEventListener('click', function () { toggleRemind(id); render(); });
        row.appendChild(bell);
      }
      grid.appendChild(row);
    });
    tc.appendChild(grid);
    var p2 = el('p', 'mw-note');
    p2.textContent = 'المواقيت محسوبة على جهازك من إحداثيات ' + place().name + '. الفروق الدقيقة بين التقاويم سببها زوايا الفجر والعشاء والمعاملات المحلية، فارجع لتقويم مسجدك عند الشك.';
    tc.appendChild(p2);
    f.appendChild(tc);

    var tom = times(1);
    var nc = card('بكرة', 'sun');
    var nl = el('div', 'mw-ptimes');
    ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach(function (id) {
      var row = el('div', 'mw-ptime');
      row.appendChild(el('span', 'mw-ptime-n', PRAYER_NAMES[id]));
      row.appendChild(el('span', 'mw-ptime-t', fmtClock(tom[id])));
      nl.appendChild(row);
    });
    nc.appendChild(nl);
    f.appendChild(nc);
    return f;
  }

  function useGps() {
    if (!navigator.geolocation) { toast('جهازك مش بيدعم تحديد الموقع'); return; }
    toast('بندوّر على موقعك…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      state.place = {
        name: 'موقعي الحالي', lat: pos.coords.latitude, lng: pos.coords.longitude, source: 'gps'
      };
      save();
      toast('تم تحديد موقعك');
      render();
    }, function () {
      toast('مقدرناش نجيب موقعك — اختار مدينتك من القائمة');
    }, { timeout: 12000, maximumAge: 600000 });
  }

  function toggleRemind(id) {
    state.remind[id] = !state.remind[id];
    if (state.remind[id] && 'Notification' in window && Notification.permission === 'default') {
      try { Notification.requestPermission(); } catch (e) {}
    }
    save();
    toast(state.remind[id] ? 'التنبيه اتظبط — بيشتغل والصفحة مفتوحة' : 'التنبيه اتقفل');
  }

  /* ===================== القبلة ===================== */
  var compassState = { heading: null, handler: null };
  function renderQibla() {
    var f = document.createDocumentFragment();
    var p = place();
    var bearing = qiblaBearing(p.lat, p.lng);
    var dist = distanceToKaaba(p.lat, p.lng);
    var c = card('اتجاه القبلة', 'compass');
    var dial = el('div', 'mw-dial');
    dial.id = 'mwDial';
    var svgNS = 'http://www.w3.org/2000/svg';
    dial.innerHTML = '<svg viewBox="0 0 200 200" width="260" height="260" class="mw-dial-svg">' +
      '<circle cx="100" cy="100" r="94" class="mw-dial-ring"/>' +
      '<circle cx="100" cy="100" r="72" class="mw-dial-inner"/>' +
      '<g id="mwDialRose">' +
      '<text x="100" y="22" class="mw-dial-n">ش</text>' +
      '<text x="100" y="188" class="mw-dial-n">ج</text>' +
      '<text x="14" y="106" class="mw-dial-n">غ</text>' +
      '<text x="182" y="106" class="mw-dial-n">ق</text>' +
      '</g>' +
      '<g id="mwNeedle" transform="rotate(0 100 100)">' +
      '<path d="M100 30 L110 100 L100 112 L90 100 Z" class="mw-needle"/>' +
      '</g>' +
      '<circle cx="100" cy="100" r="7" class="mw-dial-hub"/>' +
      '</svg>';
    c.appendChild(dial);
    var deg = el('div', 'mw-qibla-deg');
    deg.id = 'mwQiblaDeg';
    deg.textContent = ar(Math.round(bearing)) + '° من الشمال';
    c.appendChild(deg);
    var hint = el('p', 'mw-note');
    hint.id = 'mwQiblaHint';
    hint.textContent = 'المسافة للكعبة: ' + ar(Math.round(dist)) + ' كم • ' + dirName(bearing);
    c.appendChild(hint);
    var compassBtn = btn('شغّل البوصلة', 'gold full', function () {
      startCompass(function (h) {
        compassState.heading = h;
        updateNeedle(bearing);
      });
    });
    c.appendChild(compassBtn);
    var n2 = el('p', 'mw-note');
    n2.textContent = 'لو البوصلة مش متاحة أو الرقم مش ثابت: حرّك الموبايل على شكل ٨ لتظبيط الحساس، وابعد عن المعادن. الاتجاه الظاهر محسوب من إحداثياتك مباشرة حتى بدون بوصلة.';
    c.appendChild(n2);
    f.appendChild(c);
    var c2 = card('كيف تستخدمها', 'compass');
    var ul = el('div', 'mw-steps');
    ['حط الموبايل أفقي على إيدك بعيد عن أي حديد.',
      'خلّي السهم الذهبي قدامك بالظبط.',
      'السهم بيشاور على اتجاه الكعبة من مكانك أنت.'].forEach(function (s, i) {
      var r = el('div', 'mw-step');
      r.appendChild(el('b', null, ar(i + 1)));
      r.appendChild(el('span', null, s));
      ul.appendChild(r);
    });
    c2.appendChild(ul);
    f.appendChild(c2);
    setTimeout(function () { updateNeedle(bearing); }, 30);
    return f;
  }
  function dirName(b) {
    var names = ['الشمال', 'شمال شرق', 'الشرق', 'جنوب شرق', 'الجنوب', 'جنوب غرب', 'الغرب', 'شمال غرب'];
    return names[Math.round(b / 45) % 8];
  }
  function updateNeedle(bearing) {
    var needle = document.getElementById('mwNeedle');
    var rose = document.getElementById('mwDialRose');
    if (!needle) return;
    var heading = compassState.heading == null ? 0 : compassState.heading;
    var rot = bearing - heading;
    needle.setAttribute('transform', 'rotate(' + rot.toFixed(1) + ' 100 100)');
    if (rose) rose.setAttribute('transform', 'rotate(' + (-heading).toFixed(1) + ' 100 100)');
    var hint = document.getElementById('mwQiblaHint');
    if (hint && compassState.heading != null) {
      hint.textContent = 'بوصلة الجهاز: ' + ar(Math.round(heading)) + '° • القبلة على ' + ar(Math.round(bearing)) + '° (' + dirName(bearing) + ')';
    }
  }
  function startCompass(cb) {
    function onOrient(e) {
      var h = null;
      if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
      else if (typeof e.alpha === 'number') h = (360 - e.alpha) % 360;
      if (h != null && !isNaN(h)) cb(h);
    }
    if (compassState.handler) {
      window.removeEventListener('deviceorientationabsolute', compassState.handler, true);
      window.removeEventListener('deviceorientation', compassState.handler, true);
    }
    compassState.handler = onOrient;
    listeners.push(function () {
      window.removeEventListener('deviceorientationabsolute', onOrient, true);
      window.removeEventListener('deviceorientation', onOrient, true);
    });
    var attach = function () {
      if ('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute', onOrient, true);
      window.addEventListener('deviceorientation', onOrient, true);
      toast('البوصلة اشتغلت — حرّك الموبايل على شكل ٨ لو الرقم مش ثابت');
    };
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        var pr = DeviceOrientationEvent.requestPermission();
        if (pr && typeof pr.then === 'function') {
          pr.then(function (r) {
            if (r === 'granted') attach();
            else toast('محتاج إذن الحساسات من إعدادات المتصفح');
          }, function () { toast('مش قادر أطلب إذن الحساسات'); });
        } else attach();
      } catch (e) { toast('مش قادر أطلب إذن الحساسات'); }
    } else if (typeof DeviceOrientationEvent !== 'undefined') {
      attach();
    } else {
      toast('جهازك مافيهوش بوصلة — استخدم الزاوية المكتوبة');
    }
  }
  /* ===================== الأذكار ===================== */
  function adhkarDone() { return state.adhkar.done || (state.adhkar.done = {}); }
  function itemDone(setId, itemId) {
    var d = adhkarDone()[setId];
    return d && d[itemId] ? d[itemId] : 0;
  }
  function setDoneCount(set) {
    var n = 0;
    set.items.forEach(function (it) { if (itemDone(set.id, it.id) >= (it.count || 1)) n++; });
    return n;
  }
  function bumpItem(set, item) {
    var d = adhkarDone();
    if (!d[set.id]) d[set.id] = {};
    var cur = d[set.id][item.id] || 0;
    var max = item.count || 1;
    cur = cur + 1;
    if (cur > max) cur = 0;
    d[set.id][item.id] = cur;
    save();
    return cur;
  }
  function isFav(setId, itemId) {
    return (state.adhkar.fav || []).indexOf(setId + '/' + itemId) >= 0;
  }
  function toggleFav(setId, itemId) {
    var k = setId + '/' + itemId;
    var fav = state.adhkar.fav || [];
    var i = fav.indexOf(k);
    if (i >= 0) fav.splice(i, 1); else fav.push(k);
    state.adhkar.fav = fav;
    save();
  }
  function openSet(id) {
    state.ui = { set: id };
    state.tab = 'adhkar';
    state.adhkar.last = id;
    save();
    render();
    var body = document.getElementById('mwBody');
    if (body) body.scrollTop = 0;
  }

  function allSets() {
    var core = dataCache['adhkar.json'];
    var duas = dataCache['duas.json'];
    var out = [];
    if (core) out = out.concat(core.sets);
    if (duas) out = out.concat(duas.sets);
    return out;
  }
  function findSet(id) {
    return allSets().filter(function (s) { return s.id === id; })[0];
  }

  function renderAdhkar() {
    var f = document.createDocumentFragment();
    if (!dataCache['adhkar.json']) {
      var loadCard = card('الأذكار', 'book');
      loadCard.appendChild(el('p', 'mw-note', 'بنجهّز الأذكار…'));
      f.appendChild(loadCard);
      api.load('adhkar.json', function () { if (state.tab === 'adhkar') render(); },
        function () { toast('مقدرناش نحمّل الأذكار — اتأكد من النت'); });
      return f;
    }
    if (state.ui && state.ui.set) return renderSet(state.ui.set);

    /* شريط البحث والمفضلة */
    var top = el('div', 'mw-ahk-top');
    var search = el('input', 'mw-input');
    search.type = 'search';
    search.placeholder = 'دوّر على ذكر أو دعاء…';
    search.value = (state.ui && state.ui.q) || '';
    search.addEventListener('input', function () {
      state.ui = state.ui || {};
      state.ui.q = search.value;
      var list = document.getElementById('mwAhkList');
      if (list) fillAdhkarList(list, search.value);
    });
    top.appendChild(search);
    f.appendChild(top);

    var setsCard = card('المجموعات', 'book');
    var grid = el('div', 'mw-sets');
    var sets = allSets();
    sets.forEach(function (s) {
      var done = setDoneCount(s);
      var total = s.items.length;
      var b = el('button', 'mw-set');
      b.type = 'button';
      var hd = el('div', 'mw-set-h');
      hd.appendChild(el('b', null, s.title));
      hd.appendChild(el('small', null, ar(done) + ' من ' + ar(total)));
      b.appendChild(hd);
      if (s.subtitle) b.appendChild(el('span', 'mw-set-s', s.subtitle));
      b.appendChild(pctBar(total ? done / total * 100 : 0));
      b.addEventListener('click', function () { openSet(s.id); });
      grid.appendChild(b);
    });
    setsCard.appendChild(grid);
    if (!dataCache['duas.json']) {
      var more = btn('هات الأدعية المصنفة', 'ghost full', function () {
        api.load('duas.json', function () { render(); }, function () { toast('مقدرناش نحمّل الأدعية'); });
      });
      setsCard.appendChild(more);
    }
    f.appendChild(setsCard);

    var favSlot = el('div', 'mw-fav-slot');
    favSlot.id = 'mwFavSlot';
    f.appendChild(favSlot);

    var listCard = card('نتيجة البحث', 'star');
    listCard.id = 'mwAhkSearchCard';
    var list = el('div', 'mw-ahk-list');
    list.id = 'mwAhkList';
    listCard.appendChild(list);
    f.appendChild(listCard);
    setTimeout(function () { fillAdhkarList(list, (state.ui && state.ui.q) || ''); }, 0);
    return f;
  }

  function fillAdhkarList(host, q) {
    host.innerHTML = '';
    var cardHost = document.getElementById('mwAhkSearchCard');
    q = (q || '').trim();
    if (!q) {
      if (cardHost) cardHost.style.display = 'none';
      /* المفضلة تظهر في الهوم بدل البحث */
      var slot = document.getElementById('mwFavSlot');
      if (slot) {
        slot.innerHTML = '';
        var fav = state.adhkar.fav || [];
        if (fav.length) {
          var fc = card('المفضلة', 'star');
          var fl = el('div', 'mw-ahk-list');
          fav.forEach(function (k) {
            var parts = k.split('/');
            var st = findSet(parts[0]);
            if (!st) return;
            var it = st.items.filter(function (x) { return x.id === parts[1]; })[0];
            if (!it) return;
            fl.appendChild(adhkarRow(st, it, true));
          });
          fc.appendChild(fl);
          slot.appendChild(fc);
        }
      }
      return;
    }
    if (cardHost) cardHost.style.display = '';
    var norm = function (t) { return (t || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا'); };
    var nq = norm(q);
    var hits = 0;
    allSets().forEach(function (s) {
      s.items.forEach(function (it) {
        if (hits > 60) return;
        if (norm(it.text).indexOf(nq) >= 0 || norm(s.title).indexOf(nq) >= 0) {
          hits++;
          var row = adhkarRow(s, it, false);
          row.classList.add('search');
          host.appendChild(row);
        }
      });
    });
    if (!hits) host.appendChild(el('p', 'mw-note', 'مفيش نتيجة للكلمة دي'));
  }

  function adhkarRow(set, item, compact) {
    var row = el('div', 'mw-dhikr');
    var txt = el('p', 'mw-dhikr-t');
    txt.textContent = item.text;
    row.appendChild(txt);
    if (item.note && !compact) row.appendChild(el('p', 'mw-dhikr-n', item.note));
    var bar = el('div', 'mw-dhikr-bar');
    var cur = itemDone(set.id, item.id);
    var max = item.count || 1;
    var cnt = el('button', 'mw-count' + (cur >= max ? ' done' : ''));
    cnt.type = 'button';
    cnt.innerHTML = (cur >= max ? ICONS.check : '') + '<span>' + ar(cur) + ' من ' + ar(max) + '</span>';
    cnt.addEventListener('click', function () {
      var n = bumpItem(set, item);
      var full = n >= (item.count || 1);
      cnt.innerHTML = (full ? ICONS.check : '') + '<span>' + ar(n) + ' من ' + ar(item.count || 1) + '</span>';
      cnt.classList.toggle('done', full);
      if (full) { try { if (navigator.vibrate) navigator.vibrate(25); } catch (e) {} }
      if (state.ui && state.ui.set) updateSetProgress();
    });
    bar.appendChild(cnt);
    var star = el('button', 'mw-star' + (isFav(set.id, item.id) ? ' on' : ''));
    star.type = 'button';
    star.innerHTML = ICONS.star;
    star.title = 'أضف للمفضلة';
    star.addEventListener('click', function () {
      toggleFav(set.id, item.id);
      star.classList.toggle('on');
      toast(isFav(set.id, item.id) ? 'اتضاف للمفضلة' : 'اتشال من المفضلة');
    });
    bar.appendChild(star);
    row.appendChild(bar);
    if (item.source) {
      var d = el('details', 'mw-src');
      var sm = el('summary', null, 'المصدر');
      d.appendChild(sm);
      d.appendChild(el('p', null, item.source));
      row.appendChild(d);
    }
    return row;
  }

  function updateSetProgress() {
    var s = findSet(state.ui.set);
    if (!s) return;
    var done = setDoneCount(s);
    var bar = document.getElementById('mwSetBar');
    var lab = document.getElementById('mwSetCount');
    if (bar) bar.firstChild.style.width = (done / s.items.length * 100) + '%';
    if (lab) lab.textContent = ar(done) + ' من ' + ar(s.items.length);
  }

  function renderSet(id) {
    var f = document.createDocumentFragment();
    var s = findSet(id);
    if (!s) { state.ui = {}; return renderAdhkar(); }
    var head = el('div', 'mw-set-head');
    var back = el('button', 'mw-back');
    back.type = 'button';
    back.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span>الأذكار</span>';
    back.addEventListener('click', function () { state.ui = {}; save(); render(); });
    head.appendChild(back);
    f.appendChild(head);

    var c = card(null, null, 'mw-set-card');
    c.appendChild(el('h2', 'mw-set-title', s.title));
    if (s.subtitle) c.appendChild(el('p', 'mw-set-sub', s.subtitle));
    var bar = pctBar(setDoneCount(s) / s.items.length * 100);
    bar.id = 'mwSetBar';
    c.appendChild(bar);
    var lab = el('div', 'mw-set-count');
    lab.id = 'mwSetCount';
    lab.textContent = ar(setDoneCount(s)) + ' من ' + ar(s.items.length);
    c.appendChild(lab);
    var actions = el('div', 'mw-two');
    actions.appendChild(btn('أعد من الأول', 'ghost', function () {
      adhkarDone()[s.id] = {};
      save(); render();
    }));
    actions.appendChild(btn('رجوع للمجموعات', 'gold', function () {
      state.ui = {}; save(); render();
    }));
    c.appendChild(actions);
    f.appendChild(c);

    var list = el('div', 'mw-dhikr-list');
    s.items.forEach(function (it) { list.appendChild(adhkarRow(s, it)); });
    f.appendChild(list);

    var srcNote = el('p', 'mw-note mw-foot');
    srcNote.textContent = 'النصوص منقولة كما هي من مصادرها المذكورة مع كل ذكر، من غير إضافة أو تفسير.';
    f.appendChild(srcNote);
    return f;
  }

  /* ===================== المسبحة ===================== */
  function tasbihState() {
    var t = state.tasbih;
    if (t.day !== today()) {
      t.day = today();
      t.count = 0;
      if (typeof t.total !== 'number') t.total = 0;
      save();
    }
    return t;
  }
  function renderTasbih() {
    var f = document.createDocumentFragment();
    var t = tasbihState();
    var dhikr = TASBIH_LIST[t.dhikr] || TASBIH_LIST[0];

    var c = card(null, null, 'mw-tasbih-card');
    var dText = el('p', 'mw-tasbih-text');
    dText.textContent = dhikr.text;
    c.appendChild(dText);

    var big = el('button', 'mw-tasbih-big');
    big.type = 'button';
    var ring = el('div', 'mw-tasbih-ring');
    ring.style.setProperty('--p', clamp(t.count / t.target * 100, 0, 100));
    ring.innerHTML = '<b>' + ar(t.count) + '</b><small>من ' + ar(t.target) + '</small>';
    big.appendChild(ring);
    c.appendChild(big);

    var hint = el('p', 'mw-note center');
    hint.id = 'mwTasbihHint';
    hint.textContent = t.count >= t.target ? 'تم العدد — تقبل الله' : 'دوس على الدايرة تعدّ';
    c.appendChild(hint);

    var actions = el('div', 'mw-two');
    actions.appendChild(btn('تصفير', 'ghost', function () {
      t.count = 0; save(); render();
    }));
    actions.appendChild(btn('خلصت الجولة', 'gold', function () {
      t.total = (t.total || 0) + t.count;
      t.count = 0;
      save(); render();
      toast('اتحسبت ' + ar(t.total) + ' تسبيحة النهاردة');
    }));
    c.appendChild(actions);

    var daily = el('div', 'mw-tasbih-daily');
    daily.appendChild(el('span', null, 'إجمالي النهاردة: ' + ar((t.total || 0) + t.count)));
    c.appendChild(daily);

    big.addEventListener('click', function () {
      t.count++;
      if (t.count > t.target) t.count = 0;
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
      ring.style.setProperty('--p', clamp(t.count / t.target * 100, 0, 100));
      ring.innerHTML = '<b>' + ar(t.count) + '</b><small>من ' + ar(t.target) + '</small>';
      hint.textContent = t.count >= t.target ? 'تم العدد — تقبل الله' : 'دوس على الدايرة تعدّ';
      if (t.count === t.target) {
        try { if (navigator.vibrate) navigator.vibrate([30, 60, 30]); } catch (e) {}
      }
      save();
    });
    f.appendChild(c);

    var pick = card('اختار الذكر', 'beads');
    var chips = el('div', 'mw-chips');
    TASBIH_LIST.forEach(function (d, i) {
      var b = el('button', 'mw-chip-b' + (i === t.dhikr ? ' on' : ''));
      b.type = 'button';
      b.textContent = d.text;
      b.addEventListener('click', function () {
        t.dhikr = i; t.target = d.target; t.count = 0;
        save(); render();
      });
      chips.appendChild(b);
    });
    pick.appendChild(chips);
    var tg = el('div', 'mw-chips');
    [33, 34, 100, 1000].forEach(function (n) {
      var b = el('button', 'mw-chip-b sm' + (t.target === n ? ' on' : ''));
      b.type = 'button';
      b.textContent = ar(n);
      b.addEventListener('click', function () { t.target = n; t.count = 0; save(); render(); });
      tg.appendChild(b);
    });
    pick.appendChild(el('p', 'mw-note', 'العدد المستهدف:'));
    pick.appendChild(tg);
    f.appendChild(pick);

    var fc = card('فضل الذكر', 'heart');
    var ul = el('div', 'mw-steps');
    ['«كلمتان خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن: سبحان الله وبحمده، سبحان الله العظيم» — متفق عليه.',
      '«من قال سبحان الله وبحمده في يوم مائة مرة حُطّت خطاياه وإن كانت مثل زبد البحر» — متفق عليه.',
      'التسبيح بعد الصلوات: ٣٣ تسبيحة و٣٣ تحميدة و٣٤ تكبيرة — متفق عليه.'].forEach(function (s) {
      ul.appendChild(el('p', 'mw-hadith', s));
    });
    fc.appendChild(ul);
    f.appendChild(fc);
    return f;
  }
  /* ===================== الحاسبات ===================== */
  function seg(options, value, onPick) {
    var w = el('div', 'mw-seg');
    options.forEach(function (o) {
      var b = el('button', 'mw-seg-b' + (o[0] === value ? ' on' : ''));
      b.type = 'button';
      b.textContent = o[1];
      b.addEventListener('click', function () { onPick(o[0]); });
      w.appendChild(b);
    });
    return w;
  }
  function field(label, value, onInput, opts) {
    opts = opts || {};
    var w = el('label', 'mw-field');
    w.appendChild(el('span', null, label));
    var i = el('input', 'mw-input');
    i.type = opts.type || 'number';
    i.inputMode = 'decimal';
    i.value = value == null || value === 0 ? '' : value;
    i.placeholder = opts.placeholder || '0';
    if (opts.min != null) i.min = opts.min;
    i.addEventListener('input', function () { onInput(i.value === '' ? 0 : Number(i.value)); });
    w.appendChild(i);
    if (opts.hint) w.appendChild(el('small', null, opts.hint));
    return w;
  }

  function renderCalc() {
    var f = document.createDocumentFragment();
    var mode = (state.ui && state.ui.calc) || 'zakat';
    f.appendChild(seg([['zakat', 'الزكاة'], ['faraid', 'المواريث']], mode, function (m) {
      state.ui = { calc: m }; save(); render();
    }));
    if (mode === 'zakat') renderZakat(f); else renderFaraid(f);
    return f;
  }

  function renderZakat(f) {
    var z = state.zakat || (state.zakat = {});
    var res = computeZakat(z);
    var c = card('حاسبة الزكاة', 'scale');
    c.appendChild(el('p', 'mw-note', 'النصاب: ٨٥ جرام ذهب أو ٥٩٥ جرام فضة، والمقدار ربع العشر (٢٫٥٪) بعد مرور الحول (سنة هجرية) على المال.'));
    var g1 = el('div', 'mw-grid2');
    g1.appendChild(field('فلوس في اليد', z.cash, function (v) { z.cash = v; save(); refreshZakat(); }));
    g1.appendChild(field('رصيد البنك', z.bank, function (v) { z.bank = v; save(); refreshZakat(); }));
    g1.appendChild(field('ذهب (جرام)', z.gold, function (v) { z.gold = v; save(); refreshZakat(); }));
    g1.appendChild(field('سعر جرام الذهب', z.goldPrice, function (v) { z.goldPrice = v; save(); refreshZakat(); }));
    g1.appendChild(field('فضة (جرام)', z.silver, function (v) { z.silver = v; save(); refreshZakat(); }));
    g1.appendChild(field('سعر جرام الفضة', z.silverPrice, function (v) { z.silverPrice = v; save(); refreshZakat(); }));
    g1.appendChild(field('أسهم وصناديق', z.invest, function (v) { z.invest = v; save(); refreshZakat(); }));
    g1.appendChild(field('بضاعة للتجارة', z.stock, function (v) { z.stock = v; save(); refreshZakat(); }));
    g1.appendChild(field('فلوس لك عند الناس', z.receivables, function (v) { z.receivables = v; save(); refreshZakat(); }));
    g1.appendChild(field('ديون عليك (حالّة)', z.debts, function (v) { z.debts = v; save(); refreshZakat(); }));
    c.appendChild(g1);
    var out = el('div', 'mw-result');
    out.id = 'mwZakatOut';
    out.appendChild(zakatResultNode(res));
    c.appendChild(out);
    f.appendChild(c);

    var fitr = card('زكاة الفطر', 'heart');
    var fitrState = state.fitr || (state.fitr = { people: 0, price: 0 });
    var g2 = el('div', 'mw-grid2');
    g2.appendChild(field('عدد الأفراد', fitrState.people, function (v) { fitrState.people = v; save(); refreshFitr(); }));
    g2.appendChild(field('سعر كيلو الطعام', fitrState.price, function (v) { fitrState.price = v; save(); refreshFitr(); }));
    fitr.appendChild(g2);
    var fo = el('div', 'mw-result');
    fo.id = 'mwFitrOut';
    fo.appendChild(fitrResultNode());
    fitr.appendChild(fo);
    fitr.appendChild(el('p', 'mw-note', 'المقدار صاع عن كل فرد، وهو نحو ٢٫٥ كجم من غالب طعام البلد (أرز أو قمح…). تُخرج قبل صلاة العيد.'));
    f.appendChild(fitr);

    var note = card('قبل ما تدفع', 'scale');
    ['الزكاة تجب في المال النامي بعد حولان الحول، وتُخصم منها الديون الحالّة.',
      'الذهب المتخذ للزينة فيه خلاف بين الفقهاء، والاحتياط إخراجه.',
      'الأموال المعدة للاستعمال (بيت، عربية، أدوات) لا زكاة فيها.',
      'الحاسبة استرشادية — لو مالك مختلط أو عندك أصول معقدة اسأل عالمًا أو جهة إفتاء.'].forEach(function (s) {
      note.appendChild(el('p', 'mw-bullet', s));
    });
    f.appendChild(note);
  }
  function money(n) {
    var v = Math.round(n * 100) / 100;
    var s = v.toFixed(2).replace(/\.00$/, '');
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
    return ar(parts.join('.'));
  }
  function zakatResultNode(res) {
    var box = el('div');
    var big = el('div', 'mw-zakat-big');
    big.appendChild(el('small', null, res.reached ? 'الزكاة الواجبة' : (res.nisab ? 'لسه تحت النصاب' : 'اكتب سعر الذهب أو الفضة')));
    big.appendChild(el('b', null, res.reached ? money(res.due) : (res.nisab ? money(res.gap) + ' فاضل للنصاب' : '—')));
    box.appendChild(big);
    var rows = [
      ['إجمالي المال الزكوي', money(res.assets)],
      ['بعد خصم الديون', money(res.net)],
      ['النصاب', res.nisab ? money(res.nisab) + ' (' + res.basis + ')' : '—']
    ];
    var t = el('div', 'mw-kv');
    rows.forEach(function (r) {
      var row = el('div', 'mw-kv-r');
      row.appendChild(el('span', null, r[0]));
      row.appendChild(el('b', null, r[1]));
      t.appendChild(row);
    });
    box.appendChild(t);
    return box;
  }
  function fitrResultNode() {
    var fs = state.fitr || {};
    var r = computeFitr(fs.people, fs.price);
    var box = el('div');
    var big = el('div', 'mw-zakat-big');
    big.appendChild(el('small', null, 'زكاة الفطر'));
    big.appendChild(el('b', null, r.amount ? money(r.amount) : '—'));
    box.appendChild(big);
    box.appendChild(el('p', 'mw-note', 'تعادل ' + ar((Math.round(r.kg * 10) / 10)) + ' كجم من الطعام عن ' + ar(r.people) + ' فرد.'));
    return box;
  }
  function refreshZakat() {
    var out = document.getElementById('mwZakatOut');
    if (!out) return;
    out.innerHTML = '';
    out.appendChild(zakatResultNode(computeZakat(state.zakat || {})));
  }
  function refreshFitr() {
    var out = document.getElementById('mwFitrOut');
    if (!out) return;
    out.innerHTML = '';
    out.appendChild(fitrResultNode());
  }

  var HEIR_GROUPS = [
    { title: 'الزوجية', keys: [['husband', 'الزوج', 1], ['wives', 'الزوجة', 4]] },
    { title: 'الأصول', keys: [['father', 'الأب', 1], ['mother', 'الأم', 1], ['grandpa', 'الجد (أبو الأب)', 1], ['grandmaP', 'الجدة (أم الأب)', 1], ['grandmaM', 'الجدة (أم الأم)', 1]] },
    { title: 'الفروع', keys: [['sons', 'الابن', 20], ['daughters', 'البنت', 20], ['grandsons', 'ابن الابن', 20], ['granddaughters', 'بنت الابن', 20]] },
    { title: 'الإخوة', keys: [['fullBrothers', 'أخ شقيق', 20], ['fullSisters', 'أخت شقيقة', 20], ['patBrothers', 'أخ لأب', 20], ['patSisters', 'أخت لأب', 20], ['matSiblings', 'أخ/أخت لأم', 20]] }
  ];
  function renderFaraid(f) {
    var fr = state.faraid || (state.faraid = { estate: 0 });
    var c = card('حاسبة المواريث', 'share');
    c.appendChild(el('p', 'mw-note', 'الحساب على قواعد الفرائض (الفروض والعصبة والحجب والعول والرد). اكتب عدد كل وارث موجود، وسيب الباقي صفرًا.'));
    c.appendChild(field('قيمة التركة بعد الديون والوصية', fr.estate, function (v) { fr.estate = v; save(); refreshFaraid(); }, { hint: 'تُخصم الديون والوصية (في حدود الثلث) قبل التقسيم' }));
    HEIR_GROUPS.forEach(function (g) {
      var wrap = el('div', 'mw-heir-group');
      wrap.appendChild(el('h4', null, g.title));
      var grid = el('div', 'mw-heirs');
      g.keys.forEach(function (k) {
        var key = k[0], label = k[1], max = k[2];
        var row = el('div', 'mw-heir');
        row.appendChild(el('span', null, label));
        var ctrl = el('div', 'mw-step');
        var minus = el('button', 'mw-step-b'); minus.type = 'button'; minus.textContent = '−';
        var val = el('b', null, ar(fr[key] || 0));
        var plus = el('button', 'mw-step-b'); plus.type = 'button'; plus.textContent = '+';
        minus.addEventListener('click', function () {
          fr[key] = Math.max(0, (fr[key] || 0) - 1); val.textContent = ar(fr[key]); save(); refreshFaraid();
        });
        plus.addEventListener('click', function () {
          fr[key] = Math.min(max, (fr[key] || 0) + 1); val.textContent = ar(fr[key]); save(); refreshFaraid();
        });
        ctrl.appendChild(minus); ctrl.appendChild(val); ctrl.appendChild(plus);
        row.appendChild(ctrl);
        grid.appendChild(row);
      });
      wrap.appendChild(grid);
      c.appendChild(wrap);
    });
    c.appendChild(btn('امسح الكل', 'ghost full', function () {
      Object.keys(fr).forEach(function (k) { if (k !== 'estate') fr[k] = 0; });
      save(); render();
    }));
    f.appendChild(c);

    var out = el('div');
    out.id = 'mwFaraidOut';
    out.appendChild(faraidResultNode());
    f.appendChild(out);
  }
  function faraidResultNode() {
    var fr = state.faraid || {};
    var box = el('div');
    var res = computeFaraid(fr, fr.estate);
    var c = card('النصيب', 'share');
    if (!res.rows.length) {
      c.appendChild(el('p', 'mw-note', 'حدّد الورثة الموجودين عشان يظهر التقسيم.'));
      box.appendChild(c);
      return box;
    }
    var table = el('div', 'mw-inh');
    res.rows.forEach(function (r) {
      var row = el('div', 'mw-inh-r');
      var n = el('div', 'mw-inh-n');
      n.appendChild(el('b', null, r.name + (r.count > 1 ? ' ×' + ar(r.count) : '')));
      n.appendChild(el('small', null, r.fraction + (r.perFraction ? ' • لكل واحد ' + r.perFraction : '') + ' • ' + ar(r.pct.toFixed(1)) + '٪'));
      row.appendChild(n);
      if (res.hasEstate) {
        var a = el('div', 'mw-inh-a');
        a.appendChild(el('b', null, money(r.amount)));
        if (r.count > 1) a.appendChild(el('small', null, 'لكل واحد ' + money(r.perAmount)));
        row.appendChild(a);
      }
      table.appendChild(row);
    });
    c.appendChild(table);
    if (res.awl || res.radd) {
      var tag = el('div', 'mw-tags');
      if (res.awl) tag.appendChild(chip('عول', 'gold'));
      if (res.radd) tag.appendChild(chip('رد', 'gold'));
      tag.appendChild(chip('أصل المسألة ' + res.asl, 'ghost'));
      c.appendChild(tag);
    }
    if (res.blocked.length) {
      var b = el('div', 'mw-blocked');
      b.appendChild(el('h4', null, 'محجوبون'));
      res.blocked.forEach(function (x) {
        b.appendChild(el('p', null, x.name + ' — ' + x.why));
      });
      c.appendChild(b);
    }
    res.notes.forEach(function (n) { c.appendChild(el('p', 'mw-note', n)); });
    box.appendChild(c);

    var ref = card('الضوابط', 'book');
    ['أصل الميراث في القرآن: سورة النساء الآيات ١١ و١٢ و١٧٦، وفيها الفروض والحجب.',
      'الدَّين يُقضى قبل التركة، ثم الوصية في حدود الثلث لغير الوارث، ثم يُقسَّم الباقي على الورثة.',
      'هذه الحاسبة استرشادية. الحالات المعقدة (الجد مع الإخوة، المشتركة، الأكدرية، الخرقاء، المناسخة، ذوو الأرحام، الحمل والمفقود) تحتاج عالمًا.'.replace('الحالات', 'والحالات')
    ].forEach(function (s) { ref.appendChild(el('p', 'mw-bullet', s)); });
    box.appendChild(ref);
    return box;
  }
  function refreshFaraid() {
    var out = document.getElementById('mwFaraidOut');
    if (!out) return;
    out.innerHTML = '';
    out.appendChild(faraidResultNode());
  }

  /* ===================== التقويم الهجري ===================== */
  function occasionOn(m, d) {
    return OCCASIONS.filter(function (o) { return o.m === m && o.d === d; })[0] || null;
  }
  function renderCalendar() {
    var f = document.createDocumentFragment();
    var now = new Date();
    var hn = hijriOf(now);
    var ui = state.ui || {};
    var y = ui.calY || hn.y, m = ui.calM || hn.m;

    var head = el('div', 'mw-cal-head');
    var prevB = el('button', 'mw-nav-b'); prevB.type = 'button'; prevB.innerHTML = '‹';
    prevB.addEventListener('click', function () {
      var nm = m - 1, ny = y;
      if (nm < 1) { nm = 12; ny--; }
      state.ui = { calY: ny, calM: nm, calD: null }; save(); render();
    });
    var nextB = el('button', 'mw-nav-b'); nextB.type = 'button'; nextB.innerHTML = '›';
    nextB.addEventListener('click', function () {
      var nm = m + 1, ny = y;
      if (nm > 12) { nm = 1; ny++; }
      state.ui = { calY: ny, calM: nm, calD: null }; save(); render();
    });
    head.appendChild(prevB);
    var lbl = el('div', 'mw-cal-lbl');
    lbl.appendChild(el('b', null, HIJRI_MONTHS[m - 1] + ' ' + ar(y) + ' هـ'));
    var first = gregorianFromHijri(y, m, 1);
    lbl.appendChild(el('small', null, gregLabel(first) + ' تقريبًا'));
    head.appendChild(lbl);
    head.appendChild(nextB);
    f.appendChild(head);

    var c = card(null, null, 'mw-cal-card');
    var wd = el('div', 'mw-cal-wd');
    ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'].forEach(function (w) {
      wd.appendChild(el('span', null, w));
    });
    c.appendChild(wd);
    var grid = el('div', 'mw-cal-grid');
    var startWd = first.getDay();
    for (var i = 0; i < startWd; i++) grid.appendChild(el('div', 'mw-cal-cell empty'));
    var dcur = new Date(first.getTime());
    var guard = 0;
    while (guard++ < 32) {
      var h = hijriOf(dcur);
      if (h.m !== m || h.y !== y) break;
      var cell = el('button', 'mw-cal-cell');
      cell.type = 'button';
      var isToday = dcur.toDateString() === now.toDateString();
      if (isToday) cell.classList.add('today');
      var occ = occasionOn(h.m, h.d);
      cell.appendChild(el('b', null, ar(h.d)));
      cell.appendChild(el('small', null, ar(dcur.getDate())));
      if (occ) cell.classList.add('has-occ');
      else if (h.d >= 13 && h.d <= 15) cell.classList.add('has-bid');
      if (state.fast[dayKey(dcur)]) cell.classList.add('fasted');
      (function (dd, hh, oc) {
        cell.addEventListener('click', function () {
          state.ui = { calY: y, calM: m, calD: dayKey(dd) };
          save(); render();
        });
      })(new Date(dcur.getTime()), h, occ);
      grid.appendChild(cell);
      dcur = addDays(dcur, 1);
    }
    c.appendChild(grid);
    f.appendChild(c);

    /* تفاصيل اليوم المختار */
    var sel = ui.calD ? new Date(ui.calD + 'T12:00:00') : now;
    var hs = hijriOf(sel);
    var det = card('اليوم المختار', 'cal');
    var dRow = el('div', 'mw-hijri-row');
    dRow.appendChild(el('b', null, WEEKDAYS[sel.getDay()] + ' ' + hijriLabel(hs, true)));
    dRow.appendChild(el('span', null, gregLabel(sel)));
    det.appendChild(dRow);
    var occ2 = occasionOn(hs.m, hs.d);
    if (occ2) {
      var o2 = el('div', 'mw-occ-inline');
      o2.appendChild(chip('مناسبة', 'gold'));
      o2.appendChild(el('span', null, occ2.title + (occ2.note ? ' — ' + occ2.note : '')));
      det.appendChild(o2);
    }
    var fi = fastInfo(sel);
    det.appendChild(el('p', 'mw-note', 'الصيام: ' + fi.title + (fi.note ? ' — ' + fi.note : '')));
    det.appendChild(btn(state.fast[dayKey(sel)] ? 'إلغاء تسجيل الصيام' : 'سجّل صيام هذا اليوم', 'ghost full', function () {
      toggleFast(sel, fi.type || 'sunnah');
      state.ui = { calY: y, calM: m, calD: dayKey(sel) };
      save(); render();
    }));
    f.appendChild(det);

    /* مناسبات الشهر */
    var occs = OCCASIONS.filter(function (o) { return o.m === m; });
    var oc = card('مناسبات ' + HIJRI_MONTHS[m - 1], 'star');
    if (!occs.length) oc.appendChild(el('p', 'mw-note', 'مفيش مناسبة مسجّلة في الشهر ده.'));
    occs.forEach(function (o) {
      var row = el('div', 'mw-occ-row');
      var gd = gregorianFromHijri(y, o.m, o.d);
      row.appendChild(el('b', null, ar(o.d) + ' ' + HIJRI_MONTHS[o.m - 1]));
      row.appendChild(el('span', null, o.title));
      row.appendChild(el('small', null, gregLabel(gd)));
      oc.appendChild(row);
    });
    oc.appendChild(el('p', 'mw-note', 'التواريخ الهجرية على تقويم أم القرى المحسوب، وقد تختلف يومًا عن رؤية الهلال في بلدك.'));
    f.appendChild(oc);

    /* محوّل التاريخ */
    var conv = card('محوّل التاريخ', 'refresh');
    var gInput = el('input', 'mw-input');
    gInput.type = 'date';
    gInput.value = dayKey(now);
    var gOut = el('p', 'mw-conv-out', hijriLabel(hijriOf(now), true));
    gInput.addEventListener('change', function () {
      if (!gInput.value) return;
      var d = new Date(gInput.value + 'T12:00:00');
      gOut.textContent = WEEKDAYS[d.getDay()] + ' ' + hijriLabel(hijriOf(d), true);
    });
    conv.appendChild(el('label', 'mw-field'));
    var l1 = el('label', 'mw-field');
    l1.appendChild(el('span', null, 'من ميلادي'));
    l1.appendChild(gInput);
    conv.appendChild(l1);
    conv.appendChild(gOut);
    var l2 = el('div', 'mw-two');
    var yIn = el('input', 'mw-input'); yIn.type = 'number'; yIn.value = hn.y;
    var mSel = el('select', 'mw-select');
    HIJRI_MONTHS.forEach(function (name, i) {
      var o = el('option', null, name); o.value = i + 1; mSel.appendChild(o);
    });
    mSel.value = hn.m;
    var dIn = el('input', 'mw-input'); dIn.type = 'number'; dIn.value = hn.d; dIn.min = 1; dIn.max = 30;
    var hOut = el('p', 'mw-conv-out', '');
    function updH() {
      var yy = Number(yIn.value) || hn.y, mm = Number(mSel.value) || 1, dd = clamp(Number(dIn.value) || 1, 1, 30);
      var g = gregorianFromHijri(yy, mm, dd);
      hOut.textContent = WEEKDAYS[g.getDay()] + ' ' + gregLabel(g);
    }
    [yIn, dIn].forEach(function (x) { x.addEventListener('input', updH); });
    mSel.addEventListener('change', updH);
    l2.appendChild(yIn); l2.appendChild(mSel); l2.appendChild(dIn);
    var l3 = el('label', 'mw-field');
    l3.appendChild(el('span', null, 'من هجري'));
    l3.appendChild(l2);
    conv.appendChild(l3);
    conv.appendChild(hOut);
    updH();
    f.appendChild(conv);
    return f;
  }

  /* ===================== الصيام ===================== */
  function toggleFast(date, type) {
    var k = dayKey(date);
    if (state.fast[k]) delete state.fast[k];
    else state.fast[k] = { type: type || 'sunnah' };
    save();
  }
  function fastInfo(date) {
    var h = hijriOf(date);
    var wd = date.getDay();
    var isFasted = !!state.fast[dayKey(date)];
    if (h.m === 9) return { title: 'صيام رمضان', note: 'فرض — من الفجر للمغرب', type: 'ramadan', isFasted: isFasted };
    if (h.m === 10 && h.d === 1) return { title: 'عيد الفطر', note: 'يحرم الصيام فيه', type: null, isFasted: isFasted };
    if (h.m === 12 && h.d === 10) return { title: 'عيد الأضحى', note: 'يحرم الصيام فيه', type: null, isFasted: isFasted };
    if (h.m === 12 && h.d >= 11 && h.d <= 13) return { title: 'أيام التشريق', note: 'لا تُصام إلا للحاج', type: null, isFasted: isFasted };
    if (h.m === 1 && h.d === 10) return { title: 'يوم عاشوراء', note: 'يكفّر سنة ماضية', type: 'sunnah', isFasted: isFasted };
    if (h.m === 1 && h.d === 9) return { title: 'تاسوعاء', note: 'مستحب', type: 'sunnah', isFasted: isFasted };
    if (h.m === 12 && h.d === 9) return { title: 'يوم عرفة', note: 'يكفّر سنتين لغير الحاج', type: 'sunnah', isFasted: isFasted };
    if (h.m === 10 && h.d >= 2 && h.d <= 7) return { title: 'الست من شوال', note: 'من صامها بعد رمضان فكأنما صام الدهر', type: 'sunnah', isFasted: isFasted };
    if (h.d === 13 || h.d === 14 || h.d === 15) return { title: 'الأيام البيض', note: 'الثلاثة أيام البيض من الشهر الهجري', type: 'sunnah', isFasted: isFasted };
    if (wd === 1) return { title: 'يوم الاثنين', note: 'من الأيام التي كان يصومها النبي ﷺ', type: 'sunnah', isFasted: isFasted };
    if (wd === 4) return { title: 'يوم الخميس', note: 'من الأيام التي كان يصومها النبي ﷺ', type: 'sunnah', isFasted: isFasted };
    return { title: 'يوم عادي', note: 'الصيام التطوعي مستحب', type: 'sunnah', isFasted: isFasted };
  }
  function fastStreak() {
    var n = 0, d = new Date();
    if (!state.fast[dayKey(d)]) d = addDays(d, -1);
    for (var i = 0; i < 400; i++) {
      if (state.fast[dayKey(d)]) { n++; d = addDays(d, -1); } else break;
    }
    return n;
  }
  function nextFastDays() {
    var out = [];
    for (var i = 0; i < 21 && out.length < 4; i++) {
      var d = addDays(new Date(), i);
      var fi = fastInfo(d);
      if (fi.type && (fi.title.indexOf('الاثنين') >= 0 || fi.title.indexOf('الخميس') >= 0 ||
        fi.title.indexOf('البيض') >= 0 || fi.title.indexOf('عاشوراء') >= 0 || fi.title.indexOf('عرفة') >= 0 ||
        fi.title.indexOf('تاسوعاء') >= 0 || fi.title.indexOf('الست') >= 0)) {
        out.push({ date: d, info: fi });
      }
    }
    return out;
  }

  /* ===================== وردي ===================== */
  function wirdItems() {
    if (!state.wird.items) state.wird.items = JSON.parse(JSON.stringify(WIRD_DEFAULT));
    return state.wird.items;
  }
  function wirdLog() {
    var k = today();
    if (!state.wird.log[k]) state.wird.log[k] = {};
    return state.wird.log[k];
  }
  function wirdProgress() {
    var items = wirdItems(), log = state.wird.log[today()] || {};
    var done = 0;
    items.forEach(function (it) { if ((log[it.id] || 0) >= it.target) done++; });
    return { done: done, total: items.length, pct: items.length ? done / items.length * 100 : 0 };
  }
  function renderWird() {
    var f = document.createDocumentFragment();
    var items = wirdItems(), log = wirdLog();

    var c = card('ورد اليوم', 'leaf');
    var head = el('div', 'mw-wird-head');
    var ring = el('div', 'mw-ring big');
    var w = wirdProgress();
    ring.style.setProperty('--p', w.pct.toFixed(1));
    ring.innerHTML = '<b>' + ar(Math.round(w.pct)) + '٪</b>';
    head.appendChild(ring);
    var txt = el('div', 'mw-wird-txt');
    txt.appendChild(el('b', null, ar(w.done) + ' من ' + ar(w.total)));
    txt.appendChild(el('small', null, gregLabel(new Date()) + ' • ' + hijriLabel(hijriOf(new Date()), true)));
    head.appendChild(txt);
    c.appendChild(head);

    var list = el('div', 'mw-wird-list');
    items.forEach(function (it) {
      var cur = log[it.id] || 0;
      var row = el('div', 'mw-wird-i' + (cur >= it.target ? ' done' : ''));
      var n = el('div', 'mw-wird-n');
      n.appendChild(el('b', null, it.label));
      n.appendChild(el('small', null, ar(cur) + ' من ' + ar(it.target) + ' ' + (it.unit || '')));
      row.appendChild(n);
      var b = el('button', 'mw-count' + (cur >= it.target ? ' done' : ''));
      b.type = 'button';
      b.innerHTML = (cur >= it.target ? ICONS.check : '+');
      b.addEventListener('click', function () {
        var lg = wirdLog();
        var v = (lg[it.id] || 0) + 1;
        if (v > it.target) v = 0;
        lg[it.id] = v;
        save(); render();
        if (v >= it.target) { try { if (navigator.vibrate) navigator.vibrate(20); } catch (e) {} }
      });
      row.appendChild(b);
      list.appendChild(row);
    });
    c.appendChild(list);
    var acts = el('div', 'mw-two');
    acts.appendChild(btn('أضف ورد', 'ghost', function () {
      var name = prompt('اسم الورد الجديد');
      if (!name) return;
      var target = Number(prompt('العدد المستهدف', '1')) || 1;
      wirdItems().push({ id: 'c' + Date.now(), label: name, target: target, unit: 'مرة' });
      save(); render();
    }));
    acts.appendChild(btn('صفّر النهاردة', 'ghost', function () {
      state.wird.log[today()] = {}; save(); render();
    }));
    c.appendChild(acts);
    f.appendChild(c);

    /* آخر ٧ أيام */
    var hist = card('آخر ٧ أيام', 'cal');
    var strip = el('div', 'mw-hist');
    for (var i = 6; i >= 0; i--) {
      var d = addDays(new Date(), -i);
      var lg = state.wird.log[dayKey(d)] || {};
      var dn = 0;
      wirdItems().forEach(function (it) { if ((lg[it.id] || 0) >= it.target) dn++; });
      var p = wirdItems().length ? dn / wirdItems().length * 100 : 0;
      var cell = el('div', 'mw-hist-c' + (p >= 100 ? ' full' : (p > 0 ? ' part' : '')));
      cell.appendChild(el('b', null, ar(d.getDate())));
      cell.appendChild(el('small', null, ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'][d.getDay()]));
      strip.appendChild(cell);
    }
    hist.appendChild(strip);
    f.appendChild(hist);

    /* الصيام */
    var fc = card('متابعة الصيام', 'moon');
    var fi = fastInfo(new Date());
    var st = el('div', 'mw-fast-state');
    st.appendChild(el('b', null, fi.title));
    st.appendChild(el('small', null, fi.note || ''));
    fc.appendChild(st);
    var k = dayKey(new Date());
    if (fi.type) {
      fc.appendChild(btn(state.fast[k] ? 'مسجّل صيام اليوم ✓ — اضغط للإلغاء' : 'سجّل صيام اليوم', state.fast[k] ? 'ghost full' : 'gold full', function () {
        toggleFast(new Date(), fi.type);
        render();
      }));
    } else {
      fc.appendChild(el('p', 'mw-note', 'مش مسموح تصوم النهاردة.'));
    }
    var streak = fastStreak();
    var stRow = el('div', 'mw-kv');
    var r1 = el('div', 'mw-kv-r');
    r1.appendChild(el('span', null, 'أيام صيام متتابعة'));
    r1.appendChild(el('b', null, ar(streak) + ' يوم'));
    stRow.appendChild(r1);
    var r2 = el('div', 'mw-kv-r');
    r2.appendChild(el('span', null, 'إجمالي الأيام المسجّلة'));
    r2.appendChild(el('b', null, ar(Object.keys(state.fast).length) + ' يوم'));
    stRow.appendChild(r2);
    fc.appendChild(stRow);

    var sug = el('div', 'mw-sug');
    nextFastDays().forEach(function (x) {
      var row = el('div', 'mw-sug-r');
      row.appendChild(el('b', null, x.info.title));
      row.appendChild(el('span', null, WEEKDAYS[x.date.getDay()] + ' ' + gregLabel(x.date)));
      row.appendChild(el('small', null, hijriLabel(hijriOf(x.date), true)));
      sug.appendChild(row);
    });
    fc.appendChild(el('h4', null, 'أيام صيام قادمة'));
    fc.appendChild(sug);
    f.appendChild(fc);

    /* التنبيهات */
    var rc = card('التنبيهات', 'bell');
    var permNote = el('p', 'mw-note', '');
    function permText() {
      var p = ('Notification' in window) ? Notification.permission : 'unsupported';
      permNote.textContent = p === 'granted' ? 'إشعارات النظام متاحة ✓' :
        (p === 'denied' ? 'الإشعارات مرفوضة من إعدادات المتصفح — هنبّهك جوه الصفحة بس' :
          (p === 'unsupported' ? 'جهازك مش بيدعم إشعارات النظام — هنبّهك جوه الصفحة' : 'لسه محتاج إذن الإشعارات'));
      return p;
    }
    permText();
    rc.appendChild(permNote);
    if (('Notification' in window) && Notification.permission === 'default') {
      rc.appendChild(btn('اسمح بالإشعارات', 'gold full', function () { askNotify(permText); }));
    }
    var rgrid = el('div', 'mw-rem-list');
    PRAYER_ORDER.filter(function (x) { return x !== 'sunrise'; }).forEach(function (id) {
      var row = el('div', 'mw-rem-r');
      row.appendChild(el('span', null, 'أذان ' + PRAYER_NAMES[id]));
      var sw = el('button', 'mw-sw' + (state.remind[id] ? ' on' : ''));
      sw.type = 'button';
      sw.innerHTML = '<i></i>';
      sw.addEventListener('click', function () {
        state.remind[id] = !state.remind[id];
        if (state.remind[id] && 'Notification' in window && Notification.permission === 'default') {
          try { Notification.requestPermission(); } catch (e) {}
        }
        save(); render();
      });
      row.appendChild(sw);
      rgrid.appendChild(row);
    });
    [['morning', 'أذكار الصباح'], ['evening', 'أذكار المساء'], ['wird', 'تذكير وردي']].forEach(function (p) {
      var row = el('div', 'mw-rem-r');
      row.appendChild(el('span', null, p[1]));
      var sw = el('button', 'mw-sw' + (state.remind[p[0]] ? ' on' : ''));
      sw.type = 'button';
      sw.innerHTML = '<i></i>';
      sw.addEventListener('click', function () {
        state.remind[p[0]] = !state.remind[p[0]];
        if (state.remind[p[0]] && 'Notification' in window && Notification.permission === 'default') {
          try { Notification.requestPermission(); } catch (e) {}
        }
        save(); render();
      });
      row.appendChild(sw);
      rgrid.appendChild(row);
    });
    rc.appendChild(rgrid);
    rc.appendChild(el('p', 'mw-note', 'التنبيهات بتشتغل والصفحة مفتوحة أو التطبيق مثبت في الخلفية. لو قفلت الصفحة خالص مش هتوصل — سيبها مفتوحة وقت الصلاة، أو استخدم منبه الموبايل كاحتياط.'));
    f.appendChild(rc);
    return f;
  }

  /* ===================== التنبيهات والمؤقت ===================== */
  function notify(title, body) {
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body: body, tag: 'majlis-worship', icon: BASE + '../../icon-192.png' });
      }
    } catch (e) {}
    toast(title + (body ? ' — ' + body : ''));
  }
  function askNotify(cb) {
    try {
      if (!('Notification' in window)) return;
      var p = Notification.requestPermission(function () { if (cb) cb(); });
      if (p && typeof p.then === 'function') p.then(function () { if (cb) cb(); });
      else if (cb) setTimeout(cb, 300);
    } catch (e) { if (cb) cb(); }
  }
  function checkReminders() {
    var now = new Date();
    var k = today();
    if (!state.fired) state.fired = {};
    var t = times(0);
    PRAYER_ORDER.forEach(function (id) {
      if (!state.remind[id] || !t[id]) return;
      var diff = now.getTime() - t[id].getTime();
      var key = id + '@' + k;
      if (diff >= 0 && diff < 90000 && !state.fired[key]) {
        state.fired[key] = 1;
        save();
        notify('حان وقت ' + PRAYER_NAMES[id], fmtClock(t[id]));
      }
    });
    [['morning', 6, 30, 'أذكار الصباح', 'ابدأ يومك بالأذكار'], ['evening', 17, 0, 'أذكار المساء', 'وقت أذكار المساء'],
      ['wird', 21, 0, 'تذكير وردي', 'لسه فاضل ورد النهاردة']].forEach(function (r) {
      if (!state.remind[r[0]]) return;
      var key = r[0] + '@' + k;
      if (now.getHours() === r[1] && now.getMinutes() === r[2] && !state.fired[key]) {
        state.fired[key] = 1;
        save();
        notify(r[3], r[4]);
      }
    });
  }
  function tick() {
    var cd = document.getElementById('mwCountdown');
    if (cd) {
      var np = nextPrayer();
      cd.textContent = 'باقي ' + countdown(np.at.getTime() - Date.now());
    }
    checkReminders();
  }

  /* ===================== التسجيل ===================== */
  function mount(container, ctx) {
    api = makeApi(ctx);
    state = loadState();
    if (!state.ui) state.ui = {};
    root = el('div', 'mw-root');
    root.dir = 'rtl';
    container.appendChild(root);
    buildShell();
    render();
    setTimeout(updateTabsMore, 80);
    setTimeout(updateTabsMore, 500);
    startTabsWatch();
    var iv = setInterval(tick, 20000);
    timers.push(iv);
    listeners.push(function () { clearInterval(iv); });
    checkReminders();
    return root;
  }
  function unmount() {
    timers.forEach(function (t) { clearInterval(t); clearTimeout(t); });
    timers = [];
    listeners.forEach(function (fn) { try { fn(); } catch (e) {} });
    listeners = [];
    compassState.heading = null;
    compassState.handler = null;
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null;
    api = null;
    state = null;
  }

  var system = {
    id: ID,
    title: 'عالم العبادة',
    icon: svg('<path d="M12 3v18M5 21h14M4 7h16M7 7l-3 6h6zM17 7l-3 6h6z"/>', 24),
    mount: mount,
    unmount: unmount
  };
  window.MajlisSystems = window.MajlisSystems || {};
  window.MajlisSystems[ID] = system;
})();
