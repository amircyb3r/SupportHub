import { useState, useEffect, useCallback } from "react";
import { usePhases, useCreatePhase, useClosePhase, useActivePhase } from "@/hooks/usePhases";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Plus,
  Lock,
  Settings2,
  Unlock,
  CalendarDays,
  AlertTriangle,
  X,
  Search,
  Archive,
  Layers,
  Clock,
  Brain,
  Filter,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// ✅ استفاده از پروکسی Vite و کلید جدید
const API_PROXY_URL = "/gapgpt/chat/completions";
const API_KEY = "sk-LO4REWd5Rc6RVFc2AupaD6wRDw6YToXKlukomctA2frL44tq";

const BackgroundWithRockets = () => (
  <div
    style={{
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 0,
      background:
        "linear-gradient(135deg, #FFFFFF 0%, #80B5E0 30%, #0057B8 60%, #FF7A00 85%, #FFB347 100%)",
      overflow: "hidden",
    }}
  >
    {[...Array(45)].map((_, i) => (
      <div
        key={i}
        style={{
          position: "absolute",
          width: Math.random() * 2 + 1 + "px",
          height: Math.random() * 2 + 1 + "px",
          backgroundColor: `rgba(255, 255, 255, ${0.3 + Math.random() * 0.5})`,
          borderRadius: "50%",
          left: Math.random() * 100 + "%",
          top: Math.random() * 100 + "%",
          animation: `twinkle ${2 + Math.random() * 3}s ease-in-out infinite`,
        }}
      />
    ))}
    <div
      style={{
        position: "absolute",
        fontSize: "24px",
        left: "5%",
        top: "15%",
        animation: "flyRight 9s linear infinite",
        opacity: 0.35,
      }}
    >
      🚀
    </div>
    <div
      style={{
        position: "absolute",
        fontSize: "20px",
        left: "88%",
        top: "55%",
        animation: "flyLeft 11s linear infinite",
        opacity: 0.35,
      }}
    >
      🛸
    </div>
    <div
      style={{
        position: "absolute",
        fontSize: "22px",
        left: "15%",
        top: "75%",
        animation: "flyUp 8s linear infinite",
        opacity: 0.35,
      }}
    >
      📡
    </div>
    <div
      style={{
        position: "absolute",
        fontSize: "18px",
        left: "75%",
        top: "25%",
        animation: "flyDown 10s linear infinite",
        opacity: 0.35,
      }}
    >
      🚀
    </div>
    <div
      style={{
        position: "absolute",
        fontSize: "24px",
        left: "45%",
        top: "85%",
        animation: "flyRight 12s linear infinite",
        opacity: 0.35,
      }}
    >
      🌐
    </div>
    <style>{`
      @keyframes flyRight { 0% { transform: translateX(0); opacity: 0.35; } 100% { transform: translateX(180px); opacity: 0; } }
      @keyframes flyLeft { 0% { transform: translateX(0); opacity: 0.35; } 100% { transform: translateX(-180px); opacity: 0; } }
      @keyframes flyUp { 0% { transform: translateY(0); opacity: 0.35; } 100% { transform: translateY(-140px); opacity: 0; } }
      @keyframes flyDown { 0% { transform: translateY(0); opacity: 0.35; } 100% { transform: translateY(140px); opacity: 0; } }
      @keyframes twinkle { 0%, 100% { opacity: 0.1; } 50% { opacity: 0.4; } }
    `}</style>
  </div>
);

const toPersianDate = (date: Date | string) => {
  try {
    const d = typeof date === "string" ? new Date(date) : date;
    if (isNaN(d.getTime())) return "نامعتبر";
    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return "نامعتبر";
  }
};

const getPersianDateForTitle = () =>
  new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const isLocalStatsSummary = (text: string): boolean => {
  return (
    text.includes("📊 تعداد کل فیدبک‌ها") ||
    text.includes("🔹 مشکلات پرتکرار") ||
    text.includes("شهرهای پرتکرار") ||
    text.includes("مراکز پرتکرار")
  );
};

