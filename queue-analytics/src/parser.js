const { translateCity, translateService, CITY_MAP, SERVICE_MAP, ADMIN_TOKENS } = require("./cityMap");

/**
 * ساختار واقعی پنل OP2 (از روی Inspect واقعی شما):
 *
 *   <li class="qentrylabel">1. &lt;09179800240&gt; tehran/cs/adsl [متن اضافه]</li>
 *   <li class="qentrytimer">00:05:24</li>
 *
 * نکته‌ی کلیدی که باعث اختلاف آمار می‌شد:
 * بخشِ "اضافه" بعد از مسیر شهر/سرویس گاهی فقط حروفه (اسم تماس‌گیرنده)، گاهی فقط عدده
 * (شماره‌ی تکراری/کد پرسنلی مثل "09967567761")، و گاهی ترکیبیه.
 * نسخه‌ی قبلی رجکس فقط حروف رو توی این بخش قبول می‌کرد، پس با دیدن عدد، کل ردیف
 * match نمی‌شد → parsed:false می‌شد → توی server.js با فیلتر حذف می‌شد.
 * نتیجه: خیلی از صف‌ها/ردیف‌ها اصلاً به آمار نمی‌رسیدن (همون اختلاف عددی که دیدی).
 *
 * این نسخه به‌جای یک رجکس سخت‌گیرِ تک‌مرحله‌ای، اول شماره رو جدا می‌کنه، بعد فقط با
 * اولین فاصله‌ی خالی، مسیر (path) رو از باقیِ متن (extra) جدا می‌کنه — بدون محدودیت
 * کاراکتری روی extra. این یعنی هیچ ردیفی به‌خاطر داشتن عدد یا کاراکتر غیرمنتظره دور
 * ریخته نمی‌شه.
 */
const HEADER_REGEX = /^\s*\d+\.\s*<(?<number>[^>]+)>\s*(?<rest>.*)$/;

function durationToSeconds(hms) {
  if (!hms) return null;
  const parts = hms.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return null;
}

// مسیر (مثل "tehran/cs/adsl") هیچ فاصله‌ای نداره؛ هرچی بعد از اولین فاصله بیاد
// یعنی اسم تماس‌گیرنده یا یه شماره/کد اضافه‌ست، نه بخشی از مسیر.
function splitPathAndExtra(rest) {
  const trimmed = (rest || "").trim();
  if (!trimmed) return { pathRaw: "", extra: "" };
  const spaceIdx = trimmed.search(/\s/);
  if (spaceIdx === -1) return { pathRaw: trimmed, extra: "" };
  return {
    pathRaw: trimmed.slice(0, spaceIdx),
    extra: trimmed.slice(spaceIdx + 1).trim(),
  };
}

function pickCitySlug(parts) {
  // اول دنبال چیزی می‌گردیم که توی نقشه‌ی شهر/استان شناخته‌شده باشه
  const known = parts.find((p) => CITY_MAP[p.toLowerCase()]);
  if (known) return known;
  // وگرنه اولین سگمنتی که برچسب اداری (cs/care/cts) یا صرفاً عدد نیست
  const candidate = parts.find((p) => {
    const lower = p.toLowerCase();
    if (ADMIN_TOKENS.has(lower)) return false;
    if (/^\d+$/.test(p)) return false;
    return true;
  });
  return candidate || parts[0] || null;
}

function pickServiceSlug(parts, citySlug) {
  const cityLower = citySlug ? citySlug.toLowerCase() : null;
  // اول ترجیح با سگمنتی که مستقیم توی نقشه‌ی سرویس شناخته‌شده‌ست و برچسب اداری عمومی
  // (cs/care) نیست — چون "cs" همیشه هست ولی سرویس واقعی (adsl/ftth/...) اطلاعات
  // مفیدتریه و نباید بذاریم "cs" جلوش رو بگیره.
  const knownSpecific = parts.find(
    (p) => p.toLowerCase() !== cityLower && !ADMIN_TOKENS.has(p.toLowerCase()) && SERVICE_MAP[p.toLowerCase()]
  );
  if (knownSpecific) return knownSpecific;
  // بعدش هر سگمنتی که نه شهره، نه عدد خالص (حتی اگه برچسب اداری مثل cs باشه)
  const candidate = parts.find((p) => {
    const lower = p.toLowerCase();
    if (lower === cityLower) return false;
    if (/^\d+$/.test(p)) return false;
    return true;
  });
  return candidate || null;
}

/**
 * یک "ردیف" کامل (متن لیبل + متن تایمر) رو پارس می‌کنه.
 * @param {string} labelText  متن خام li.qentrylabel  مثلا "1. <09179800240> tehran/cs/adsl"
 * @param {string} timerText  متن خام li.qentrytimer  مثلا "00:05:24"
 * @param {string} queueName  اسم صف (عنوان جعبه)
 */
function parseQueueEntry(labelText, timerText, queueName) {
  const label = (labelText || "").trim();
  if (!label) return null;

  const duration = (timerText || "").trim();
  const headerMatch = label.match(HEADER_REGEX);

  if (!headerMatch || !headerMatch.groups) {
    // حتی وقتی فرمت کاملاً غیرمنتظره‌ست، ردیف رو دور نمی‌ریزیم؛ فقط علامت می‌زنیم که
    // نتونستیم شماره/مسیر رو دربیاریم. سرور می‌تونه این‌ها رو جدا نشون بده تا الگوی
    // ناشناخته‌ی جدید توی پنل زودتر دیده بشه، به‌جای اینکه بی‌سروصدا گم بشه.
    return {
      raw: `${label} | ${duration}`,
      parsed: false,
      queueName,
      number: null,
      citySlug: null,
      city: "نامشخص",
      serviceSlug: null,
      service: "نامشخص",
      callerName: null,
      waitSeconds: durationToSeconds(duration),
      waitDisplay: duration || null,
    };
  }

  const { number, rest } = headerMatch.groups;
  const { pathRaw, extra } = splitPathAndExtra(rest);
  const parts = pathRaw.split(/[-/]/).filter(Boolean);

  const citySlug = pickCitySlug(parts);
  const serviceSlug = pickServiceSlug(parts, citySlug);

  return {
    raw: `${label} | ${duration}`,
    parsed: true,
    queueName,
    number: number.trim(),
    citySlug,
    city: translateCity(citySlug),
    serviceSlug,
    service: translateService(serviceSlug),
    // اگه extra صرفاً عدد بود (شماره‌ی تکراری)، به‌عنوان اسم نشونش نمی‌دیم
    callerName: extra && !/^\d+$/.test(extra) ? extra : null,
    waitSeconds: durationToSeconds(duration),
    waitDisplay: duration || null,
  };
}

module.exports = { parseQueueEntry, durationToSeconds };