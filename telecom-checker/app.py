from flask import Flask, request, jsonify, send_from_directory
from pyzabbix import ZabbixAPI
from flask_cors import CORS
import time
import psycopg2
import os
import re
import sys
import builtins
import requests as req
from db_config import DB_CONFIG

try:
    sys.stdout.reconfigure(line_buffering=True)
except Exception:
    pass

LOG_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'zabbix_debug.log')
_original_print = builtins.print

def print(*args, **kwargs):
    _original_print(*args, **kwargs)
    try:
        with open(LOG_FILE, 'a', encoding='utf-8') as f:
            f.write(' '.join(str(a) for a in args) + '\n')
    except Exception:
        pass

app = Flask(__name__, static_folder='.', static_url_path='')
CORS(app)

# ===== تنظیمات =====
ZABBIX_URL    = "https://panda.shatel.ir/api_jsonrpc.php"
ZABBIX_USER   = "a_aghazyarati"
ZABBIX_PASS   = "Amircyber7232.NN"



# ===== بارگذاری از دیتابیس Postgres =====
def load_dns_data():
    """
    داده‌ها رو از جدول dns_centers در Postgres می‌خونه و همون ساختار
    دیکشنری قبلی (که قبلاً از اکسل ساخته می‌شد) رو می‌سازه، تا
    match_centers و find_dns_name و بقیه‌ی کد بدون تغییر کار کنن.
    فیلد "نوع مرکز" هم به هر آیتم dns_list اضافه شده.
    """
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cur = conn.cursor()
        cur.execute('''
            SELECT "نام مرکز", "DNS NAME", "شهر", "نوع مرکز"
            FROM dns_centers
            WHERE "نام مرکز" IS NOT NULL AND "DNS NAME" IS NOT NULL
        ''')
        rows = cur.fetchall()
        cur.close()
        conn.close()

        dns_dict = {}
        for persian, dns, city, center_type in rows:
            persian = (persian or '').strip()
            dns     = (dns or '').strip()
            city    = (city or '').strip()
            center_type = (center_type or '').strip()
            if not persian or not dns:
                continue
            if persian not in dns_dict:
                dns_dict[persian] = {"لاتین": "", "dns_list": [], "cities": set()}
            dns_dict[persian]["dns_list"].append({
                "dns": dns,
                "city": city,
                "province": "",
                "center_type": center_type
            })
            dns_dict[persian]["cities"].add(city)

        total_dns = sum(len(v["dns_list"]) for v in dns_dict.values())
        print(f"✅ {len(dns_dict)} مرکز ({total_dns} DNS) از دیتابیس Postgres بارگذاری شد.")
        return dns_dict
    except Exception as e:
        print(f"❌ خطا در خواندن از دیتابیس: {e}")
        return {}

DNS_DATA = load_dns_data()


# ===== روت‌های استاتیک =====
@app.route('/')
def serve_index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory('.', path)

@app.route('/test')
def test_route():
    return "✅ سرور کار می‌کند!"


# ===== تابع مشترک جستجوی نام مرکز با اولویت‌بندی =====
def match_centers(center_name):
    """
    اولویت:
    1. exact match
    2. startswith + جداکننده (فاصله، خط‌تیره، پرانتز)
    3. کلمه اول مرکز == نام ورودی
    4. کلمه کامل داخل نام مرکز (word boundary)
    جلوی «آیت» => «آیت الله کاشانی» رو می‌گیره
    """
    cn = center_name.strip()
    # مرحله ۱: exact
    exact = {p: info for p, info in DNS_DATA.items() if p == cn}
    if exact:
        return exact
    # مرحله ۲: نام + جداکننده در ابتدا
    starts = {p: info for p, info in DNS_DATA.items()
              if p.startswith(cn + ' ') or p.startswith(cn + '-') or p.startswith(cn + '(')}
    if starts:
        return starts
    # مرحله ۳: اولین کلمه مرکز == نام ورودی
    base = {p: info for p, info in DNS_DATA.items()
            if re.split(r'[\s\-\(]', p)[0] == cn}
    if base:
        return base
    # مرحله ۴: کلمه کامل (word boundary)
    word = {p: info for p, info in DNS_DATA.items()
            if re.search(r'(^|\s)' + re.escape(cn) + r'(\s|$)', p)}
    if word:
        return word
    return {}


# ===== API: لیست شهرها و انواع مرکز یک مرکز =====
@app.route('/api/cities', methods=['POST'])
def get_cities():
    """
    با گرفتن نام مرکز، مراکز مطابق را پیدا کرده و لیست شهرها و
    انواع مرکز (نوع مرکز) موجود برای آن‌ها را برمی‌گرداند تا در فرم
    به صورت select قابل انتخاب باشند.
    اگر شهر هم در ورودی داده شود، انواع مرکز فقط برای همان شهر فیلتر می‌شوند.
    """
    data = request.json or {}
    center_name = data.get('center_name', '').strip()
    city_filter = data.get('city', '').strip()
    if not center_name:
        return jsonify({"cities": [], "center_types": [], "centers_found": []})

    matched = match_centers(center_name)
    cities = set()
    center_types = set()
    for info in matched.values():
        for item in info["dns_list"]:
            cities.add(item["city"])
            if not city_filter or item["city"] == city_filter:
                if item.get("center_type"):
                    center_types.add(item["center_type"])

    return jsonify({
        "cities": sorted(c for c in cities if c),
        "center_types": sorted(center_types),
        "centers_found": list(matched.keys())[:10]
    })