const shouldAutoAnalyze = (phase: any): boolean => {
  if (phase.status !== "CLOSED") return false;

  const text = (phase.ai_summary || "").trim();
  if (!text) return true;
  if (text === "📝 تحلیلی ثبت نشده است.") return true;
  if (isLocalStatsSummary(text)) return true;
  if (text.includes("تحلیل خودکار کامل نشد")) return true;
  if (text.includes("تحلیلی ثبت نشده")) return true;

  return false;
};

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

const topEntries = (obj: Record<string, number>, limit = 3) =>
  Object.entries(obj)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name]) => name);

// ✅ تابع تولید تحلیل با استفاده از پروکسی (اصلاح شده)
async function generateRealAISummary(feedbacks: any[]): Promise<string> {
  if (!feedbacks.length) return "📭 در این فاز هیچ فیدبکی ثبت نشده است.";

  if (!API_KEY) {
    return [
      "📍 الگوی غالب: تحلیل هوشمند به دلیل نبود API Key تولید نشد.",
      "🔗 نقطه اشتراک: داده‌ها دریافت شده‌اند اما اتصال مدل فعال نیست.",
      "🛠️ برداشت عملیاتی: منطق آماری موجود است ولی جمع‌بندی هوشمند غیرفعال مانده است.",
      "⚡ اقدام فوری: مقدار API_KEY را در env تنظیم کنید.",
    ].join("\n");
  }

  // برای داده‌های کم (<=3) یک تحلیل دستی ساده بسازیم
  if (feedbacks.length <= 3) {
    const issueCounts: Record<string, number> = {};
    const cityCounts: Record<string, number> = {};
    const centerCounts: Record<string, number> = {};
    
    feedbacks.forEach((f: any) => {
      const issue = normalizeText(f.issue_type) || normalizeText(f.issueType) || "نامشخص";
      const city = normalizeText(f.city) || "نامشخص";
      const center = normalizeText(f.center_name) || normalizeText(f.centerName) || "نامشخص";
      issueCounts[issue] = (issueCounts[issue] || 0) + 1;
      cityCounts[city] = (cityCounts[city] || 0) + 1;
      centerCounts[center] = (centerCounts[center] || 0) + 1;
    });
    
    const topIssue = Object.entries(issueCounts).sort((a,b)=>b[1]-a[1])[0];
    const topCity = Object.entries(cityCounts).sort((a,b)=>b[1]-a[1])[0];
    const topCenter = Object.entries(centerCounts).sort((a,b)=>b[1]-a[1])[0];
    
    return `📍 الگوی غالب: ${feedbacks.length} فیدبک ثبت شده. موضوع اصلی: "${topIssue?.[0] || 'نامشخص'}" (${topIssue?.[1] || 0} مورد).\n\n🔗 نقطه اشتراک: شهر ${topCity?.[0] || 'نامشخص'} و مرکز ${topCenter?.[0] || 'نامشخص'}.\n\n🛠️ برداشت عملیاتی: به دلیل کم بودن داده، احتمالاً مشکل نقطه‌ای است.\n\n⚡ اقدام فوری: در صورت تکرار، لاگ‌های مرکز ${topCenter?.[0] || 'مربوطه'} را بررسی کنید.`;
  }

  const issueCounts: Record<string, number> = {};
  const cityCounts: Record<string, number> = {};
  const centerCounts: Record<string, number> = {};
  const ipRangeCounts: Record<string, number> = {};
  const clusterCounts: Record<string, number> = {};

  const ipToCities: Record<string, Set<string>> = {};
  const ipToCenters: Record<string, Set<string>> = {};
  const ipToIssues: Record<string, Set<string>> = {};

  feedbacks.forEach((f: any) => {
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

  const topIssues = topEntries(issueCounts);
  const topCities = topEntries(cityCounts);
  const topCenters = topEntries(centerCounts);
  const topIpRanges = topEntries(ipRangeCounts);

  const dominantCluster =
    Object.entries(clusterCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
    "نامشخص | نامشخص | نامشخص | نامشخص";

  const [dominantIssue, dominantCity, dominantCenter, dominantIpRange] =
    dominantCluster.split(" | ");

  const relatedCities =
    Array.from(ipToCities[dominantIpRange] || []).slice(0,3).join("، ") || "نامشخص";
  const relatedCenters =
    Array.from(ipToCenters[dominantIpRange] || []).slice(0,3).join("، ") || "نامشخص";

  const prompt = `
بر اساس داده‌های واقعی زیر تحلیل کن. حتماً از نام‌ها استفاده کن. خروجی فقط ۴ خط باشد.

داده‌ها:
- تعداد فیدبک: ${feedbacks.length}
- مشکل اول: ${topIssues[0] || "نامشخص"}
- شهر اول: ${topCities[0] || "نامشخص"}
- مرکز اول: ${topCenters[0] || "نامشخص"}
- رنج IP اول: ${topIpRanges[0] || "نامشخص"}
- خوشه غالب: ${dominantIssue} در ${dominantCity} - ${dominantCenter}
- شهرهای مرتبط با رنج ${dominantIpRange}: ${relatedCities}

خروجی دقیقاً در این قالب:

📍 الگوی غالب: [بگو کدام مشکل در کجا متمرکز شده]
🔗 نقطه اشتراک: [رابطه بین رنج IP و شهر/مرکز را بگو]
🛠️ برداشت عملیاتی: [نتیجه‌گیری از الگو]
⚡ اقدام فوری: [یک کار مشخص بنویس]
`;

  try {
    // ✅ استفاده از پروکسی به جای آدرس مستقیم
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
      const errorText = await response.text();
      console.error("API Error:", errorText);
      throw new Error(`خطای ${response.status}`);
    }

    const data = await response.json();
    let aiMessage = data?.choices?.[0]?.message?.content?.trim();

    if (aiMessage && aiMessage.length > 20 && !aiMessage.includes("تحلیل خودکار کامل نشد")) {
      return aiMessage;
    }

    // Fallback: تحلیل دستی ساده
    return `📍 الگوی غالب: ${dominantIssue || topIssues[0] || "مشکل نامشخص"} با بیشترین تکرار در ${dominantCity || topCities[0] || "شهر نامشخص"} متمرکز شده است.\n\n🔗 نقطه اشتراک: رنج IP ${dominantIpRange || topIpRanges[0] || "نامشخص"} با مرکز ${dominantCenter || topCenters[0] || "نامشخص"} همبستگی دارد.\n\n🛠️ برداشت عملیاتی: احتمال اشکال در تجهیزات مرکز یا اشباع لینک در رنج IP.\n\n⚡ اقدام فوری: لاگ‌های مرکز ${dominantCenter || topCenters[0] || "مربوطه"} و رنج IP ${dominantIpRange || topIpRanges[0] || "مربوط"} را بررسی کنید.`;
  } catch (error) {
    console.error(error);
    // Fallback نهایی
    return `📍 الگوی غالب: ${dominantIssue || topIssues[0] || "مشکل نامشخص"} (${feedbacks.length} فیدبک)\n\n🔗 نقطه اشتراک: شهر ${dominantCity || topCities[0] || "نامشخص"} و مرکز ${dominantCenter || topCenters[0] || "نامشخص"}\n\n🛠️ برداشت عملیاتی: تمرکز مشکلات نیازمند بررسی فنی مرکز و رنج IP است.\n\n⚡ اقدام فوری: رنج IP ${dominantIpRange || topIpRanges[0] || "آسیب‌دیده"} را مانیتور کنید.`;
  }
}

async function fetchPhaseFeedbacks(phaseId: string) {
  const res = await fetch(`/api/feedbacks?phaseId=${phaseId}`);
  if (!res.ok) throw new Error("خطا در دریافت فیدبک‌ها");
  const data = await res.json();

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.rows)) return data.rows;
  return [];
}

