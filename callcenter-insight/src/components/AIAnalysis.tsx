import { useState, useEffect } from "react";
import { Loader2, AlertCircle, Sparkles } from "lucide-react";

interface AIAnalysisProps {
  feedbacks: any[];
}

// استفاده از آدرس پروکسی (بدون نیاز به base_url مستقیم)
const API_PROXY_URL = "/gapgpt/chat/completions";
// کلید جدید gapgpt (ذخیره شده در متغیر، می‌توانید از env هم بخوانید)
const API_KEY = "sk-LO4REWd5Rc6RVFc2AupaD6wRDw6YToXKlukomctA2frL44tq";

export default function AIAnalysis({ feedbacks }: AIAnalysisProps) {
  const [analysis, setAnalysis] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const fetchAnalysis = async () => {
    if (!feedbacks.length) {
      setAnalysis("📭 داده‌ای برای تحلیل وجود ندارد.");
      return;
    }

    setLoading(true);
    setError("");

    // ========== آماده‌سازی داده‌ها (بدون تغییر) ==========
    const total = feedbacks.length;
    const issueCounts: Record<string, number> = {};
    const cityCounts: Record<string, number> = {};
    const centerCounts: Record<string, number> = {};
    const hourlyCounts: Record<number, number> = {};
    const ipRangeCounts: Record<string, number> = {};
    const ipTypeCounts = { CGNAT: 0, Static: 0, Dynamic: 0 };
    const speedByRange: Record<string, number> = {};
    const networkByRange: Record<string, number> = {};
    const speedByCity: Record<string, number> = {};
    const networkByCity: Record<string, number> = {};

    feedbacks.forEach((f: any) => {
      const issue = f.issue_type || "نامشخص";
      issueCounts[issue] = (issueCounts[issue] || 0) + 1;
      const city = f.city || "نامشخص";
      cityCounts[city] = (cityCounts[city] || 0) + 1;
      const center = f.center_name || "نامشخص";
      centerCounts[center] = (centerCounts[center] || 0) + 1;

      const hour = new Date(f.created_at).getHours();
      if (!isNaN(hour)) hourlyCounts[hour] = (hourlyCounts[hour] || 0) + 1;

      const ip = f.customer_ip;
      if (ip && typeof ip === "string" && ip.split(".").length === 4) {
        const parts = ip.split(".");
        const first = parseInt(parts[0], 10);
        const rangeKey = `${parts[0]}.${parts[1]}.x.x`;
        ipRangeCounts[rangeKey] = (ipRangeCounts[rangeKey] || 0) + 1;
        if (first === 100) ipTypeCounts.CGNAT++;
        else if (first >= 80 && first <= 99) ipTypeCounts.Static++;
        else ipTypeCounts.Dynamic++;

        const isSpeed = /افت سرعت|سرعت پایین|کندی|adsl|vdsl|fiber|ftth/i.test(issue);
        const isNetwork = /شبکه داخلی|مشکل شبکه|قطع اینترنت|قطعی|اتصال|disconnect|lan/i.test(issue);
        if (isSpeed) {
          speedByRange[rangeKey] = (speedByRange[rangeKey] || 0) + 1;
          if (city !== "نامشخص") speedByCity[city] = (speedByCity[city] || 0) + 1;
        }
        if (isNetwork) {
          networkByRange[rangeKey] = (networkByRange[rangeKey] || 0) + 1;
          if (city !== "نامشخص") networkByCity[city] = (networkByCity[city] || 0) + 1;
        }
      }
    });

    const topIssues = Object.entries(issueCounts).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([n,c])=> `${n} (${c}م)`).join("، ");
    const topCities = Object.entries(cityCounts).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([n,c])=> `${n} (${c}م)`).join("، ");
    const topCenters = Object.entries(centerCounts).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([n,c])=> `${n} (${c})`).join("، ");
    const peak = Object.entries(hourlyCounts).sort((a,b)=>b[1]-a[1])[0];
    const peakHourText = peak ? `${peak[0]}⏰ (${peak[1]}م)` : "نامشخص";
    const topRanges = Object.entries(ipRangeCounts).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([r,c])=> `${r} (${c})`).join("، ");
    const topSpeedRanges = Object.entries(speedByRange).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([r,c])=> `${r} (${c})`).join("، ") || "ندارد";
    const topNetworkRanges = Object.entries(networkByRange).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([r,c])=> `${r} (${c})`).join("، ") || "ندارد";
    const topSpeedCities = Object.entries(speedByCity).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([c,ct])=> `${c} (${ct})`).join("، ") || "ندارد";
    const topNetworkCities = Object.entries(networkByCity).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([c,ct])=> `${c} (${ct})`).join("، ") || "ندارد";

    const prompt = `
🔍 تحلیلگر حرفه‌ای داده‌های شبکه (شاتل). داده‌های زیر را بررسی کن و خروجی ۵ قسمتی بده (بدون ستاره، با ایموجی).

📊 داده‌های خلاصه:
🔹 کل فیدبک‌ها: ${total}
🔹 مشکلات اصلی: ${topIssues}
🔹 شهرهای اصلی: ${topCities}
🔹 مراکز اصلی: ${topCenters}
🔹 ساعت اوج: ${peakHourText}
🔹 رنج‌های IP داغ: ${topRanges}
🔹 توزیع نوع IP: CGNAT ${ipTypeCounts.CGNAT} | Static ${ipTypeCounts.Static} | Dynamic ${ipTypeCounts.Dynamic}
🔹 رنج‌های پرافت سرعت: ${topSpeedRanges}
🔹 رنج‌های پراختلال شبکه: ${topNetworkRanges}
🔹 شهرهای پرافت سرعت: ${topSpeedCities}
🔹 شهرهای پراختلال شبکه: ${topNetworkCities}

📌 خواسته‌ها (پاسخ در ۵ بخش با ایموجی):
1️⃣ 🧩 تحلیل IP و رنج‌ها: کدام رنج بیشترین مشکل را دارد؟ نوع IP (ثابت/CGNAT) چه تأثیری دارد؟
2️⃣ ⚡ تفکیک افت سرعت و شبکه داخلی: الگوی جغرافیایی و مراکز پرتکرار برای هرکدام چیست؟ آیا همپوشانی وجود دارد؟
3️⃣ 🔗 وجه اشتراک: بین کدام شهر و رنج IP همبستگی قوی دیده می‌شود؟ آیا ساعت اوج با یک نوع خاص مرتبط است؟
4️⃣ 🎯 اقدامات اولویت‌دار: ۳ اقدام فوری (اولویت ۱ تا ۳) بنویس: بررسی تجهیزات، تغییر مسیر، پایش خودکار.
5️⃣ ⚠️ نکات عجیب: آیا الگوی غیرمنتظره‌ای دیدی؟ (مثل مشکل ناگهانی در رنج جدید)

📝 قالب: هر بخش در ۲-۳ خط، لحن فنی اما روان، حداکثر ۶ پاراگراف. بدون استفاده از ستاره.
`;

    try {
      // ارسال درخواست از طریق پروکسی Vite (بدون CORS)
      const response = await fetch(API_PROXY_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o", // می‌توانید به "gpt-3.5-turbo" تغییر دهید تا هزینه کمتر شود
          messages: [
            { role: "system", content: "تحلیلگر داده شبکه. پاسخ بدون ستاره، با ایموجی، مختصر و فنی." },
            { role: "user", content: prompt },
          ],
          temperature: 0.5,
          max_tokens: 1200,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }
      const data = await response.json();
      const aiMessage = data.choices?.[0]?.message?.content;
      if (aiMessage) setAnalysis(aiMessage);
      else throw new Error("پاسخ نامعتبر");
    } catch (err: any) {
      console.error(err);
      setError(err.message || "مشکل در ارتباط با هوش مصنوعی");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalysis();
  }, [feedbacks]);

  if (loading) return (
    <div className="rounded-2xl border border-slate-200 bg-white/80 p-8 text-center">
      <Loader2 className="w-8 h-8 mx-auto text-[#0057B8] animate-spin" />
      <p className="mt-3 text-sm text-slate-500">🧠 در حال تحلیل هوشمند داده‌ها...</p>
    </div>
  );

  if (error) return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
      <AlertCircle className="w-8 h-8 mx-auto text-red-500" />
      <p className="mt-2 text-sm text-red-700">{error}</p>
      <button onClick={fetchAnalysis} className="mt-3 text-xs bg-red-100 px-3 py-1.5 rounded-lg">🔄 تلاش مجدد</button>
    </div>
  );

  if (!analysis) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-slate-500 border-b border-slate-100 pb-2">
        <Sparkles className="w-4 h-4 text-[#FF7A00]" />
        <span>✨ تحلیل هوشمند (GPT-4o)</span>
      </div>
      <div className="prose prose-sm max-w-none text-slate-700 leading-relaxed whitespace-pre-wrap">
        {analysis.split("\n").map((para, idx) => (
          <p key={idx} className="mb-3">{para}</p>
        ))}
      </div>
    </div>
  );
}