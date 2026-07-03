"""
اسکریپت تست مستقل برای دیباگ ارتباط با Zabbix
(کاملاً مستقل از Flask اجرا می‌شود تا مطمئن شویم خروجی را می‌بینیم)

نحوه‌ی اجرا:
    python3 -u test_zabbix.py

نکته: حتماً از فلگ -u استفاده کنید تا خروجی بافر نشود و فوری چاپ شود.
این اسکریپت باید در همان پوشه‌ای اجرا شود که app.py و dns.xlsx در آن هستند.
"""

import sys
import time
import re

# مجبور می‌کنیم stdout بدون بافر باشد (اگر -u فراموش شد)
sys.stdout.reconfigure(line_buffering=True)

print("=" * 60)
print("🧪 شروع تست مستقل Zabbix")
print("=" * 60)

# ===== مرحله ۱: تست import =====
try:
    from pyzabbix import ZabbixAPI
    print("✅ import pyzabbix موفق بود")
except Exception as e:
    print(f"❌ import pyzabbix شکست خورد: {e}")
    print("   احتمالاً pyzabbix نصب نیست: pip install pyzabbix --break-system-packages")
    sys.exit(1)

ZABBIX_API_URL = "https://panda.shatel.ir/api_jsonrpc.php"
ZABBIX_USER = "a_aghazyarati"
ZABBIX_PASSWORD = "Amircyber7232.NN"

# ===== مرحله ۲: تست اتصال و لاگین =====
print("\n📡 مرحله ۲: تلاش برای اتصال و لاگین به Zabbix...")
try:
    zapi = ZabbixAPI(ZABBIX_API_URL)
    zapi.login(ZABBIX_USER, ZABBIX_PASSWORD)
    print(f"✅ لاگین موفق! نسخه‌ی Zabbix API: {zapi.api_version()}")
except Exception as e:
    print(f"❌ لاگین شکست خورد: {e}")
    print("   احتمالات: URL اشتباه، یوزر/پسورد اشتباه، یا فایروال/شبکه مسدود است.")
    sys.exit(1)

# ===== مرحله ۳: جستجوی میزبان =====
TARGET_HOST_PREFIX = "mohsenian"
TARGET_CHASSIS = "2"

print(f"\n🔎 مرحله ۳: جستجوی میزبان‌هایی که با '{TARGET_HOST_PREFIX}' شروع می‌شوند...")
try:
    all_hosts = zapi.host.get(output=["hostid", "host", "status"])
    print(f"✅ تعداد کل میزبان‌های موجود در Zabbix: {len(all_hosts)}")
    matches = [h for h in all_hosts if TARGET_HOST_PREFIX.lower() in h['host'].lower()]
    print(f"📋 میزبان‌های منطبق با '{TARGET_HOST_PREFIX}': {len(matches)} مورد")
    for h in matches:
        status_text = "فعال" if h.get('status') == '0' else "غیرفعال/disabled"
        print(f"   - {h['host']}  (hostid={h['hostid']}, status={status_text})")
    if not matches:
        print(f"❌ هیچ میزبانی با نام مشابه '{TARGET_HOST_PREFIX}' در Zabbix پیدا نشد.")
        print("   یعنی این هاست اصلاً در این Zabbix instance (panda.shatel.ir) تعریف نشده،")
        print("   یا نام دقیق آن چیز دیگری است. لطفاً با تیم مانیتورینگ هاست را پیدا کنید.")
        sys.exit(1)
except Exception as e:
    print(f"❌ خطا در دریافت لیست میزبان‌ها: {e}")
    sys.exit(1)

# پیدا کردن دقیق میزبان با شاسی مدنظر
exact_host = None
for h in matches:
    num_match = re.match(re.escape(TARGET_HOST_PREFIX.lower()) + r'(\d+)', h['host'].lower())
    if num_match and num_match.group(1) == TARGET_CHASSIS:
        exact_host = h
        break

if not exact_host:
    print(f"\n❌ از بین میزبان‌های بالا، هیچ‌کدام دقیقاً شاسی '{TARGET_CHASSIS}' ندارند.")
    print("   لیست بالا را ببینید و نام دقیق را بررسی کنید (شاید فرمت متفاوت است،")
    print("   مثلاً mohsenian02 یا mohsenian2.kar.dsl به‌جای mohsenian2.teh.dsl).")
    sys.exit(1)

