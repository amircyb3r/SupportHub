const { chromium } = require("playwright");
const { parseQueueEntry } = require("./parser");

let browser, page;

let queueFrame; // فریم یا صفحه‌ای که واقعاً #queuelist توشه

async function findQueueFrame(targetPage, debug) {
  if (await targetPage.locator("#queuelist").count()) {
    if (debug) console.log("[debug] #queuelist توی صفحه‌ی اصلی پیدا شد (نه iframe)");
    return targetPage;
  }
  for (const frame of targetPage.frames()) {
    try {
      const count = await frame.locator("#queuelist").count();
      if (debug) console.log(`[debug] frame بررسی شد: ${frame.url()} → #queuelist count: ${count}`);
      if (count) return frame;
    } catch {}
  }
  return null;
}

async function login(panelUrl, username, password) {
  const debug = String(process.env.DEBUG_SCRAPE || "false") === "true";
  const headless = String(process.env.HEADLESS || "false") === "true";

  browser = await chromium.launch({ headless, channel: "chrome" });
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1600, height: 1000 },
    permissions: ["microphone", "notifications"],
  });
  page = await context.newPage();
  await page.bringToFront();

  if (debug) {
    page.on("console", (msg) => console.log(`[browser console] ${msg.type()}: ${msg.text()}`));
    page.on("pageerror", (err) => console.log(`[browser error] ${err.message}`));
  }

  await page.goto(panelUrl, { waitUntil: "load", timeout: 45000 });

  if (await page.locator("#queuelist").count()) {
    return page;
  }

  const userSelectorCandidates = [
    'input[name="username"]',
    'input[name="user"]',
    'input#username',
    'input[type="text"]',
  ];
  const passSelectorCandidates = [
    'input[name="password"]',
    'input[name="pass"]',
    'input#password',
    'input[type="password"]',
  ];

  let userInput, passInput;
  for (const sel of userSelectorCandidates) {
    if (await page.locator(sel).count()) {
      userInput = sel;
      break;
    }
  }
  for (const sel of passSelectorCandidates) {
    if (await page.locator(sel).count()) {
      passInput = sel;
      break;
    }
  }

  if (!userInput || !passInput) {
    throw new Error(
      "فیلد لاگین پیدا نشد. لطفا src/scraper.js رو باز کن و userSelectorCandidates / passSelectorCandidates رو با سلکتور واقعی فرم لاگین پنل (از DevTools) جایگزین کن."
    );
  }

  await page.fill(userInput, username);
  await page.fill(passInput, password);
  await page.keyboard.press("Enter");
  await page.waitForSelector("#queuelist", { timeout: 20000 }).catch(() => {});

  return page;
}

async function resolveQueueFrame(debug) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const found = await findQueueFrame(page, debug);
    if (found) {
      queueFrame = found;
      return;
    }
    if (debug) console.log(`[debug] تلاش ${attempt}: #queuelist هنوز پیدا نشد، ۲ ثانیه صبر...`);
    await page.waitForTimeout(2000);
  }
  if (debug) {
    console.log("[debug] هیچ frame ای #queuelist نداشت. لیست frame های موجود:");
    for (const f of page.frames()) console.log("  -", f.url());
  }
}

// بعد از پیدا شدن #queuelist، محتواش (جعبه‌های queuebutton) ممکنه چند ثانیه دیرتر با AJAX پر بشه.
// این تابع تا ۳۰ ثانیه صبر می‌کنه و هر ۲ ثانیه چک می‌کنه حداقل یه جعبه ظاهر شده باشه یا نه.
async function waitForBoxesToRender(debug) {
  for (let attempt = 1; attempt <= 15; attempt++) {
    const count = await queueFrame.locator(QUEUE_BOX_SELECTOR).count();
    if (debug) console.log(`[debug] چک رندر شدن جعبه‌ها (تلاش ${attempt}/15): ${count} جعبه`);
    if (count > 0) return true;
    await page.waitForTimeout(2000);
  }
  return false;
}

const QUEUE_BOX_SELECTOR = "#queuelist > div.queuebutton";
const QUEUE_TITLE_SELECTOR = ".linewrapper";
const ENTRIES_WRAPPER_SELECTOR = "[id^='queueentries_']";
const LABEL_SELECTOR = "li.qentrylabel";
const TIMER_SELECTOR = "li.qentrytimer";

let boxesReady = false;