# ===== دیباگ: لیست شهرها در Zabbix =====
@app.route('/debug/zabbix-cities/<base_name>')
def debug_zabbix_cities(base_name):
    """نمایش همه میزبان‌های Zabbix که شامل base_name هستند"""
    try:
        zapi = ZabbixAPI(ZABBIX_URL)
        zapi.login(ZABBIX_USER, ZABBIX_PASS)
        all_hosts = zapi.host.get(output=["hostid", "host"])
        matches = [h['host'] for h in all_hosts if base_name.lower() in h['host'].lower()]
        # استخراج تمام segment‌ها برای فهمیدن کد شهر Zabbix
        all_segments = {}
        for h in matches:
            for seg in h.lower().split('.'):
                all_segments[seg] = all_segments.get(seg, 0) + 1
        return jsonify({
            "base_name": base_name,
            "total": len(matches),
            "hosts": sorted(matches),
            "all_segments_freq": dict(sorted(all_segments.items(), key=lambda x: -x[1]))
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route('/debug/city-map-test')
def debug_city_map_test():
    """تست: برای هر DNS در اکسل، ببین Zabbix چه میزبانی برمی‌گردونه"""
    test_cases = [
        ("madani3.tab.dsl", "3"),
        ("ayat1.teh.dsl", "1"),
        ("mohsenian2.teh.dsl", "2"),
    ]
    try:
        zapi = ZabbixAPI(ZABBIX_URL)
        zapi.login(ZABBIX_USER, ZABBIX_PASS)
        all_hosts = zapi.host.get(output=["hostid", "host"])
        results = []
        for dns, chassis in test_cases:
            first_part = dns.split('.')[0]
            base_m = re.match(r'([a-zA-Z]+)\d*', first_part)
            base_name = base_m.group(1) if base_m else first_part
            city_code = dns.split('.')[1].lower()
            chassis_int = int(chassis)
            matched = []
            for h in all_hosts:
                hl = h['host'].lower()
                if base_name.lower() not in hl:
                    continue
                dot_m = re.search(r'\.0*(\d+)$', hl)
                dir_m = re.search(re.escape(base_name.lower()) + r'0*(\d+)', hl)
                if (dot_m and int(dot_m.group(1)) == chassis_int) or                    (dir_m and int(dir_m.group(1)) == chassis_int):
                    matched.append(h['host'])
            results.append({
                "dns": dns, "city_code": city_code,
                "chassis": chassis, "matched_hosts": matched
            })
        return jsonify(results)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ===== دیباگ ICMP =====
@app.route('/debug/find-icmp/<host_name>')
def debug_find_icmp(host_name):
    try:
        zapi = ZabbixAPI(ZABBIX_URL)
        zapi.login(ZABBIX_USER, ZABBIX_PASS)
        hosts = zapi.host.get(filter={"host": host_name})
        if not hosts:
            all_hosts = zapi.host.get(output=["hostid", "host"])
            for h in all_hosts:
                if host_name.lower() in h['host'].lower():
                    hosts = [h]
                    break
        if not hosts:
            return jsonify({"error": f"میزبان '{host_name}' پیدا نشد"}), 404
        host_id  = hosts[0]['hostid']
        all_items = zapi.item.get(hostids=host_id, output=["itemid", "key_", "name", "type"])
        icmp_items = [i for i in all_items
                      if any(k in (i['key_']+' '+i['name']).lower()
                             for k in ['icmp','ping','loss','packet'])]
        return jsonify({"host": hosts[0]['host'],
                        "total_items": len(all_items),
                        "icmp_related_items": icmp_items,
                        "all_items_sample": all_items[:20]})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ===== توابع کمکی =====
def extract_chassis(portmap_str):
    parts = portmap_str.split(',')
    if parts and parts[0].strip().isdigit():
        return parts[0].strip()
    return None


def find_dns_name(center_name, chassis, city=None, center_type=None):
    """
    نام مرکز، شاسی، شهر (اختیاری) و نوع مرکز (اختیاری) → DNS Name مطابق
    از match_centers استفاده می‌کند تا دقت بالا باشد.
    مثال: «آیت» فقط با «آیت» match می‌شه، نه «آیت الله کاشانی»
    """
    chassis_int = int(chassis)
    matched = match_centers(center_name)
    if not matched:
        print(f"❌ هیچ مرکزی برای '{center_name}' پیدا نشد.")
        return None

    print(f"📋 مراکز یافت شده: {list(matched.keys())[:5]}")

    # جمع‌آوری کاندیداها — اول با فیلتر شهر و نوع مرکز، بعد بدون آن‌ها
    def get_dns_list(filter_city, filter_type):
        result = []
        for info in matched.values():
            for item in info["dns_list"]:
                if filter_city and item["city"] != filter_city:
                    continue
                if filter_type and item.get("center_type") != filter_type:
                    continue
                result.append(item["dns"])
        return result

    candidates = get_dns_list(city, center_type) if (city or center_type) else []
    if not candidates and city:
        # شهر دقیق نتیجه‌ای نداد، نوع مرکز رو نگه می‌داریم و شهر رو آزاد می‌کنیم
        candidates = get_dns_list(None, center_type)
    if not candidates:
        candidates = get_dns_list(None, None)
    if not candidates:
        return None

    print(f"🔢 {len(candidates)} کاندیدا DNS — جستجوی شاسی {chassis_int}")

    # جستجوی دقیق شاسی (فقط مرکزهای اصلی، نه کافو)
    main_candidates = [d for d in candidates if '-' not in d.split('.')[0] and 'kafou' not in d.lower() and 'kafo' not in d.lower()]
    search_list = main_candidates if main_candidates else candidates

    for dns in search_list:
        m = re.search(r'([a-zA-Z]+)(\d+)\.', dns)
        if m and int(m.group(2)) == chassis_int:
            print(f"✅ DNS دقیق یافت شد: {dns}")
            return dns

    # fallback: ساختن DNS با suffix اولین کاندیدای اصلی
    first = search_list[0]
    m = re.search(r'([a-zA-Z]+)\d+(\..+)', first)
    if m:
        built = f"{m.group(1)}{chassis}{m.group(2)}"
        print(f"⚠️ DNS ساخته شد (شاسی دقیق پیدا نشد): {built}")
        return built
    return None


def get_center_type(dns_name):
    """با گرفتن DNS Name، نوع مرکز متناظرش رو از DNS_DATA پیدا می‌کنه."""
    for info in DNS_DATA.values():
        for item in info["dns_list"]:
            if item["dns"] == dns_name:
                return item.get("center_type", "")
    return ""


def find_icmp_item(zapi, host_id):
    """loss_item و latency_item رو پیدا میکنه"""
    all_items = zapi.item.get(hostids=host_id,
                               output=["itemid", "key_", "name", "value_type"])
    print(f"📋 تعداد کل آیتم‌های میزبان: {len(all_items)}")

    loss_item = None
    lat_item  = None

    # ── پیدا کردن loss ──
    for key in ["5min_avg", "icmppingloss"]:
        items = zapi.item.get(hostids=host_id, filter={"key_": key},
                               output=["itemid", "key_", "name", "value_type"])
        if items:
            loss_item = items[0]
            print(f"✅ loss: {key} → {items[0]['name']}")
            break
    if not loss_item:
        for item in all_items:
            blob = (item['key_'] + ' ' + item['name']).lower()
            if 'icmp' in blob and 'loss' in blob:
                loss_item = item
                print(f"✅ loss fallback: {item['key_']}")
                break

    # ── پیدا کردن latency ──
    for key in ["icmppingsec", "5min_avg_rtt"]:
        items = zapi.item.get(hostids=host_id, filter={"key_": key},
                               output=["itemid", "key_", "name", "value_type"])
        if items:
            lat_item = items[0]
            print(f"✅ latency: {key} → {items[0]['name']}")
            break
    if not lat_item:
        for item in all_items:
            blob = (item['key_'] + ' ' + item['name']).lower()
            if 'icmp' in blob and ('latency' in blob or 'rtt' in blob or 'sec' in blob or 'ping' in blob) and 'loss' not in blob:
                lat_item = item
                print(f"✅ latency fallback: {item['key_']}")
                break

    if not loss_item:
        print("❌ آیتم ICMP loss پیدا نشد.")
        return None, None, None, None, None

    l_id  = loss_item['itemid']
    l_vt  = int(loss_item['value_type'])
    la_id = lat_item['itemid'] if lat_item else None
    la_vt = int(lat_item['value_type']) if lat_item else 0
    return l_id, loss_item['key_'], l_vt, la_id, la_vt



def get_zabbix_graph_image(graph_id, item_id, time_range=86400):
    """
    عکس گراف رو از Zabbix دانلود میکنه.
    - stime = زمان شروع بازه (UTC، فرمت YYYYMMDDHHmmss)
    - period = طول بازه به ثانیه
    هر دو با هم باید فرستاده بشن تا Zabbix بازه درست رو نشون بده.
    """
    import base64, time as _time, datetime
    try:
        base_web = ZABBIX_URL.replace('/api_jsonrpc.php', '')
        now_ts   = int(_time.time())

        # stime = ابتدای بازه (now - period)، فرمت local Zabbix
        # Zabbix انتظار local time داره نه UTC
        stime = datetime.datetime.fromtimestamp(
            now_ts - time_range
        ).strftime('%Y%m%d%H%M%S')
        print(f"⏱️ period={time_range}s  stime={stime}  (now={now_ts})")

        # ── مرحله ۱: گرفتن API token ──
        token = ''
        for params in [
            {"username": ZABBIX_USER, "password": ZABBIX_PASS},
            {"user":     ZABBIX_USER, "password": ZABBIX_PASS},
        ]:
            try:
                r = req.post(ZABBIX_URL, json={
                    "jsonrpc": "2.0", "method": "user.login",
                    "params": params, "id": 1
                }, verify=False, timeout=10)
                token = r.json().get('result', '')
                if token:
                    break
            except Exception:
                pass
        print(f"🔑 token: {token[:12]}..." if token else "❌ token نگرفتیم")

        # ── مرحله ۲: web session login ──
        session = req.Session()
        login_url = base_web + '/index.php'
        try:
            r1 = session.get(login_url, verify=False, timeout=6)
            csrf = ''
            import re as _re
            m = _re.search(r'name=["\']csrf_token["\'] value=["\']([^"\']+)', r1.text)
            if m:
                csrf = m.group(1)
            login_data = {'name': ZABBIX_USER, 'password': ZABBIX_PASS,
                          'autologin': '1', 'enter': 'Sign in'}
            if csrf:
                login_data['csrf_token'] = csrf
            r2 = session.post(login_url, data=login_data, verify=False,
                              timeout=12, allow_redirects=True)
            print(f"🔐 web login: status={r2.status_code} cookies={list(session.cookies.keys())}")
        except Exception as le:
            print(f"⚠️ web login خطا: {le}")

        # ── مرحله ۳: ساخت URL با stime + period ──
        if graph_id:
            img_url = (f"{base_web}/chart2.php?graphid={graph_id}"
                       f"&period={time_range}&stime={stime}&width=900&height=300")
        else:
            img_url = (f"{base_web}/chart.php?itemids[]={item_id}"
                       f"&period={time_range}&stime={stime}&width=900&height=300&type=0")

        print(f"🖼️ دانلود: {img_url}")
        img_resp = session.get(img_url, verify=False, timeout=20)
        ct   = img_resp.headers.get('Content-Type', '')
        size = len(img_resp.content) if img_resp.content else 0
        print(f"   HTTP {img_resp.status_code}  CT={ct}  size={size}B")

        if img_resp.status_code == 200 and 'image' in ct and size > 500:
            b64 = base64.b64encode(img_resp.content).decode('utf-8')
            print(f"✅ عکس OK: {size}B  stime={stime}  period={time_range}")
            return f"data:image/png;base64,{b64}"

        # ── fallback: بدون stime، فقط period ──
        print("⚠️ تلاش fallback بدون stime...")
        if graph_id:
            fb_url = f"{base_web}/chart2.php?graphid={graph_id}&period={time_range}&width=900&height=300"
        else:
            fb_url = f"{base_web}/chart.php?itemids[]={item_id}&period={time_range}&width=900&height=300&type=0"

        fb_resp = session.get(fb_url, verify=False, timeout=20)
        ct2  = fb_resp.headers.get('Content-Type', '')
        sz2  = len(fb_resp.content) if fb_resp.content else 0
        if fb_resp.status_code == 200 and 'image' in ct2 and sz2 > 500:
            b64 = base64.b64encode(fb_resp.content).decode('utf-8')
            print(f"✅ fallback OK: {sz2}B  period={time_range}")
            return f"data:image/png;base64,{b64}"

        print(f"⚠️ هر دو روش شکست خوردن")
        return None

    except Exception as e:
        print(f"⚠️ خطا دانلود عکس: {e}")
        import traceback; traceback.print_exc()
        return None

def get_zabbix_data(host_name, chassis, time_range=86400):
    """
    یه بار به Zabbix وصل میشه و هم icmp_data هم graph_url رو برمیگردونه.
    return: (icmp_data, graph_url)
      icmp_data = None → میزبان پیدا نشد
      icmp_data = []   → داده‌ای نیست
      icmp_data = list → داده‌ها
    """
    print(f"\n🔍 Zabbix — host: {host_name}, شاسی: {chassis}, بازه: {time_range//3600}h")
    try:
        zapi = ZabbixAPI(ZABBIX_URL)
        zapi.login(ZABBIX_USER, ZABBIX_PASS)
        print("✅ اتصال Zabbix موفق")

        first_part = host_name.split('.')[0]
        m = re.match(r'([a-zA-Z]+)\d*', first_part)
        base_name = m.group(1) if m else first_part
        chassis_int = int(chassis)
        city_code = host_name.split('.')[1].lower() if host_name.count('.') >= 2 else ''
        print(f"📌 نام پایه: {base_name} | شهر: {city_code}")

        all_hosts = zapi.host.get(output=["hostid", "host"])

        # ---- پیدا کردن میزبان ----
        matched = []
        for h in all_hosts:
            hl = h['host'].lower()
            if base_name.lower() not in hl:
                continue
            dot_m = re.search(r'\.0*(\d+)$', hl)
            dir_m = re.search(re.escape(base_name.lower()) + r'0*(\d+)', hl)
            if (dot_m and int(dot_m.group(1)) == chassis_int) or \
               (dir_m and int(dir_m.group(1)) == chassis_int):
                matched.append(h)
                print(f"✅ میزبان منطبق: {h['host']}")

        if not matched:
            similar = [h['host'] for h in all_hosts if base_name.lower() in h['host'].lower()]
            print(f"❌ پیدا نشد. مشابه‌ها: {similar[:10]}")
            return None, None, None, None, None

        def host_score(h):
            hl = h['host'].lower()
            score = 100
            if re.search(r'(?:^|\.)' + re.escape(base_name.lower()) + r'(?:\.|$)', hl):
                score -= 50
            if city_code:
                segs = hl.split('.')
                if city_code in segs:
                    score -= 40
                else:
                    for seg in segs:
                        if city_code in seg or seg in city_code:
                            score -= 20
                            break
            return score

        matched_sorted = sorted(matched, key=host_score)
        for h in matched_sorted[:5]:
            print(f"   score={host_score(h)} → {h['host']}")
        best = matched_sorted[0]
        host_id = best['hostid']
        print(f"✅ میزبان انتخاب شد: {best['host']} (ID: {host_id})")

        # ---- پیدا کردن آیتم‌های ICMP ----
        item_id, item_key, value_type, lat_id, lat_vt = find_icmp_item(zapi, host_id)
        if not item_id:
            return None, None, None, None, None

        # ---- گراف URL ----
        graph_url = None
        try:
            graphs = zapi.graph.get(hostids=host_id, output=["graphid", "name"])
            graph_id = None
            for g in graphs:
                if any(k in g['name'].lower() for k in ['icmp', 'loss', 'ping', 'packet']):
                    graph_id = g['graphid']
                    break
            base = ZABBIX_URL.replace('/api_jsonrpc.php', '')
            if graph_id:
                graph_url = f"{base}/chart2.php?graphid={graph_id}&period={time_range}&width=900&height=300"
            else:
                graph_url = f"{base}/chart.php?itemids[]={item_id}&period={time_range}&width=900&height=300&type=0"
            print(f"🖼️ گراف URL: {graph_url}")
        except Exception as ge:
            print(f"⚠️ خطا در ساخت URL گراف: {ge}")

        # دانلود عکس با session و بازه صحیح
        graph_image = get_zabbix_graph_image(
            graph_id, item_id, time_range=time_range
        ) if (graph_id or item_id) else None

        # ---- تاریخچه ----
        print(f"✅ آیتم loss: {item_key} | latency_id: {lat_id} | بازه: {time_range}s")
        now = int(time.time())

        history = zapi.history.get(
            itemids=item_id, history=value_type,
            time_from=now - time_range, time_till=now,
            output="extend", sortfield="clock", sortorder="ASC", limit=1500
        )

        if not history:
            print("⚠️ داده‌ای در بازه انتخابی یافت نشد.")
            return [], graph_url, None, graph_id, item_id

        # تاریخچه latency
        lat_map = {}
        if lat_id:
            try:
                lat_hist = zapi.history.get(
                    itemids=lat_id, history=lat_vt,
                    time_from=now - time_range, time_till=now,
                    output="extend", sortfield="clock", sortorder="ASC", limit=1500
                )
                for h in lat_hist:
                    lat_map[int(h['clock'])] = round(float(h['value']) * 1000, 3)  # ثانیه → ms
                print(f"✅ {len(lat_hist)} نقطه latency دریافت شد.")
            except Exception as le:
                print(f"⚠️ خطا latency: {le}")

        print(f"✅ {len(history)} نقطه loss دریافت شد.")
        icmp_data = []
        for h in history:
            t = int(h['clock'])
            # نزدیک‌ترین latency (در بازه ±5 دقیقه)
            lat_val = lat_map.get(t)
            if lat_val is None:
                for delta in range(60, 310, 60):
                    lat_val = lat_map.get(t - delta) or lat_map.get(t + delta)
                    if lat_val is not None:
                        break
            icmp_data.append({"time": t, "loss": float(h['value']), "latency": lat_val})

        return icmp_data, graph_url, graph_image, graph_id, item_id

    except Exception as e:
        print(f"❌ خطا Zabbix: {e}")
        import traceback; traceback.print_exc()
        return None, None, None, None, None


def get_icmp_from_zabbix(host_name, chassis, time_range=86400):
    print(f"\n🔍 Zabbix — host: {host_name}, شاسی: {chassis}, بازه: {time_range//3600}h")
    try:
        zapi = ZabbixAPI(ZABBIX_URL)
        zapi.login(ZABBIX_USER, ZABBIX_PASS)
        print("✅ اتصال Zabbix موفق")

        first_part = host_name.split('.')[0]
        m = re.match(r'([a-zA-Z]+)\d*', first_part)
        base_name = m.group(1) if m else first_part
        chassis_int = int(chassis)
        print(f"📌 نام پایه: {base_name}")

        all_hosts = zapi.host.get(output=["hostid", "host"])
        matched = []
        for h in all_hosts:
            hl = h['host'].lower()
            if base_name.lower() not in hl:
                continue
            found = False
            dot_m = re.search(r'\.0*(\d+)$', hl)
            if dot_m and int(dot_m.group(1)) == chassis_int:
                found = True
            dir_m = re.search(re.escape(base_name.lower()) + r'0*(\d+)', hl)
            if dir_m and int(dir_m.group(1)) == chassis_int:
                found = True
            if found:
                matched.append(h)
                print(f"✅ میزبان منطبق: {h['host']}")

        if not matched:
            similar = [h['host'] for h in all_hosts if base_name.lower() in h['host'].lower()]
            print(f"❌ پیدا نشد. مشابه‌ها: {similar[:10]}")
            return None

        # نگاشت پسوند DNS به کلمات احتمالی در نام Zabbix
        # ayat1.teh.dsl → city_code=teh → keywords=['tehn','teh']
        city_code = host_name.split('.')[1].lower() if host_name.count('.') >= 2 else ''
        CITY_MAP = {
            'teh': ['tehn', 'teh'],
            'kar': ['karaj', 'alb', 'kar'],
            'esf': ['esf', 'isfahan'],
            'mas': ['masd', 'mash'],
            'bab': ['babl', 'bab'],
            'mzn': ['mzn', 'sari', 'tonn'],
            'khr': ['khr'],
            'shi': ['shir', 'shi'],
            'tab': ['tabz', 'tabriz', 'tab'],
            'ahl': ['ahl', 'ahvaz'],
            'ker': ['ker', 'kerm'],
            'zah': ['zah', 'zahed'],
            'bsh': ['bsh', 'bshr'],
            'ard': ['ard', 'ardbl'],
            'ham': ['ham', 'hamed'],
            'grg': ['grg', 'gorgan'],
            'qom': ['qom'],
            'ras': ['ras', 'rasht'],
            'san': ['san', 'sanan'],
            'krd': ['krd', 'krdst'],
            'yaz': ['yaz', 'yazd'],
            'znj': ['znj', 'zanjan'],
            'boj': ['boj', 'bojn'],
            'gls': ['gls', 'golest'],
            'lrs': ['lrs', 'lorst'],
            'ilm': ['ilm', 'ilam'],
            'mkz': ['mkz'],
            'sbl': ['sbl'],
            'khz': ['khz', 'khouzest'],
        }
        city_keywords = CITY_MAP.get(city_code, [city_code]) if city_code else []
        print(f"🏙️ کد شهر DNS: {city_code} → keywords: {city_keywords}")

        # city_code = 'tab', 'teh', 'kar', ...
        # keywords از MAP + خود city_code همیشه آخر لیست (fallback)
        all_city_terms = list(city_keywords) + ([city_code] if city_code and city_code not in city_keywords else [])

        def host_score(h):
            hl = h['host'].lower()
            bn = base_name.lower()
            score = 100
            # -50: نام پایه دقیقاً بین نقطه‌ها
            if re.search(r'(?:^|\.)' + re.escape(bn) + r'(?:\.|$)', hl):
                score -= 50
            # -40: هر term شهر (اول از MAP، بعد خود city_code)
            for i, term in enumerate(all_city_terms):
                if term and term in hl:
                    score -= (40 - i)  # اولی امتیاز بیشتر
                    break
            return score

        matched_sorted = sorted(matched, key=host_score)
        for h in matched_sorted[:5]:
            print(f"   score={host_score(h)} → {h['host']}")

        # اگر بهترین نتیجه اصلاً شهر رو match نکرده، warn بده
        best = matched_sorted[0]
        best_score = host_score(best)
        if best_score >= 60:  # یعنی نه نام دقیق نه شهر
            print(f"⚠️ هیچ میزبانی با شهر '{city_code}' پیدا نشد! بهترین: {best['host']}")
        host_id = best['hostid']
        print(f"✅ میزبان انتخاب شد: {best['host']} (ID: {host_id})")

        item_id, item_key, value_type = find_icmp_item(zapi, host_id)
        if not item_id:
            return None

        print(f"✅ آیتم: {item_key} (value_type: {value_type})")
        now = int(time.time())
        history = zapi.history.get(
            itemids=item_id,
            history=value_type,
            time_from=now - time_range,
            time_till=now,
            output="extend",
            sortfield="clock",
            sortorder="DESC",
            limit=1500
        )

        if not history:
            print("⚠️ داده‌ای در بازه انتخابی یافت نشد.")
            st = zapi.item.get(itemids=item_id, output=["status", "state"])
            if st:
                print(f"   وضعیت: {'فعال' if st[0]['status']=='0' else 'غیرفعال'}")
            return []

        history = sorted(history, key=lambda h: int(h['clock']))
        print(f"✅ {len(history)} نقطه داده دریافت شد.")
        return [{"time": int(h['clock']), "loss": float(h['value'])} for h in history]

    except Exception as e:
        print(f"❌ خطا Zabbix: {e}")
        import traceback; traceback.print_exc()
        return None


def get_zabbix_graph_url(host_name, chassis, time_range=86400):
    """
    ساختن URL گراف مستقیم از Zabbix
    فرمت: /chart2.php?graphid=...&period=...
    یا /history.php?action=showgraph&itemid=...
    """
    try:
        zapi = ZabbixAPI(ZABBIX_URL)
        zapi.login(ZABBIX_USER, ZABBIX_PASS)

        first_part = host_name.split('.')[0]
        m = re.match(r'([a-zA-Z]+)\d*', first_part)
        base_name = m.group(1) if m else first_part
        chassis_int = int(chassis)

        city_code2 = host_name.split('.')[1].lower() if host_name.count('.') >= 2 else ''

        all_hosts = zapi.host.get(output=["hostid", "host"])
        host_id = None
        best_score = 999
        for h in all_hosts:
            hl = h['host'].lower()
            if base_name.lower() not in hl:
                continue
            dot_m = re.search(r'\.0*(\d+)$', hl)
            dir_m = re.search(re.escape(base_name.lower()) + r'0*(\d+)', hl)
            matched_chassis = (dot_m and int(dot_m.group(1)) == chassis_int) or \
                              (dir_m and int(dir_m.group(1)) == chassis_int)
            if not matched_chassis:
                continue
            score = 100
            if re.search(r'(?:^|\.)' + re.escape(base_name.lower()) + r'(?:\.|$)', hl):
                score -= 50
            if city_code2:
                segs = hl.split('.')
                if city_code2 in segs:
                    score -= 40
                else:
                    for seg in segs:
                        if city_code2 in seg or seg in city_code2:
                            score -= 20
                            break
            if score < best_score:
                best_score = score
                host_id = h['hostid']

        if not host_id:
            return None

        # پیدا کردن آیتم ICMP
        item_id, _, _ = find_icmp_item(zapi, host_id)
        if not item_id:
            return None

        # پیدا کردن گراف مرتبط
        graphs = zapi.graph.get(hostids=host_id, output=["graphid", "name"])
        graph_id = None
        for g in graphs:
            if any(k in g['name'].lower() for k in ['icmp', 'loss', 'ping', 'packet']):
                graph_id = g['graphid']
                break

        base = ZABBIX_URL.replace('/api_jsonrpc.php', '')
        if graph_id:
            return f"{base}/chart2.php?graphid={graph_id}&period={time_range}&width=900&height=300"
        else:
            return f"{base}/history.php?action=showgraph&itemids[]={item_id}&period={time_range}"

    except Exception as e:
        print(f"⚠️ خطا در ساخت URL گراف: {e}")
        return None


def analyze_status(data, time_range=86400):
    """
    تحلیل rule-based وضعیت مرکز — بدون AI
    منطق:
      - قطع  : آخرین N نقطه همگی loss=100%
      - مشکوک: حتی یک نقطه loss > 3% در کل بازه
      - سالم : همه نقاط loss <= 3%
    """
    if not data:
        return {
            "status": "unknown",
            "label": "داده‌ای موجود نیست",
            "color": "gray",
            "stats": {}
        }

    losses    = [d['loss'] for d in data]
    avg_loss  = sum(losses) / len(losses)
    max_loss  = max(losses)
    min_loss  = min(losses)
    total_pts = len(losses)

    cut_pts     = [l for l in losses if l >= 100.0]
    cut_pct     = len(cut_pts) / total_pts * 100
    problem_pts = [l for l in losses if l > 3.0]
    problem_pct = len(problem_pts) / total_pts * 100

    # برای بازه‌های کوتاه (≤1h) 3 نقطه کافیه، وگرنه 5 نقطه
    n_recent = 3 if time_range <= 3600 else 5
    recent = losses[-n_recent:] if len(losses) >= n_recent else losses
    recent_all_cut = all(l >= 100.0 for l in recent) and len(recent) >= 2

    if recent_all_cut:
        status = "cut"
        label  = "مرکز قطع می‌باشد"
        color  = "red"
        detail = (f"آخرین {len(recent)} نقطه داده همگی loss=100٪ — مرکز در حال حاضر قطع است.\n"
                  f"میانگین کل بازه: {avg_loss:.1f}٪ | {cut_pct:.0f}٪ از نقاط قطعی کامل داشتند.")
    elif max_loss >= 3.0:
        # حتی یک نقطه بالای 3% = مشکوک و نیاز به بررسی
        status = "problem"
        label  = "مشکوک — نیاز به بررسی بیشتر"
        color  = "orange"
        detail = (f"حداکثر loss مشاهده‌شده: {max_loss:.1f}٪ | میانگین: {avg_loss:.2f}٪\n"
                  f"{problem_pct:.0f}٪ از نقاط ({len(problem_pts)} از {total_pts}) بالای ۳٪ بوده‌اند.")
    else:
        status = "ok"
        label  = "شرایط مرکز سالم"
        color  = "green"
        detail = (f"میانگین loss: {avg_loss:.2f}٪ | بیشترین: {max_loss:.1f}٪\n"
                  f"تمام نقاط در بازه انتخابی زیر آستانه ۳٪ بوده‌اند.")

    print(f"📊 وضعیت: {status} | avg={avg_loss:.2f}% | max={max_loss:.1f}% | cut_pct={cut_pct:.1f}%")

    return {
        "status": status,
        "label":  label,
        "color":  color,
        "detail": detail,
        "stats": {
            "avg_loss":    round(avg_loss, 2),
            "max_loss":    round(max_loss, 1),
            "min_loss":    round(min_loss, 1),
            "cut_pct":     round(cut_pct, 1),
            "problem_pct": round(problem_pct, 1),
            "total_pts":   total_pts
        }
    }



@app.route('/api/graph-image', methods=['POST'])
def graph_image_endpoint():
    """دانلود عکس گراف Zabbix با بازه زمانی دقیق"""
    data       = request.json or {}
    graph_id   = data.get('graph_id')
    item_id    = data.get('item_id')
    time_range = int(data.get('time_range', 86400))
    img = get_zabbix_graph_image(graph_id, item_id, time_range)
    return jsonify({"graph_image": img, "ok": img is not None})

# ===== API اصلی =====
@app.route('/api/search', methods=['POST'])
def search():
    print("\n" + "="*50)
    data        = request.json or {}
    center_name = data.get('center_name', '').strip()
    port_map    = data.get('port_map', '').strip()
    city        = data.get('city', '').strip()
    center_type = data.get('center_type', '').strip()
    time_range  = int(data.get('time_range', 86400))

    print(f"📥 مرکز: {center_name} | شهر: {city} | نوع مرکز: {center_type} | پورت‌مپ: {port_map} | بازه: {time_range//3600}h")

    if not center_name or not port_map:
        return jsonify({"error": "نام مرکز و پورت مپ الزامی است"}), 400

    chassis = extract_chassis(port_map)
    if not chassis:
        return jsonify({"error": "شماره شاسی معتبر نیست"}), 400

    dns_name = find_dns_name(center_name, chassis, city if city else None, center_type if center_type else None)
    print(f"📌 DNS: {dns_name}")
    if not dns_name:
        return jsonify({"error": f"مرکز '{center_name}' در شهر '{city}' یافت نشد"}), 404

    center_type = get_center_type(dns_name)
    print(f"🏷️ نوع مرکز: {center_type}")

    # یه بار وصل میشیم و هم داده هم graph_url رو می‌گیریم
    icmp_data, graph_url, graph_image, graph_id, item_id = get_zabbix_data(dns_name, chassis, time_range)

    if icmp_data is None:
        return jsonify({
            "error": f"میزبان '{dns_name}' در Zabbix پیدا نشد یا خطا رخ داد.",
            "dns_name": dns_name, "chassis": chassis, "center_type": center_type, "icmp_data": [],
            "status_result": {"status": "unknown", "label": "میزبان پیدا نشد", "color": "gray", "stats": {}},
            "graph_url": graph_url or "", "graph_image": None, "graph_id": None, "item_id": None
        }), 404

    if not icmp_data:
        return jsonify({
            "dns_name": dns_name, "chassis": chassis, "center_type": center_type, "icmp_data": [],
            "graph_url": graph_url,
            "status_result": {"status": "unknown", "label": "داده‌ای در بازه انتخابی ثبت نشده", "color": "gray", "stats": {}},
            "graph_image": graph_image,
            "graph_id": graph_id, "item_id": item_id
        })

    status_result = analyze_status(icmp_data, time_range)

    return jsonify({
        "dns_name":  dns_name,
        "chassis":   chassis,
        "center_type": center_type,
        "icmp_data": icmp_data,
        "status_result": status_result,
        "graph_url": graph_url,
        "graph_image": graph_image,
        "graph_id": graph_id,
        "item_id": item_id
    })


if __name__ == '__main__':
    print("=" * 60)
    print(f"📊 مراکز بارگذاری: {len(DNS_DATA)}")
    print("  GET  / | GET /test | POST /api/search | POST /api/cities")
    print("=" * 60)
    app.run(debug=True, host='0.0.0.0', port=5000)