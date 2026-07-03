// scraper-kibana.js
const { chromium } = require('playwright');
require('dotenv').config();

let browser, page;
let isLoggedIn = false;

// ========== لاگین ==========
async function login() {
  const debug = process.env.DEBUG_SCRAPE === 'true';
  const headless = process.env.HEADLESS !== 'false';

  if (browser && browser.isConnected()) {
    await browser.close().catch(() => {});
  }

  browser = await chromium.launch({ headless, channel: 'chrome' });
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1600, height: 1000 },
  });
  page = await context.newPage();

  if (debug) {
    page.on('console', (msg) => console.log(`[browser] ${msg.type()}: ${msg.text()}`));
    page.on('pageerror', (err) => console.log(`[browser error] ${err.message}`));
  }

  const url = process.env.PANEL_URL || 'https://ccdashboard.shatel.ir';
  await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });

  // بررسی فرم لاگین
  const hasLoginForm = await page.evaluate(() => {
    const userInput = document.querySelector('input[name="username"]');
    const passInput = document.querySelector('input[name="password"]');
    const submitBtn = document.querySelector('button[type="submit"]');
    return !!(userInput && passInput && submitBtn);
  }).catch(() => false);

  if (hasLoginForm) {
    if (debug) console.log('🔐 در حال ورود...');
    const username = process.env.PANEL_USER;
    const password = process.env.PANEL_PASS;

    if (!username || !password) {
      throw new Error('❌ PANEL_USER یا PANEL_PASS در .env تنظیم نشده.');
    }

    await page.fill('input[name="username"]', username);
    await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]');

    await page.waitForSelector('.app-wrapper-panel, #globalBar, .kibanaChrome', {
      timeout: 30000,
    }).catch(() => {
      throw new Error('❌ صفحه‌ی اصلی بعد از لاگین بارگذاری نشد.');
    });

    if (debug) console.log('✅ لاگین موفق');
  } else {
    if (debug) console.log('ℹ️ قبلاً لاگین شده‌اید.');
  }

  isLoggedIn = true;
  return page;
}