async function scrapeOnce() {
  if (!page) throw new Error("هنوز لاگین نشده");
  const debug = String(process.env.DEBUG_SCRAPE || "false") === "true";

  if (!queueFrame) {
    await resolveQueueFrame(debug);
  }
  if (!queueFrame) {
    if (debug) console.log("[debug] queueFrame هنوز نامشخصه، این دور رو رد می‌کنیم");
    return [];
  }

  if (!boxesReady) {
    boxesReady = await waitForBoxesToRender(debug);
    if (!boxesReady && debug) {
      console.log("[debug] بعد از ۳۰ ثانیه هنوز هیچ جعبه‌ای رندر نشد.");
    }
  }

  if (debug) {
    try {
      const html = await queueFrame.locator("#queuelist").innerHTML();
      console.log(`[debug] #queuelist innerHTML طولش: ${html.length} کاراکتر`);
      console.log(`[debug] اولین ۶۰۰ کاراکتر:`, html.slice(0, 600));
    } catch (e) {
      console.log("[debug] نشد innerHTML رو بخونیم:", e.message);
    }
  }

  const boxes = await queueFrame.locator(QUEUE_BOX_SELECTOR).all();
  if (debug) console.log(`[debug] ${boxes.length} جعبه‌ی صف پیدا شد با سلکتور: ${QUEUE_BOX_SELECTOR}`);

  const results = [];

  for (const box of boxes) {
    let title = "";
    try {
      title = (await box.locator(QUEUE_TITLE_SELECTOR).first().innerText()).trim();
    } catch {
      title = "";
    }
    if (!title) {
      const idAttr = await box.getAttribute("id");
      title = idAttr || "صف نامشخص";
    }

    const entriesWrapper = box.locator(ENTRIES_WRAPPER_SELECTOR).first();
    const wrapperCount = await entriesWrapper.count();
    if (debug) console.log(`[debug]   جعبه "${title}" → wrapper پیدا شد: ${wrapperCount > 0}`);
    if (!wrapperCount) continue;

    const labels = await entriesWrapper.locator(LABEL_SELECTOR).allInnerTexts();
    const timers = await entriesWrapper.locator(TIMER_SELECTOR).allInnerTexts();
    if (debug) console.log(`[debug]   "${title}" → ${labels.length} label, ${timers.length} timer:`, labels);

    for (let i = 0; i < labels.length; i++) {
      const parsed = parseQueueEntry(labels[i], timers[i], title);
      if (parsed) results.push(parsed);
    }
  }

  if (debug) console.log(`[debug] جمع کل ردیف‌های استخراج‌شده: ${results.length}`);

  return results;
}

async function close() {
  if (browser) await browser.close();
}

// ---------- MOCK MODE ----------
const MOCK_CITIES = ["tehran", "mashhad", "isfahan", "shiraz", "tabriz", "ahvaz"];
const MOCK_SERVICES = ["adsl", "skyfiber", "ftth", "vdsl", "namava"];
const MOCK_QUEUES = ["8501 CS-ECO", "8501 CS-VIP", "8501 CS-Mobile", "9515 CS-INSTALL", "8506 CTS-Experts"];

function randomPhone() {
  return "09" + Math.floor(100000000 + Math.random() * 899999999);
}

function mockScrapeOnce(state) {
  if (!state.calls) state.calls = [];
  if (Math.random() < 0.4 && state.calls.length < 8) {
    state.calls.push({
      number: randomPhone(),
      citySlug: MOCK_CITIES[Math.floor(Math.random() * MOCK_CITIES.length)],
      serviceSlug: MOCK_SERVICES[Math.floor(Math.random() * MOCK_SERVICES.length)],
      queueName: MOCK_QUEUES[Math.floor(Math.random() * MOCK_QUEUES.length)],
      startedAt: Date.now(),
    });
  }
  if (Math.random() < 0.3 && state.calls.length > 0) {
    state.calls.splice(Math.floor(Math.random() * state.calls.length), 1);
  }
  const { translateCity, translateService } = require("./cityMap");
  return state.calls.map((c) => {
    const waitSeconds = Math.floor((Date.now() - c.startedAt) / 1000);
    return {
      raw: `<${c.number}> ${c.citySlug}-${c.serviceSlug}`,
      parsed: true,
      queueName: c.queueName,
      number: c.number,
      citySlug: c.citySlug,
      city: translateCity(c.citySlug),
      serviceSlug: c.serviceSlug,
      service: translateService(c.serviceSlug),
      callerName: null,
      waitSeconds,
      waitDisplay: new Date(waitSeconds * 1000).toISOString().substr(11, 8),
    };
  });
}

module.exports = { login, scrapeOnce, close, mockScrapeOnce };