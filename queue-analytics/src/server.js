require("dotenv").config();
const express = require("express");
const http = require("http");
const { WebSocketServer } = require("ws");
const path = require("path");
const scraper = require("./scraper");
const { getUnknownSlugs, getProvince } = require("./cityMap");

const PORT = process.env.DASHBOARD_PORT || 4000;
const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS || 5000);
const MOCK_MODE = String(process.env.MOCK_MODE || "true") === "true";

const GAPGPT_API_KEY = process.env.GAPGPT_API_KEY || "";
let GAPGPT_BASE_URL = process.env.GAPGPT_BASE_URL || "https://api.gapgpt.app/v1/chat/completions";
// اصلاح خودکار آدرس ناقص
if (!GAPGPT_BASE_URL.endsWith("/chat/completions")) {
  GAPGPT_BASE_URL = GAPGPT_BASE_URL.replace(/\/+$/, "") + "/chat/completions";
}
const ANALYSIS_MODEL = process.env.ANALYSIS_MODEL || "gpt-4o";

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

let lastSnapshot = { calls: [], stats: {}, updatedAt: null, error: null };
const mockState = {};

function broadcast(data) {
  const payload = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) client.send(payload);
  });
}

function buildStats(calls) {
  const byCity = {};
  const byService = {};
  const byQueue = {};
  const byProvince = {};

  for (const c of calls) {
    const cityKey = c.city || "نامشخص";
    const serviceKey = c.service || "نامشخص";
    const queueKey = c.queueName || "نامشخص";
    const province = getProvince(c.citySlug);

    byCity[cityKey] = (byCity[cityKey] || 0) + 1;
    byService[serviceKey] = (byService[serviceKey] || 0) + 1;
    byQueue[queueKey] = (byQueue[queueKey] || 0) + 1;
    if (province) byProvince[province] = (byProvince[province] || 0) + 1;
  }

  return {
    totalWaiting: calls.length,
    byCity,
    byService,
    byQueue,
    byProvince,
    longestWaitSeconds: calls.reduce((max, c) => Math.max(max, c.waitSeconds || 0), 0),
  };
}

async function pollLoop() {
  try {
    let calls, unparsedCount;
    if (MOCK_MODE) {
      calls = scraper.mockScrapeOnce(mockState);
      unparsedCount = 0;
    } else {
      const rows = await scraper.scrapeOnce();
      calls = rows.filter((c) => c.parsed);
      unparsedCount = rows.length - calls.length;
    }

    lastSnapshot = {
      calls,
      stats: buildStats(calls),
      unparsedCount,
      unknownSlugs: getUnknownSlugs(),
      updatedAt: new Date().toISOString(),
      error: null,
      mock: MOCK_MODE,
    };
    broadcast(lastSnapshot);
  } catch (err) {
    lastSnapshot = { ...lastSnapshot, error: err.message, updatedAt: new Date().toISOString() };
    broadcast(lastSnapshot);
    console.error("[poll error]", err.message);
  }
}

wss.on("connection", (ws) => {
  ws.send(JSON.stringify(lastSnapshot));
});

app.get("/api/snapshot", (req, res) => res.json(lastSnapshot));

app.post("/api/analyze", async (req, res) => {
  if (!GAPGPT_API_KEY) {
    return res.status(400).json({
      error: "GAPGPT_API_KEY توی .env تنظیم نشده. یه کلید از پنل gapgpt.app بگیر و توی .env بذار (متغیر GAPGPT_API_KEY).",
    });
  }

  try {
    const { stats, calls } = req.body || {};
    if (!stats) return res.status(400).json({ error: "داده‌ی stats ارسال نشده" });

    const compactCalls = (calls || []).slice(0, 200).map((c) => ({
      city: c.city,
      service: c.service,
      queue: c.queueName,
      waitSeconds: c.waitSeconds,
    }));

    const prompt = `تو یه تحلیل‌گر عملیات مرکز تماس هستی. بر اساس این اسنپ‌شات لحظه‌ای از صف پشتیبانی
یه تحلیل کوتاه و عملیاتی به فارسی بده: کدوم شهر/استان‌ها بیشترین فشار رو دارن، کدوم سرویس‌ها
بیشترین درخواست رو دارن، کدوم صف‌ها طولانی‌ترین انتظار رو دارن، و چه اقدام فوری‌ای پیشنهاد می‌کنی
(مثلاً جابه‌جایی نیرو بین صف‌ها). خروجی رو کوتاه، شماره‌گذاری‌شده و بدون مقدمه‌چینی بنویس.

آمار کلی: ${JSON.stringify(stats)}

نمونه‌ی تماس‌های پشت خط (حداکثر ۲۰۰ مورد): ${JSON.stringify(compactCalls)}`;

    const response = await fetch(GAPGPT_BASE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GAPGPT_API_KEY}`,
      },
      body: JSON.stringify({
        model: ANALYSIS_MODEL,
        messages: [
          { role: "system", content: "تحلیل‌گر عملیات مرکز تماس؛ پاسخ کوتاه، شماره‌گذاری‌شده، بدون مقدمه." },
          { role: "user", content: prompt },
        ],
        temperature: 0.4,
        max_tokens: 800,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`gapgpt API ${response.status}: ${errText}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || "";
    if (!text) throw new Error("پاسخ نامعتبر از gapgpt");

    res.json({ analysis: text, model: ANALYSIS_MODEL, generatedAt: new Date().toISOString() });
  } catch (err) {
    console.error("[analyze error]", err.message);
    res.status(500).json({ error: err.message });
  }
});

async function main() {
  if (!MOCK_MODE) {
    console.log("در حال لاگین به پنل واقعی...");
    await scraper.login(process.env.PANEL_URL, process.env.PANEL_USER, process.env.PANEL_PASS);
    console.log("لاگین موفق. شروع پایش صف‌ها...");
  } else {
    console.log("⚠️  MOCK_MODE فعاله — داده‌ها واقعی نیستن. برای اتصال واقعی، MOCK_MODE=false رو در .env بذار.");
  }

  setInterval(pollLoop, POLL_INTERVAL_MS);
  pollLoop();

  server.listen(PORT, () => {
    console.log(`داشبورد روی http://localhost:${PORT} در حال اجراست`);
  });
}

process.on("SIGINT", async () => {
  await scraper.close();
  process.exit(0);
});

main().catch((err) => {
  console.error("خطای راه‌اندازی:", err);
  process.exit(1);
});