// ========== اسکرپ اصلی ==========
async function scrapeDashboard() {
  if (!page || !isLoggedIn) throw new Error('❌ لاگین نشده‌اید.');
  const debug = process.env.DEBUG_SCRAPE === 'true';

  const dashboardUrl = `https://ccdashboard.shatel.ir/s/cts/app/kibana#/dashboard/bd0d5d50-50af-11ea-bbd4-b14f1d1feb9a?_g=(refreshInterval:(pause:!t,value:0),time:(from:now-25m,to:now))&_a=(description:'',filters:!(),fullScreenMode:!f,options:(hidePanelTitles:!f,useMargins:!t),panels:!((embeddableConfig:(),gridData:(h:13,i:'7a80f52f-07cb-4b35-86de-6e93affd0afb',w:25,x:0,y:0),id:'01ec0cc0-50ae-11ea-bbd4-b14f1d1feb9a',panelIndex:'7a80f52f-07cb-4b35-86de-6e93affd0afb',type:visualization,version:'7.5.1'),(embeddableConfig:(),gridData:(h:13,i:'775b00ce-4f52-40d9-b2d1-bfb82a4aea0a',w:23,x:25,y:0),id:d0866660-e5e2-11ea-8181-0b49e47aad4a,panelIndex:'775b00ce-4f52-40d9-b2d1-bfb82a4aea0a',type:visualization,version:'7.5.1'),(embeddableConfig:(),gridData:(h:12,i:'4a335234-7dcb-4d1f-84eb-401fb2e375d9',w:19,x:0,y:13),id:'4befd850-50af-11ea-bbd4-b14f1d1feb9a',panelIndex:'4a335234-7dcb-4d1f-84eb-401fb2e375d9',type:visualization,version:'7.5.1'),(embeddableConfig:(),gridData:(h:12,i:'42725130-dd89-4509-944d-9e99aab3bc7c',w:16,x:19,y:13),id:'9a0853b0-50ae-11ea-bbd4-b14f1d1feb9a',panelIndex:'42725130-dd89-4509-944d-9e99aab3bc7c',type:visualization,version:'7.5.1'),(embeddableConfig:(),gridData:(h:12,i:'3ce6ebfe-b04a-4f13-8811-72bd3d0e2d07',w:13,x:35,y:13),id:cf3802f0-41d7-11ea-8382-ff4f3d9e2cbc,panelIndex:'3ce6ebfe-b04a-4f13-8811-72bd3d0e2d07',type:visualization,version:'7.5.1'),(embeddableConfig:(vis:(legendOpen:!f)),gridData:(h:12,i:'8f64851c-7bb0-4d9b-8d91-d319b3886bd8',w:17,x:0,y:25),id:aafd8950-44c5-11ea-a537-2d20c6ab621f,panelIndex:'8f64851c-7bb0-4d9b-8d91-d319b3886bd8',type:visualization,version:'7.5.1'),(embeddableConfig:(vis:(legendOpen:!f)),gridData:(h:12,i:'4b6dce0d-c852-48af-9780-59d36c85f6e0',w:15,x:17,y:25),id:'7c68b9a0-5318-11ea-bbd4-b14f1d1feb9a',panelIndex:'4b6dce0d-c852-48af-9780-59d36c85f6e0',type:visualization,version:'7.5.1'),(embeddableConfig:(vis:(legendOpen:!f)),gridData:(h:12,i:f8989d24-1ae1-4caf-be51-ae36203c2c84,w:16,x:32,y:25),id:efe63560-531d-11ea-bbd4-b14f1d1feb9a,panelIndex:f8989d24-1ae1-4caf-be51-ae36203c2c84,type:visualization,version:'7.5.1'),(embeddableConfig:(legendOpen:!t,vis:(legendOpen:!f)),gridData:(h:13,i:'382984fd-ffce-4a59-a8c3-938bfcd9b57a',w:20,x:0,y:37),id:afe05300-44cd-11ea-a537-2d20c6ab621f,panelIndex:'382984fd-ffce-4a59-a8c3-938bfcd9b57a',type:visualization,version:'7.5.1'),(embeddableConfig:(),gridData:(h:13,i:'33cf5cdc-e51e-46a1-8830-45dbf9f37d4f',w:28,x:20,y:37),id:d5643180-0e18-11ec-9a0a-6d6de6bb1107,panelIndex:'33cf5cdc-e51e-46a1-8830-45dbf9f37d4f',type:visualization,version:'7.5.1'),(embeddableConfig:(timeRange:(from:now-15m,to:now)),gridData:(h:16,i:e5b86cac-8545-4a75-b751-2cc3a7655729,w:48,x:0,y:50),id:'0a2b00d0-5969-11ea-bbd4-b14f1d1feb9a',panelIndex:e5b86cac-8545-4a75-b751-2cc3a7655729,type:visualization,version:'7.5.1'),(embeddableConfig:(timeRange:(from:now-7h,to:now)),gridData:(h:14,i:c09b8722-bb59-4f24-87d2-5763227b8122,w:24,x:0,y:66),id:'461014b0-fcc4-11ea-8181-0b49e47aad4a',panelIndex:c09b8722-bb59-4f24-87d2-5763227b8122,type:visualization,version:'7.5.1'),(embeddableConfig:(timeRange:(from:now-7h,to:now)),gridData:(h:14,i:bc065274-1475-43eb-87cc-c2151676a9ff,w:24,x:24,y:66),id:'75c850b0-d702-11ea-8181-0b49e47aad4a',panelIndex:bc065274-1475-43eb-87cc-c2151676a9ff,type:visualization,version:'7.5.1'),(embeddableConfig:(vis:(colors:(DSL:%23629E51,Mobile:%2364B0C8,Namava:%23BA43A9,ShatelTalk:%23EAB839,Trouble:%233F2B5B,Troubleshooting:%233F2B5B),legendOpen:!f)),gridData:(h:14,i:f1d8ae14-8e2a-4cda-a98e-fa1d2b9f84d1,w:21,x:0,y:80),id:f091e4c0-596a-11ea-bbd4-b14f1d1feb9a,panelIndex:f1d8ae14-8e2a-4cda-a98e-fa1d2b9f84d1,type:visualization,version:'7.5.1'),(embeddableConfig:(colors:('Announce%20DRP':%23E0752D,'Announce%20Hold':%233F2B5B,'Connect%20To%20Queue':%237EB26D),legendOpen:!f,vis:(colors:('Announce%20DRP':%23E0752D,'Announce%20Hold':%233F2B5B,'Connect%20To%20Queue':%237EB26D),legendOpen:!t)),gridData:(h:14,i:b9e56357-a4f6-46e4-bf06-d3df0ee18fd3,w:27,x:21,y:80),id:'19472eb0-0240-11eb-8181-0b49e47aad4a',panelIndex:b9e56357-a4f6-46e4-bf06-d3df0ee18fd3,type:visualization,version:'7.5.1'),(embeddableConfig:(),gridData:(h:14,i:'57c0a199-33cb-44fd-a236-c445b2432c12',w:48,x:0,y:94),id:ecc91900-788f-11ea-bbd4-b14f1d1feb9a,panelIndex:'57c0a199-33cb-44fd-a236-c445b2432c12',type:visualization,version:'7.5.1'),(embeddableConfig:(),gridData:(h:14,i:'6562c8a3-65b4-4c6b-9b78-628af5fab452',w:48,x:0,y:108),id:'85c4cb00-8eab-11ea-b15e-61ff4fcfdbb4',panelIndex:'6562c8a3-65b4-4c6b-9b78-628af5fab452',type:visualization,version:'7.5.1'),(embeddableConfig:(),gridData:(h:15,i:'287103e5-e78b-4540-a614-7ad70bb66068',w:24,x:0,y:122),id:f751ab30-023c-11eb-8181-0b49e47aad4a,panelIndex:'287103e5-e78b-4540-a614-7ad70bb66068',type:visualization,version:'7.5.1'),(embeddableConfig:(timeRange:(from:now-24h,to:now)),gridData:(h:15,i:faaad270-9493-4e5e-87d4-d25c0f96da95,w:24,x:24,y:122),id:'5e05c1a0-0c73-11eb-8181-0b49e47aad4a',panelIndex:faaad270-9493-4e5e-87d4-d25c0f96da95,type:visualization,version:'7.5.1'),(embeddableConfig:(timeRange:(from:now%2Fd,to:now%2Fd)),gridData:(h:9,i:'707a385a-b069-48c5-9de0-1953143cfef3',w:17,x:0,y:137),id:'62041010-a7fd-11eb-800f-e1ba239b565e',panelIndex:'707a385a-b069-48c5-9de0-1953143cfef3',type:visualization,version:'7.5.1')),query:(language:kuery,query:''),timeRestore:!t,title:CTS,viewMode:view)`;

  // راه‌اندازی listener قبل از رفتن به داشبورد
  let elasticResponse = null;
  const responsePromise = page.waitForResponse(
    (res) => {
      const url = res.url();
      // الگوی گسترده: هر چیزی که شامل elasticsearch یا _search یا _msearch باشد
      return url.includes('elasticsearch') || url.includes('_search') || url.includes('_msearch');
    },
    { timeout: 60000 } // ۶۰ ثانیه timeout
  );

  // رفتن به داشبورد
  await page.goto(dashboardUrl, { waitUntil: 'networkidle', timeout: 60000 });

  // منتظر دریافت اولین پاسخ Elasticsearch
  try {
    elasticResponse = await responsePromise;
    if (debug) console.log(`✅ دریافت پاسخ از: ${elasticResponse.url()}`);
  } catch (err) {
    if (debug) console.warn('⚠️ هیچ پاسخ Elasticsearch دریافت نشد:', err.message);
    // اگر timeout شد، fallback به روش متن
    return await fallbackTextExtraction();
  }

  // اگر پاسخ دریافت شد، آن را به JSON تبدیل کن
  let json;
  try {
    json = await elasticResponse.json();
  } catch (e) {
    if (debug) console.error('❌ خطا در تبدیل پاسخ به JSON:', e.message);
    return await fallbackTextExtraction();
  }

  if (debug) {
    console.log('📄 نمونه داده:', JSON.stringify(json).slice(0, 500));
  }

  // استخراج آمار از JSON
  const stats = extractStats(json);

  // اگر داده‌ای پیدا نشد، fallback
  if (Object.keys(stats.byService).length === 0 && Object.keys(stats.byProvince).length === 0) {
    if (debug) console.warn('⚠️ داده‌ای از Elasticsearch پیدا نشد، استفاده از روش متن');
    return await fallbackTextExtraction();
  }

  return stats;
}

