import { useEffect, useMemo, useState } from "react";
import { useFeedbacks, type FeedbackFilters } from "@/hooks/useFeedbacks";
import { useActivePhase, useLatestPhases, usePhases } from "@/hooks/usePhases";
import { useIssueTypes } from "@/hooks/useIssueTypes";
import { IRAN_CITIES } from "@/lib/constants";
import { getServiceTypeFromIssue } from "@/hooks/useIssueTypes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
  LabelList,
} from "recharts";
import {
  MapPin,
  Wifi,
  RefreshCw,
  Clock,
  BarChart3,
  PieChart as PieChartIcon,
  Sparkles,
  Filter,
  Eye,
  Activity,
  AlertTriangle,
  ShieldAlert,
  Building2,
  Smartphone,
  Network,
  PhoneCall,
  Cable,
  Radio,
  Globe,
  Zap,
  Calendar,
  Inbox,
  ChevronDown,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import AIAnalysis from "@/components/AIAnalysis";
import { motion } from "framer-motion";
import { ComposableMap, Geographies, Geography, Marker } from "react-simple-maps";

// ========== Splash Screen ==========
const SplashScreen = ({ onFinish }: { onFinish: () => void }) => {
  const [progress, setProgress] = useState(0);
  
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 2;
      });
    }, 25);
    
    const timer = setTimeout(() => onFinish(), 2200);
    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [onFinish]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#0057B8] via-[#0A6FD8] to-[#FF7A00]">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-white/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/3 right-1/4 w-80 h-80 bg-white/20 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-white/10 rounded-full blur-3xl" />
        {[...Array(150)].map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-white"
            style={{
              width: `${Math.random() * 2 + 1}px`,
              height: `${Math.random() * 2 + 1}px`,
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              opacity: 0.2 + Math.random() * 0.6,
              animation: `twinkle ${2 + Math.random() * 4}s ease-in-out infinite`,
              animationDelay: `${Math.random() * 3}s`,
            }}
          />
        ))}
      </div>
      
      <div className="relative z-10 flex flex-col items-center justify-center px-4">
        <div className="relative mb-8">
          <div className="absolute -inset-10 bg-gradient-to-r from-[#FF7A00]/30 via-[#0057B8]/30 to-[#FF7A00]/30 rounded-full blur-2xl animate-pulse" />
          <img
            src="/Shatel_Logo.png"
            alt="شاتل"
            className="w-48 h-48 md:w-64 md:h-64 object-contain drop-shadow-2xl animate-soft-bounce"
            onError={(e) => {
              const target = e.currentTarget;
              target.style.display = 'none';
              const parent = target.parentElement;
              if (parent) {
                const fallback = document.createElement('div');
                fallback.className = 'w-48 h-48 md:w-64 md:h-64 bg-white rounded-full flex items-center justify-center shadow-2xl';
                const text = document.createElement('span');
                text.className = 'text-[#0057B8] font-black text-5xl md:text-7xl';
                text.innerText = 'شاتل';
                fallback.appendChild(text);
                parent.appendChild(fallback);
              }
            }}
          />
        </div>
        
        <div className="text-center">
          <p className="text-white/90 text-xl md:text-2xl font-medium tracking-wide drop-shadow">
            در حال بارگیری و تحلیل مشکلات
          </p>
          <div className="flex justify-center gap-2 mt-4">
            <span className="w-2.5 h-2.5 bg-white rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
            <span className="w-2.5 h-2.5 bg-white rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
            <span className="w-2.5 h-2.5 bg-white rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
          </div>
        </div>
        
        <div className="w-72 md:w-96 mt-10">
          <div className="h-2 bg-white/20 rounded-full overflow-hidden backdrop-blur-sm">
            <div
              className="h-full bg-gradient-to-r from-[#0057B8] via-[#FF7A00] to-[#0057B8] rounded-full transition-all duration-100"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="text-white/60 text-sm text-center mt-3 font-mono">{progress}%</div>
        </div>
      </div>
      
      <style>{`
        @keyframes soft-bounce { 
          0%, 100% { transform: translateY(0); } 
          50% { transform: translateY(-12px); } 
        }
        @keyframes twinkle { 
          0%, 100% { opacity: 0.15; } 
          50% { opacity: 0.8; } 
        }
        @keyframes bounce {
          0%, 100% { transform: translateY(0); opacity: 0.4; }
          50% { transform: translateY(-8px); opacity: 1; }
        }
        .animate-soft-bounce { animation: soft-bounce 2s ease-in-out infinite; }
        .animate-bounce { animation: bounce 1s ease-in-out infinite; }
      `}</style>
    </div>
  );
};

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
    {[...Array(40)].map((_, i) => (
      <div
        key={i}
        style={{
          position: "absolute",
          width: `${Math.random() * 2 + 1}px`,
          height: `${Math.random() * 2 + 1}px`,
          backgroundColor: `rgba(255, 255, 255, ${0.3 + Math.random() * 0.5})`,
          borderRadius: "50%",
          left: `${Math.random() * 100}%`,
          top: `${Math.random() * 100}%`,
          animation: `twinkle ${2 + Math.random() * 3}s ease-in-out infinite`,
        }}
      />
    ))}
    <style>{`
      @keyframes twinkle { 0%,100% { opacity: 0.1; } 50% { opacity: 0.5; } }
    `}</style>
  </div>
);

type IpRangeType = "cgnat" | "static" | "dynamic" | "all";
const classifyIpRange = (ip: string): IpRangeType => {
  if (!ip || ip === "—" || ip === "null" || ip === "undefined") return "dynamic";
  const firstOctet = parseInt(ip.split(".")[0], 10);
  if (isNaN(firstOctet)) return "dynamic";
  if (firstOctet === 100) return "cgnat";
  if (firstOctet >= 80 && firstOctet <= 99) return "static";
  return "dynamic";
};

