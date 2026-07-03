import { useState, useEffect, useCallback } from "react";
import { Loader2, AlertCircle, Sparkles, RefreshCw } from "lucide-react";

interface PhaseAIAnalysisProps {
  phaseId: string;
}

type FeedbackItem = {
  issue_type?: string;
  issueType?: string;
  city?: string;
  center_name?: string;
  centerName?: string;
  customer_ip?: string;
  customerIp?: string;
};

const API_PROXY_URL = "/gapgpt/chat/completions";
const API_KEY = "sk-LO4REWd5Rc6RVFc2AupaD6wRDw6YToXKlukomctA2frL44tq";

const normalizeText = (value?: string) =>
  (value || "")
    .toString()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک");

const getIpRange = (ip?: string) => {
  if (!ip || typeof ip !== "string") return "نامشخص";
  const parts = ip.split(".");
  if (parts.length !== 4) return "نامشخص";
  return `${parts[0]}.${parts[1]}.x.x`;
};

export default function PhaseAIAnalysis({ phaseId }: PhaseAIAnalysisProps) {
  const [analysis, setAnalysis] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);

  useEffect(() => {
    const fetchFeedbacks = async () => {
      try {
        setError("");
        setAnalysis("");

        console.log("🔍 PhaseAIAnalysis: در حال دریافت فیدبک‌ها برای phaseId:", phaseId);

        const res = await fetch(`/api/feedbacks?phaseId=${phaseId}`);
        if (!res.ok) throw new Error("خطا در دریافت فیدبک‌ها");

        const data = await res.json();
        console.log("📊 PhaseAIAnalysis: داده دریافت شده:", data);

        let feedbacksArray: FeedbackItem[] = [];
        if (Array.isArray(data)) {
          feedbacksArray = data;
        } else if (Array.isArray(data?.data)) {
          feedbacksArray = data.data;
        } else if (Array.isArray(data?.rows)) {
          feedbacksArray = data.rows;
        } else {
          feedbacksArray = [];
        }

        console.log("📋 PhaseAIAnalysis: تعداد فیدبک‌ها:", feedbacksArray.length);
        if (feedbacksArray.length > 0) {
          console.log("📝 نمونه فیدبک اول:", feedbacksArray[0]);
        }

        setFeedbacks(feedbacksArray);
      } catch (err) {
        console.error("❌ PhaseAIAnalysis: خطا در دریافت فیدبک‌ها:", err);
        setFeedbacks([]);
        setError("خطا در دریافت فیدبک‌های فاز");
      }
    };

    if (phaseId) fetchFeedbacks();
  }, [phaseId]);

  // تابع ساخت تحلیل دستی (بدون API)
  const generateManualAnalysis = useCallback(() => {
    const total = feedbacks.length;
    console.log("🔧 generateManualAnalysis: total =", total);
    
    if (total === 0) {
      return "📭 در این فاز هیچ فیدبکی ثبت نشده است.";
    }
    
    // جمع‌آوری آمار ساده
    const issueCounts: Record<string, number> = {};
    const cityCounts: Record<string, number> = {};
    const centerCounts: Record<string, number> = {};
    const ipRangeCounts: Record<string, number> = {};
    
    feedbacks.forEach((f, idx) => {
      const issue = normalizeText(f.issue_type) || normalizeText(f.issueType) || "نامشخص";
      const city = normalizeText(f.city) || "نامشخص";
      const center = normalizeText(f.center_name) || normalizeText(f.centerName) || "نامشخص";
      const ipRange = getIpRange(f.customer_ip || f.customerIp);
      
      console.log(`📌 فیدبک ${idx+1}: issue=${issue}, city=${city}, center=${center}, ipRange=${ipRange}`);
      
      issueCounts[issue] = (issueCounts[issue] || 0) + 1;
      cityCounts[city] = (cityCounts[city] || 0) + 1;
      centerCounts[center] = (centerCounts[center] || 0) + 1;
      ipRangeCounts[ipRange] = (ipRangeCounts[ipRange] || 0) + 1;
    });
    
    console.log("📊 issueCounts:", issueCounts);
    console.log("📊 cityCounts:", cityCounts);
    console.log("📊 centerCounts:", centerCounts);
    console.log("📊 ipRangeCounts:", ipRangeCounts);
    
    const topIssue = Object.entries(issueCounts).sort((a,b)=>b[1]-a[1])[0];
    const topCity = Object.entries(cityCounts).sort((a,b)=>b[1]-a[1])[0];
    const topCenter = Object.entries(centerCounts).sort((a,b)=>b[1]-a[1])[0];
    const topIpRange = Object.entries(ipRangeCounts).sort((a,b)=>b[1]-a[1])[0];
    
    console.log("🏆 topIssue:", topIssue);
    console.log("🏆 topCity:", topCity);
    console.log("🏆 topCenter:", topCenter);
    console.log("🏆 topIpRange:", topIpRange);
    
    if (total === 1) {
      return `📍 الگوی غالب: فقط ۱ فیدبک با موضوع "${topIssue?.[0] || 'نامشخص'}" در شهر ${topCity?.[0] || 'نامشخص'} و مرکز ${topCenter?.[0] || 'نامشخص'} ثبت شده.\n\n🔗 نقطه اشتراک: داده کافی برای تشخیص الگو وجود ندارد.\n\n🛠️ برداشت عملیاتی: این مورد می‌تواند یک مشکل نقطه‌ای باشد یا شروع یک الگو.\n\n⚡ اقدام فوری: در صورت تکرار، رنج IP ${topIpRange?.[0] || 'نامشخص'} و مرکز ${topCenter?.[0] || 'نامشخص'} را بررسی کنید.`;
    }
    
    if (total <= 3) {
      return `📍 الگوی غالب: ${total} فیدبک ثبت شده. موضوع اصلی: "${topIssue?.[0] || 'نامشخص'}" (${topIssue?.[1] || 0} مورد).\n\n🔗 نقطه اشتراک: شهرهای درگیر: ${topCity?.[0] || 'نامشخص'}. مرکز: ${topCenter?.[0] || 'نامشخص'}.\n\n🛠️ برداشت عملیاتی: به دلیل کم بودن داده، احتمالاً مشکل نقطه‌ای است.\n\n⚡ اقدام فوری: در صورت تکرار، لاگ‌های مرکز ${topCenter?.[0] || 'مراکز درگیر'} و رنج IP ${topIpRange?.[0] || 'مرتبط'} را بررسی کنید.`;
    }
    
    const percent = Math.round(((topIssue?.[1] || 0) / total) * 100);
    return `📍 الگوی غالب: "${topIssue?.[0] || 'نامشخص'}" با ${percent}٪ بیشترین سهم را دارد (${topIssue?.[1] || 0} از ${total} مورد).\n\n🔗 نقطه اشتراک: شهر ${topCity?.[0] || 'نامشخص'} و مرکز ${topCenter?.[0] || 'نامشخص'} بیشترین تکرار را دارند. رنج IP: ${topIpRange?.[0] || 'نامشخص'}.\n\n🛠️ برداشت عملیاتی: ${percent > 50 ? 'تمرکز مشکلات در یک الگوی مشخص نشان‌دهنده مشکل سیستماتیک است.' : 'پراکندگی نسبتاً بالا نشان‌دهنده چندین منبع مجزا یا مشکل عمومی است.'}\n\n⚡ اقدام فوری: ${percent > 50 ? `لاگ‌های مرکز ${topCenter?.[0] || 'مربوطه'} و رنج IP ${topIpRange?.[0] || 'مربوط'} را بررسی کنید.` : `نظارت بر روند مشکلات در ساعات آینده؛ در صورت افزایش، ریشه‌یابی عمیق‌تر انجام شود.`}`;
  }, [feedbacks]);

  const fetchAnalysis = useCallback(async () => {
    if (!phaseId) return;
    
    console.log("🚀 fetchAnalysis called, feedbacks.length:", feedbacks.length);
    
    if (!feedbacks.length) {
      console.log("⚠️ بدون فیدبک، نمایش پیام خالی");
      setAnalysis("📭 در این فاز هیچ فیدبکی ثبت نشده است.");
      setError("");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // برای داده‌های کم، از تحلیل دستی استفاده کن (به API نزن)
      if (feedbacks.length <= 5) {
        console.log("📝 داده کم است، استفاده از تحلیل دستی");
        const manualAnalysis = generateManualAnalysis();
        console.log("✅ تحلیل دستی تولید شد:", manualAnalysis);
        setAnalysis(manualAnalysis);
        setLoading(false);
        return;
      }

      // جمع‌آوری آمار برای پرامپت (برای داده‌های بیشتر)
      const issueCounts: Record<string, number> = {};
      const cityCounts: Record<string, number> = {};
      const centerCounts: Record<string, number> = {};
      const ipRangeCounts: Record<string, number> = {};
      const clusterCounts: Record<string, number> = {};

      const ipToCities: Record<string, Set<string>> = {};
      const ipToCenters: Record<string, Set<string>> = {};
      const ipToIssues: Record<string, Set<string>> = {};

      feedbacks.forEach((f) => {
        const issue = normalizeText(f.issue_type) || normalizeText(f.issueType) || "نامشخص";
        const city = normalizeText(f.city) || "نامشخص";
        const center = normalizeText(f.center_name) || normalizeText(f.centerName) || "نامشخص";
        const ipRange = getIpRange(f.customer_ip || f.customerIp);

        issueCounts[issue] = (issueCounts[issue] || 0) + 1;
        cityCounts[city] = (cityCounts[city] || 0) + 1;
        centerCounts[center] = (centerCounts[center] || 0) + 1;
        ipRangeCounts[ipRange] = (ipRangeCounts[ipRange] || 0) + 1;

        const clusterKey = `${issue} | ${city} | ${center} | ${ipRange}`;
        clusterCounts[clusterKey] = (clusterCounts[clusterKey] || 0) + 1;

        if (!ipToCities[ipRange]) ipToCities[ipRange] = new Set();
        if (!ipToCenters[ipRange]) ipToCenters[ipRange] = new Set();
        if (!ipToIssues[ipRange]) ipToIssues[ipRange] = new Set();

        ipToCities[ipRange].add(city);
        ipToCenters[ipRange].add(center);
        ipToIssues[ipRange].add(issue);
      });

      const totalCount = feedbacks.length;
      const topIssues = Object.entries(issueCounts).sort((a,b)=>b[1]-a[1]).slice(0,2);
      const topCities = Object.entries(cityCounts).sort((a,b)=>b[1]-a[1]).slice(0,2);
      const topCenters = Object.entries(centerCounts).sort((a,b)=>b[1]-a[1]).slice(0,2);
      const topIpRanges = Object.entries(ipRangeCounts).sort((a,b)=>b[1]-a[1]).slice(0,2);

      const dominantClusterEntry = Object.entries(clusterCounts).sort((a,b)=>b[1]-a[1])[0] || null;
      const dominantCluster = dominantClusterEntry ? dominantClusterEntry[0] : "نامشخص | نامشخص | نامشخص | نامشخص";
      const [dominantIssue, dominantCity, dominantCenter, dominantIpRange] = dominantCluster.split(" | ");
      const dominantCount = dominantClusterEntry ? dominantClusterEntry[1] : 0;
      const dominantPercent = Math.round((dominantCount / totalCount) * 100);

      const relatedCities = Array.from(ipToCities[dominantIpRange] || []).slice(0, 3).join("، ") || "نامشخص";
      const relatedCenters = Array.from(ipToCenters[dominantIpRange] || []).slice(0, 3).join("، ") || "نامشخص";

      console.log("📊 ارسال درخواست به API با داده‌های آماده شده");

      const prompt = `بر اساس داده‌های واقعی زیر تحلیل کن. حتماً از نام‌ها استفاده کن.

داده‌ها:
- کل فیدبک: ${totalCount}
- مشکل اول: ${topIssues[0]?.[0] || "نامشخص"} (${topIssues[0]?.[1] || 0})
- مشکل دوم: ${topIssues[1]?.[0] || "نامشخص"} (${topIssues[1]?.[1] || 0})
- شهر اول: ${topCities[0]?.[0] || "نامشخص"} (${topCities[0]?.[1] || 0})
- مرکز اول: ${topCenters[0]?.[0] || "نامشخص"} (${topCenters[0]?.[1] || 0})
- رنج IP اول: ${topIpRanges[0]?.[0] || "نامشخص"} (${topIpRanges[0]?.[1] || 0})
- خوشه غالب: ${dominantIssue} در ${dominantCity} - ${dominantCenter} - ${dominantIpRange} (${dominantPercent}%)
- شهرهای مرتبط با این رنج: ${relatedCities}
- مراکز مرتبط: ${relatedCenters}

خروجی دقیقاً در این قالب ۴ خطی (بدون خط خالی):

📍 الگوی غالب: [بگو کدام مشکل و کجا متمرکز شده - از داده بالا استفاده کن]
🔗 نقطه اشتراک: [رابطه بین رنج IP و شهر/مرکز را بگو]
🛠️ برداشت عملیاتی: [نتیجه‌گیری از الگو - اشکال در تجهیزات مرکز یا رنج IP]
⚡ اقدام فوری: [یک کار مشخص بنویس]`;

      const response = await fetch(API_PROXY_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.3,
          max_tokens: 300,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      let aiMessage = data?.choices?.[0]?.message?.content?.trim();

      if (!aiMessage || aiMessage.length < 30 || aiMessage.includes("تحلیل خودکار کامل نشد")) {
        console.log("⚠️ پاسخ API نامعتبر، استفاده از fallback");
        setAnalysis(generateManualAnalysis());
      } else {
        console.log("✅ پاسخ API دریافت شد");
        setAnalysis(aiMessage);
      }
    } catch (err: any) {
      console.error("❌ خطا در fetchAnalysis:", err);
      setAnalysis(generateManualAnalysis());
    } finally {
      setLoading(false);
    }
  }, [feedbacks, phaseId, generateManualAnalysis]);

  useEffect(() => {
    if (feedbacks.length > 0) {
      console.log("🔄 فیدبک‌ها تغییر کرد، اجرای fetchAnalysis");
      fetchAnalysis();
    } else if (feedbacks.length === 0 && phaseId) {
      setAnalysis("📭 در این فاز هیچ فیدبکی ثبت نشده است.");
    }
  }, [feedbacks, phaseId, fetchAnalysis]);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white/80 p-2 text-center">
        <Loader2 className="w-4 h-4 mx-auto text-[#0057B8] animate-spin" />
        <p className="text-[9px] text-slate-500 mt-1">تحلیل الگوی فاز...</p>
      </div>
    );
  }

  if (error && !analysis) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-2 text-center">
        <AlertCircle className="w-4 h-4 mx-auto text-red-500" />
        <p className="text-[9px] text-red-600 mt-1">{error}</p>
        <button
          onClick={fetchAnalysis}
          disabled={loading}
          className="text-[9px] text-red-500 underline mt-1 disabled:opacity-50"
        >
          تلاش مجدد
        </button>
      </div>
    );
  }

  if (!analysis) return null;

  return (
    <div className="mt-2 pt-2 border-t border-orange-100/70">
      <div className="flex items-start gap-1.5">
        <div className="bg-gradient-to-r from-[#0057B8]/10 to-[#FF7A00]/10 p-1 rounded-md shrink-0">
          <Sparkles className="w-3 h-3 text-[#FF7A00]" />
        </div>

        <div className="flex-1">
          <p className="text-[9px] font-bold text-[#0057B8] mb-0.5 flex items-center gap-1">
            تحلیل فاز
            <button
              onClick={fetchAnalysis}
              disabled={loading}
              className="text-slate-400 hover:text-[#FF7A00] transition disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
            </button>
          </p>

          <div className="text-[10px] text-slate-600 leading-relaxed whitespace-pre-line">
            {analysis}
          </div>
        </div>
      </div>
    </div>
  );
}