// نگاشت اسلاگ‌های شهر/استان/سرویس که داخل پنل به انگلیسی نوشته شده‌ن، به نام فارسی خوانا
// هر اسلاگ جدیدی که توی پنل دیدی و اینجا نیست، اضافه‌ش کن.
// اسلاگ‌های ناشناخته دیگه گم نمی‌شن: با getUnknownSlugs() قابل مشاهده‌ن و توی اسنپ‌شات داشبورد هم لاگ می‌شن.

const CITY_MAP = {
  
  tehran: "تهران",
  mashhad: "مشهد",
  isfahan: "اصفهان",
  esfahan: "اصفهان",
  shiraz: "شیراز",
  tabriz: "تبریز",
  ahvaz: "اهواز",
  karaj: "کرج",
  qom: "قم",
  kermanshah: "کرمانشاه",
  urmia: "ارومیه",
  rasht: "رشت",
  zahedan: "زاهدان",
  hamadan: "همدان",
  yazd: "یزد",
  ardabil: "اردبیل",
  ardebil: "اردبیل", // غلط املایی رایج توی پنل
  bandarabbas: "بندرعباس",
  arak: "اراک",
  zanjan: "زنجان",
  sanandaj: "سنندج",
  qazvin: "قزوین",
  khorramabad: "خرم‌آباد",
  gorgan: "گرگان",
  sari: "ساری",
  bojnourd: "بجنورد",
  birjand: "بیرجند",
  bushehr: "بوشهر",
  ilam: "ایلام",
  shahrekord: "شهرکرد",
  yasouj: "یاسوج",
  semnan: "سمنان",
  kerman: "کرمان",
  shahriar: "شهریار",
  eslamshahr: "اسلام‌شهر",

  // این‌ها اسلاگ‌های استانی/منطقه‌ای هستن که توی روتینگ پنل به‌جای شهر استفاده می‌شن
  // (از روی نمونه‌ی واقعی qentrylabel ها استخراج شده)
  fars: "فارس (استان)",
  farsi: "فارس (استان)",
  khuzestan: "خوزستان (استان)",
  mazandaran: "مازندران (استان)",
  khr_razavi: "خراسان رضوی (استان)",
  khorasan_razavi: "خراسان رضوی (استان)",
  khr_shomali: "خراسان شمالی (استان)",
  khorasan_shomali: "خراسان شمالی (استان)",
  khr_jonoubi: "خراسان جنوبی (استان)",
  az_sharghi: "آذربایجان شرقی (استان)",
  az_gharbi: "آذربایجان غربی (استان)",
  gilan: "گیلان (استان)",
  golestan: "گلستان (استان)",
  hormozgan: "هرمزگان (استان)",
  sistan: "سیستان و بلوچستان (استان)",
  kohgiluyeh: "کهگیلویه و بویراحمد (استان)",
  chaharmahal: "چهارمحال و بختیاری (استان)",
  markazi: "مرکزی (استان)",
  alborz: "البرز (استان)",
  kurdistan: "کردستان (استان)",
  kordestan: "کردستان (استان)",
  lorestan: "لرستان (استان)",
  esfehan: "اصفهان",
};

const SERVICE_MAP = {
  adsl: "ADSL",
  skyfiber: "اسکای‌فایبر / فیبر نوری",
  ftth: "فیبر نوری (FTTH)",
  vdsl: "VDSL",
  ptmp: "PTMP (وایرلس ثابت)",
  mobile: "موبایل / سیم‌کارت",
  install: "نصب و راه‌اندازی",
  expert: "کارشناس / پشتیبانی فنی",
  vip: "مشترک VIP",
  eco: "اکونومی",
  cs: "خدمات مشتریان (عمومی)",
  care: "خدمات مشتریان (عمومی)",
  namava: "نماوا",
  b2b: "سازمانی (B2B)",
};

