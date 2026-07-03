# import_dns_data.py
# دیتای فایل اکسل رو می‌خونه و داخل جدول dns_centers در Postgres می‌ریزه.
#
# نحوه‌ی اجرا (یک‌بار، بعد از create_database.sql):
#     python import_dns_data.py
#
# پیش‌نیاز: pip install psycopg2-binary pandas openpyxl

import psycopg2
import pandas as pd
import sys
from db_config import DB_CONFIG

EXCEL_FILE = 'dns.xlsx'   # فایل اکسل باید کنار همین اسکریپت باشه
SHEET_NAME = 'DNS-Names'

REQUIRED_COLUMNS = ['نام مرکز', 'DNS NAME', 'نوع مرکز', 'شهر']


def load_excel():
    print(f"📂 خواندن فایل اکسل: {EXCEL_FILE}")
    df = pd.read_excel(EXCEL_FILE, sheet_name=SHEET_NAME)

    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        print(f"❌ ستون‌های زیر در اکسل پیدا نشدند: {missing}")
        print(f"   ستون‌های موجود: {list(df.columns)}")
        sys.exit(1)

    before = len(df)
    df = df.dropna(subset=['نام مرکز', 'DNS NAME', 'نوع مرکز', 'شهر'])
    df = df[df['نام مرکز'].astype(str).str.strip() != '']
    df = df[df['DNS NAME'].astype(str).str.strip() != '']
    skipped = before - len(df)
    if skipped:
        print(f"⚠️ {skipped} ردیف به دلیل خالی‌بودن نام مرکز / DNS NAME / نوع مرکز / شهر رد شدند.")

    df = df.drop_duplicates(subset=['نام مرکز', 'DNS NAME'])
    print(f"✅ {len(df)} ردیف معتبر برای وارد کردن آماده شد.")
    return df


def import_to_db(df):
    print(f"\n🔌 اتصال به دیتابیس {DB_CONFIG['dbname']}@{DB_CONFIG['host']}...")
    conn = psycopg2.connect(**DB_CONFIG)
    cur = conn.cursor()

    print("🧹 خالی کردن جدول dns_centers قبل از وارد کردن دیتای جدید...")
    cur.execute('TRUNCATE TABLE dns_centers RESTART IDENTITY;')

    insert_sql = '''
        INSERT INTO dns_centers ("نام مرکز", "DNS NAME", "نوع مرکز", "شهر")
        VALUES (%s, %s, %s, %s)
        ON CONFLICT ("نام مرکز", "DNS NAME") DO NOTHING;
    '''

    rows = [
        (
            str(r['نام مرکز']).strip(),
            str(r['DNS NAME']).strip(),
            str(r['نوع مرکز']).strip(),
            str(r['شهر']).strip(),
        )
        for _, r in df.iterrows()
    ]

    print(f"📥 وارد کردن {len(rows)} ردیف...")
    cur.executemany(insert_sql, rows)
    conn.commit()

    cur.execute('SELECT COUNT(*) FROM dns_centers;')
    total = cur.fetchone()[0]
    print(f"✅ تعداد ردیف‌های موجود در دیتابیس بعد از import: {total}")

    cur.execute('SELECT "نوع مرکز", COUNT(*) FROM dns_centers GROUP BY "نوع مرکز" ORDER BY COUNT(*) DESC;')
    print("\n📊 تفکیک بر اساس نوع مرکز:")
    for type_name, count in cur.fetchall():
        print(f"   {type_name}: {count}")

    cur.close()
    conn.close()
    print("\n🏁 پایان import.")


if __name__ == '__main__':
    df = load_excel()
    import_to_db(df)