export default function PhasesPage() {
  const { data: allPhases = [], isLoading, refetch } = usePhases();
  const { data: activePhase } = useActivePhase();
  const createPhase = useCreatePhase();
  const closePhase = useClosePhase();

  const [title, setTitle] = useState("");
  const [phaseToClose, setPhaseToClose] = useState<{ id: string; title: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [dateError, setDateError] = useState("");
  const [closingPhaseId, setClosingPhaseId] = useState<string | null>(null);
  const [analyzingPhaseId, setAnalyzingPhaseId] = useState<string | null>(null);
  const [autoAnalyzingAll, setAutoAnalyzingAll] = useState(false);
  const [autoAnalysisStarted, setAutoAnalysisStarted] = useState(false);

  useEffect(() => {
    if (dateFrom && dateTo) {
      if (new Date(dateFrom).getTime() > new Date(dateTo).getTime()) {
        setDateError("تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد");
      } else {
        setDateError("");
      }
    } else {
      setDateError("");
    }
  }, [dateFrom, dateTo]);

  const filteredPhases = allPhases.filter((phase: any) => {
    const matchesSearch = phase.title.toLowerCase().includes(searchTerm.toLowerCase());
    if (dateError) return false;

    let matchesDate = true;
    const phaseDate = new Date(phase.created_at).toISOString().split("T")[0];

    if (dateFrom && dateTo) matchesDate = phaseDate >= dateFrom && phaseDate <= dateTo;
    else if (dateFrom) matchesDate = phaseDate >= dateFrom;
    else if (dateTo) matchesDate = phaseDate <= dateTo;

    return matchesSearch && matchesDate;
  });

  const sortedPhases = [...filteredPhases].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const hasActiveFilters = searchTerm !== "" || dateFrom !== "" || dateTo !== "";
  const displayPhases = hasActiveFilters ? sortedPhases : sortedPhases.slice(0, 20);

  const totalStats = {
    total: allPhases.length,
    active: allPhases.filter((p: any) => p.status === "OPEN").length,
    closed: allPhases.filter((p: any) => p.status === "CLOSED").length,
  };

  const handleCreate = () => {
    if (!title.trim()) {
      toast.error("لطفاً عنوان فاز را وارد کنید");
      return;
    }

    if (activePhase) {
      toast.error("⚠️ یک فاز فعال وجود دارد. ابتدا آن را ببندید.");
      return;
    }

    const finalTitle = `${title.trim()} ${getPersianDateForTitle()}`;
    toast.loading("در حال ایجاد فاز...", { id: "create-phase" });

    createPhase.mutate(finalTitle, {
      onSuccess: () => {
        toast.success(`✅ فاز "${finalTitle}" ایجاد شد`, { id: "create-phase" });
        setTitle("");
        refetch();
      },
      onError: (error: any) =>
        toast.error(error.message || "خطا در ایجاد فاز", { id: "create-phase" }),
    });
  };

  const confirmAndClose = async () => {
    if (!phaseToClose) return;

    setClosingPhaseId(phaseToClose.id);
    toast.loading("🧠 در حال تحلیل هوشمند فاز...", { id: "close-phase" });

    try {
      const feedbacksArray = await fetchPhaseFeedbacks(phaseToClose.id);
      const aiSummary = await generateRealAISummary(feedbacksArray);

      closePhase.mutate(phaseToClose.id, {
        onSuccess: async () => {
          const patchRes = await fetch(`/api/phases/${phaseToClose.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ai_summary: aiSummary }),
          });

          if (!patchRes.ok) {
            throw new Error("ذخیره تحلیل فاز انجام نشد");
          }

          toast.success(`✅ فاز "${phaseToClose.title}" بسته شد`, { id: "close-phase" });
          setPhaseToClose(null);
          refetch();
        },
        onError: (error: any) =>
          toast.error(error.message || "خطا در بستن فاز", { id: "close-phase" }),
      });
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "❌ خطا در تولید تحلیل هوشمند", { id: "close-phase" });
    } finally {
      setClosingPhaseId(null);
    }
  };

  const reanalyzePhase = useCallback(
    async (phaseId: string, phaseTitle: string, silent = false) => {
      if (analyzingPhaseId === phaseId) return;

      setAnalyzingPhaseId(phaseId);
      if (!silent) toast.info(`🧠 در حال تحلیل مجدد فاز "${phaseTitle}"...`);

      try {
        const feedbacksArray = await fetchPhaseFeedbacks(phaseId);
        const aiSummary = await generateRealAISummary(feedbacksArray);

        const patchRes = await fetch(`/api/phases/${phaseId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ai_summary: aiSummary }),
        });

        if (!patchRes.ok) {
          throw new Error("ذخیره تحلیل جدید انجام نشد");
        }

        if (!silent) toast.success(`✨ تحلیل فاز "${phaseTitle}" به‌روز شد`);
      } catch (err: any) {
        console.error(err);
        if (!silent) toast.error(err.message || "❌ خطا در تحلیل مجدد");
      } finally {
        setAnalyzingPhaseId(null);
      }
    },
    [analyzingPhaseId]
  );

  const autoAnalyzeClosedPhases = useCallback(async () => {
    if (autoAnalyzingAll) return;

    const targetPhases = allPhases.filter(shouldAutoAnalyze);
    if (!targetPhases.length) return;

    setAutoAnalyzingAll(true);
    toast.loading("🧠 در حال تکمیل خودکار تحلیل فازهای قبلی...", {
      id: "auto-analyze-phases",
    });

    let updatedCount = 0;

    try {
      for (const phase of targetPhases) {
        try {
          await reanalyzePhase(phase.id, phase.title, true);
          updatedCount++;
        } catch (err) {
          console.error(`Auto analyze failed for phase ${phase.id}`, err);
        }
      }

      if (updatedCount > 0) {
        toast.success(`✅ تحلیل ${updatedCount} فاز به‌صورت خودکار تکمیل شد`, {
          id: "auto-analyze-phases",
        });
        refetch();
      } else {
        toast.dismiss("auto-analyze-phases");
      }
    } catch (err) {
      console.error(err);
      toast.error("❌ خطا در تحلیل خودکار فازها", {
        id: "auto-analyze-phases",
      });
    } finally {
      setAutoAnalyzingAll(false);
    }
  }, [allPhases, autoAnalyzingAll, reanalyzePhase, refetch]);

  useEffect(() => {
    if (isLoading) return;
    if (autoAnalysisStarted) return;
    if (!allPhases.length) return;

    const hasAnyTarget = allPhases.some(shouldAutoAnalyze);
    if (!hasAnyTarget) return;

    setAutoAnalysisStarted(true);
    autoAnalyzeClosedPhases();
  }, [isLoading, allPhases, autoAnalysisStarted, autoAnalyzeClosedPhases]);

  const resetFilters = () => {
    setSearchTerm("");
    setDateFrom("");
    setDateTo("");
    setDateError("");
  };

  return (
    <>
      <BackgroundWithRockets />

      <div className="relative z-10 container mx-auto px-4 py-6 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00] p-5 text-white shadow-lg">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.18),transparent_65%)]" />
            <div className="relative flex flex-wrap justify-between items-center gap-3">
              <div className="flex items-center gap-3">
                <div className="bg-white/20 p-2 rounded-xl backdrop-blur">
                  <Settings2 className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">📋 مدیریت فازها</h1>
                  <p className="text-white/80 text-xs mt-0.5">ایجاد، بستن و تحلیل هوشمند فازها</p>
                </div>
              </div>

              {/* ✅ NotificationBell حذف شد */}
              <Badge className="bg-white/20 text-white border-white/30 px-3 py-1 text-xs">
                <Layers className="w-3 h-3 ml-1" />
                {totalStats.active} فعال | {totalStats.closed} بسته
              </Badge>
            </div>
          </div>
        </motion.div>

        {/* بقیه کد بدون تغییر می‌ماند ... */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white/70 backdrop-blur-sm rounded-xl p-3 text-center shadow-sm">
            <p className="text-[10px] text-slate-500">📊 کل فازها</p>
            <p className="text-2xl font-bold text-slate-800">{totalStats.total}</p>
          </div>
          <div className="bg-white/70 backdrop-blur-sm rounded-xl p-3 text-center">
            <p className="text-[10px] text-slate-500">🟢 فازهای فعال</p>
            <p className="text-2xl font-bold text-emerald-600">{totalStats.active}</p>
          </div>
          <div className="bg-white/70 backdrop-blur-sm rounded-xl p-3 text-center">
            <p className="text-[10px] text-slate-500">⚫ فازهای بسته</p>
            <p className="text-2xl font-bold text-slate-600">{totalStats.closed}</p>
          </div>
        </div>

        <Card className="bg-white/85 backdrop-blur-sm border-0 shadow-md overflow-hidden">
          <div className="h-0.5 w-full bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00]" />
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-1 mb-1">
                  <Plus className="w-3 h-3 text-[#0057B8]" />
                  <span className="text-[10px] text-slate-500">➕ عنوان فاز جدید</span>
                </div>

                <Input
                  className="h-10 bg-white focus:ring-[#0057B8] text-sm"
                  placeholder="مثال: فاز موج دوم"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                />

                <p className="text-[9px] text-slate-400 mt-0.5">
                  📅 تاریخ روز به صورت خودکار اضافه می‌شود
                </p>
              </div>

              <Button
                onClick={handleCreate}
                disabled={!title.trim() || !!activePhase}
                className="bg-gradient-to-r from-[#0057B8] to-[#0A6FD8] hover:from-[#0057B8]/90 hover:to-[#0A6FD8]/90 text-white h-10 px-6 mt-5 sm:mt-0"
              >
                <Plus className="w-4 h-4 ml-1" />
                ایجاد فاز
              </Button>
            </div>

            {activePhase && (
              <p className="text-[10px] text-red-500 mt-2 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                ⚠️ یک فاز فعال وجود دارد. ابتدا فاز فعال را ببندید.
              </p>
            )}
          </CardContent>
        </Card>

        {/* بقیه بخش‌ها (فیلترها، لیست فازها، مودال) بدون تغییر */}
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute right-3 top-2.5 w-4 h-4 text-slate-400" />
            <Input
              className="h-10 bg-white/80 backdrop-blur-sm pr-9 text-sm rounded-xl border-slate-200"
              placeholder="🔍 جستجوی فاز..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className={`h-10 px-4 ${
              showFilters ? "bg-[#0057B8]/10 border-[#0057B8]" : "bg-white/80"
            }`}
          >
            <Filter className="w-4 h-4 ml-1" />
            📅 تاریخ
          </Button>

          {(searchTerm || dateFrom || dateTo) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-10 px-3 text-red-500"
            >
              <X className="w-4 h-4 ml-1" />
              🧹 ریست
            </Button>
          )}
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-white/70 backdrop-blur-sm rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-1">
                      📅 از تاریخ (میلادی)
                    </label>
                    <Input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="h-9 text-sm bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-500 block mb-1">
                      📅 تا تاریخ (میلادی)
                    </label>
                    <Input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="h-9 text-sm bg-white"
                    />
                  </div>
                </div>

                {dateError && (
                  <div className="text-[10px] text-red-500 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    ⚠️ {dateError}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex justify-between items-center">
          <p className="text-[10px] text-slate-500">
            📄 نمایش {displayPhases.length} از{" "}
            {hasActiveFilters ? filteredPhases.length : allPhases.length} فاز{" "}
            {!hasActiveFilters && allPhases.length > 20 && "(۲۰ فاز آخر)"}
          </p>
          {autoAnalyzingAll && (
            <div className="text-[10px] text-[#0057B8] flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              در حال تکمیل تحلیل فازهای قبلی...
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 text-[#0057B8] animate-spin" />
          </div>
        ) : displayPhases.length === 0 ? (
          <div className="bg-white/60 backdrop-blur-sm rounded-xl py-12 text-center">
            <Archive className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-sm text-slate-500">📭 هیچ فازی یافت نشد</p>
            {hasActiveFilters && (
              <Button variant="link" onClick={resetFilters} className="text-xs">
                🧹 حذف فیلترها
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {displayPhases.map((phase: any, idx: number) => (
              <PhaseCard
                key={phase.id}
                phase={phase}
                index={idx}
                onClose={() => setPhaseToClose({ id: phase.id, title: phase.title })}
                onReanalyze={() => reanalyzePhase(phase.id, phase.title)}
                isAnalyzing={analyzingPhaseId === phase.id}
                isClosing={closingPhaseId === phase.id}
              />
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>
        {phaseToClose && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-xl max-w-md w-full shadow-xl overflow-hidden"
            >
              <div className="bg-gradient-to-r from-[#0057B8] to-[#FF7A00] h-0.5" />

              <div className="p-5">
                <div className="flex justify-between items-start mb-3">
                  <div className="bg-orange-100 p-2.5 rounded-full">
                    <AlertTriangle className="w-5 h-5 text-[#FF7A00]" />
                  </div>

                  <button
                    onClick={() => setPhaseToClose(null)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="text-base font-bold text-slate-800 mb-1">⚠️ تایید بستن فاز</h3>
                <p className="text-xs text-slate-600 mb-2">
                  آیا از بستن فاز{" "}
                  <span className="font-bold text-[#0057B8]">«{phaseToClose.title}»</span>{" "}
                  اطمینان دارید؟
                </p>
                <p className="text-[10px] text-slate-400 mb-4">
                  ✨ پس از بسته شدن، تحلیل هوشمند به صورت خودکار در کارت نمایش داده می‌شود.
                </p>

                <div className="flex gap-2">
                  <Button
                    onClick={confirmAndClose}
                    disabled={!!closingPhaseId}
                    className="flex-1 bg-[#FF7A00] hover:bg-[#FF7A00]/90 text-white h-9 text-sm"
                  >
                    <Lock className="w-3 h-3 ml-1" />
                    {closingPhaseId ? "🔄 در حال بستن..." : "✅ بله، بسته شود"}
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => setPhaseToClose(null)}
                    className="flex-1 h-9 text-sm"
                  >
                    ❌ انصراف
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

function PhaseCard({
  phase,
  index,
  onClose,
  onReanalyze,
  isAnalyzing,
  isClosing,
}: {
  phase: any;
  index: number;
  onClose: () => void;
  onReanalyze: () => void;
  isAnalyzing: boolean;
  isClosing?: boolean;
}) {
  const [showFullSummary, setShowFullSummary] = useState(false);
  const isActive = phase.status === "OPEN";
  const summaryText = phase.ai_summary || "📝 تحلیلی ثبت نشده است.";
  const truncated = summaryText.length > 100 ? summaryText.substring(0, 100) + "..." : summaryText;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className={`bg-white/90 backdrop-blur-sm rounded-xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 border ${
        isActive ? "border-r-4 border-r-emerald-500" : "border-r-4 border-r-slate-300"
      }`}
    >
      <div className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-full ${isActive ? "bg-emerald-100" : "bg-slate-100"}`}>
              {isActive ? (
                <Unlock className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-slate-500" />
              )}
            </div>

            <Badge
              className={`text-[9px] px-2 ${
                isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
              }`}
            >
              {isActive ? "🟢 فعال" : "⚫ بسته"}
            </Badge>
          </div>

          {isActive && (
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isClosing}
              className="h-7 px-2 text-[10px] border-[#FF7A00] text-[#FF7A00] hover:bg-[#FF7A00] hover:text-white"
            >
              {isClosing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Lock className="w-3 h-3 ml-1" />}
              {isClosing ? "..." : "بستن"}
            </Button>
          )}
        </div>

        <h3 className="font-bold text-sm text-slate-800 mb-1 line-clamp-2">{phase.title}</h3>

        <div className="flex flex-col gap-1 text-[10px] text-slate-400 mb-3">
          <div className="flex items-center gap-1">
            <CalendarDays className="w-3 h-3" />
            <span>📅 شروع: {toPersianDate(phase.created_at)}</span>
          </div>

          {phase.closed_at && (
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>⏱️ پایان: {toPersianDate(phase.closed_at)}</span>
            </div>
          )}
        </div>

        {!isActive && (
          <div className="mt-2 pt-2 border-t border-orange-100/70">
            <div className="flex items-start gap-1.5">
              <div className="bg-gradient-to-r from-[#0057B8]/10 to-[#FF7A00]/10 p-1 rounded-md shrink-0">
                <Brain className="w-3 h-3 text-[#0057B8]" />
              </div>

              <div className="flex-1">
                <p className="text-[9px] font-bold text-[#0057B8] mb-0.5 flex items-center gap-1">
                  🧠 تحلیل فاز
                  <button
                    onClick={onReanalyze}
                    disabled={isAnalyzing}
                    className="text-slate-400 hover:text-[#FF7A00] transition ml-1"
                  >
                    {isAnalyzing ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                  </button>
                </p>

                <p className="text-[10px] text-slate-600 leading-relaxed whitespace-pre-line">
                  {showFullSummary ? summaryText : truncated}
                </p>

                {summaryText.length > 100 && (
                  <button
                    onClick={() => setShowFullSummary(!showFullSummary)}
                    className="text-[9px] text-[#FF7A00] hover:underline mt-0.5"
                  >
                    {showFullSummary ? "📖 نمایش کمتر" : "📖 نمایش بیشتر"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}