// نگاشت شهر → استان، برای جمع‌بندی داده‌ها روی هیت‌مپ استانی
const CITY_TO_PROVINCE = {
  tehran: "تهران", shahriar: "تهران", eslamshahr: "تهران",
  karaj: "البرز",
  mashhad: "خراسان رضوی",
  isfahan: "اصفهان", esfahan: "اصفهان",
  shiraz: "فارس",
  tabriz: "آذربایجان شرقی",
  ahvaz: "خوزستان",
  qom: "قم",
  kermanshah: "کرمانشاه",
  urmia: "آذربایجان غربی",
  rasht: "گیلان",
  zahedan: "سیستان و بلوچستان",
  hamadan: "همدان",
  yazd: "یزد",
  ardabil: "اردبیل", ardebil: "اردبیل",
  bandarabbas: "هرمزگان",
  arak: "مرکزی",
  zanjan: "زنجان",
  sanandaj: "کردستان",
  qazvin: "قزوین",
  khorramabad: "لرستان",
  gorgan: "گلستان",
  sari: "مازندران",
  bojnourd: "خراسان شمالی",
  birjand: "خراسان جنوبی",
  bushehr: "بوشهر",
  ilam: "ایلام",
  shahrekord: "چهارمحال و بختیاری",
  yasouj: "کهگیلویه و بویراحمد",
  semnan: "سمنان",
  esfehan: "اصفهان",
  kerman: "کرمان",
};

// اسلاگ‌های استانیِ خودِ پنل هم مستقیم به اسم خام استان (بدون "(استان)") نگاشت می‌شن
const PROVINCE_SLUG_TO_NAME = {
  fars: "فارس", farsi: "فارس",
  khuzestan: "خوزستان",
  mazandaran: "مازندران",
  khr_razavi: "خراسان رضوی", khorasan_razavi: "خراسان رضوی",
  khr_shomali: "خراسان شمالی", khorasan_shomali: "خراسان شمالی",
  khr_jonoubi: "خراسان جنوبی",
  az_sharghi: "آذربایجان شرقی",
  az_gharbi: "آذربایجان غربی",
  gilan: "گیلان",
  golestan: "گلستان",
  hormozgan: "هرمزگان",
  sistan: "سیستان و بلوچستان",
  kohgiluyeh: "کهگیلویه و بویراحمد",
  chaharmahal: "چهارمحال و بختیاری",
  markazi: "مرکزی",
  alborz: "البرز",
  esfehan: "اصفهان",
  kurdistan: "کردستان", kordestan: "کردستان",
  lorestan: "لرستان",
};

// اسلاگ‌هایی که توی مسیر (path) میان ولی نه شهرن نه سرویس؛ صرفاً برچسب اداری/روتینگ‌ان
const ADMIN_TOKENS = new Set(["cs", "care", "cts"]);

const unknownCitySlugs = new Set();
const unknownServiceSlugs = new Set();

function translateCity(slug) {
  if (!slug) return "نامشخص";
  const key = slug.toLowerCase().trim();
  if (CITY_MAP[key]) return CITY_MAP[key];
  unknownCitySlugs.add(key);
  return slug; // اگه نشناخت، خودِ اسلاگ رو نشون می‌ده تا بعدا اضافه‌ش کنی
}

function translateService(slug) {
  if (!slug) return "نامشخص";
  const key = slug.toLowerCase().trim();
  if (SERVICE_MAP[key]) return SERVICE_MAP[key];
  unknownServiceSlugs.add(key);
  return slug;
}

// اسلاگ شهر یا اسلاگ استانی رو به اسم خامِ استان (بدون پسوند) برمی‌گردونه؛ برای هیت‌مپ.
function getProvince(citySlug) {
  if (!citySlug) return null;
  const key = citySlug.toLowerCase().trim();
  if (CITY_TO_PROVINCE[key]) return CITY_TO_PROVINCE[key];
  if (PROVINCE_SLUG_TO_NAME[key]) return PROVINCE_SLUG_TO_NAME[key];
  return null; // ناشناخته؛ توی هیت‌مپ نادیده گرفته می‌شه
}

function getUnknownSlugs() {
  return {
    cities: Array.from(unknownCitySlugs),
    services: Array.from(unknownServiceSlugs),
  };
}

module.exports = {
  CITY_MAP,
  SERVICE_MAP,
  ADMIN_TOKENS,
  translateCity,
  translateService,
  getUnknownSlugs,
  getProvince,
};