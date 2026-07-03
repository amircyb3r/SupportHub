-- =====================================================================
-- ساخت دیتابیس و جدول مراکز مخابراتی (telecom-checker)
-- این اسکریپت رو توی pgAdmin، داخل Query Tool اجرا کن.
-- =====================================================================

-- مرحله ۱: ساخت دیتابیس
-- نکته: دستور CREATE DATABASE نمی‌تونه داخل تراکنش (transaction) دیگه‌ای اجرا بشه،
-- پس این خط رو جدا و تنها اجرا کن (یا اگه از قبل دیتابیس رو ساختی، این خط رو رد کن).
-- اگه اسم دلخواه دیگه‌ای می‌خوای، فقط همین جا عوضش کن، در app.py هم باید یکی باشه.

CREATE DATABASE telecom_checker
    WITH ENCODING = 'UTF8'
    LC_COLLATE = 'Persian_Iran.1256'  -- اگه این collation روی سیستمت نبود، این خط رو حذف کن یا با 'C' جایگزین کن
    TEMPLATE = template0;

-- =====================================================================
-- از اینجا به بعد رو باید روی دیتابیس telecom_checker اجرا کنی
-- (توی pgAdmin: روی telecom_checker کلیک کن، بعد Query Tool رو دوباره باز کن)
-- =====================================================================

-- مرحله ۲: ساخت جدول
-- اسم ستون‌ها دقیقاً مثل اکسل (فارسی، با quote) نگه داشته شده
-- تا اسکریپت import بدون نیاز به mapping دستی کار کنه.

DROP TABLE IF EXISTS dns_centers;

CREATE TABLE dns_centers (
    id            SERIAL PRIMARY KEY,
    "نام مرکز"     VARCHAR(255) NOT NULL,
    "DNS NAME"     VARCHAR(255),
    "نوع مرکز"     VARCHAR(100) NOT NULL,
    "شهر"          VARCHAR(100) NOT NULL,
    created_at    TIMESTAMP DEFAULT NOW()
);

-- ایندکس‌ها برای سرعت بیشتر در جستجو
-- (match_centers هم با exact match هم با startswith کار می‌کنه، پس
--  text_pattern_ops برای جستجوهای LIKE 'xxx%' بهینه‌تره)
CREATE INDEX idx_dns_centers_name        ON dns_centers ("نام مرکز" text_pattern_ops);
CREATE INDEX idx_dns_centers_name_plain  ON dns_centers ("نام مرکز");
CREATE INDEX idx_dns_centers_dns         ON dns_centers ("DNS NAME");
CREATE INDEX idx_dns_centers_city        ON dns_centers ("شهر");
CREATE INDEX idx_dns_centers_type        ON dns_centers ("نوع مرکز");

-- جلوگیری از ردیف تکراری (همون چیزی که توی اکسل هم یه مورد داشتیم)
CREATE UNIQUE INDEX idx_dns_centers_unique ON dns_centers ("نام مرکز", "DNS NAME");

-- =====================================================================
-- بعد از اجرای این فایل، اسکریپت import_dns_data.py رو اجرا کن تا
-- دیتای اکسل داخل این جدول ریخته بشه.
-- =====================================================================