print(f"\n✅ میزبان دقیق پیدا شد: {exact_host['host']} (hostid={exact_host['hostid']})")
host_id = exact_host['hostid']

# ===== مرحله ۴: پیدا کردن آیتم‌های میزبان =====
print(f"\n📦 مرحله ۴: دریافت همه‌ی آیتم‌های میزبان {exact_host['host']}...")
try:
    all_items = zapi.item.get(hostids=host_id, output=["itemid", "key_", "name", "value_type", "status", "state"])
    print(f"✅ تعداد کل آیتم‌ها: {len(all_items)}")
    if not all_items:
        print("❌ این میزبان هیچ آیتمی ندارد! یعنی هنوز مانیتورینگ روی آن پیکربندی نشده یا تمپلیت اعمال نشده.")
        sys.exit(1)
    print("📋 نمونه‌ای از آیتم‌ها (حداکثر ۳۰ مورد):")
    for item in all_items[:30]:
        st = "فعال" if item['status'] == '0' else "غیرفعال"
        print(f"   - key={item['key_']:55s} name={item['name']:30s} value_type={item['value_type']} status={st}")
except Exception as e:
    print(f"❌ خطا در دریافت آیتم‌ها: {e}")
    sys.exit(1)

# ===== مرحله ۵: پیدا کردن آیتم ICMP loss =====
print("\n🎯 مرحله ۵: جستجوی آیتم ICMP loss بین آیتم‌های بالا...")
icmp_item = None
for item in all_items:
    blob = (item['key_'] + ' ' + item['name']).lower()
    if 'icmp' in blob and 'loss' in blob:
        icmp_item = item
        break

if not icmp_item:
    print("❌ هیچ آیتمی که شامل 'icmp' و 'loss' باشد پیدا نشد.")
    print("   آیتم‌های موجود را در لیست بالا چک کنید — شاید نام دیگری دارد")
    print("   (مثلاً فقط 'ping' یا 'availability' یا کلید متفاوت).")
    sys.exit(1)

print(f"✅ آیتم ICMP پیدا شد:")
print(f"   key       = {icmp_item['key_']}")
print(f"   name      = {icmp_item['name']}")
print(f"   value_type= {icmp_item['value_type']}")
print(f"   status    = {'فعال' if icmp_item['status'] == '0' else 'غیرفعال'}")

if icmp_item['status'] != '0':
    print("\n❌ این آیتم در Zabbix غیرفعال (disabled) است، به همین خاطر هیچ داده‌ای ثبت نمی‌شود.")
    sys.exit(1)

item_id = icmp_item['itemid']
value_type = int(icmp_item['value_type'])

# ===== مرحله ۶: دریافت تاریخچه =====
print(f"\n📊 مرحله ۶: دریافت تاریخچه‌ی ۲۴ ساعت اخیر برای itemid={item_id} (history={value_type})...")
try:
    now = int(time.time())
    history = zapi.history.get(
        itemids=item_id,
        history=value_type,
        time_from=now - 86400,
        time_till=now,
        output="extend",
        sortfield="clock",
        sortorder="DESC",
        limit=500
    )
    print(f"✅ تعداد نقاط داده‌ی دریافت‌شده: {len(history)}")
    if history:
        history_sorted = sorted(history, key=lambda h: int(h['clock']))
        first = history_sorted[0]
        last = history_sorted[-1]
        print(f"   اولین نقطه (قدیمی‌ترین): زمان={time.ctime(int(first['clock']))} مقدار={first['value']}")
        print(f"   آخرین نقطه (جدیدترین) : زمان={time.ctime(int(last['clock']))} مقدار={last['value']}")
    else:
        print("⚠️ هیچ داده‌ای در ۲۴ ساعت اخیر برای این آیتم ثبت نشده است.")
        print("   ممکن است: ۱) دستگاه در این بازه پاسخگو نبوده، یا")
        print("   ۲) آیتم تازه ساخته شده و هنوز پولینگ اول انجام نشده، یا")
        print("   ۳) history storage آن آیتم (مثلاً اگر housekeeping زود پاک کرده) خالی است.")
except Exception as e:
    print(f"❌ خطا در دریافت تاریخچه: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

print("\n" + "=" * 60)
print("🏁 پایان تست")
print("=" * 60)