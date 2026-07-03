// server.js
require('dotenv').config();
const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const path = require('path');
const scraper = require('./scraper-kibana');

const PORT = process.env.PORT || 8000;
const POLL_INTERVAL_MS = parseInt(process.env.POLL_INTERVAL_MS) || 90000;

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

let lastSnapshot = { calls: [], stats: {}, updatedAt: null, error: null, connecting: true };
let pollTimer = null;
let consecutiveFailures = 0;
let isScraping = false;

function broadcast(data) {
  const payload = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) client.send(payload);
  });
}

function withTimeout(promise, ms, message) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

async function pollLoop() {
  if (isScraping) {
    console.warn('⏭️ اسکرپ قبلی هنوز در حال اجراست، این نوبت رد می‌شود...');
    return;
  }
  isScraping = true;
  try {
    const data = await withTimeout(scraper.scrapeOnce(), 120000, 'اسکرپ بیش از حد طول کشید (120 ثانیه)');
    consecutiveFailures = 0;
    lastSnapshot = {
      calls: data.calls || [],
      stats: data.stats || {},
      updatedAt: data.updatedAt || new Date().toISOString(),
      error: null,
      connecting: false,
    };
    broadcast(lastSnapshot);
    console.log(`✅ بروزرسانی شد در ${lastSnapshot.updatedAt}`);
  } catch (err) {
    consecutiveFailures++;
    lastSnapshot = {
      ...lastSnapshot,
      error: err.message,
      updatedAt: new Date().toISOString(),
      connecting: false,
    };
    broadcast(lastSnapshot);
    console.error(`❌ خطا در pollLoop (تلاش ناموفق شماره ${consecutiveFailures}):`, err.message);

    if (consecutiveFailures >= 3) {
      console.warn('♻️ راه‌اندازی مجدد مرورگر به‌علت شکست‌های مکرر...');
      try {
        await scraper.close();
      } catch (_) {}
      consecutiveFailures = 0;
    }
  } finally {
    isScraping = false;
  }
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify(lastSnapshot));
});

app.get('/api/snapshot', (req, res) => res.json(lastSnapshot));
app.get('/api/health', (req, res) => res.json({ ok: true, uptime: process.uptime() }));

async function main() {
  console.log('🚀 شروع اسکرپر Kibana...');
  try {
    await scraper.login();
  } catch (e) {
    console.error('⚠️ لاگین اولیه ناموفق بود، در پول بعدی دوباره تلاش می‌شود:', e.message);
  }

  pollTimer = setInterval(pollLoop, POLL_INTERVAL_MS);
  pollLoop();

  server.listen(PORT, () => {
    console.log(`📊 داشبورد روی http://localhost:${PORT} در حال اجراست`);
    console.log(`⏱️ بازه‌ی بروزرسانی: ${POLL_INTERVAL_MS / 1000} ثانیه`);
  });
}

process.on('SIGINT', async () => {
  clearInterval(pollTimer);
  await scraper.close();
  process.exit(0);
});

main().catch((err) => {
  console.error('❌ خطای راه‌اندازی:', err);
  process.exit(1);
});