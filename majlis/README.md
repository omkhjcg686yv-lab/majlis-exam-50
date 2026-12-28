# مجلس القراء — نسخة الويب

منصة ثابتة (static) للقرآن والتلاوات والأذكار ومواقيت الصلاة. مفيش سيرفر ومفيش قاعدة بيانات ومفيش تسجيل دخول. أي حد يفتح اللينك من موبايل يشتغل معاه على طول، والمفضلة وآخر موضع قراءة بيتحفظوا في المتصفح نفسه (localStorage).

## الملفات

| الملف | إيه اللي جواه |
|---|---|
| `index.html` | هيكل الصفحة والتبويبات |
| `style.css` | التنسيق (عربي RTL، موبايل أول) |
| `app.js` | منطق المنصة: تحميل المحتوى، القارئ، الأذكار، المواقيت |
| `adhan.umd.min.js` | حساب مواقيت الصلاة على الجهاز (مكتبة adhan، رخصة MIT) |
| `content/manifest.json` | إعدادات المنصة + قائمة السور + القراء + المدن + طرق الحساب |
| `content/adhkar.json` | مجموعات الأذكار |
| `content/announcements.json` | التنبيه اللي بيظهر فوق الصفحة |
| `content/hadith.json` | مكان كتب الحديث (فاضي دلوقتي، جاهز للاستقبال) |
| `content/library.json` | مكان المكتبة والأدوات (فاضي دلوقتي) |

## إزاي المحتوى بيوصل للمنصة

الصفحة بتقرأ ملفات `content/*.json` وقت الفتح، وبتضيف `?v=<timestamp>` على كل طلب عشان مفيش نسخة قديمة تتخزن في الكاش. يعني تعدّل الملف وتعمل push، والتغيير يظهر للناس من أول تحديث للصفحة من غير أي build.

كل ملف بيتحفظ نسخة منه في `localStorage` بعد أول تحميل ناجح. لو النت قطع أو الملف مش راضي يتحمّل، المنصة بتشتغل بآخر نسخة محفوظة وبتظهر شريط أحمر بيقول للمستخدم إنه بيشوف نسخة محفوظة.

نص القرآن بيتجاب وقت الحاجة من `https://api.alquran.cloud/v1/surah/{surah}/{edition}` (بدون مفتاح)، والصوت من CDN بتاع mp3quran.net. الاتنين بيتخزنوا في المتصفح بعد أول استخدام.

## سكيما الملفات

### `content/manifest.json`

```json
{
  "version": "2026-12-28.1",
  "updated": "2026-12-28T21:45:00+02:00",
  "site": { "name": "مجلس القراء", "tagline": "…", "bot": "@MajlsAlQurraBot", "botUrl": "https://t.me/MajlsAlQurraBot" },
  "sections": [ { "id": "quran", "title": "القرآن والتلاوات", "enabled": true } ],
  "quran": {
    "edition": "quran-uthmani",
    "api": "https://api.alquran.cloud/v1/surah/{surah}/{edition}",
    "audioTemplate": "{server}{surah3}.mp3",
    "reciters": [ { "id": "alafasy", "name": "مشاري راشد العفاسي", "rewaya": "حفص عن عاصم", "server": "https://cdn.mp3quran.net/audio/mishary-alafasy/r1/" } ],
    "surahs": [ { "n": 1, "name": "الفاتحة", "type": "مكية", "ayahs": 7 } ]
  },
  "prayer": {
    "defaultCity": "القاهرة",
    "methods": ["Egyptian", "UmmAlQura", "…"],
    "cities": [ { "name": "القاهرة", "country": "EG", "lat": 30.0444, "lon": 31.2357, "tz": "Africa/Cairo" } ]
  }
}
```

- `sections[].id` لازم يكون واحد من: `quran`، `adhkar`، `prayer`، `hadith`، `library`. أي قسم جديد مش هيظهر غير لو ضفت تبويب ليه في `app.js`.
- `reciters[].server` لازم ينتهي بـ `/`، والملف اسمه رقم السورة بثلاث خانات + `.mp3` (`001.mp3`).
- `cities[].tz` اسم منطقة IANA (`Africa/Cairo`) لأن المواقيت بتتحسب على الجهاز وبتتعرض بتوقيت المدينة.

### `content/adhkar.json`

```json
{
  "version": "…",
  "sets": [
    {
      "id": "morning",
      "title": "أذكار الصباح",
      "subtitle": "من بعد الفجر إلى طلوع الشمس",
      "items": [
        { "id": "m1", "text": "…", "count": 3, "note": "فضل الذكر", "source": "رواه مسلم" }
      ]
    }
  ]
}
```

`count` هو عدد التكرار المطلوب، والعدّاد في الصفحة بيعدّ نازل لحد ما يخلص. `note` و`source` اختياريين.

### `content/announcements.json`

```json
{ "items": [ { "id": "launch-2026-12-28", "text": "…", "date": "2026-12-28", "level": "info" } ] }
```

أول عنصر مش متجاهَل هو اللي بيظهر. المستخدم لما يقفل التنبيه بيتحفظ `id` بتاعه عنده ومش هيظهره تاني.

### `content/hadith.json` و`content/library.json`

```json
{ "version": "…", "note": "نص يظهر في القسم", "collections": [] }
```

`collections` مصفوفة فاضية دلوقتي. لما تتملى، كل عنصر بيظهر كسطر في القسم.

## مصادر البيانات والرخص

- نص المصحف: Al Quran Cloud (`api.alquran.cloud`)، رواية حفص عن عاصم بخط عثماني.
- التلاوات: CDN بتاع mp3quran.net (عشرة قراء، رواية حفص).
- أذكار الصباح والمساء: قاعدة بيانات Seen-Arabic (رخصة MIT). أذكار بعد الصلاة: نصوص حصن المسلم.
- حساب المواقيت: مكتبة adhan (رخصة MIT).

## اللي لسه ناقص

- الحديث الشريف والمكتبة والأدوات: الملفات موجودة وجاهزة، المحتوى لسه.
- البحث في نص القرآن كله (دلوقتي البحث في أسماء السور بس).
- الوضع الليلي.