// ========== استخراج آمار از JSON ==========
function extractStats(json) {
  const stats = {
    totalWaiting: 0,
    byCity: {},
    byService: {},
    byQueue: {},
    byProvince: {},
    longestWaitSeconds: 0,
    topLXS: {},
    topCRMStates: {},
    tehranTopCalls: {},
    countrywideIncoming: {},
    provinceTopCalls: {},
    ctsDistribution: {},
  };

  function mergeBuckets(target, buckets) {
    for (const [key, value] of Object.entries(buckets)) {
      target[key] = (target[key] || 0) + value;
    }
  }

  function bucketsToObject(buckets) {
    const result = {};
    buckets.forEach(b => { result[b.key] = b.doc_count || 0; });
    return result;
  }

  function findAggregations(obj) {
    if (!obj || typeof obj !== 'object') return [];
    const results = [];
    if (obj.aggregations) results.push(obj.aggregations);
    if (obj.rawResponse && obj.rawResponse.aggregations) results.push(obj.rawResponse.aggregations);
    if (Array.isArray(obj.responses)) {
      obj.responses.forEach(r => { results.push(...findAggregations(r)); });
    }
    return results;
  }

  function processAgg(aggName, aggValue) {
    if (!aggValue || typeof aggValue !== 'object') return;
    let obj = null;
    if (Array.isArray(aggValue.buckets)) {
      obj = bucketsToObject(aggValue.buckets);
    } else if (aggValue.buckets && typeof aggValue.buckets === 'object') {
      obj = {};
      for (const [key, val] of Object.entries(aggValue.buckets)) {
        if (val && typeof val.doc_count === 'number') obj[key] = val.doc_count;
      }
    }
    if (obj) {
      const lowerAgg = aggName.toLowerCase();
      const keys = Object.keys(obj);
      if (lowerAgg.includes('crm') || lowerAgg.includes('state') || keys.some(k => k.includes('CRM'))) {
        mergeBuckets(stats.topCRMStates, obj);
      } else if (lowerAgg.includes('tehran') || keys.some(k => k.includes('Tehran'))) {
        mergeBuckets(stats.tehranTopCalls, obj);
      } else if (lowerAgg.includes('province') || lowerAgg.includes('استان') || keys.some(k => k.includes('Province'))) {
        mergeBuckets(stats.byProvince, obj);
        mergeBuckets(stats.provinceTopCalls, obj);
      } else if (lowerAgg.includes('distribution') || lowerAgg.includes('توزیع') || keys.some(k => k.includes('Distribution'))) {
        mergeBuckets(stats.ctsDistribution, obj);
      } else {
        mergeBuckets(stats.byService, obj);
        mergeBuckets(stats.topLXS, obj);
      }
    }
    // پردازش recursive برای nested buckets
    if (Array.isArray(aggValue.buckets)) {
      aggValue.buckets.forEach(bucket => {
        for (const [subName, subValue] of Object.entries(bucket)) {
          if (subValue && typeof subValue === 'object' && (subValue.buckets || subValue.value !== undefined)) {
            processAgg(subName, subValue);
          }
        }
      });
    }
  }

  const allAggs = findAggregations(json);
  for (const aggs of allAggs) {
    for (const [aggName, aggValue] of Object.entries(aggs)) {
      processAgg(aggName, aggValue);
    }
  }

  stats.totalWaiting = Object.values(stats.byService).reduce((a, b) => a + b, 0);
  return stats;
}