const IP_RANGE_OPTIONS: { value: IpRangeType; label: string; description: string; color: string; bg: string; border: string }[] = [
  { value: "all", label: "همه IP‌ها", description: "", color: "text-slate-600", bg: "bg-slate-100", border: "border-slate-200" },
  { value: "cgnat", label: "CGNAT", description: "100.x.x.x", color: "text-violet-700", bg: "bg-violet-50", border: "border-violet-200" },
  { value: "static", label: "IP ثابت", description: "80–99.x.x.x", color: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200" },
  { value: "dynamic", label: "داینامیک", description: "سایر", color: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200" },
];

const PIE_COLORS = ["#0057B8","#0A6FD8","#FF7A00","#10B981","#8B5CF6","#EF4444","#F59E0B","#06B6D4","#EC4899","#6366F1"];
const CITY_COLORS = ["#E63946","#2A9D8F","#F4A261","#E9C46A","#1D3557","#457B9D","#9C27B0","#FF5722","#009688","#3F51B5"];
const CENTER_COLORS = ["#E63946","#F4A261","#2A9D8F","#E9C46A","#1D3557","#457B9D","#9C27B0","#FF5722","#009688","#3F51B5","#FFB703","#6A4E93"];
const IP_COLORS = { "مشکلات سرعت": "#F59E0B", "مشکلات شبکه داخلی": "#2563EB" };
const HOUR_GRADIENT_COLORS = [
  "#0057B8","#0057B8","#0057B8","#0057B8","#0057B8","#0057B8",
  "#0A6FD8","#0A6FD8","#4DA3FF","#4DA3FF","#FF7A00","#FF7A00",
  "#FF7A00","#FF7A00","#FFB347","#FFB347","#F59E0B","#F59E0B",
  "#FF7A00","#FF7A00","#4DA3FF","#4DA3FF","#0A6FD8","#0057B8",
];

const SERVICE_ICONS = {
  FTTH: { icon: <Network className="w-4 h-4" />, color: "text-orange-500", label: "فیبر نوری" },
  XDSL: { icon: <Wifi className="w-4 h-4" />, color: "text-blue-500", label: "ADSL/VDSL" },
  "سیم‌کارتی": { icon: <Smartphone className="w-4 h-4" />, color: "text-emerald-500", label: "سیم‌کارت" },
  "مالی / فروش": { icon: <PhoneCall className="w-4 h-4" />, color: "text-violet-500", label: "مالی و فروش" },
  PTMP: { icon: <Radio className="w-4 h-4" />, color: "text-cyan-500", label: "پوینت to مالتی پوینت" },
  ShatelTalk: { icon: <PhoneCall className="w-4 h-4" />, color: "text-pink-500", label: "شاتل تاک" },
  POTS: { icon: <Cable className="w-4 h-4" />, color: "text-amber-500", label: "تلفن ثابت" },
};

const renderCustomLabel = ({ percent }: { percent?: number }) => {
  if (!percent || percent < 0.05) return null;
  return `${(percent * 100).toFixed(0)}%`;
};

const HourBar = (props: any) => {
  const { x, y, width, height, index } = props;
  const color = HOUR_GRADIENT_COLORS[index % 24] ?? "#0057B8";
  return <rect x={x} y={y} width={width} height={height} rx={4} ry={4} fill={color} fillOpacity={0.85} />;
};

const FilterChip = ({ active, label, description, color, bg, border, onClick }: any) => (
  <button onClick={onClick} className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all duration-200 cursor-pointer select-none ${active ? `${bg} ${border} ${color} shadow-sm ring-2 ring-offset-1 ring-current/30 scale-[1.03]` : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50 hover:border-slate-300"}`}>
    <span className="text-sm font-bold">{label}</span>
    {description && <span className="opacity-60 font-mono text-[10px]">{description}</span>}
  </button>
);

const Skeleton = ({ className }: { className: string }) => <div className={`animate-pulse bg-gray-200 rounded ${className}`} />;

// مختصات کامل استان‌های ایران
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

export default function AnalyticsPage() {
  const { data: activePhase } = useActivePhase();
  const { data: latestPhases } = useLatestPhases(10);
  const { data: allPhases = [] } = usePhases(); // اضافه شده برای دسترسی به همه فازها
  const { data: issueTypes } = useIssueTypes();

  const [selectedPhases, setSelectedPhases] = useState<string[]>([]);
  const [isPhasePopoverOpen, setIsPhasePopoverOpen] = useState(false);
  
  const [filters, setFilters] = useState<FeedbackFilters>({});
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedIssueTypes, setSelectedIssueTypes] = useState<string[]>([]);
  const [selectedIpRange, setSelectedIpRange] = useState<IpRangeType>("all");
  const [showAIAnalysis, setShowAIAnalysis] = useState(false);
  const [analysisVersion, setAnalysisVersion] = useState(0);
  const [splashVisible, setSplashVisible] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchText, setSearchText] = useState("");
  
  // فازهای موجود در بازه زمانی انتخاب شده
  const [availablePhasesInDateRange, setAvailablePhasesInDateRange] = useState<any[]>([]);

  useEffect(() => {
    const timer = setTimeout(() => setSplashVisible(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  // مقداردهی اولیه: آخرین فاز رو به صورت پیشفرض انتخاب کن
  useEffect(() => {
    if (latestPhases && latestPhases.length > 0 && selectedPhases.length === 0 && !filters.dateFrom && !filters.dateTo) {
      const latestPhaseId = latestPhases[0]?.id;
      if (latestPhaseId) {
        setSelectedPhases([latestPhaseId]);
        setFilters(prev => ({ ...prev, phaseIds: [latestPhaseId] }));
      }
    }
  }, [latestPhases]);

  // تابع برای پیدا کردن فازهای موجود در بازه زمانی
  const findPhasesInDateRange = (dateFrom: string, dateTo: string) => {
    if (!dateFrom || !dateTo) {
      setAvailablePhasesInDateRange([]);
      return;
    }

    const fromDate = new Date(dateFrom);
    fromDate.setHours(0, 0, 0, 0);
    
    const toDate = new Date(dateTo);
    toDate.setHours(23, 59, 59, 999);

    const filteredPhases = allPhases.filter(phase => {
      const phaseDate = new Date(phase.created_at);
      return phaseDate >= fromDate && phaseDate <= toDate;
    }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    setAvailablePhasesInDateRange(filteredPhases);
  };

  // وقتی تاریخ تغییر میکنه، فازهای موجود در بازه رو پیدا کن
  useEffect(() => {
    if (filters.dateFrom && filters.dateTo && !hasInvalidDateRange) {
      findPhasesInDateRange(filters.dateFrom, filters.dateTo);
    } else {
      setAvailablePhasesInDateRange([]);
    }
  }, [filters.dateFrom, filters.dateTo, allPhases]);

  const handleDateFromChange = (value: string) => {
    if (value && filters.dateTo && value > filters.dateTo) {
      toast.error("«از تاریخ» نمی‌تواند بعد از «تا تاریخ» باشد. مقدار «تا تاریخ» ریست شد.");
      setFilters(prev => ({ ...prev, dateFrom: value, dateTo: undefined }));
    } else setFilters(prev => ({ ...prev, dateFrom: value || undefined }));
  };
  
  const handleDateToChange = (value: string) => {
    if (value && filters.dateFrom && value < filters.dateFrom) {
      toast.error("«تا تاریخ» نمی‌تواند قبل از «از تاریخ» باشد. مقدار «از تاریخ» ریست شد.");
      setFilters(prev => ({ ...prev, dateTo: value, dateFrom: undefined }));
    } else setFilters(prev => ({ ...prev, dateTo: value || undefined }));
  };
  
  const hasInvalidDateRange = useMemo(() => !!(filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo), [filters.dateFrom, filters.dateTo]);
  
  // ساخت فیلترهای نهایی برای API
  const safeFilters = useMemo(() => {
    if (hasInvalidDateRange) return null;
    
    const dateFilters: { dateFrom?: string; dateTo?: string } = {};
    if (filters.dateFrom) dateFilters.dateFrom = filters.dateFrom;
    if (filters.dateTo) dateFilters.dateTo = filters.dateTo;
    
    // اگر فازهای متعددی انتخاب شده
    if (selectedPhases.length > 0) {
      return {
        ...dateFilters,
        phaseIds: selectedPhases,
      };
    }
    
    // پیشفرض: فیلترهای معمولی
    return {
      phaseId: filters.phaseId,
      ...dateFilters,
    };
  }, [filters, selectedPhases, hasInvalidDateRange]);
  
  const { data: feedbacks, isLoading: isLoadingFeedbacks } = useFeedbacks(safeFilters || {});

  // فازهایی که باید در لیست نمایش داده شوند
  const phasesToDisplay = useMemo(() => {
    if (filters.dateFrom && filters.dateTo && !hasInvalidDateRange && availablePhasesInDateRange.length > 0) {
      return availablePhasesInDateRange;
    }
    return latestPhases || [];
  }, [filters.dateFrom, filters.dateTo, hasInvalidDateRange, availablePhasesInDateRange, latestPhases]);

  const baseFeedbacks = useMemo(() => {
    if (!feedbacks?.length) return [];
    // اگر فازهای متعددی انتخاب شده، مستقیماً feedbacks رو برگردون
    if (selectedPhases.length > 0) return feedbacks;
    if (filters.phaseId) return feedbacks;
    const latestIds = new Set((latestPhases || []).map(p => p.id));
    return feedbacks.filter(f => latestIds.has(f.phase_id));
  }, [feedbacks, filters.phaseId, latestPhases, selectedPhases]);

  const filteredFeedbacks = useMemo(() => {
    let result = [...baseFeedbacks];
    if (selectedCity !== "all") result = result.filter(f => f.city === selectedCity);
    if (selectedIssueTypes.length) result = result.filter(f => selectedIssueTypes.includes(f.issue_type || ""));
    if (selectedIpRange !== "all") result = result.filter(f => classifyIpRange(String((f as any).customer_ip ?? "")) === selectedIpRange);
    if (searchText.trim()) {
      const lower = searchText.toLowerCase();
      result = result.filter(f => f.description?.toLowerCase().includes(lower) || f.issue_type?.toLowerCase().includes(lower));
    }
    return result;
  }, [baseFeedbacks, selectedCity, selectedIssueTypes, selectedIpRange, searchText]);

  useEffect(() => setShowAIAnalysis(false), [filters, selectedCity, selectedIssueTypes, selectedIpRange, searchText]);
  
  const filteredIssueTypes = issueTypes?.filter(t => t.toLowerCase().includes(searchQuery.toLowerCase()));

  type DashboardStatus = { level: string; label: string; icon: string; bg: string; textColor: string; borderColor: string; panelBg: string; panelBorder: string; accent: string };
  const dashboardStats = useMemo(() => {
    if (!filteredFeedbacks.length) return {
      status: { level: "idle", label: "بدون داده", icon: "⚪", bg: "bg-gray-50", textColor: "text-gray-500", borderColor: "border-gray-200", panelBg: "bg-white/70", panelBorder: "border-gray-200", accent: "bg-gray-500" } as DashboardStatus,
      dominantIssue: null, dominantCity: null, serviceBreakdown: [], operationalMessage: "در بازه فعلی داده‌ای برای ارزیابی وجود ندارد.", total: 0,
    };
    const issueCounts: Record<string, number> = {};
    const cityCounts: Record<string, number> = {};
    const serviceCounts = { FTTH: 0, XDSL: 0, "سیم‌کارتی": 0, "مالی / فروش": 0, PTMP: 0, ShatelTalk: 0, POTS: 0 };
    filteredFeedbacks.forEach(f => {
      if (f.issue_type) issueCounts[f.issue_type] = (issueCounts[f.issue_type] || 0) + 1;
      if (f.city) cityCounts[f.city] = (cityCounts[f.city] || 0) + 1;
      const st = getServiceTypeFromIssue(f.issue_type || "");
      if (st === "FTTH") serviceCounts.FTTH++;
      else if (st === "XDSL") serviceCounts.XDSL++;
      else if (st === "سیم‌کارتی") serviceCounts["سیم‌کارتی"]++;
      else if (st === "مالی / فروش") serviceCounts["مالی / فروش"]++;
      else if (f.issue_type?.includes("PTMP") || f.issue_type?.includes("پوینت")) serviceCounts.PTMP++;
      else if (f.issue_type?.includes("شاتل تاک") || f.issue_type?.includes("ShatelTalk")) serviceCounts.ShatelTalk++;
      else if (f.issue_type?.includes("POTS") || f.issue_type?.includes("تلفن ثابت")) serviceCounts.POTS++;
    });
    const total = filteredFeedbacks.length;
    const sortedIssues = Object.entries(issueCounts).sort((a,b)=>b[1]-a[1]);
    const sortedCities = Object.entries(cityCounts).sort((a,b)=>b[1]-a[1]);
    const dominantIssue = sortedIssues[0] ? { name: sortedIssues[0][0], count: sortedIssues[0][1], percent: Math.round((sortedIssues[0][1]/total)*100) } : null;
    const dominantCity = sortedCities[0] ? { name: sortedCities[0][0], count: sortedCities[0][1], percent: Math.round((sortedCities[0][1]/total)*100) } : null;
    let criticalScore = 0;
    if (dominantIssue && dominantIssue.percent > 40) criticalScore += 2;
    else if (dominantIssue && dominantIssue.percent > 25) criticalScore += 1;
    if (dominantCity && dominantCity.percent > 50) criticalScore += 2;
    else if (dominantCity && dominantCity.percent > 30) criticalScore += 1;
    if (total > 100) criticalScore += 2;
    else if (total > 50) criticalScore += 1;
    let status: DashboardStatus = { level: "normal", label: "عادی", icon: "🟢", bg: "bg-green-50", textColor: "text-green-700", borderColor: "border-green-200", panelBg: "bg-green-100/70", panelBorder: "border-green-200", accent: "bg-green-500" };
    if (criticalScore >= 4) status = { ...status, level: "critical", label: "بحرانی", icon: "🔴", bg: "bg-red-50", textColor: "text-red-700", borderColor: "border-red-200", panelBg: "bg-red-100/80", panelBorder: "border-red-300", accent: "bg-red-500" };
    else if (criticalScore >= 2) status = { ...status, level: "warning", label: "هشدار", icon: "🟡", bg: "bg-yellow-50", textColor: "text-yellow-700", borderColor: "border-yellow-200", panelBg: "bg-yellow-100/80", panelBorder: "border-yellow-300", accent: "bg-yellow-500" };
    const serviceType = dominantIssue ? getServiceTypeFromIssue(dominantIssue.name) : null;
    let operationalMessage = "الگوی فعلی پراکندگی بالایی دارد و فعلاً فشار متمرکز مشخصی دیده نمی‌شود.";
    if (status.level === "warning") operationalMessage = dominantIssue ? `الان بیشترین فشار روی «${dominantIssue.name}» دیده می‌شود. اول تماس‌های مشابه این دسته را مرور کن و بعد شهر یا مرکز پرتکرار را با بازه زمانی فعلی تطبیق بده.` : "یک الگوی قابل توجه در داده‌ها دیده می‌شود...";
    if (status.level === "critical") operationalMessage = dominantIssue && dominantCity ? `فشار اصلی روی «${dominantIssue.name}» در «${dominantCity.name}» متمرکز شده است. اول وضعیت همان شهر و مراکز پرتکرار را چک کن و سپس موضوع را با تیم ${serviceType === "FTTH" || serviceType === "XDSL" ? "NOC / فنی" : serviceType === "سیم‌کارتی" ? "شاتل موبایل" : serviceType === "مالی / فروش" ? "فروش / مالی" : "مرتبط"} تطبیق بده.` : "الگوی فعلی نیاز به بررسی فوری دارد...";
    return { status, dominantIssue, dominantCity, serviceBreakdown: Object.entries(serviceCounts).filter(([,v]) => v > 0), operationalMessage, total };
  }, [filteredFeedbacks]);

  const heatmapData = useMemo(() => {
    const cityFeedbackCount: Record<string, number> = {};
    filteredFeedbacks.forEach(f => {
      if (f.city && provinceCoordinates[f.city]) {
        cityFeedbackCount[f.city] = (cityFeedbackCount[f.city] || 0) + 1;
      }
    });
    const counts = Object.values(cityFeedbackCount);
    const maxCount = counts.length ? Math.max(...counts) : 0;
    return Object.entries(cityFeedbackCount).map(([city, count]) => {
      let color = "#10B981";
      const ratio = maxCount > 0 ? count / maxCount : 0;
      if (count === maxCount && maxCount > 0) color = "#EF4444";
      else if (ratio >= 0.5) color = "#F97316";
      else color = "#10B981";
      const radius = Math.min(10 + count, 24);
      return { city, count, coordinates: provinceCoordinates[city], color, radius };
    });
  }, [filteredFeedbacks]);

  const ipRangeBarData = useMemo(() => {
    const rangeCount: Record<string, number> = {};
    filteredFeedbacks.forEach(f => {
      const ip = (f as any).customer_ip;
      if (ip && typeof ip === 'string' && ip.split('.').length === 4) {
        const parts = ip.split('.');
        const range = `${parts[0]}.${parts[1]}.x.x`;
        rangeCount[range] = (rangeCount[range] || 0) + 1;
      }
    });
    return Object.entries(rangeCount)
      .map(([range, count]) => ({ range, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [filteredFeedbacks]);

  const ipRangeDetailedData = useMemo(() => {
    const norm = (v: any, fb = "") => { const s = String(v??"").trim(); return s && s!=="—" && s!=="null" && s!=="undefined" ? s : fb; };
    const classifyIssue = (issue: string): "مشکلات سرعت" | "مشکلات شبکه داخلی" | null => {
      const s = norm(issue,"").toLowerCase();
      if (/افت سرعت|سرعت پایین|کندی|adsl|vdsl|fiber|fibre|ftth|اسکای فایبر|فایبر/.test(s)) return "مشکلات سرعت";
      if (/شبکه داخلی|مشکل شبکه|قطع اینترنت|قطعی|اتصال|عدم اتصال|disconnect|lan|network/.test(s)) return "مشکلات شبکه داخلی";
      return null;
    };
    const isValidIP = (ip: string) => { const parts = ip.split("."); return parts.length===4 && parts.every(p=>/^\d+$/.test(p) && Number(p)>=0 && Number(p)<=255); };
    const rangeMap: Record<string,{range:string; speed:number; network:number; total:number}> = {};
    filteredFeedbacks.forEach(f => {
      const issue = classifyIssue(f.issue_type || "");
      const ip = norm((f as any).customer_ip, "");
      if (!ip || !isValidIP(ip)) return;
      const [a, b, c] = ip.split(".");
      const range = `${a}.${b}.${c}.x`;
      if (!rangeMap[range]) rangeMap[range] = { range, speed:0, network:0, total:0 };
      if (issue === "مشکلات سرعت") rangeMap[range].speed++;
      if (issue === "مشکلات شبکه داخلی") rangeMap[range].network++;
      rangeMap[range].total++;
    });
    const filtered = Object.values(rangeMap).sort((a,b)=>b.total-a.total).slice(0,8);
    if (filtered.length === 0) return [];
    return filtered;
  }, [filteredFeedbacks]);

  const issueData = useMemo(() => {
    if (!filteredFeedbacks.length) return [];
    const cnt: Record<string, number> = {};
    filteredFeedbacks.forEach(f => { if (f.issue_type) cnt[f.issue_type] = (cnt[f.issue_type] || 0) + 1; });
    const entries = Object.entries(cnt).sort((a,b)=>b[1]-a[1]);
    const top = entries.slice(0,8);
    const others = entries.slice(8).reduce((s,e)=>s+e[1],0);
    const res = top.map(([n,v])=> ({ name: n, value: v }));
    if (others) res.push({ name: "سایر", value: others });
    return res;
  }, [filteredFeedbacks]);

  const cityData = useMemo(() => {
    if (!filteredFeedbacks.length) return [];
    const cnt: Record<string, number> = {};
    filteredFeedbacks.forEach(f => { if (f.city) cnt[f.city] = (cnt[f.city] || 0) + 1; });
    return Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([n,v],i)=> ({ name: n, value: v, color: CITY_COLORS[i%CITY_COLORS.length] }));
  }, [filteredFeedbacks]);

  const centerData = useMemo(() => {
    if (!filteredFeedbacks.length) return [];
    const cnt: Record<string, number> = {};
    filteredFeedbacks.forEach(f => { if (f.center_name) cnt[f.center_name] = (cnt[f.center_name] || 0) + 1; });
    return Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([n,v],i)=> ({ name: n, value: v, color: CENTER_COLORS[i%CENTER_COLORS.length] }));
  }, [filteredFeedbacks]);

  const hourlyData = useMemo(() => {
    const hourly: Record<number, number> = {};
    for (let i=0;i<24;i++) hourly[i]=0;
    filteredFeedbacks.forEach(f => {
      const d = new Date(f.created_at);
      if (!isNaN(d.getTime())) hourly[d.getHours()]++;
    });
    return Object.entries(hourly).map(([h,c])=> ({ hour: `${String(h).padStart(2,"0")}:00`, count: c, index: Number(h) }));
  }, [filteredFeedbacks]);

  const peakHour = useMemo(() => {
    if (!hourlyData.length) return null;
    return hourlyData.reduce((max, curr) => (curr.count > max.count ? curr : max), hourlyData[0]);
  }, [hourlyData]);

  const phasePlaceholder = selectedPhases.length > 0 
    ? `${selectedPhases.length} فاز انتخاب شده` 
    : (activePhase?.title ? `پیش‌فرض: فاز فعال (${activePhase.title})` : "پیش‌فرض: تحلیل روی ۱۰ فاز آخر");
  
  const handleGenerateAnalysis = () => {
    if (hasInvalidDateRange) { toast.error("بازه تاریخ نامعتبر است"); return; }
    if (!filteredFeedbacks.length) { toast.error("برای تحلیل، ابتدا باید داده‌ای وجود داشته باشد"); return; }
    if (!showAIAnalysis) setShowAIAnalysis(true);
    else setAnalysisVersion(v=>v+1);
  };
  
  const resetFilters = () => {
    // ریست به آخرین فاز
    const latestPhaseId = latestPhases && latestPhases.length > 0 ? latestPhases[0]?.id : null;
    setSelectedPhases(latestPhaseId ? [latestPhaseId] : []);
    setSelectedCity("all");
    setSelectedIssueTypes([]);
    setSelectedIpRange("all");
    setSearchQuery("");
    setSearchText("");
    setShowAIAnalysis(false);
    setFilters({ phaseIds: latestPhaseId ? [latestPhaseId] : undefined, dateFrom: undefined, dateTo: undefined });
    setAvailablePhasesInDateRange([]);
    toast.success("فیلترها ریست شدند");
  };
  
  const toggleIssueType = (type: string) => setSelectedIssueTypes(prev => prev.includes(type) ? prev.filter(t=>t!==type) : [...prev, type]);
  
  const togglePhase = (phaseId: string) => {
    setSelectedPhases(prev =>
      prev.includes(phaseId)
        ? prev.filter(id => id !== phaseId)
        : [...prev, phaseId]
    );
    // به‌روزرسانی فیلترها
    setFilters(prev => ({ ...prev, phaseIds: selectedPhases }));
  };

  const toggleAllPhases = () => {
    if (selectedPhases.length === phasesToDisplay.length && phasesToDisplay.length > 0) {
      setSelectedPhases([]);
      setFilters(prev => ({ ...prev, phaseIds: undefined }));
    } else {
      const allPhaseIds = phasesToDisplay.map(p => p.id);
      setSelectedPhases(allPhaseIds);
      setFilters(prev => ({ ...prev, phaseIds: allPhaseIds }));
    }
  };

  const HourTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl shadow-lg px-3 py-2 text-xs"><p className="font-bold text-slate-700 mb-1">{label}</p><p className="text-[#FF7A00] font-semibold">{payload[0].value} فیدبک</p></div>;
  };
  
  const BarTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl shadow-lg px-3 py-2 text-xs"><p className="font-bold text-slate-700 mb-1">{label}</p><p className="font-semibold" style={{ color: payload[0]?.fill }}>{payload[0].value} مورد</p></div>;
  };
  
  const EmptyState = ({ message = "هیچ داده‌ای برای نمایش وجود ندارد" }) => (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center"><Inbox className="w-10 h-10 mx-auto text-slate-400 mb-3" /><p className="text-sm font-medium text-slate-600">{message}</p><p className="text-xs text-slate-400 mt-1">سعی کنید فیلترهای دیگری انتخاب کنید</p></div>
  );

  if (splashVisible) return <SplashScreen onFinish={()=>setSplashVisible(false)} />;

  const ipRangeColors = ["#EF4444", "#F97316", "#F59E0B", "#10B981", "#3B82F6", "#8B5CF6", "#EC4899", "#06B6D4"];

  return (
    <>
      <BackgroundWithRockets />
      <div className="relative z-10 container mx-auto px-4 py-6 space-y-8">
        {/* Header */}
        <motion.div initial={{ opacity:0, y:-20 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.5 }}>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00] p-5 md:p-6 text-white shadow-2xl">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.18),transparent_65%)]" />
            <div className="relative flex flex-wrap justify-between items-center gap-4">
              <div className="flex items-center gap-3"><div className="bg-white/20 p-3 rounded-2xl backdrop-blur"><BarChart3 className="w-6 h-6" /></div><div><h1 className="text-xl md:text-2xl font-extrabold">تحلیل و نمودار</h1><p className="text-white/80 text-sm mt-1">داشبورد مدیریتی سرشیفت</p></div></div>
              {selectedPhases.length > 0 && (
                <div className="rounded-2xl border border-white/20 bg-white/15 px-4 py-3 backdrop-blur-md shadow-lg">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-400/20 border border-emerald-300/30">
                      <Activity className="w-5 h-5 text-emerald-100" />
                    </div>
                    <div>
                      <p className="text-[11px] text-white/75 mb-1">فازهای انتخاب شده</p>
                      <p className="text-sm md:text-base font-extrabold">{selectedPhases.length} فاز</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Filters Card */}
        <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.5, delay:0.1 }}>
          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl rounded-3xl overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#0057B8] to-[#FF7A00]" />
            <CardHeader className="pb-2 pt-5"><CardTitle className="text-sm font-bold text-slate-800 flex items-center gap-2"><Filter className="w-4 h-4 text-[#0057B8]" /> ⚙️ فیلترها</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* بخش انتخاب فاز - جدید */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5" /> 📌 فازها (چندگانه)</Label>
                  <Popover open={isPhasePopoverOpen} onOpenChange={setIsPhasePopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-between rounded-xl border-slate-200 bg-white h-10">
                        <span>
                          {selectedPhases.length > 0 
                            ? `${selectedPhases.length} فاز انتخاب شده` 
                            : (filters.dateFrom && filters.dateTo && !hasInvalidDateRange && availablePhasesInDateRange.length > 0
                                ? `${availablePhasesInDateRange.length} فاز موجود در بازه`
                                : "انتخاب فاز...")}
                        </span>
                        <ChevronDown className="mr-2 h-4 w-4 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[400px] p-3 max-h-80 overflow-y-auto" align="start">
                      <div className="space-y-2">
                        <div className="flex justify-between items-center border-b pb-2">
                          <span className="text-sm font-medium">
                            {filters.dateFrom && filters.dateTo && !hasInvalidDateRange && availablePhasesInDateRange.length > 0
                              ? `فازهای موجود در بازه (${availablePhasesInDateRange.length})`
                              : `انتخاب فاز (${phasesToDisplay.length})`}
                          </span>
                          {phasesToDisplay.length > 0 && (
                            <Button size="sm" variant="ghost" className="text-xs" onClick={toggleAllPhases}>
                              {selectedPhases.length === phasesToDisplay.length ? "لغو همه" : "انتخاب همه"}
                            </Button>
                          )}
                        </div>
                        {phasesToDisplay.length === 0 && (
                          <div className="text-center py-4 text-slate-500">
                            {filters.dateFrom && filters.dateTo && !hasInvalidDateRange 
                              ? "فازی در بازه زمانی انتخاب شده وجود ندارد"
                              : "هیچ فازی موجود نیست"}
                          </div>
                        )}
                        {phasesToDisplay.map((phase) => (
                          <label key={phase.id} className="flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg cursor-pointer">
                            <Checkbox
                              checked={selectedPhases.includes(phase.id)}
                              onCheckedChange={() => {
                                const newSelected = selectedPhases.includes(phase.id)
                                  ? selectedPhases.filter(id => id !== phase.id)
                                  : [...selectedPhases, phase.id];
                                setSelectedPhases(newSelected);
                                setFilters(prev => ({ ...prev, phaseIds: newSelected.length > 0 ? newSelected : undefined }));
                              }}
                            />
                            <div className="flex-1">
                              <span className="text-sm text-slate-700">{phase.title}</span>
                              <span className="text-xs text-slate-400 mr-2">
                                {phase.status === "OPEN" ? "🟢" : "⚫"}
                              </span>
                              <span className="text-xs text-slate-400 mr-2">
                                {new Date(phase.created_at).toLocaleDateString("fa-IR")}
                              </span>
                            </div>
                          </label>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                  {filters.dateFrom && filters.dateTo && !hasInvalidDateRange && availablePhasesInDateRange.length > 0 && (
                    <p className="text-xs text-green-600 mt-1">
                      ✅ {availablePhasesInDateRange.length} فاز در بازه زمانی یافت شد
                    </p>
                  )}
                </div>
                
                <div className="space-y-1.5"><Label className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> 📅 از تاریخ</Label><Input type="date" value={filters.dateFrom||""} onChange={e=>handleDateFromChange(e.target.value)} className="h-10 bg-white w-full rounded-xl" dir="ltr" /></div>
                <div className="space-y-1.5"><Label className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> 📅 تا تاریخ</Label><Input type="date" value={filters.dateTo||""} min={filters.dateFrom||undefined} onChange={e=>handleDateToChange(e.target.value)} className="h-10 bg-white w-full rounded-xl" dir="ltr" /></div>
              </div>
              {hasInvalidDateRange && <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"><AlertTriangle className="w-4 h-4" /> ⚠️ «از تاریخ» نمی‌تواند بزرگ‌تر از «تا تاریخ» باشد.</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5"><Label className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> 🏙️ شهر</Label><Select value={selectedCity} onValueChange={setSelectedCity}><SelectTrigger className="h-10 bg-white w-full rounded-xl"><SelectValue placeholder="همه شهرها" /></SelectTrigger><SelectContent className="max-h-64"><SelectItem value="all">🌍 همه شهرها</SelectItem>{IRAN_CITIES.map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-1.5"><Label className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> 🧩 نوع مشکل (چندگانه)</Label><Popover><PopoverTrigger asChild><Button variant="outline" className="w-full justify-between rounded-xl border-slate-200 bg-white h-10"><span>{selectedIssueTypes.length===0?"همه مشکلات":`${selectedIssueTypes.length} مورد انتخاب شده`}</span><ChevronDown className="mr-2 h-4 w-4 opacity-50" /></Button></PopoverTrigger><PopoverContent className="w-[320px] p-3"><div className="relative mb-3"><Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" /><Input placeholder="جستجوی مشکل..." value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} className="pr-9" /></div><div className="space-y-2 max-h-48 overflow-y-auto">{filteredIssueTypes?.map(t=><div key={t} className="flex items-center gap-2"><Checkbox id={`issue-${t}`} checked={selectedIssueTypes.includes(t)} onCheckedChange={()=>toggleIssueType(t)} /><Label htmlFor={`issue-${t}`} className="text-sm cursor-pointer">{t}</Label></div>)}</div>{selectedIssueTypes.length>0 && <Button variant="ghost" size="sm" className="w-full mt-3 text-xs" onClick={()=>setSelectedIssueTypes([])}>پاک کردن همه</Button>}</PopoverContent></Popover></div>
              </div>
              <div className="space-y-2"><Label className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><Globe className="w-3.5 h-3.5" /> 🌐 فیلتر رنج IP</Label>
                <div className="flex flex-wrap gap-2">
                  {IP_RANGE_OPTIONS.map(opt => (
                    <FilterChip
                      key={opt.value}
                      active={selectedIpRange === opt.value}
                      {...opt}
                      onClick={() => setSelectedIpRange(opt.value as IpRangeType)}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-2"><Label className="text-xs font-semibold text-slate-500 flex items-center gap-1.5"><Search className="w-3.5 h-3.5" /> 🔍 جستجو در توضیحات فیدبک‌ها</Label><Input placeholder="متن مورد نظر را وارد کنید..." value={searchText} onChange={e=>setSearchText(e.target.value)} className="h-10 bg-white w-full rounded-xl" /></div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100"><div className="flex items-center gap-2 text-xs text-slate-500"><Eye className="w-3.5 h-3.5" /> 👁️ <span>{filteredFeedbacks.length} فیدبک فیلتر شده</span></div><Button variant="outline" size="sm" onClick={resetFilters} className="rounded-xl text-xs"><RefreshCw className="w-3.5 h-3.5 ml-1" /> 🔄 ریست فیلترها</Button></div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Status Card و بقیه بخش‌ها به همین شکل باقی می‌مانند */}
        <motion.div initial={{ opacity:0, scale:0.95 }} animate={{ opacity:1, scale:1 }} transition={{ duration:0.4, delay:0.2 }}>
          <Card className={`border-0 shadow-xl rounded-3xl overflow-hidden transition-all duration-300 ${dashboardStats.status.bg}`}>
            <div className={`h-1.5 w-full ${dashboardStats.status.accent}`} />
            <CardContent className="p-6">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className={`rounded-3xl border p-5 ${dashboardStats.status.panelBg} ${dashboardStats.status.panelBorder}`}>
                  <div className="flex items-start gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/70 shadow-sm text-3xl">{dashboardStats.status.icon}</div><div className="flex-1"><h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">وضعیت کلی سرویس <span className="text-sm font-normal bg-white/50 px-2 py-0.5 rounded-full">{dashboardStats.status.label}</span></h2><p className={`mt-3 text-sm leading-relaxed whitespace-normal break-words ${dashboardStats.status.textColor}`}>{dashboardStats.operationalMessage}</p></div></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-2xl bg-white/80 border border-white/70 p-4 text-center"><p className="text-xs text-slate-500 mb-1">📊 کل فیدبک‌ها</p><p className="text-3xl font-extrabold text-slate-800">{dashboardStats.total}</p></div>
                  <div className="rounded-2xl bg-white/80 border border-white/70 p-4 text-center"><p className="text-xs text-slate-500 mb-2">🏆 مشکل غالب</p><p className="text-sm font-bold text-slate-800 leading-6 line-clamp-2">{dashboardStats.dominantIssue?.name || "—"}</p>{dashboardStats.dominantIssue && <p className="text-xs text-slate-500 mt-2">{dashboardStats.dominantIssue.count} مورد · {dashboardStats.dominantIssue.percent}%</p>}</div>
                  <div className="rounded-2xl bg-white/80 border border-white/70 p-4 text-center"><p className="text-xs text-slate-500 mb-2">📍 شهر غالب</p><p className="text-sm font-bold text-slate-800">{dashboardStats.dominantCity?.name || "—"}</p>{dashboardStats.dominantCity && <p className="text-xs text-slate-500 mt-2">{dashboardStats.dominantCity.count} مورد · {dashboardStats.dominantCity.percent}%</p>}</div>
                </div>
              </div>
              <div className="mt-6 rounded-3xl bg-white/75 border border-white/70 p-5"><div className="flex items-center gap-2 mb-4"><Building2 className="w-5 h-5 text-[#0057B8]" /><p className="text-sm font-bold text-slate-800">📊 توزیع بر اساس سرویس</p></div><div className="space-y-4">{dashboardStats.serviceBreakdown.length===0?<EmptyState />:dashboardStats.serviceBreakdown.map(([name,count])=>{ const percent=Math.round((count/dashboardStats.total)*100); const si=SERVICE_ICONS[name]||{icon:<Wifi className="w-4 h-4"/>,color:"text-gray-500",label:name}; let barColor="bg-blue-500"; if(name==="سیم‌کارتی") barColor="bg-emerald-500"; if(name==="مالی / فروش") barColor="bg-purple-500"; if(name==="XDSL") barColor="bg-cyan-500"; if(name==="PTMP") barColor="bg-teal-500"; if(name==="ShatelTalk") barColor="bg-pink-500"; if(name==="POTS") barColor="bg-amber-500"; return (<div key={name}><div className="flex items-center justify-between text-sm"><div className="flex items-center gap-2"><span className={si.color}>{si.icon}</span><span className="font-semibold text-slate-700">{si.label}</span></div><span className="text-slate-500">{count} مورد · {percent}%</span></div><div className="h-2.5 bg-slate-100 rounded-full overflow-hidden mt-1"><div className={`h-full ${barColor} rounded-full transition-all duration-500`} style={{width:`${percent}%`}} /></div></div>); })}</div></div>
            </CardContent>
          </Card>
        </motion.div>

        {/* نقشه و نمودار رنج IP */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.5, delay:0.25 }} className="h-full">
            <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl rounded-3xl overflow-hidden h-full flex flex-col">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Globe className="w-5 h-5 text-[#0057B8]" /> 🗺️ نقشه حرارتی مشکلات بر اساس استان</CardTitle></CardHeader>
              <CardContent className="flex-1 p-0 pb-4">
                {heatmapData.length === 0 ? (
                  <EmptyState message="داده‌ای برای نمایش روی نقشه وجود ندارد" />
                ) : (
                  <div className="w-full h-[480px] bg-gradient-to-br from-sky-100 to-blue-200 rounded-xl overflow-hidden shadow-inner">
                    <ComposableMap
                      projection="geoMercator"
                      projectionConfig={{ scale: 1500, center: [54.0, 33.0] }}
                      width={800}
                      height={600}
                    >
                      <defs>
                        <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">
                          <feDropShadow dx="2" dy="2" stdDeviation="3" floodOpacity="0.3" floodColor="#1e3a8a" />
                        </filter>
                      </defs>
                      <Geographies geography="https://raw.githubusercontent.com/mohsentaleb/iran-administrative-boundaries/master/iran.geojson">
                        {({ geographies }) => geographies.map(geo => (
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
                        ))}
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
                          <text y={-radius-4} textAnchor="middle" fill="#1E293B" fontSize="11" fontWeight="bold" className="drop-shadow-sm">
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
          </motion.div>

          <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.5, delay:0.25 }}>
            <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl rounded-3xl overflow-hidden h-full flex flex-col">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Globe className="w-5 h-5 text-[#0057B8]" /> 🌐 رنج‌های IP با بیشترین فیدبک</CardTitle></CardHeader>
              <CardContent className="flex-1">
                {ipRangeBarData.length === 0 ? (
                  <EmptyState message="داده‌ای برای رنج IP وجود ندارد" />
                ) : (
                  <ResponsiveContainer width="100%" height={Math.max(350, ipRangeBarData.length * 45)}>
                    <BarChart data={ipRangeBarData} layout="vertical" margin={{ right: 30, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" fontSize={11} />
                      <YAxis type="category" dataKey="range" width={100} fontSize={11} />
                      <Tooltip formatter={(value) => [`${value} فیدبک`, "تعداد"]} />
                      <Bar dataKey="count" radius={[0, 6, 6, 0]} name="تعداد فیدبک">
                        {ipRangeBarData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={ipRangeColors[index % ipRangeColors.length]} />
                        ))}
                        <LabelList dataKey="count" position="right" fontSize={11} fontWeight={600} fill="#475569" />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* سایر نمودارها */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div initial={{ opacity:0, x:-20 }} animate={{ opacity:1, x:0 }} transition={{ duration:0.5, delay:0.3 }}><Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl rounded-3xl h-full"><CardHeader><CardTitle className="text-base flex items-center gap-2"><PieChartIcon className="w-5 h-5 text-[#0057B8]" /> 📊 سهم نوع مشکلات</CardTitle></CardHeader><CardContent>{isLoadingFeedbacks?<Skeleton className="h-64 w-full"/>:issueData.length===0?<EmptyState/>:<ResponsiveContainer width="100%" height={280}><PieChart><Pie data={issueData} cx="50%" cy="50%" outerRadius={90} dataKey="value" label={renderCustomLabel}>{issueData.map((_,i)=><Cell key={i} fill={PIE_COLORS[i%PIE_COLORS.length]}/>)}</Pie><Tooltip formatter={(v)=>`${v} مورد`} /><Legend layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{fontSize:"11px",direction:"rtl"}} /></PieChart></ResponsiveContainer>}</CardContent></Card></motion.div>
          <motion.div initial={{ opacity:0, x:20 }} animate={{ opacity:1, x:0 }} transition={{ duration:0.5, delay:0.4 }}><Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl rounded-3xl h-full"><CardHeader><CardTitle className="text-base flex items-center gap-2"><MapPin className="w-5 h-5 text-[#0057B8]" /> 🏙️ تعداد گزارش بر اساس شهر</CardTitle></CardHeader><CardContent>{isLoadingFeedbacks?<Skeleton className="h-64 w-full"/>:cityData.length===0?<EmptyState/>:<ResponsiveContainer width="100%" height={Math.max(300,cityData.length*38)}><BarChart data={cityData} layout="vertical"><CartesianGrid horizontal={false}/><XAxis type="number"/><YAxis type="category" dataKey="name" width={85}/><Tooltip content={<BarTooltip/>}/><Bar dataKey="value" radius={[0,6,6,0]}>{cityData.map((e,i)=><Cell key={i} fill={e.color}/>)}<LabelList dataKey="value" position="right" fontSize={11} fontWeight={600}/></Bar></BarChart></ResponsiveContainer>}</CardContent></Card></motion.div>
          <motion.div initial={{ opacity:0, x:-20 }} animate={{ opacity:1, x:0 }} transition={{ duration:0.5, delay:0.5 }}><Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl rounded-3xl h-full"><CardHeader><CardTitle className="text-base flex items-center gap-2"><Building2 className="w-5 h-5 text-[#0057B8]" /> 🏢 تعداد گزارش بر اساس مرکز</CardTitle></CardHeader><CardContent>{isLoadingFeedbacks?<Skeleton className="h-64 w-full"/>:centerData.length===0?<EmptyState/>:<ResponsiveContainer width="100%" height={Math.max(300,centerData.length*42)}><BarChart data={centerData} layout="vertical"><CartesianGrid horizontal={false}/><XAxis type="number"/><YAxis type="category" dataKey="name" width={105}/><Tooltip content={<BarTooltip/>}/><Bar dataKey="value" radius={[0,8,8,0]}>{centerData.map((e,i)=><Cell key={i} fill={e.color}/>)}<LabelList dataKey="value" position="right" fontSize={12} fontWeight={700}/></Bar></BarChart></ResponsiveContainer>}</CardContent></Card></motion.div>
          
          <motion.div initial={{ opacity:0, x:20 }} animate={{ opacity:1, x:0 }} transition={{ duration:0.5, delay:0.6 }}>
            <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl rounded-3xl h-full flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <CardTitle className="text-base flex items-center gap-2"><Clock className="w-5 h-5 text-[#0057B8]" /> ⏰ ساعات اوج ثبت فیدبک</CardTitle>
                  {peakHour && peakHour.count>0 && <div className="flex items-center gap-1.5 rounded-xl bg-orange-50 border border-orange-200 px-3 py-1"><Zap className="w-3.5 h-3.5 text-orange-500" /><span className="text-xs font-bold">اوج: {peakHour.hour}</span><span className="text-xs">({peakHour.count})</span></div>}
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                {isLoadingFeedbacks ? <Skeleton className="h-64 w-full"/> : !filteredFeedbacks.length ? <EmptyState/> : (
                  <div className="w-full h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={hourlyData} margin={{ top: 8, right: 8, left: -10, bottom: 4 }} barCategoryGap="15%">
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="hour" fontSize={10} interval={2} tick={{ fill: "#94a3b8" }} />
                        <YAxis fontSize={11} tick={{ fill: "#94a3b8" }} />
                        <Tooltip content={<HourTooltip />} cursor={{ fill: "rgba(0,87,184,0.06)" }} />
                        <Bar dataKey="count" name="تعداد" shape={<HourBar />} maxBarSize={22} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* نمودار فشار مشکلات */}
        <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.5, delay:0.7 }}>
          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl rounded-3xl">
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Globe className="w-5 h-5 text-[#0057B8]" /> 🌍 فشار مشکلات از سمت رنج IP (سه اکتته)</CardTitle></CardHeader>
            <CardContent>
              {isLoadingFeedbacks ? <Skeleton className="h-64 w-full"/> : ipRangeDetailedData.length === 0 ? (
                <EmptyState message="داده کافی برای تحلیل رنج IP سه اکتته وجود ندارد (حداقل ۳ رنج معتبر)" />
              ) : ipRangeDetailedData.length < 3 ? (
                <EmptyState message="داده کافی نیست، فقط یک یا دو رنج یافت شد" />
              ) : (
                <ResponsiveContainer width="100%" height={Math.max(320, ipRangeDetailedData.length * 42)}>
                  <BarChart data={ipRangeDetailedData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" fontSize={11} />
                    <YAxis type="category" dataKey="range" width={120} fontSize={11} />
                    <Tooltip formatter={(value, name) => {
                      if (name === "speed") return [`${value} مورد`, "افت سرعت"];
                      if (name === "network") return [`${value} مورد`, "شبکه داخلی"];
                      return [`${value} مورد`, "کل"];
                    }} />
                    <Legend formatter={(value) => value === "speed" ? "افت سرعت" : value === "network" ? "شبکه داخلی" : value} />
                    <Bar dataKey="speed" stackId="a" fill={IP_COLORS["مشکلات سرعت"]} radius={[0, 0, 0, 0]} />
                    <Bar dataKey="network" stackId="a" fill={IP_COLORS["مشکلات شبکه داخلی"]} radius={[0, 4, 4, 0]}>
                      <LabelList dataKey="total" position="right" fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* AI Analysis */}
        <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.5, delay:0.8 }}>
          <Card className="bg-gradient-to-r from-[#0057B8]/5 to-[#FF7A00]/5 backdrop-blur-sm border border-[#0057B8]/20 shadow-xl rounded-3xl overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00]" />
            <CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><CardTitle className="text-lg flex items-center gap-2"><Sparkles className="w-5 h-5 text-[#FF7A00]" /> 🤖 تحلیل هوشمند داده‌ها<Badge className="bg-[#0057B8] text-white">AI Analysis</Badge></CardTitle><div className="flex gap-2">{!showAIAnalysis?<Button onClick={handleGenerateAnalysis} className="bg-[#0057B8] hover:bg-[#0057B8]/90 text-white rounded-xl" size="sm"><Sparkles className="w-4 h-4 ml-1" /> تولید تحلیل</Button>:<><Button onClick={handleGenerateAnalysis} variant="outline" size="sm" className="rounded-xl"><RefreshCw className="w-4 h-4 ml-1" /> تحلیل مجدد</Button><Button onClick={()=>setShowAIAnalysis(false)} variant="ghost" size="sm" className="rounded-xl">بستن</Button></>}</div></div></CardHeader>
            <CardContent>{!showAIAnalysis?<div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-6 text-center"><Eye className="w-8 h-8 mx-auto mb-3 text-slate-400" /><p className="text-sm font-medium text-slate-700">هنوز تحلیلی تولید نشده است</p><p className="text-xs text-slate-500 mt-1">برای دریافت تحلیل، روی دکمه «تولید تحلیل» بزنید</p></div>:<AIAnalysis key={analysisVersion} feedbacks={filteredFeedbacks} />}</CardContent>
          </Card>
        </motion.div>
      </div>
    </>
  );
}