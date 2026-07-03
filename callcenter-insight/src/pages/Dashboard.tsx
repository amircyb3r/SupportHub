import { useMemo, useState, useEffect } from "react";
import { useActivePhase, usePhases } from "@/hooks/usePhases";
import { useFeedbacks } from "@/hooks/useFeedbacks";
import { useActiveUsers } from "@/hooks/useActiveUsers";
import {
  getServiceTypeFromIssue,
  type ServiceType,
} from "@/hooks/useIssueTypes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BarChart3,
  AlertCircle,
  Activity,
  Layers3,
  Sparkles,
  TrendingUp,
  MapPin,
  Trophy,
  Medal,
  Crown,
  Building2,
  Globe,
  Users,
  Server,
  Wifi,
  Network,
  Smartphone,
  CreditCard,
  Zap,
  Loader2,
  Inbox,
  Phone,
} from "lucide-react";
import { ComposableMap, Geographies, Geography, Marker } from "react-simple-maps";

// ========== Types ==========
type IpCluster = {
  prefix: string;
  issueType: string;
  count: number;
  cities: string[];
  centers: string[];
  samples: string[];
};

// ========== API Configuration ==========
const API_PROXY_URL = "/gapgpt/chat/completions";
const API_KEY = "sk-LO4REWd5Rc6RVFc2AupaD6wRDw6YToXKlukomctA2frL44tq";

// ========== مختصات استان‌ها ==========
const provinceCoordinates: Record<string, [number, number]> = {
  "تهران": [51.3890, 35.6892],
  "مشهد": [59.6162, 36.2972],
  "اصفهان": [51.6672, 32.6546],
  "تبریز": [46.2919, 38.0800],
  "شیراز": [52.5554, 29.5918],
  "قم": [50.8761, 34.6399],
  "اهواز": [48.6842, 31.3183],
  "کرج": [51.0120, 35.8350],
  "کرمانشاه": [47.0500, 34.3142],
  "رشت": [49.5892, 37.2808],
  "زاهدان": [60.8628, 29.4963],
  "ارومیه": [45.0792, 37.5553],
  "اردبیل": [48.3000, 38.2500],
  "بندرعباس": [56.2833, 27.1833],
  "یزد": [54.3667, 31.8972],
  "همدان": [48.5142, 34.7983],
  "سنندج": [46.9992, 35.3133],
  "بوشهر": [50.8333, 28.9167],
  "گرگان": [54.4333, 36.8333],
  "ساری": [53.0500, 36.5667],
  "ایلام": [46.4220, 33.6374],
  "خرم‌آباد": [48.3500, 33.4878],
  "یاسوج": [51.6000, 30.6667],
  "بجنورد": [57.3290, 37.4749],
  "زنجان": [48.4788, 36.6668],
  "سمنان": [53.3920, 35.5769],
  "شهرکرد": [50.8464, 32.3256],
  "قزوین": [50.0000, 36.2688],
  "کرمان": [57.0800, 30.2830],
  "بیرجند": [59.2000, 32.8660],
  "گچساران": [50.8000, 30.3500],
};

// ========== توابع کمکی ==========
function getIpPrefix(ip?: string | null): string | null {
  if (!ip) return null;
  const trimmed = ip.trim();
  const match = trimmed.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/);
  if (!match) return null;
  return `${match[1]}.${match[2]}.${match[3]}`;
}

function findCriticalIpClusters(
  feedbacks: {
    issue_type?: string | null;
    city?: string | null;
    center_name?: string | null;
    customer_ip?: string | null;
  }[],
  minCount = 2
): IpCluster[] {
  const map = new Map<string, IpCluster>();
  for (const item of feedbacks) {
    const prefix = getIpPrefix(item.customer_ip);
    if (!prefix) continue;
    const issueType = (item.issue_type || "نامشخص").trim();
    const key = `${prefix}__${issueType}`;
    if (!map.has(key)) {
      map.set(key, {
        prefix,
        issueType,
        count: 0,
        cities: [],
        centers: [],
        samples: [],
      });
    }
    const cluster = map.get(key)!;
    cluster.count += 1;
    if (item.city && !cluster.cities.includes(item.city)) {
      cluster.cities.push(item.city);
    }
    if (item.center_name && !cluster.centers.includes(item.center_name)) {
      cluster.centers.push(item.center_name);
    }
    if (item.customer_ip && cluster.samples.length < 4) {
      cluster.samples.push(item.customer_ip);
    }
  }
  return Array.from(map.values())
    .filter((item) => item.count >= minCount)
    .sort((a, b) => b.count - a.count);
}