// ========== Fallback: استخراج از متن ==========
async function fallbackTextExtraction() {
  const debug = process.env.DEBUG_SCRAPE === 'true';
  if (debug) console.log('📄 استفاده از روش استخراج متن (fallback)...');

  const allTexts = await page.evaluate(() => {
    function getTexts(el) {
      let texts = [];
      const innerText = el?.innerText?.trim() || '';
      if (innerText && /\d/.test(innerText)) texts.push(innerText);
      el?.querySelectorAll?.('*')?.forEach(child => {
        const childText = child.innerText?.trim() || '';
        if (childText && /\d/.test(childText)) texts.push(childText);
      });
      return texts;
    }
    let all = getTexts(document.body);
    document.querySelectorAll('iframe').forEach(iframe => {
      try {
        const doc = iframe.contentDocument || iframe.contentWindow?.document;
        if (doc) all = all.concat(getTexts(doc.body));
      } catch (e) {}
    });
    return all;
  });

  const extracted = { byService: {}, byProvince: {}, topCRMStates: {}, tehranTopCalls: {}, ctsDistribution: {} };
  allTexts.forEach(text => {
    const pairs = text.match(/([^\d\n]+)\s*[:：]\s*(\d+)/g);
    if (!pairs) return;
    pairs.forEach(pair => {
      const parts = pair.split(/[:：]/);
      if (parts.length !== 2) return;
      const key = parts[0].trim();
      const value = parseInt(parts[1].trim(), 10) || 0;
      if (!key || value <= 0) return;
      if (key.includes('CRM') || key.includes('Status')) extracted.topCRMStates[key] = (extracted.topCRMStates[key] || 0) + value;
      else if (key.includes('Tehran') || key.includes('تهران')) extracted.tehranTopCalls[key] = (extracted.tehranTopCalls[key] || 0) + value;
      else if (key.includes('Province') || key.includes('استان')) extracted.byProvince[key] = (extracted.byProvince[key] || 0) + value;
      else if (key.includes('Distribution') || key.includes('توزیع')) extracted.ctsDistribution[key] = (extracted.ctsDistribution[key] || 0) + value;
      else extracted.byService[key] = (extracted.byService[key] || 0) + value;
    });
  });

  const stats = {
    totalWaiting: Object.values(extracted.byService).reduce((a, b) => a + b, 0),
    byCity: {},
    byService: extracted.byService,
    byQueue: {},
    byProvince: extracted.byProvince,
    longestWaitSeconds: 0,
    topLXS: extracted.byService,
    topCRMStates: extracted.topCRMStates,
    tehranTopCalls: extracted.tehranTopCalls,
    countrywideIncoming: {},
    provinceTopCalls: extracted.byProvince,
    ctsDistribution: extracted.ctsDistribution,
  };

  return stats;
}

// ========== scrapeOnce ==========
async function scrapeOnce() {
  const debug = process.env.DEBUG_SCRAPE === 'true';

  if (!isLoggedIn || !browser || !browser.isConnected()) {
    isLoggedIn = false;
    await login();
  }

  try {
    const stats = await scrapeDashboard();
    if (debug) console.log('📊 آمار نهایی:', stats);
    return {
      calls: [],
      stats,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    console.error('❌ خطا در scrapeOnce:', err.message);
    isLoggedIn = false;
    throw err;
  }
}

async function close() {
  if (browser) await browser.close().catch(() => {});
  browser = null;
  page = null;
  isLoggedIn = false;
}

module.exports = { login, scrapeOnce, close };