function getServiceIcon(serviceType: ServiceType) {
  switch (serviceType) {
    case "XDSL":
      return <Wifi className="w-4 h-4 text-blue-500" />;
    case "FTTH":
      return <Network className="w-4 h-4 text-orange-500" />;
    case "سیم‌کارتی":
      return <Smartphone className="w-4 h-4 text-emerald-500" />;
    case "مالی / فروش":
      return <CreditCard className="w-4 h-4 text-violet-500" />;
    case "PTP":
      return <Network className="w-4 h-4 text-purple-500" />;
    case "شاتل تاک":
      return <Phone className="w-4 h-4 text-indigo-500" />;
    case "POTS":
      return <Phone className="w-4 h-4 text-slate-500" />;
    default:
      return <Zap className="w-4 h-4 text-slate-500" />;
  }
}

function getServiceBarColor(serviceType: ServiceType) {
  switch (serviceType) {
    case "XDSL":
      return "from-blue-500 to-cyan-400";
    case "FTTH":
      return "from-orange-500 to-amber-400";
    case "سیم‌کارتی":
      return "from-emerald-500 to-green-400";
    case "مالی / فروش":
      return "from-violet-500 to-fuchsia-400";
    case "PTP":
      return "from-purple-500 to-pink-400";
    case "شاتل تاک":
      return "from-indigo-500 to-blue-400";
    case "POTS":
      return "from-slate-500 to-gray-400";
    default:
      return "from-slate-500 to-slate-400";
  }
}

function getMedalIcon(rank: number) {
  switch (rank) {
    case 1:
      return <Crown className="w-5 h-5 text-yellow-500" />;
    case 2:
      return <Medal className="w-5 h-5 text-slate-400" />;
    case 3:
      return <Medal className="w-5 h-5 text-amber-600" />;
    default:
      return null;
  }
}

function getMedalColor(rank: number) {
  switch (rank) {
    case 1:
      return "from-yellow-400 to-amber-500 bg-yellow-50 border-yellow-200";
    case 2:
      return "from-slate-400 to-gray-500 bg-slate-50 border-slate-200";
    case 3:
      return "from-amber-600 to-orange-600 bg-orange-50 border-orange-200";
    default:
      return "from-slate-100 to-slate-200 bg-slate-50 border-slate-100";
  }
}

// ========== پس‌زمینه ==========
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
    {[...Array(60)].map((_, i) => (
      <div
        key={i}
        style={{
          position: "absolute",
          width: Math.random() * 3 + 1 + "px",
          height: Math.random() * 3 + 1 + "px",
          backgroundColor: `rgba(255, 255, 255, ${0.4 + Math.random() * 0.6})`,
          borderRadius: "50%",
          left: Math.random() * 100 + "%",
          top: Math.random() * 100 + "%",
          animation: `twinkle ${2 + Math.random() * 3}s ease-in-out infinite`,
        }}
      />
    ))}
    <div style={{ position: "absolute", fontSize: "28px", left: "5%", top: "15%", animation: "flyRight 8s linear infinite", opacity: 0.5 }}>🚀</div>
    <div style={{ position: "absolute", fontSize: "24px", left: "88%", top: "55%", animation: "flyLeft 10s linear infinite", opacity: 0.5 }}>🛸</div>
    <div style={{ position: "absolute", fontSize: "26px", left: "15%", top: "75%", animation: "flyUp 9s linear infinite", opacity: 0.5 }}>📡</div>
    <div style={{ position: "absolute", fontSize: "22px", left: "75%", top: "25%", animation: "flyDown 11s linear infinite", opacity: 0.5 }}>🚀</div>
    <div style={{ position: "absolute", fontSize: "30px", left: "45%", top: "85%", animation: "flyRight 12s linear infinite", opacity: 0.5 }}>🌐</div>
    <div style={{ position: "absolute", fontSize: "20px", left: "60%", top: "10%", animation: "flyUp 7s linear infinite", opacity: 0.5 }}>⭐</div>
    <div style={{ position: "absolute", fontSize: "26px", left: "30%", top: "40%", animation: "flyLeft 13s linear infinite", opacity: 0.4 }}>📶</div>
    <div style={{ position: "absolute", fontSize: "24px", left: "80%", top: "80%", animation: "flyDown 8s linear infinite", opacity: 0.5 }}>🚀</div>
    <div style={{ position: "absolute", fontSize: "22px", left: "50%", top: "30%", animation: "flyRight 9s linear infinite", opacity: 0.5 }}>💫</div>
    <div style={{ position: "absolute", fontSize: "28px", left: "10%", top: "50%", animation: "flyUp 11s linear infinite", opacity: 0.5 }}>🛰️</div>
    <style>{`
      @keyframes flyRight { 0% { transform: translateX(0) translateY(0); opacity: 0.5; } 100% { transform: translateX(200px) translateY(-35px); opacity: 0; } }
      @keyframes flyLeft { 0% { transform: translateX(0) translateY(0); opacity: 0.5; } 100% { transform: translateX(-200px) translateY(30px); opacity: 0; } }
      @keyframes flyUp { 0% { transform: translateX(0) translateY(0); opacity: 0.5; } 100% { transform: translateX(30px) translateY(-160px); opacity: 0; } }
      @keyframes flyDown { 0% { transform: translateX(0) translateY(0); opacity: 0.5; } 100% { transform: translateX(-30px) translateY(160px); opacity: 0; } }
      @keyframes twinkle { 0%,100% { opacity: 0.1; } 50% { opacity: 0.6; } }
      @keyframes pulse-green {
        0%,100% { opacity: 0.5; transform: scale(1); }
        50% { opacity: 1; transform: scale(1.1); }
      }
      .animate-pulse-green {
        animation: pulse-green 2s ease-in-out infinite;
      }
    `}</style>
  </div>
);

// ========== کارت رنج IP پر مشکل ==========
function ProblematicIpRangeCard({ ipCluster }: { ipCluster: IpCluster | null }) {
  if (!ipCluster) {
    return (
      <Card className="rounded-xl border border-slate-200 bg-white/95 shadow-sm h-full">
        <div className="bg-gradient-to-r from-slate-500 to-slate-600 px-4 py-2 rounded-t-xl">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-white" />
            <p className="text-sm font-medium text-white">⚡ رنج IP پر مشکل</p>
          </div>
        </div>
        <CardContent className="p-4 text-center text-slate-400 text-sm">
          داده‌ای برای نمایش وجود ندارد.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-xl border border-red-200 bg-white/95 shadow-sm h-full overflow-hidden">
      <div className="bg-gradient-to-r from-red-500 to-orange-500 px-4 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-white" />
            <p className="text-sm font-medium text-white">⚠️ رنج IP پر مشکل</p>
          </div>
          <div className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
          </div>
        </div>
      </div>
      <CardContent className="p-4 space-y-3">
        <div className="text-center">
          <p className="text-xs text-slate-500">رنج IP</p>
          <p className="text-xl font-mono font-bold text-slate-800" dir="ltr">
            {ipCluster.prefix}.x
          </p>
        </div>
        <div className="flex justify-between items-center bg-red-50 p-2 rounded-lg">
          <span className="text-xs font-medium text-red-700">تعداد مشکلات</span>
          <Badge className="bg-red-200 text-red-800 text-xs px-2 py-1">{ipCluster.count} مورد</Badge>
        </div>
        <div>
          <p className="text-xs text-slate-500 mb-1">نوع مشکل غالب</p>
          <p className="text-sm font-semibold text-slate-700">{ipCluster.issueType}</p>
        </div>
        {ipCluster.cities.length > 0 && (
          <div>
            <p className="text-xs text-slate-500 mb-1">شهرهای درگیر</p>
            <div className="flex flex-wrap gap-1">
              {ipCluster.cities.slice(0, 2).map(city => (
                <Badge key={city} variant="secondary" className="text-xs">{city}</Badge>
              ))}
              {ipCluster.cities.length > 2 && <span className="text-xs text-slate-400">+{ipCluster.cities.length - 2}</span>}
            </div>
          </div>
        )}
        {ipCluster.centers.length > 0 && (
          <div>
            <p className="text-xs text-slate-500 mb-1">مراکز مرتبط</p>
            <div className="flex flex-wrap gap-1">
              {ipCluster.centers.slice(0, 2).map(center => (
                <Badge key={center} variant="outline" className="text-xs">{center}</Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ========== کامپوننت اصلی ==========
export default function AgentDashboard() {
  const { data: activePhase } = useActivePhase();
  const { data: phases = [] } = usePhases();
  const { data: allFeedbacks = [] } = useFeedbacks(
    activePhase 
      ? { phaseId: activePhase.id } 
      : { phaseId: "00000000-0000-0000-0000-000000000001" }
  );
  const { count: onlineExpertsCount } = useActiveUsers();

  const feedbacks = activePhase ? allFeedbacks : [];
  const totalCount = feedbacks.length;

  // ========== 1. تحلیل سه فاز آخر با هوش مصنوعی ==========
  const [aiPhaseAnalysis, setAiPhaseAnalysis] = useState<string>("");
  const [isLoadingPhaseAnalysis, setIsLoadingPhaseAnalysis] = useState(false);
  const [analysisError, setAnalysisError] = useState<string>("");

  const closedPhaseSummaries = useMemo(() => {
    return phases
      .filter((phase) => phase.status === "CLOSED")
      .filter((phase) => phase.ai_summary)
      .sort((a, b) => {
        const aTime = a.closed_at ? new Date(a.closed_at).getTime() : 0;
        const bTime = b.closed_at ? new Date(b.closed_at).getTime() : 0;
        return bTime - aTime;
      })
      .slice(0, 3)
      .map((phase) => ({
        id: phase.id,
        title: phase.title,
        closed_at: phase.closed_at,
        ai_summary: phase.ai_summary || "برای این فاز هنوز خلاصه تحلیلی ثبت نشده است.",
      }));
  }, [phases]);

  useEffect(() => {
    if (closedPhaseSummaries.length === 0) {
      setAiPhaseAnalysis("");
      setAnalysisError("");
      return;
    }

    const fetchPhaseAnalysis = async () => {
      setIsLoadingPhaseAnalysis(true);
      setAnalysisError("");
      
      const prompt = `
شما یک تحلیلگر ارشد داده در NOC هستید. سه فاز بسته‌شده اخیر را بررسی کن و یک جمع‌بندی کلی از الگوهای تکرارشونده، مشکلات شایع، و روندها ارائه بده (حداکثر ۵ خط، بدون شماره‌گذاری).

📊 خلاصه سه فاز آخر:
${closedPhaseSummaries.map((p, i) => `فاز ${i+1}: ${p.title} - ${p.ai_summary}`).join("\n")}

خواسته: فقط نقاط اشتراک و الگوهای مهم را بگو. از جملات کلیشه‌ای مثل "الگویی نیست" پرهیز کن. اگر داده کافی نیست، بگو چه اطلاعات دیگری نیاز داری.
      `;
      
      try {
        const res = await fetch(API_PROXY_URL, {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "Authorization": `Bearer ${API_KEY}`
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.4,
            max_tokens: 500,
          }),
        });
        
        if (!res.ok) {
          const errorText = await res.text();
          throw new Error(`خطای ${res.status}: ${errorText}`);
        }
        const data = await res.json();
        const analysis = data.choices?.[0]?.message?.content || "تحلیل در دسترس نیست.";
        setAiPhaseAnalysis(analysis);
      } catch (err: any) {
        console.error("Error fetching phase analysis:", err);
        setAnalysisError(err.message || "خطا در دریافت تحلیل از هوش مصنوعی");
        setAiPhaseAnalysis("");
      } finally {
        setIsLoadingPhaseAnalysis(false);
      }
    };
    fetchPhaseAnalysis();
  }, [closedPhaseSummaries]);

  // ========== 2. داده‌های نقشه حرارتی ==========
  const heatmapData = useMemo(() => {
    if (!activePhase || !feedbacks.length) return [];
    const cityCount: Record<string, number> = {};
    feedbacks.forEach(f => {
      if (f.city && provinceCoordinates[f.city]) {
        cityCount[f.city] = (cityCount[f.city] || 0) + 1;
      }
    });
    const counts = Object.values(cityCount);
    const maxCount = counts.length ? Math.max(...counts) : 0;
    return Object.entries(cityCount).map(([city, count]) => {
      let color = "#10B981";
      const ratio = maxCount > 0 ? count / maxCount : 0;
      if (count === maxCount && maxCount > 0) color = "#EF4444";
      else if (ratio >= 0.5) color = "#F97316";
      else color = "#10B981";
      const radius = Math.min(10 + count, 24);
      return { city, count, coordinates: provinceCoordinates[city], color, radius };
    });
  }, [feedbacks, activePhase]);

  // ========== 3. رنج‌های IP پرتکرار ==========
  const criticalIpClusters = useMemo(() => {
    return findCriticalIpClusters(feedbacks, 2);
  }, [feedbacks]);
  const topCriticalIpCluster = criticalIpClusters[0] || null;

  // ========== سایر آمارها ==========
  const topIssue = useMemo(() => {
    if (!activePhase) return null;
    const counts: Record<string, number> = {};
    feedbacks.forEach((f) => {
      if (!f.issue_type) return;
      counts[f.issue_type] = (counts[f.issue_type] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || null;
  }, [feedbacks, activePhase]);

  const secondIssue = useMemo(() => {
    if (!activePhase) return null;
    const counts: Record<string, number> = {};
    feedbacks.forEach((f) => {
      if (!f.issue_type) return;
      counts[f.issue_type] = (counts[f.issue_type] || 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted[1] || null;
  }, [feedbacks, activePhase]);

  const topIssuePercent = topIssue && totalCount ? Math.round((topIssue[1] / totalCount) * 100) : 0;

  const topCity = useMemo(() => {
    if (!activePhase) return null;
    const cityCounts: Record<string, number> = {};
    feedbacks.forEach((f) => {
      if (f.city) cityCounts[f.city] = (cityCounts[f.city] || 0) + 1;
    });
    return Object.entries(cityCounts).sort((a, b) => b[1] - a[1])[0] || null;
  }, [feedbacks, activePhase]);

  const topCenter = useMemo(() => {
    if (!activePhase) return null;
    const centerCounts: Record<string, number> = {};
    feedbacks.forEach((f) => {
      if (f.center_name) centerCounts[f.center_name] = (centerCounts[f.center_name] || 0) + 1;
    });
    return Object.entries(centerCounts).sort((a, b) => b[1] - a[1])[0] || null;
  }, [feedbacks, activePhase]);

  const serviceTypeStats = useMemo(() => {
    if (!activePhase) return [];
    const counts: Record<ServiceType, number> = {
      "مالی / فروش": 0,
      "سیم‌کارتی": 0,
      FTTH: 0,
      XDSL: 0,
      "عمومی": 0,
      PTP: 0,
      "شاتل تاک": 0,
      POTS: 0,
    };
    feedbacks.forEach((f) => {
      const serviceType = getServiceTypeFromIssue(f.issue_type);
      counts[serviceType] += 1;
    });
    return Object.entries(counts)
      .map(([name, count]) => ({
        name: name as ServiceType,
        count,
        percent: totalCount ? Math.round((count / totalCount) * 100) : 0,
      }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [feedbacks, totalCount, activePhase]);

  const topServiceStats = useMemo(() => {
    if (serviceTypeStats.length === 0) return { name: null, count: 0 };
    const top = serviceTypeStats[0];
    return { name: top.name, count: top.count };
  }, [serviceTypeStats]);

  const miniServiceStats = useMemo(() => {
    const preferredOrder: ServiceType[] = [
      "XDSL", 
      "FTTH", 
      "سیم‌کارتی", 
      "مالی / فروش",
      "PTP",
      "شاتل تاک",
      "POTS",
      "عمومی"
    ];
    const statsMap = new Map(serviceTypeStats.map((item) => [item.name, item]));
    return preferredOrder
      .map((name) => statsMap.get(name))
      .filter(Boolean) as { name: ServiceType; count: number; percent: number }[];
  }, [serviceTypeStats]);

  const maxServiceCount = useMemo(() => {
    if (!miniServiceStats.length) return 0;
    return Math.max(...miniServiceStats.map((item) => item.count));
  }, [miniServiceStats]);

  const topIssues = useMemo(() => {
    if (!activePhase) return [];
    const issueCount: Record<string, number> = {};
    feedbacks.forEach((f) => {
      if (!f.issue_type) return;
      issueCount[f.issue_type] = (issueCount[f.issue_type] || 0) + 1;
    });
    return Object.entries(issueCount).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [feedbacks, activePhase]);

  const expertRanking = useMemo(() => {
    const counts: Record<string, { name: string; count: number }> = {};
    feedbacks.forEach((f) => {
      if (!f.created_by) return;
      const key = f.created_by;
      const displayName = f.created_by_name || "کارشناس نامشخص";
      if (!counts[key]) counts[key] = { name: displayName, count: 0 };
      counts[key].count += 1;
    });
    return Object.values(counts).sort((a, b) => b.count - a.count).slice(0, 5);
  }, [feedbacks]);

  const expertsWithFeedbackCount = useMemo(() => {
    if (!activePhase) return 0;
    return new Set(feedbacks.map(f => f.created_by).filter(Boolean)).size;
  }, [feedbacks, activePhase]);

  // ========== رندر ==========
  return (
    <>
      <BackgroundWithRockets />
      <div className="relative z-10 space-y-5 p-4 min-h-full">
        {/* Header */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00] p-5 text-white shadow-lg">
          <div className="relative flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 p-2 rounded-xl backdrop-blur">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold">داشبورد وضعیت</h1>
                <p className="text-white/80 text-xs mt-0.5">نمای کلی از وضعیت فاز فعال و تحلیل فازهای بسته‌شده</p>
              </div>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/20 px-3 py-2">
              <p className="text-[10px] text-white/70 mb-0.5">وضعیت فعلی فاز</p>
              {activePhase ? (
                <>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse-green"></div>
                    <Badge className="bg-white text-[#0057B8] hover:bg-white text-xs px-2 py-0">فاز فعال</Badge>
                  </div>
                  <p className="font-semibold text-xs mt-1">{activePhase.title}</p>
                </>
              ) : (
                <>
                  <Badge className="bg-orange-100 text-orange-700 text-xs">بدون فاز فعال</Badge>
                  <p className="text-xs text-white/80 mt-1">در حال نمایش تحلیل فازهای قبلی</p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ردیف اول: کارت نمای کلی + آمار + سرویس‌ها */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <PhaseOverviewCard
            totalCount={totalCount}
            closedPhaseSummaries={closedPhaseSummaries}
            aiPhaseAnalysis={aiPhaseAnalysis}
            isLoadingPhaseAnalysis={isLoadingPhaseAnalysis}
            analysisError={analysisError}
            hasActivePhase={!!activePhase}
          />

          {activePhase ? (
            <>
              <EnhancedStatCard
                topIssue={topIssue}
                secondIssue={secondIssue}
                topIssuePercent={topIssuePercent}
                totalCount={totalCount}
                topCity={topCity}
                topCenter={topCenter}
                topService={topServiceStats.name}
                topServiceCount={topServiceStats.count}
                topCriticalIpCluster={topCriticalIpCluster}
                onlineExpertsCount={onlineExpertsCount}
                expertsWithFeedbackCount={expertsWithFeedbackCount}
              />
              <MiniServiceChartCard 
                items={miniServiceStats} 
                maxCount={maxServiceCount}
                totalCount={totalCount}
              />
            </>
          ) : (
            <div className="lg:col-span-2">
              <Card className="rounded-xl border border-dashed border-orange-200 bg-white/50 shadow-sm h-full">
                <CardContent className="py-12 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-100 text-[#FF7A00]">
                    <AlertCircle className="h-6 w-6" />
                  </div>
                  <h2 className="text-base font-bold text-slate-800">فعال‌سازی فاز جدید</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    برای مشاهده آمار لحظه‌ای و توزیع سرویس‌ها، یک فاز جدید باید ایجاد شود.
                  </p>
                </CardContent>
              </Card>
            </div>
          )}
        </div>

        {/* ردیف دوم: مشکلات و رتبه‌بندی کارشناسان */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {activePhase ? (
            <Card className="rounded-xl border border-blue-100 bg-white/95 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-[#0057B8] to-[#4DA3FF] px-4 py-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-white" />
                  <p className="text-sm font-medium text-white">بیشترین مشکلات گزارش‌شده</p>
                </div>
              </div>
              <CardContent className="p-4">
                {topIssues.length === 0 ? (
                  <div className="text-center py-4 text-slate-400 text-xs">بدون داده</div>
                ) : (
                  <div className="space-y-2">
                    {topIssues.map(([name, count], index) => (
                      <div key={name} className="flex items-center justify-between rounded-lg bg-gradient-to-r from-slate-50 to-white p-3 border border-slate-100 shadow-sm hover:shadow-md transition-all">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className={`flex h-7 w-7 items-center justify-center rounded-lg font-bold text-white text-xs shrink-0 ${
                            index === 0 ? "bg-gradient-to-r from-yellow-500 to-amber-500" :
                            index === 1 ? "bg-gradient-to-r from-slate-400 to-gray-500" :
                            index === 2 ? "bg-gradient-to-r from-amber-600 to-orange-600" :
                            "bg-gradient-to-r from-blue-500 to-cyan-500"
                          }`}>
                            {index + 1}
                          </div>
                          <span className="text-sm font-medium text-slate-700 break-words whitespace-normal">{name}</span>
                        </div>
                        <Badge className="bg-blue-100 text-blue-700 text-xs px-2 py-1 shrink-0 ml-2">{count} مورد</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="rounded-xl border border-blue-100 bg-white/95">
              <CardHeader className="pb-2 pt-3 px-4">
                <CardTitle className="flex items-center gap-2 text-sm text-slate-800">
                  <AlertCircle className="w-4 h-4 text-[#0057B8]" />
                  بیشترین مشکلات گزارش‌شده
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-3">
                <div className="text-center py-4 text-slate-400 text-xs">برای مشاهده مشکلات، ابتدا فاز فعال باید ایجاد شود</div>
              </CardContent>
            </Card>
          )}

          <Card className="rounded-xl border border-amber-100 bg-white/95 shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-amber-500 to-orange-400 px-4 py-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-white" />
                <p className="text-sm font-medium text-white">رتبه‌بندی کارشناسان برتر</p>
              </div>
            </div>
            <CardContent className="p-4">
              {!activePhase ? (
                <div className="text-center py-4 text-slate-400 text-xs">برای مشاهده رتبه‌بندی، ابتدا فاز فعال باید ایجاد شود</div>
              ) : expertRanking.length === 0 ? (
                <div className="text-center py-4 text-slate-400 text-xs">هنوز فیدبکی ثبت نشده است</div>
              ) : (
                <div className="space-y-2">
                  {expertRanking.map((expert, index) => {
                    const rank = index + 1;
                    const medalColor = getMedalColor(rank);
                    return (
                      <div key={`${expert.name}-${index}`} className={`flex items-center justify-between rounded-lg bg-gradient-to-r ${medalColor} p-3 border shadow-sm`}>
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md">
                            {getMedalIcon(rank) || <span className="text-sm font-bold text-slate-600">{rank}</span>}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-800 truncate max-w-[120px]">{expert.name}</p>
                            <p className="text-[10px] text-slate-500">رتبه {rank}</p>
                          </div>
                        </div>
                        <Badge className="bg-white/80 text-slate-700 text-xs font-bold px-3 py-1">{expert.count} فیدبک</Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ========== ردیف سوم: نقشه حرارتی + رنج IP پر مشکل ========== */}
        {activePhase && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl rounded-3xl overflow-hidden h-full flex flex-col">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Globe className="w-5 h-5 text-[#0057B8]" /> 🗺️ نقشه حرارتی مشکلات بر اساس استان
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 p-0 pb-4">
                {heatmapData.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center">
                    <Inbox className="w-10 h-10 mx-auto text-slate-400 mb-3" />
                    <p className="text-sm font-medium text-slate-600">داده‌ای برای نمایش روی نقشه وجود ندارد</p>
                  </div>
                ) : (
                  <div className="w-full h-[480px] bg-gradient-to-br from-sky-100 to-blue-200 rounded-xl overflow-hidden shadow-inner">
                    <ComposableMap
                      projection="geoMercator"
                      projectionConfig={{ scale: 1500, center: [54.0, 33.0] }}
                      width={800}
                      height={480}
                      style={{ width: "100%", height: "100%" }}
                    >
                      <defs>
                        <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">
                          <feDropShadow dx="2" dy="2" stdDeviation="3" floodOpacity="0.3" floodColor="#1e3a8a" />
                        </filter>
                      </defs>

                      <Geographies geography="https://raw.githubusercontent.com/mohsentaleb/iran-administrative-boundaries/master/iran.geojson">
                        {({ geographies }) =>
                          geographies.map(geo => (
                            <Geography
                              key={geo.rsmKey}
                              geography={geo}
                              fill="#FFEDD5"
                              stroke="#EA580C"
                              strokeWidth={1.2}
                              style={{
                                default: { outline: "none", transition: "all 0.2s" },
                                hover: { fill: "#FED7AA", stroke: "#C2410C", strokeWidth: 1.5, cursor: "pointer" },
                                pressed: { fill: "#FDBA74" },
                              }}
                            />
                          ))
                        }
                      </Geographies>

                      {heatmapData.map(({ city, count, coordinates, color, radius }) => (
                        <Marker key={city} coordinates={coordinates}>
                          <circle
                            r={radius}
                            fill={color}
                            fillOpacity={0.85}
                            stroke="#FFFFFF"
                            strokeWidth="3"
                            className="animate-pulse"
                            style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.2))" }}
                          />
                          <text
                            y={-radius - 4}
                            textAnchor="middle"
                            fill="#1E293B"
                            fontSize="11"
                            fontWeight="bold"
                            className="drop-shadow-sm"
                          >
                            {city}
                          </text>
                        </Marker>
                      ))}
                    </ComposableMap>
                    <p className="text-xs text-slate-600 text-center mt-2 font-medium">
                      🟡 اندازه و رنگ دایره‌ها: <span className="text-red-500">قرمز (بیشترین)</span> • <span className="text-orange-500">نارنجی</span> • <span className="text-green-500">سبز (کمترین)</span>
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <ProblematicIpRangeCard ipCluster={topCriticalIpCluster} />
          </div>
        )}
      </div>
    </>
  );
}

// ========== کامپوننت‌های فرعی ==========
function PhaseOverviewCard({
  totalCount,
  closedPhaseSummaries,
  aiPhaseAnalysis,
  isLoadingPhaseAnalysis,
  analysisError,
  hasActivePhase,
}: {
  totalCount: number;
  closedPhaseSummaries: any[];
  aiPhaseAnalysis: string;
  isLoadingPhaseAnalysis: boolean;
  analysisError: string;
  hasActivePhase: boolean;
}) {
  return (
    <Card className="rounded-xl border border-blue-200 bg-white shadow-sm h-full">
      <CardContent className="p-4 space-y-3">
        {hasActivePhase && (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-slate-500">کل فیدبک‌های فاز فعال</p>
              <p className="text-2xl font-bold text-slate-800">{totalCount}</p>
              <p className="text-[9px] text-slate-400">جمع کل ثبت‌شده در فاز باز فعلی</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-[#0057B8]">
              <BarChart3 className="w-5 h-5" />
            </div>
          </div>
        )}

        <div className="rounded-xl bg-gradient-to-r from-orange-50 to-amber-50 p-3 border border-orange-100">
          <div className="flex items-center gap-1 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-orange-500" />
            <p className="text-xs font-medium text-slate-700">تحلیل سه فاز بسته‌شده آخر</p>
          </div>

          {closedPhaseSummaries.length === 0 ? (
            <p className="text-[10px] text-slate-500">هنوز فاز بسته‌شده‌ای وجود ندارد.</p>
          ) : isLoadingPhaseAnalysis ? (
            <div className="flex items-center justify-center gap-2 text-[10px] text-slate-500">
              <Loader2 className="w-3 h-3 animate-spin" /> در حال تحلیل...
            </div>
          ) : analysisError ? (
            <div className="text-[10px] text-red-500">خطا: {analysisError}</div>
          ) : (
            <div className="text-[11px] leading-relaxed text-slate-600 whitespace-pre-line">
              {aiPhaseAnalysis || "تحلیل در دسترس نیست."}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function EnhancedStatCard({
  topIssue,
  secondIssue,
  topIssuePercent,
  totalCount,
  topCity,
  topCenter,
  topService,
  topServiceCount,
  topCriticalIpCluster,
  onlineExpertsCount,
  expertsWithFeedbackCount,
}: any) {
  return (
    <Card className="rounded-xl border border-slate-200 bg-white shadow-sm h-full">
      <div className="border-b border-slate-100 bg-slate-50/50 px-4 py-2 rounded-t-xl">
        <div className="flex items-center gap-1">
          <TrendingUp className="w-3.5 h-3.5 text-orange-500" />
          <h3 className="text-xs font-medium text-slate-700">تحلیل مشکلات فاز فعال</h3>
        </div>
      </div>

      <CardContent className="p-3 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-red-50 rounded-lg p-2 border border-red-100">
            <p className="text-[9px] text-slate-500">پرتکرارترین مشکل</p>
            <p className="text-[11px] font-semibold text-slate-800 line-clamp-2 mt-0.5">
              {topIssue ? topIssue[0] : "---"}
            </p>
            <div className="flex items-center gap-1 mt-1">
              <span className="text-base font-black text-red-600">{topIssue ? topIssue[1] : 0}</span>
              <span className="text-[9px] text-slate-500">مورد</span>
              {topIssuePercent > 0 && (
                <Badge className="bg-red-100 text-red-700 text-[9px] px-1">{topIssuePercent}%</Badge>
              )}
            </div>
          </div>

          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
            <p className="text-[9px] text-slate-500">دومین مشکل</p>
            <p className="text-[11px] font-semibold text-slate-800 line-clamp-2 mt-0.5">
              {secondIssue ? secondIssue[0] : "---"}
            </p>
            {secondIssue && (
              <div className="flex items-center gap-1 mt-1">
                <span className="text-base font-black text-slate-600">{secondIssue[1]}</span>
                <span className="text-[9px] text-slate-500">مورد</span>
              </div>
            )}
          </div>
        </div>

        {topCriticalIpCluster && (
          <div className="bg-gradient-to-r from-cyan-50 to-blue-50 rounded-lg p-2 border border-cyan-200">
            <div className="flex items-center gap-1">
              <Globe className="w-3 h-3 text-cyan-600" />
              <p className="text-[9px] font-medium text-cyan-700">رنج IP پرتکرار</p>
            </div>
            <div className="flex justify-start">
              <p className="text-xs font-bold text-slate-800 font-mono" dir="ltr">
                {topCriticalIpCluster.prefix}.x
              </p>
            </div>
            <p className="text-[9px] text-slate-500 mt-0.5">{topCriticalIpCluster.count} مورد - {topCriticalIpCluster.issueType}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div className="bg-purple-50 rounded-lg p-2 border border-purple-100 text-center">
            <MapPin className="w-3.5 h-3.5 text-purple-500 mx-auto" />
            <p className="text-[9px] text-slate-500 mt-0.5">شهر پر مشکل</p>
            <p className="text-xs font-bold text-slate-700 truncate">{topCity ? topCity[0] : "---"}</p>
            {topCity && <p className="text-[9px] text-slate-400">{topCity[1]} مورد</p>}
          </div>

          <div className="bg-amber-50 rounded-lg p-2 border border-amber-100 text-center">
            <Building2 className="w-3.5 h-3.5 text-amber-500 mx-auto" />
            <p className="text-[9px] text-slate-500 mt-0.5">مرکز پر مشکل</p>
            <p className="text-xs font-bold text-slate-700 truncate">{topCenter ? topCenter[0] : "---"}</p>
            {topCenter && <p className="text-[9px] text-slate-400">{topCenter[1]} مورد</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center gap-2 bg-indigo-50 rounded-lg p-2 border border-indigo-100">
            <Server className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <div>
              <p className="text-[8px] text-slate-500">سرویس پر مشکل</p>
              <p className="text-[11px] font-bold text-slate-700">{topService || "---"}</p>
              <p className="text-[8px] text-slate-400">{topServiceCount || 0} مورد</p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-emerald-50 rounded-lg p-2 border border-emerald-100">
            <Users className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <div>
              <p className="text-[8px] text-slate-500">کارشناسان آنلاین</p>
              <p className="text-base font-black text-emerald-600">{onlineExpertsCount}</p>
              <p className="text-[8px] text-slate-400">{expertsWithFeedbackCount} نفر فیدبک ثبت کردن</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MiniServiceChartCard({
  items,
  maxCount,
  totalCount,
}: {
  items: { name: ServiceType; count: number; percent: number }[];
  maxCount: number;
  totalCount: number;
}) {
  return (
    <Card className="rounded-xl border border-emerald-200 bg-white shadow-sm h-full">
      <div className="border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-teal-50 px-4 py-2 rounded-t-xl">
        <div className="flex items-center gap-2">
          <Layers3 className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-semibold text-slate-800">توزیع سرویس‌ها</h3>
        </div>
      </div>
      <CardContent className="p-4">
        {items.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-4">بدون داده</p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const width = maxCount ? Math.max((item.count / maxCount) * 100, 8) : 0;
              const icon = getServiceIcon(item.name);
              return (
                <div key={item.name} className="group">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      {icon}
                      <span className="text-sm font-medium text-slate-700">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-800">{item.count}</span>
                      <span className="text-[10px] text-slate-400">({item.percent}%)</span>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${getServiceBarColor(item.name)} transition-all duration-500 group-hover:opacity-80`}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}