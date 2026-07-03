import { useState, useMemo, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
  AreaChart,
  Area,
  LabelList,
} from "recharts";
import {
  Upload,
  FileSpreadsheet,
  Database,
  MapPin,
  Download,
  RefreshCw,
  PieChart as PieChartIcon,
  Table as TableIcon,
  Clock,
  Filter,
  X,
  Search,
  Send,
  Phone,
  Volume2,
  VolumeX,
  Shield,
  Check,
  Network,
  BarChart3,
  Building,
} from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import ExcelAIAnalysis from "@/components/ExcelAIAnalysis";

// ============ پس‌زمینه فضایی (بدون تغییر) ============
const BackgroundWithRockets = () => (
  <div style={{ 
    position: 'fixed', 
    top: 0, 
    left: 0, 
    right: 0, 
    bottom: 0, 
    zIndex: 0, 
    background: 'linear-gradient(135deg, #FFFFFF 0%, #80B5E0 30%, #0057B8 60%, #FF7A00 85%, #FFB347 100%)',
    overflow: 'hidden' 
  }}>
    {[...Array(40)].map((_, i) => (
      <div key={i} style={{
        position: 'absolute',
        width: Math.random() * 2 + 1 + 'px',
        height: Math.random() * 2 + 1 + 'px',
        backgroundColor: `rgba(255, 255, 255, ${0.3 + Math.random() * 0.5})`,
        borderRadius: '50%',
        left: Math.random() * 100 + '%',
        top: Math.random() * 100 + '%',
        animation: `twinkle ${2 + Math.random() * 3}s ease-in-out infinite`,
      }} />
    ))}
    <div style={{ position: 'absolute', fontSize: '24px', left: '5%', top: '15%', animation: 'flyRight 8s linear infinite', opacity: 0.4 }}>🚀</div>
    <div style={{ position: 'absolute', fontSize: '20px', left: '88%', top: '55%', animation: 'flyLeft 10s linear infinite', opacity: 0.4 }}>🛸</div>
    <div style={{ position: 'absolute', fontSize: '22px', left: '15%', top: '75%', animation: 'flyUp 9s linear infinite', opacity: 0.4 }}>📡</div>
    <div style={{ position: 'absolute', fontSize: '18px', left: '75%', top: '25%', animation: 'flyDown 11s linear infinite', opacity: 0.4 }}>🚀</div>
    <div style={{ position: 'absolute', fontSize: '26px', left: '45%', top: '85%', animation: 'flyRight 12s linear infinite', opacity: 0.4 }}>🌐</div>
    <style>{`
      @keyframes flyRight { 0% { transform: translateX(0); opacity: 0.4; } 100% { transform: translateX(200px); opacity: 0; } }
      @keyframes flyLeft { 0% { transform: translateX(0); opacity: 0.4; } 100% { transform: translateX(-200px); opacity: 0; } }
      @keyframes flyUp { 0% { transform: translateY(0); opacity: 0.4; } 100% { transform: translateY(-160px); opacity: 0; } }
      @keyframes flyDown { 0% { transform: translateY(0); opacity: 0.4; } 100% { transform: translateY(160px); opacity: 0; } }
      @keyframes twinkle { 0%, 100% { opacity: 0.1; } 50% { opacity: 0.5; } }
    `}</style>
  </div>
);

// ============ انواع داده ============
type ServiceType = "ptp" | "skyFiber" | "fiber" | "adsl" | "pots" | "eth" | "مجتمع" | "unknown";

interface ContactData {
  شهر: string;
  مرکز: string;
  شناسهکاربری: string;
  زمانتماس: string;
  عنوانتماس: string;
  عنواننتیجه: string;
  تاریختماس: string;
  شرحتماس: string;
  ip: string;
  ipCategory: "cgnat" | "no_ip" | "normal";
  serviceType?: ServiceType;
  serviceSource?: string;
}

// ============ توابع کمکی ============
const toPersianDate = (date: Date | string | null | undefined): string => {
  if (!date) return "—";
  try {
    const d = typeof date === "string" ? new Date(date) : date;
    if (isNaN(d.getTime())) return "نامعتبر";
    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit",
    }).format(d);
  } catch { return "—"; }
};

const toPersianDateTimeForEmail = (date: Date) => {
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  }).format(date);
};

const useCurrentTime = () => {
  const [time, setTime] = useState("");
  useEffect(() => {
    const updateTime = () => {
      setTime(new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date()));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);
  return time;
};

const getIPCategory = (ip: string): "cgnat" | "no_ip" | "normal" => {
  if (!ip || ip === "—") return "no_ip";
  if (ip.startsWith("100.")) return "cgnat";
  return "normal";
};

const extractIPFromText = (text: string): string => {
  if (!text) return "—";
  const ipPattern = /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g;
  const matches = text.match(ipPattern);
  return matches && matches.length > 0 ? matches[0] : "—";
};

const extractHour = (timeString: string): number => {
  if (!timeString) return -1;
  const match = timeString.match(/(\d{1,2}):/);
  if (match) {
    let hour = parseInt(match[1]);
    if (hour >= 0 && hour <= 23) return hour;
    if (hour > 23) return hour % 24;
    return hour;
  }
  return -1;
};

const formatTime = (timeString: string): string => {
  if (!timeString) return "—";
  const match = timeString.match(/(\d{1,2}):(\d{2})/);
  if (match) {
    let hour = parseInt(match[1]);
    if (hour > 23) hour = hour % 24;
    return `${hour.toString().padStart(2, "0")}:${match[2]}`;
  }
  return timeString.substring(0, 5) || "—";
};

const detectServiceType = (item: any): { type: ServiceType; source: string; confidence: number } => {
  const center = (item.مرکز || item["مرکز ارائه سرویس"] || item.center_name || "").toString().trim();
  const centerLower = center.toLowerCase();
  if (centerLower.includes("pots")) return { type: "pots", source: "pots", confidence: 0.95 };
  if (centerLower.includes("ftth") || centerLower.includes("فرشچی")) return { type: "fiber", source: "ftth", confidence: 0.95 };
  if (centerLower.includes("eth")) return { type: "eth", source: "eth", confidence: 0.95 };
  if (centerLower.startsWith("مجتمع")) return { type: "مجتمع", source: "مجتمع", confidence: 0.9 };
  if (centerLower.includes("skyfiber")) return { type: "skyFiber", source: "skyfiber", confidence: 0.95 };
  if (centerLower.includes("ptp") || centerLower.includes("ptmp") || centerLower.includes("wireless") || 
      centerLower.includes("وایرلس") || centerLower.includes("رادیو") || centerLower.includes("پاپ سایت") || 
      centerLower.includes("سایت") || centerLower.includes("وایفای")) {
    return { type: "ptp", source: "ptp", confidence: 0.9 };
  }
  return { type: "adsl", source: "default", confidence: 0.7 };
};

const SERVICE_LABELS: Record<ServiceType, string> = {
  ptp: "PTP / Wireless 📡",
  skyFiber: "Sky Fiber 🛰️",
  fiber: "Fiber / FTTH 🔌",
  adsl: "ADSL / VDSL 📞",
  pots: "POTS ☎️",
  eth: "ETH 🔗",
  مجتمع: "مجتمع 🏢",
  unknown: "نامشخص ❓",
};

const SERVICE_COLORS: Record<ServiceType, string> = {
  ptp: "#8B5CF6",
  skyFiber: "#0EA5E9",
  fiber: "#10B981",
  adsl: "#F59E0B",
  pots: "#6B7280",
  eth: "#3B82F6",
  مجتمع: "#EC4899",
  unknown: "#94A3B8",
};

const ISSUE_CATEGORY_COLORS: Record<string, string> = {
  speed: "#F97316",
  disconnect: "#EF4444",
  internalNetwork: "#3B82F6",
  hardware: "#8B5CF6",
  configuration: "#14B8A6",
  general: "#64748B",
  unknown: "#CBD5E1",
};

const IP_COLORS = { cgnat: "#9CA3AF", no_ip: "#EF4444", normal: "#10B981" };
const PIE_COLORS = ["#3B82F6","#EF4444","#10B981","#F59E0B","#8B5CF6","#EC4899","#06B6D4","#F97316","#84CC16","#6366F1"];

const enrichContactData = (rows: ContactData[]): ContactData[] => {
  return rows.map((item) => {
    const service = detectServiceType(item);
    return { ...item, serviceType: service.type, serviceSource: service.source };
  });
};

const renderPiePercentLabel = (props: { payload?: { percent?: number } }) => {
  const pct = props.payload?.percent;
  if (pct == null || pct <= 0) return null;
  return `${pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(1)}%`;
};

const matchesDescriptionKeywords = (item: ContactData, keywords: string[]): boolean => {
  if (keywords.length === 0) return true;
  const haystack = `${item.شرحتماس} ${item.عنواننتیجه}`.toLowerCase();
  return keywords.some((kw) => haystack.includes(kw.toLowerCase()));
};

const parseCSV = (text: string): ContactData[] => {
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (lines.length === 0) return [];
  let delimiter = ",";
  if (lines[0].includes("\t")) delimiter = "\t";
  else if (lines[0].includes(";")) delimiter = ";";
  let headers = lines[0].split(delimiter).map(h => h.replace(/["']/g, "").trim());
  if (headers[0]?.charCodeAt(0) === 65279) headers[0] = headers[0].substring(1);
  const data: ContactData[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const row: string[] = [];
    let inQuote = false;
    let current = "";
    for (let j = 0; j < line.length; j++) {
      const char = line[j];
      if (char === '"') inQuote = !inQuote;
      else if (char === delimiter && !inQuote) { row.push(current.trim()); current = ""; }
      else current += char;
    }
    row.push(current.trim());
    const record: any = {};
    headers.forEach((header, idx) => { record[header] = row[idx]?.replace(/^[\"']|[\"']$/g, "") || ""; });
    const fullText = `${record["عنوان تماس"] || record["issue_type"] || ""} ${record["شرح تماس"] || record["description"] || ""} ${record["عنوان نتیجه"] || record["result_title"] || ""}`;
    const extractedIP = extractIPFromText(fullText);
    const ipCategory = getIPCategory(extractedIP);
    data.push({
      شهر: record["شهر مشترک"] || record["شهر"] || record["city"] || "نامشخص",
      مرکز: record["مرکز ارائه سرویس"] || record["مرکز"] || record["center"] || "نامشخص",
      شناسهکاربری: record["شناسه کاربری"] || record["customer_id"] || "",
      زمانتماس: record["زمان تماس"] || record["زمان"] || "",
      عنوانتماس: record["عنوان تماس"] || record["issue_type"] || "نامشخص",
      عنواننتیجه: record["عنوان نتیجه"] || record["result_title"] || "",
      تاریختماس: record["تاریخ تماس"] || record["created_at"] || "",
      شرحتماس: record["شرح تماس"] || record["description"] || "",
      ip: extractedIP,
      ipCategory,
      serviceType: "unknown",
    });
  }
  return enrichContactData(data);
};

// ============ توابع ارسال ایمیل (اصلاح شده) ============
const generateEmailBody = (
  target: "NOC" | "نرم‌افزار" | "شاتل موبایل" | "فروش",
  data: ContactData[],
  stats: any
): string => {
  const now = toPersianDateTimeForEmail(new Date());
  const separator = "=".repeat(70);
  const total = data.length;
  const topIssue = stats?.topIssues?.[0]?.[0] || "نامشخص";
  const topIssueCount = stats?.topIssues?.[0]?.[1] || 0;
  const topCity = stats?.cityData?.[0]?.name || "نامشخص";
  const topCityCount = stats?.cityData?.[0]?.value || 0;
  const topCenter = stats?.centerData?.[0]?.name || "نامشخص";
  const topService = stats?.aiAnalysis?.topService || "نامشخص";
  
  const header = "| ردیف | نوع مشکل | شهر | مرکز | IP |";
  const headerLine = "|------|----------|------|------|-----|";
  const tableRows = data.slice(0, 20).map((item, idx) => {
    const issue = (item.عنوانتماس || "-").substring(0, 30);
    const city = (item.شهر || "-").substring(0, 15);
    const center = (item.مرکز || "-").substring(0, 20);
    const ip = (item.ip || "-").substring(0, 20);
    return `| ${String(idx + 1).padEnd(4)} | ${issue.padEnd(30)} | ${city.padEnd(15)} | ${center.padEnd(20)} | ${ip.padEnd(20)} |`;
  }).join("\n");

  let specificMessage = "";
  switch (target) {
    case "NOC":
      specificMessage = `با توجه به افزایش غیرعادی تماس‌ها با موضوع "${topIssue}" (${topIssueCount} مورد)، لطفاً وضعیت شبکه در لایه‌های مرتبط بررسی شود.`;
      break;
    case "نرم‌افزار":
      specificMessage = `بیشترین مشکلات ثبت‌شده مربوط به سرویس "${topService}" است. لطفاً لاگ‌های نرم‌افزاری و خطاهای سمت کاربر بررسی گردد.`;
      break;
    case "شاتل موبایل":
      specificMessage = `مشکلات سیم‌کارتی و شاتل موبایل در شهرهای "${topCity}" و مرکز "${topCenter}" متمرکز شده. لطفاً وضعیت Core شبکه موبایل بررسی شود.`;
      break;
    case "فروش":
      specificMessage = `تعداد کل تماس‌ها: ${total}. بیشترین تماس‌ها مربوط به "${topIssue}" می‌باشد. لطفاً در صورت نیاز هماهنگی‌های لازم با مشتریان انجام شود.`;
      break;
  }

  const body = `
${separator}
📋 گزارش مشکلات - ${now}
${separator}

با سلام و احترام
همکاران محترم ${target}،

${specificMessage}

🔹 خلاصه آمار:
- کل تماس‌ها: ${total}
- مشکل اصلی: ${topIssue} (${topIssueCount} مورد)
- شهر اصلی: ${topCity} (${topCityCount} مورد)
- مرکز اصلی: ${topCenter}
- سرویس مشکل‌دار: ${topService}

🔹 جزئیات ۲۰ مورد آخر:

${separator}
${header}
${headerLine}
${tableRows || "| - | هیچ داده‌ای وجود ندارد | - | - | - |"}
${separator}

در صورت نیاز به اطلاعات بیشتر، فایل اکسل پیوست را مشاهده فرمایید.

پیشاپیش از توجه و همکاری شما سپاسگزارم.

با احترام
کارشناس مرکز تماس
  `;
  return body;
};

const openOutlookWithReport = (
  target: "NOC" | "نرم‌افزار" | "شاتل موبایل" | "فروش",
  data: ContactData[],
  stats: any
) => {
  if (!data.length) {
    toast.error("هیچ داده‌ای برای ارسال وجود ندارد");
    return;
  }
  const emails: Record<typeof target, string> = {
    NOC: "noc@example.com",
    "نرم‌افزار": "software@example.com",
    "شاتل موبایل": "mobil@example.com",
    "فروش": "sales@example.com",
  };
  const to = emails[target];
  const subject = encodeURIComponent(`گزارش مشکلات - ${target} - ${toPersianDateTimeForEmail(new Date())}`);
  const body = generateEmailBody(target, data, stats);
  window.location.href = `mailto:${to}?subject=${subject}&body=${encodeURIComponent(body)}`;
  toast.success(`در حال باز کردن ایمیل برای ${target}...`);
};

// ============ کامپوننت اصلی ============
export default function ExcelAnalytics() {
  const [ossData, setOssData] = useState<ContactData[]>([]);
  const [posData, setPosData] = useState<ContactData[]>([]);
  const [ossLoading, setOssLoading] = useState(false);
  const [posLoading, setPosLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<"oss" | "pos" | "combined">("combined");
  const [showFilters, setShowFilters] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const issueDropdownRef = useRef<HTMLDivElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedCenter, setSelectedCenter] = useState<string>("all");
  const [selectedService, setSelectedService] = useState<string>("all");
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [selectedIPFilter, setSelectedIPFilter] = useState<string>("all");
  const [hourFrom, setHourFrom] = useState("");
  const [hourTo, setHourTo] = useState("");
  const [hourError, setHourError] = useState("");
  const [showIssueDropdown, setShowIssueDropdown] = useState(false);
  const [issueSearchText, setIssueSearchText] = useState("");
  const [keywordFilters, setKeywordFilters] = useState<string[]>([]);
  const [keywordDraft, setKeywordDraft] = useState("");
  const currentTehranTime = useCurrentTime();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (issueDropdownRef.current && !issueDropdownRef.current.contains(event.target as Node)) setShowIssueDropdown(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCall = (number: string, name: string) => {
    window.location.href = `tel:${number}`;
    toast.info(`در حال برقراری تماس با ${name}...`);
  };

  useEffect(() => {
    audioRef.current = new Audio("/notification.mp3");
    return () => { if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; } };
  }, []);

  useEffect(() => {
    if ((ossData.length > 0 || posData.length > 0) && soundEnabled && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => null);
    }
  }, [ossData, posData, soundEnabled]);

  useEffect(() => {
    if (hourFrom !== "" && hourTo !== "") {
      const from = parseInt(hourFrom);
      const to = parseInt(hourTo);
      if (from > to) setHourError("ساعت شروع نمی‌تواند بعد از ساعت پایان باشد");
      else setHourError("");
    } else setHourError("");
  }, [hourFrom, hourTo]);

  const getSourceData = (): ContactData[] => {
    if (selectedFile === "oss") return ossData;
    if (selectedFile === "pos") return posData;
    return [...ossData, ...posData];
  };

  const applyFilters = (data: ContactData[]): ContactData[] => {
    let filtered = [...data];
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(item =>
        item.عنوانتماس.toLowerCase().includes(q) ||
        item.شهر.toLowerCase().includes(q) ||
        item.مرکز.toLowerCase().includes(q) ||
        item.ip.toLowerCase().includes(q) ||
        (SERVICE_LABELS[item.serviceType || "unknown"] || "").toLowerCase().includes(q)
      );
    }
    if (selectedCity !== "all") filtered = filtered.filter(item => item.شهر === selectedCity);
    if (selectedCenter !== "all") filtered = filtered.filter(item => item.مرکز === selectedCenter);
    if (selectedService !== "all") filtered = filtered.filter(item => item.serviceType === selectedService);
    if (selectedIssues.length > 0) filtered = filtered.filter(item => selectedIssues.includes(item.عنوانتماس));
    if (selectedIPFilter !== "all") filtered = filtered.filter(item => item.ipCategory === selectedIPFilter);
    if (keywordFilters.length > 0) filtered = filtered.filter(item => matchesDescriptionKeywords(item, keywordFilters));
    const fromHour = hourFrom !== "" ? parseInt(hourFrom) : null;
    const toHour = hourTo !== "" ? parseInt(hourTo) : null;
    if (fromHour !== null && toHour !== null && fromHour <= toHour) {
      filtered = filtered.filter(item => { const hour = extractHour(item.زمانتماس); return hour !== -1 && hour >= fromHour && hour <= toHour; });
    } else if (fromHour !== null) {
      filtered = filtered.filter(item => { const hour = extractHour(item.زمانتماس); return hour !== -1 && hour >= fromHour; });
    } else if (toHour !== null) {
      filtered = filtered.filter(item => { const hour = extractHour(item.زمانتماس); return hour !== -1 && hour <= toHour; });
    }
    return filtered;
  };

  const combinedFilteredData = useMemo(() => applyFilters([...ossData, ...posData]), [ossData, posData, searchTerm, selectedCity, selectedCenter, selectedService, selectedIssues, selectedIPFilter, keywordFilters, hourFrom, hourTo]);
  const ossFilteredData = useMemo(() => applyFilters(ossData), [ossData, searchTerm, selectedCity, selectedCenter, selectedService, selectedIssues, selectedIPFilter, keywordFilters, hourFrom, hourTo]);
  const posFilteredData = useMemo(() => applyFilters(posData), [posData, searchTerm, selectedCity, selectedCenter, selectedService, selectedIssues, selectedIPFilter, keywordFilters, hourFrom, hourTo]);

  const calculateStats = (data: ContactData[]) => {
    if (!data.length) return null;
    const issueCounts: Record<string, number> = {};
    const cityCounts: Record<string, number> = {};
    const centerCounts: Record<string, number> = {};
    const serviceCounts: Record<ServiceType, number> = { ptp: 0, skyFiber: 0, fiber: 0, adsl: 0, pots: 0, eth: 0, مجتمع: 0, unknown: 0 };
    const issueCategoryMap: Record<string, string> = { "افت سرعت": "speed", "قطعی": "disconnect", "شبکه داخلی": "internalNetwork", "تجهیزات": "hardware", "تنظیمات": "configuration" };
    const serviceStackData: Record<string, Record<string, number>> = {};
    const hourlyData: Record<string, number> = {};
    const ipStats = { cgnat: 0, no_ip: 0, normal: 0 };
    data.forEach(item => {
      const issue = item.عنوانتماس || "نامشخص";
      const service = item.serviceType || "unknown";
      const hour = extractHour(item.زمانتماس);
      issueCounts[issue] = (issueCounts[issue] || 0) + 1;
      cityCounts[item.شهر] = (cityCounts[item.شهر] || 0) + 1;
      centerCounts[item.مرکز] = (centerCounts[item.مرکز] || 0) + 1;
      serviceCounts[service]++;
      let category = "general";
      for (const [key, value] of Object.entries(issueCategoryMap)) if (issue.includes(key)) { category = value; break; }
      if (!serviceStackData[service]) serviceStackData[service] = {};
      serviceStackData[service][category] = (serviceStackData[service][category] || 0) + 1;
      if (hour !== -1) { const hourKey = hour.toString().padStart(2, "0"); hourlyData[hourKey] = (hourlyData[hourKey] || 0) + 1; }
      ipStats[item.ipCategory]++;
    });
    const issueEntries = Object.entries(issueCounts).sort((a,b)=>b[1]-a[1]).slice(0,10);
    const issuePieTotal = issueEntries.reduce((sum, [,c]) => sum + c, 0);
    const issueData = issueEntries.map(([name, value], idx) => ({ name: name.length > 25 ? name.slice(0,22)+"..." : name, fullName: name, value, percent: issuePieTotal > 0 ? Number(((value/issuePieTotal)*100).toFixed(1)) : 0, color: PIE_COLORS[idx % PIE_COLORS.length] }));
    const cityData = Object.entries(cityCounts).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([name, value], idx) => ({ name, value, color: `hsl(${idx*45},70%,50%)` }));
    const centerData = Object.entries(centerCounts).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([name, value], idx) => ({ name, value, color: `hsl(${idx*45+20},70%,55%)` }));
    const serviceData = Object.entries(serviceCounts).map(([key, value]) => ({ name: SERVICE_LABELS[key as ServiceType], value, color: SERVICE_COLORS[key as ServiceType], percent: ((value/data.length)*100).toFixed(1) })).sort((a,b)=>b.value-a.value);
    const hourlyChartData = Array.from({ length: 24 }, (_, i) => ({ hour: `${i.toString().padStart(2,"0")}:00`, count: hourlyData[i.toString().padStart(2,"0")] || 0 }));
    const serviceStackChartData = Object.entries(serviceStackData).map(([service, categories]) => ({ service: SERVICE_LABELS[service as ServiceType], speed: categories["speed"]||0, disconnect: categories["disconnect"]||0, internalNetwork: categories["internalNetwork"]||0, hardware: categories["hardware"]||0, configuration: categories["configuration"]||0, general: categories["general"]||0 })).filter(item => item.service !== "نامشخص ❓");
    const mostProblematicService = serviceData.filter(s => s.value > 0)[0] || null;
    const topCenter = centerData.length > 0 ? centerData[0] : null;
    const peakHour = hourlyChartData.reduce((max, curr) => curr.count > max.count ? curr : max, { hour: "00:00", count: 0 });
    const ipTotal = ipStats.cgnat + ipStats.no_ip + ipStats.normal;
    return {
      total: data.length, topIssues: Object.entries(issueCounts).sort((a,b)=>b[1]-a[1]).slice(0,5),
      issueData, cityData, centerData, serviceData, serviceStackChartData, hourlyData: hourlyChartData,
      ipStats,
      ipChartData: [
        { name: "CGNAT", value: ipStats.cgnat, color: IP_COLORS.cgnat, percent: ipTotal > 0 ? Number(((ipStats.cgnat/ipTotal)*100).toFixed(1)) : 0 },
        { name: "بدون IP", value: ipStats.no_ip, color: IP_COLORS.no_ip, percent: ipTotal > 0 ? Number(((ipStats.no_ip/ipTotal)*100).toFixed(1)) : 0 },
        { name: "IP عادی", value: ipStats.normal, color: IP_COLORS.normal, percent: ipTotal > 0 ? Number(((ipStats.normal/ipTotal)*100).toFixed(1)) : 0 },
      ],
      aiAnalysis: { topService: mostProblematicService?.name || "نامشخص", topServicePercent: mostProblematicService?.percent || "0", topServiceCount: mostProblematicService?.value || 0, topCenter: topCenter?.name || "نامشخص", topCenterCount: topCenter?.value || 0, topIssue: issueData.length > 0 ? issueData[0].fullName : "نامشخص", topIssueCount: issueData.length > 0 ? issueData[0].value : 0, peakHour: peakHour.hour, peakHourCount: peakHour.count, total: data.length },
    };
  };

  const combinedStats = calculateStats(combinedFilteredData);
  const ossStats = calculateStats(ossFilteredData);
  const posStats = calculateStats(posFilteredData);
  const currentData = selectedFile === "combined" ? combinedFilteredData : selectedFile === "oss" ? ossFilteredData : posFilteredData;
  const currentStats = selectedFile === "combined" ? combinedStats : selectedFile === "oss" ? ossStats : posStats;
  const hasAnyData = ossData.length > 0 || posData.length > 0;
  const hasFilteredData = currentData.length > 0;

  const filterOptions = useMemo(() => {
    const allData = getSourceData();
    return { cities: [...new Set(allData.map(item => item.شهر).filter(c => c !== "نامشخص"))], centers: [...new Set(allData.map(item => item.مرکز).filter(c => c !== "نامشخص"))], issues: [...new Set(allData.map(item => item.عنوانتماس).filter(i => i !== "نامشخص"))].sort() };
  }, [ossData, posData, selectedFile]);

  const filteredIssues = useMemo(() => issueSearchText ? filterOptions.issues.filter(issue => issue.toLowerCase().includes(issueSearchText.toLowerCase())) : filterOptions.issues, [filterOptions.issues, issueSearchText]);

  const handleFileUpload = (file: File | null, type: "oss" | "pos") => {
    if (!file) return;
    if (type === "oss") setOssLoading(true); else setPosLoading(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        if (!text?.trim()) { toast.error("فایل خالی است"); return; }
        const data = parseCSV(text);
        if (type === "oss") { setOssData(data); toast.success(`${data.length} رکورد از فایل اول بارگذاری شد`); }
        else { setPosData(data); toast.success(`${data.length} رکورد از فایل دوم بارگذاری شد`); }
      } catch { toast.error("خطا در خواندن فایل"); }
      finally { if (type === "oss") setOssLoading(false); else setPosLoading(false); }
    };
    reader.onerror = () => { toast.error("خطا در خواندن فایل"); if (type === "oss") setOssLoading(false); else setPosLoading(false); };
    reader.readAsText(file, "UTF-8");
  };

  const resetFilters = () => {
    setSearchTerm(""); setSelectedCity("all"); setSelectedCenter("all"); setSelectedService("all"); setSelectedIssues([]); setSelectedIPFilter("all"); setHourFrom(""); setHourTo(""); setHourError(""); setIssueSearchText(""); setKeywordFilters([]); setKeywordDraft("");
    toast.info("فیلترها ریست شدند");
  };

  const resetAll = () => { setOssData([]); setPosData([]); setSelectedFile("combined"); resetFilters(); toast.info("همه داده‌ها ریست شدند"); };

  const downloadReport = () => {
    if (!currentData.length) { toast.error("داده‌ای برای خروجی وجود ندارد"); return; }
    const rows = currentData.map(item => ({ زمان: toPersianDate(new Date(item.تاریختماس)), "نوع مشکل": item.عنوانتماس, "عنوان نتیجه": item.عنواننتیجه || "—", "شرح تماس": item.شرحتماس || "—", سرویس: SERVICE_LABELS[item.serviceType || "unknown"], شهر: item.شهر, مرکز: item.مرکز, "شناسه کاربری": item.شناسهکاربری, IP: item.ip, "نوع IP": item.ipCategory === "cgnat" ? "CGNAT" : item.ipCategory === "no_ip" ? "بدون IP" : "عادی" }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "تحلیل تماس");
    XLSX.writeFile(wb, `تحلیل_تماس_${new Date().toISOString().slice(0, 19)}.xlsx`);
    toast.success("خروجی گرفته شد");
  };

  const toggleIssue = (issue: string) => {
    setSelectedIssues(prev => prev.includes(issue) ? prev.filter(i => i !== issue) : [...prev, issue]);
  };

  const addKeywordFilter = () => {
    const keyword = keywordDraft.trim();
    if (!keyword) return;
    setKeywordFilters(prev => prev.some(k => k.toLowerCase() === keyword.toLowerCase()) ? (toast.info("این کلمه قبلاً اضافه شده"), prev) : [...prev, keyword]);
    setKeywordDraft("");
  };

  const removeKeywordFilter = (keyword: string) => setKeywordFilters(prev => prev.filter(k => k !== keyword));

  const hasActiveFilters = !!searchTerm || selectedCity !== "all" || selectedCenter !== "all" || selectedService !== "all" || selectedIssues.length > 0 || selectedIPFilter !== "all" || keywordFilters.length > 0 || !!hourFrom || !!hourTo;

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload?.length) {
      const data = payload[0].payload;
      const percent = data.percent ?? 0;
      return (<div className="bg-white rounded-xl shadow-lg p-3 border border-slate-200"><p className="font-bold text-slate-800 text-sm break-words">{data.fullName || data.name}</p><div className="mt-1 flex justify-between gap-3"><span className="text-sky-600 font-bold">{data.value} مورد</span><span className="text-slate-400 text-xs">{percent}%</span></div></div>);
    }
    return null;
  };

  // ============ توابع ارسال ایمیل (اتصال به دکمه‌ها) ============
  const handleSendToNOC = () => openOutlookWithReport("NOC", currentData, currentStats);
  const handleSendToSoftware = () => openOutlookWithReport("نرم‌افزار", currentData, currentStats);
  const handleSendToMobil = () => openOutlookWithReport("شاتل موبایل", currentData, currentStats);
  const handleSendToSales = () => openOutlookWithReport("فروش", currentData, currentStats);

  return (
    <>
      <BackgroundWithRockets />
      <div className="relative z-10 space-y-4 p-4 min-h-full" dir="rtl">
        {/* Header */}
        <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 p-5 text-white shadow-xl">
          <div className="flex justify-between items-center flex-wrap gap-3">
            <div className="flex items-center gap-3"><div className="bg-white/10 p-3 rounded-xl"><FileSpreadsheet className="w-6 h-6" /></div><div><h1 className="text-xl font-bold">📊 تحلیل فایل‌های تماس</h1><p className="text-white/60 text-sm">تحلیل هوشمند CSV با تفکیک سرویس</p></div></div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" className="bg-white/10 hover:bg-white/20 text-white h-8 w-8 rounded-full" onClick={() => setSoundEnabled(!soundEnabled)}>
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </Button>
              <Badge variant="outline" className="bg-white/10 text-white border-white/20 text-xs"><Clock className="w-3 h-3 ml-1" />{currentTehranTime}</Badge>
            </div>
          </div>
        </div>

        {/* آمار سریع */}
        {hasAnyData && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 p-3 shadow-sm"><p className="text-slate-400 text-[11px]">📞 کل تماس‌ها</p><p className="text-2xl font-bold text-slate-900">{currentData.length}</p></div>
            <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 p-3 shadow-sm"><p className="text-slate-400 text-[11px]">⚠️ مشکل اصلی</p><p className="text-sm font-bold text-slate-800 truncate">{currentStats?.topIssues?.[0]?.[0] || "—"}</p><p className="text-[10px] text-slate-500">{currentStats?.topIssues?.[0]?.[1] || 0} مورد</p></div>
            <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 p-3 shadow-sm"><p className="text-slate-400 text-[11px]">📍 شهر اصلی</p><p className="text-sm font-bold text-slate-800">{currentStats?.cityData?.[0]?.name || "—"}</p><p className="text-[10px] text-slate-500">{currentStats?.cityData?.[0]?.value || 0} مورد</p></div>
            <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 p-3 shadow-sm"><p className="text-slate-400 text-[11px]">🏢 مرکز اصلی</p><p className="text-sm font-bold text-slate-800 truncate">{currentStats?.centerData?.[0]?.name || "—"}</p></div>
            <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-red-200 p-3 shadow-sm"><p className="text-red-400 text-[11px]">🔴 سرویس مشکل‌دار</p><p className="text-sm font-bold text-slate-800 truncate">{currentStats?.aiAnalysis?.topService || "—"}</p><p className="text-[10px] text-slate-500">{currentStats?.aiAnalysis?.topServiceCount || 0} تماس ({currentStats?.aiAnalysis?.topServicePercent || 0}%)</p></div>
          </div>
        )}

        {/* دکمه‌های ارسال با توابع ایمیل جدید */}
        <div className="flex flex-wrap gap-2">
          <Button onClick={handleSendToNOC} size="sm" className="bg-slate-800 hover:bg-slate-700 text-white h-8 text-xs px-3 rounded-xl" disabled={!hasFilteredData}><Send className="w-3 h-3 ml-1" />NOC</Button>
          <Button onClick={handleSendToSoftware} size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs px-3 rounded-xl" disabled={!hasFilteredData}><Send className="w-3 h-3 ml-1" />نرم‌افزار</Button>
          <Button onClick={handleSendToMobil} size="sm" className="bg-rose-600 hover:bg-rose-700 text-white h-8 text-xs px-3 rounded-xl" disabled={!hasFilteredData}><Send className="w-3 h-3 ml-1" />شاتل موبایل</Button>
          <Button onClick={handleSendToSales} size="sm" className="bg-amber-500 hover:bg-amber-600 text-white h-8 text-xs px-3 rounded-xl" disabled={!hasFilteredData}><Send className="w-3 h-3 ml-1" />فروش</Button>
        </div>

        {/* تماس سریع */}
        <div className="rounded-xl bg-gradient-to-r from-slate-800 to-slate-900 p-4 shadow-lg border border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-[#FF7A00]/20 flex items-center justify-center"><Phone className="w-4 h-4 text-[#FF7A00]" /></div><div><h3 className="text-white font-bold text-sm">📞 تماس سریع</h3><p className="text-white/50 text-[10px]">پشتیبانی و واحدهای مختلف</p></div></div>
            <div className="h-8 w-px bg-white/20"></div>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "📱 نرم‌افزار", num: "444", name: "نرم‌افزار" },
                { label: "🌐 NOC-A", num: "623", name: "NOC A" },
                { label: "🌐 NOC-B", num: "625", name: "NOC B" },
                { label: "🌐 NOC-C", num: "624", name: "NOC C" },
                { label: "🌐 NOC-D", num: "627", name: "NOC D" },
                { label: "🛒 فروش", num: "8520", name: "تیم فروش" },
                { label: "📡 شاتل موبایل", num: "9219", name: "شاتل موبایل" },
              ].map(({ label, num, name }) => (
                <Button key={num} size="sm" className="bg-white/10 hover:bg-[#FF7A00] text-white border border-white/20 hover:border-[#FF7A00] rounded-lg px-3 h-8 text-xs font-medium transition-all duration-200 hover:scale-105" onClick={() => handleCall(num, name)}>{label}</Button>
              ))}
            </div>
          </div>
        </div>

        {/* آپلود فایل‌ها */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { type: "oss" as const, label: "فایل اول", color: "slate-800", loading: ossLoading, count: ossData.length },
            { type: "pos" as const, label: "فایل دوم", color: "amber-500", loading: posLoading, count: posData.length },
          ].map(({ type, label, color, loading, count }) => (
            <div key={type} className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className={`h-1 w-full bg-${color}`} />
              <div className="p-4">
                <div className="flex items-center gap-2 mb-3"><Database className={`w-4 h-4 text-${color}`} /><h3 className="font-bold text-slate-800">📂 {label}</h3></div>
                <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:border-slate-400 transition-colors">
                  <input type="file" id={`${type}-file`} accept=".csv,.txt" className="hidden" onChange={(e) => handleFileUpload(e.target.files?.[0] || null, type)} />
                  <label htmlFor={`${type}-file`} className="cursor-pointer block"><Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" /><p className="text-slate-600 text-sm">بارگذاری {label}</p><p className="text-[10px] text-slate-400">CSV / TXT (UTF-8)</p></label>
                </div>
                {loading && <div className="mt-2 text-center text-slate-600 text-[11px]">در حال خواندن...</div>}
                {count > 0 && <div className="mt-3 p-2 bg-emerald-50 rounded-lg text-center text-emerald-700 text-[11px]">✅ {count} رکورد</div>}
              </div>
            </div>
          ))}
        </div>

        {/* تحلیل AI */}
        {hasFilteredData && currentStats && (
          <ExcelAIAnalysis
            excelData={currentData}
            analysisStats={currentStats}
            sourceLabel={selectedFile === "combined" ? "ترکیبی" : selectedFile === "oss" ? "فایل اول" : "فایل دوم"}
            keywords={keywordFilters}
            dataKey={`${selectedFile}-${currentData.length}-${keywordFilters.join(",")}-${searchTerm}-${selectedCity}-${selectedCenter}`}
          />
        )}

        {/* بخش نمودارها */}
        {hasAnyData && (
          <>
            <div className="flex justify-between items-center flex-wrap gap-2 mb-2">
              <div className="flex gap-1 bg-white/80 border border-slate-200 rounded-xl p-1">
                <Button variant={selectedFile === "combined" ? "default" : "ghost"} size="sm" className="h-8 text-xs rounded-lg" onClick={() => setSelectedFile("combined")}>🔗 ترکیبی</Button>
                <Button variant={selectedFile === "oss" ? "default" : "ghost"} size="sm" className="h-8 text-xs rounded-lg" onClick={() => setSelectedFile("oss")}>📁 اول</Button>
                <Button variant={selectedFile === "pos" ? "default" : "ghost"} size="sm" className="h-8 text-xs rounded-lg" onClick={() => setSelectedFile("pos")}>📁 دوم</Button>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)} className="h-8 text-xs rounded-xl"><Filter className="w-3 h-3 ml-1" />{showFilters ? "🔽 بستن" : "🎯 فیلتر"}{hasActiveFilters && <Badge className="bg-red-500 text-white mr-1 text-[8px]">!</Badge>}</Button>
                <Button variant="outline" size="sm" onClick={downloadReport} className="h-8 text-xs rounded-xl border-green-300 text-green-700" disabled={!hasFilteredData}><Download className="w-3 h-3 ml-1" />📥 خروجی</Button>
                <Button variant="outline" size="sm" onClick={resetAll} className="h-8 text-xs rounded-xl border-red-300 text-red-700"><RefreshCw className="w-3 h-3 ml-1" />🔄 ریست</Button>
              </div>
            </div>

            {/* فیلترها */}
            {showFilters && (
              <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 p-4 mb-4 overflow-visible relative z-[100]">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div><label className="text-[10px] text-slate-500">🔍 جستجو</label><Input className="h-9 text-sm rounded-xl" placeholder="جستجو..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} /></div>
                  <div><label className="text-[10px] text-slate-500">📍 شهر</label><select className="w-full h-9 rounded-xl border border-slate-200 px-3 text-sm" value={selectedCity} onChange={e => setSelectedCity(e.target.value)}><option value="all">همه شهرها</option>{filterOptions.cities.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
                  <div><label className="text-[10px] text-slate-500">🏢 مرکز</label><select className="w-full h-9 rounded-xl border border-slate-200 px-3 text-sm" value={selectedCenter} onChange={e => setSelectedCenter(e.target.value)}><option value="all">همه مراکز</option>{filterOptions.centers.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
                  <div><label className="text-[10px] text-slate-500">📡 سرویس</label>
                    <select className="w-full h-9 rounded-xl border border-slate-200 px-3 text-sm" value={selectedService} onChange={e => setSelectedService(e.target.value)}>
                      <option value="all">همه سرویس‌ها</option>
                      <option value="ptp">PTP / Wireless 📡</option>
                      <option value="skyFiber">Sky Fiber 🛰️</option>
                      <option value="fiber">Fiber / FTTH 🔌</option>
                      <option value="adsl">ADSL / VDSL 📞</option>
                      <option value="pots">POTS ☎️</option>
                      <option value="eth">ETH 🔗</option>
                      <option value="مجتمع">مجتمع 🏢</option>
                    </select>
                  </div>

                  <div className="relative z-[9999]" ref={issueDropdownRef}>
                    <label className="text-[10px] text-slate-500">⚠️ نوع مشکل</label>
                    <div className="w-full min-h-9 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm flex items-center justify-between cursor-pointer" onClick={() => setShowIssueDropdown(!showIssueDropdown)}>
                      <span>{selectedIssues.length === 0 ? "همه مشکلات" : selectedIssues.length === 1 ? selectedIssues[0] : `${selectedIssues.length} مشکل`}</span>
                      <span>{showIssueDropdown ? "▲" : "▼"}</span>
                    </div>
                    {showIssueDropdown && (
                      <div className="absolute top-full right-0 left-0 mt-1 bg-white border rounded-xl shadow-2xl z-[99999] max-h-80 overflow-auto">
                        <div className="p-2 border-b sticky top-0 bg-white z-[100000]"><input type="text" className="w-full h-8 text-sm rounded-lg border px-2" placeholder="جستجو..." value={issueSearchText} onChange={e => setIssueSearchText(e.target.value)} /></div>
                        <div className="p-1 hover:bg-slate-50 cursor-pointer flex items-center gap-2" onClick={() => { setSelectedIssues([]); setShowIssueDropdown(false); }}><div className="w-4 h-4 rounded border flex items-center justify-center">{selectedIssues.length === 0 && <Check className="w-3 h-3 text-blue-500" />}</div><span>همه مشکلات</span></div>
                        {filteredIssues.map(issue => (
                          <div key={issue} className="p-1 hover:bg-slate-50 cursor-pointer flex items-center gap-2" onClick={() => toggleIssue(issue)}>
                            <div className="w-4 h-4 rounded border flex items-center justify-center">{selectedIssues.includes(issue) && <Check className="w-3 h-3 text-blue-500" />}</div>
                            <span className="text-sm">{issue}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {selectedIssues.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {selectedIssues.slice(0, 3).map(issue => (
                          <span key={issue} className="bg-blue-100 text-blue-700 text-[9px] px-1.5 py-0.5 rounded-full flex items-center gap-1">
                            <span className="truncate max-w-[100px]">{issue.length > 20 ? issue.slice(0, 18) + ".." : issue}</span>
                            <X className="w-2.5 h-2.5 cursor-pointer" onClick={() => toggleIssue(issue)} />
                          </span>
                        ))}
                        {selectedIssues.length > 3 && <span className="bg-slate-100 text-slate-600 text-[9px] px-1.5 py-0.5 rounded-full">+{selectedIssues.length - 3}</span>}
                      </div>
                    )}
                  </div>

                  <div><label className="text-[10px] text-slate-500">🌐 نوع IP</label><select className="w-full h-9 rounded-xl border border-slate-200 px-3 text-sm" value={selectedIPFilter} onChange={e => setSelectedIPFilter(e.target.value)}><option value="all">همه</option><option value="cgnat">CGNAT</option><option value="no_ip">بدون IP</option><option value="normal">IP عادی</option></select></div>
                  <div>
                    <label className="text-[10px] text-slate-500">⏰ بازه ساعتی</label>
                    <div className="flex gap-2">
                      <select className="flex-1 h-9 rounded-xl border border-slate-200 px-3 text-sm" value={hourFrom} onChange={e => setHourFrom(e.target.value)}><option value="">از ساعت</option>{[...Array(24)].map((_, i) => <option key={i} value={i}>{i.toString().padStart(2, "0")}:00</option>)}</select>
                      <span className="self-center">تا</span>
                      <select className="flex-1 h-9 rounded-xl border border-slate-200 px-3 text-sm" value={hourTo} onChange={e => setHourTo(e.target.value)}><option value="">تا ساعت</option>{[...Array(24)].map((_, i) => <option key={i} value={i}>{i.toString().padStart(2, "0")}:00</option>)}</select>
                    </div>
                    {hourError && <div className="text-red-500 text-[10px] mt-1">{hourError}</div>}
                  </div>
                  <div className="flex items-end"><Button variant="outline" onClick={resetFilters} className="h-9 text-xs rounded-xl w-full"><X className="w-3 h-3 ml-1" />🧹 ریست</Button></div>

                  <div className="md:col-span-2 lg:col-span-4">
                    <label className="text-[10px] text-slate-500">🔎 جستجو در شرح تماس / عنوان نتیجه</label>
                    <div className="flex gap-2 mt-1">
                      <Input className="h-9 text-sm rounded-xl flex-1" placeholder="کلمه کلیدی بنویسید و Enter بزنید..." value={keywordDraft} onChange={e => setKeywordDraft(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addKeywordFilter(); } }} />
                      <Button type="button" variant="outline" className="h-9 text-xs rounded-xl shrink-0" onClick={addKeywordFilter} disabled={!keywordDraft.trim()}>افزودن</Button>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">در فیلدهای «شرح تماس» و «عنوان نتیجه» جستجو می‌کند — هر کلمه = OR (هرکدام باشد نمایش داده می‌شود)</p>
                    {keywordFilters.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {keywordFilters.map(keyword => (
                          <span key={keyword} className="bg-violet-100 text-violet-800 text-[10px] px-2 py-1 rounded-full flex items-center gap-1">
                            {keyword}<X className="w-3 h-3 cursor-pointer hover:text-violet-950" onClick={() => removeKeywordFilter(keyword)} />
                          </span>
                        ))}
                        <button type="button" className="text-[10px] text-slate-500 hover:text-red-600 px-1" onClick={() => setKeywordFilters([])}>پاک کردن همه</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {!hasFilteredData ? (
              <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 p-12 text-center"><Search className="w-10 h-10 text-slate-300 mx-auto mb-3" /><p className="text-slate-500">موردی یافت نشد</p><Button onClick={resetFilters} className="mt-3 h-8 text-xs">ریست فیلترها</Button></div>
            ) : (
              <div className="space-y-5">
                {/* ردیف اول: توزیع مشکلات و IP */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 shadow-sm p-4"><h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><PieChartIcon className="w-4 h-4 text-blue-500" />📊 توزیع مشکلات</h3><ResponsiveContainer width="100%" height={320}><PieChart><Pie data={currentStats?.issueData || []} cx="42%" cy="50%" outerRadius={85} dataKey="value" label={renderPiePercentLabel} labelLine={false}>{currentStats?.issueData?.map((entry: any, i: number) => (<Cell key={i} fill={entry.color} />))}</Pie><Tooltip content={<CustomTooltip />} /><Legend layout="vertical" align="right" verticalAlign="middle" iconSize={8} wrapperStyle={{ fontSize: "11px", paddingRight: 8 }} formatter={(value, entry: any) => (<span style={{ color: entry.color }}>{value} <span className="text-slate-400 font-normal">({entry.payload?.percent ?? 0}%)</span></span>)} /></PieChart></ResponsiveContainer></div>
                  <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 shadow-sm p-4"><h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Shield className="w-4 h-4 text-cyan-500" />🌐 دسته‌بندی IP</h3><ResponsiveContainer width="100%" height={300}><PieChart><Pie data={currentStats?.ipChartData || []} cx="50%" cy="48%" outerRadius={80} dataKey="value" label={renderPiePercentLabel} labelLine={false}><Cell fill={IP_COLORS.cgnat} /><Cell fill={IP_COLORS.no_ip} /><Cell fill={IP_COLORS.normal} /></Pie><Tooltip /><Legend layout="horizontal" align="center" verticalAlign="bottom" iconSize={8} formatter={(value, entry: any) => (<span style={{ color: entry.color }}>{value} ({entry.payload?.percent ?? 0}%)</span>)} /></PieChart></ResponsiveContainer><div className="flex justify-center gap-4 mt-3 text-[10px]"><div><span className="inline-block w-2 h-2 rounded-full bg-gray-400 ml-1" />CGNAT: {currentStats?.ipStats?.cgnat || 0}</div><div><span className="inline-block w-2 h-2 rounded-full bg-red-500 ml-1" />بدون IP: {currentStats?.ipStats?.no_ip || 0}</div><div><span className="inline-block w-2 h-2 rounded-full bg-green-500 ml-1" />IP عادی: {currentStats?.ipStats?.normal || 0}</div></div></div>
                </div>

                {/* ردیف دوم: توزیع سرویس‌ها */}
                <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 shadow-sm p-4"><h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Network className="w-4 h-4 text-blue-500" />📡 تفکیک بر اساس سرویس</h3><ResponsiveContainer width="100%" height={350}><BarChart data={currentStats?.serviceData || []} layout="vertical"><XAxis type="number" /><YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="value" radius={[0,8,8,0]}>{currentStats?.serviceData?.map((entry, idx) => (<Cell key={`cell-${idx}`} fill={entry.color} />))}<LabelList dataKey="value" position="right" fontSize={11} /></Bar></BarChart></ResponsiveContainer></div>

                {/* ردیف سوم: شهرها و مراکز */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 shadow-sm p-4"><h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><MapPin className="w-4 h-4 text-orange-500" />📍 شهرهای پر مشکل</h3><ResponsiveContainer width="100%" height={280}><BarChart data={currentStats?.cityData || []} layout="vertical"><XAxis type="number" /><YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="value" radius={[0,8,8,0]} fill="#3B82F6" /><LabelList dataKey="value" position="right" fontSize={11} /></BarChart></ResponsiveContainer></div>
                  <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 shadow-sm p-4"><h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Building className="w-4 h-4 text-indigo-500" />🏢 مراکز پر تماس</h3><ResponsiveContainer width="100%" height={280}><BarChart data={currentStats?.centerData || []} layout="vertical"><XAxis type="number" /><YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="value" radius={[0,8,8,0]} fill="#6366F1" /><LabelList dataKey="value" position="right" fontSize={11} /></BarChart></ResponsiveContainer></div>
                </div>

                {/* ردیف چهارم: تحلیل سرویس-مشکل */}
                {currentStats?.serviceStackChartData && currentStats.serviceStackChartData.length > 0 && (
                  <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 shadow-sm p-4"><h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-amber-500" />📊 نوع مشکل در هر سرویس</h3><ResponsiveContainer width="100%" height={400}><BarChart data={currentStats.serviceStackChartData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="service" tick={{ fontSize: 10 }} angle={-15} textAnchor="end" height={60} /><YAxis /><Tooltip /><Legend wrapperStyle={{ fontSize: "10px" }} /><Bar dataKey="speed" stackId="a" fill={ISSUE_CATEGORY_COLORS.speed} name="افت سرعت" /><Bar dataKey="disconnect" stackId="a" fill={ISSUE_CATEGORY_COLORS.disconnect} name="قطعی" /><Bar dataKey="internalNetwork" stackId="a" fill={ISSUE_CATEGORY_COLORS.internalNetwork} name="شبکه داخلی" /><Bar dataKey="hardware" stackId="a" fill={ISSUE_CATEGORY_COLORS.hardware} name="تجهیزات" /><Bar dataKey="configuration" stackId="a" fill={ISSUE_CATEGORY_COLORS.configuration} name="تنظیمات" /><Bar dataKey="general" stackId="a" fill={ISSUE_CATEGORY_COLORS.general} name="عمومی" /></BarChart></ResponsiveContainer></div>
                )}

                {/* ردیف پنجم: توزیع ساعتی */}
                <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 shadow-sm p-4"><h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Clock className="w-4 h-4 text-purple-500" />⏰ توزیع ساعتی تماس‌ها</h3><ResponsiveContainer width="100%" height={260}><AreaChart data={currentStats?.hourlyData || []}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="hour" interval={3} tick={{ fontSize: 10 }} /><YAxis /><Tooltip /><Area type="monotone" dataKey="count" stroke="#0F172A" fill="#0F172A" fillOpacity={0.08} /></AreaChart></ResponsiveContainer></div>

                {/* جدول جزئیات */}
                <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><TableIcon className="w-4 h-4" />📋 جزئیات تماس‌ها<Badge className="bg-slate-700">{currentData.length} رکورد</Badge>{hasActiveFilters && <Badge className="bg-amber-500">فیلتر شده</Badge>}{keywordFilters.length > 0 && <Badge className="bg-violet-600">{keywordFilters.length} کلمه کلیدی</Badge>}</h3></div>
                  <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                    <table className="w-full text-[11px]">
                      <thead className="bg-slate-50 sticky top-0"><tr><th className="p-3 text-right">📍 شهر</th><th className="p-3 text-right">🏢 مرکز</th><th className="p-3 text-right">🆔 شناسه</th><th className="p-3 text-right">⏰ زمان</th><th className="p-3 text-right">📡 سرویس</th><th className="p-3 text-right">🌐 IP</th><th className="p-3 text-right">⚠️ مشکل</th>{keywordFilters.length > 0 && <><th className="p-3 text-right min-w-[140px]">📝 عنوان نتیجه</th><th className="p-3 text-right min-w-[200px]">💬 شرح تماس</th></>}</tr></thead>
                      <tbody>
                        {currentData.slice(0, 100).map((item, idx) => (
                          <tr key={idx} className="border-t border-slate-100 hover:bg-slate-50">
                            <td className="p-3 min-w-[80px] break-words">{item.شهر !== "نامشخص" ? item.شهر : "—"}</td>
                            <td className="p-3 min-w-[100px] break-words">{item.مرکز !== "نامشخص" ? item.مرکز : "—"}</td>
                            <td className="p-3 font-mono text-[10px] break-all">{item.شناسهکاربری?.slice(-12) || "—"}</td>
                            <td className="p-3 whitespace-nowrap"><span className="bg-slate-100 px-2 py-1 rounded-lg">{formatTime(item.زمانتماس)}</span></td>
                            <td className="p-3"><span className="px-2 py-1 rounded-full text-white text-[10px] inline-block" style={{ backgroundColor: SERVICE_COLORS[item.serviceType || "unknown"] }}>{SERVICE_LABELS[item.serviceType || "unknown"]}</span></td>
                            <td className="p-3"><span className={`px-2 py-1 rounded-lg text-[10px] whitespace-nowrap ${item.ipCategory === "cgnat" ? "bg-slate-100 text-slate-600" : item.ipCategory === "no_ip" ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>{item.ip !== "—" ? item.ip : "بدون IP"}</span></td>
                            <td className="p-3 min-w-[200px] max-w-[300px] break-words"><span className="bg-amber-100 text-amber-800 px-2 py-1 rounded-full text-[10px] inline-block">{item.عنوانتماس !== "نامشخص" ? item.عنوانتماس : "—"}</span></td>
                            {keywordFilters.length > 0 && (
                              <>
                                <td className="p-3 min-w-[140px] max-w-[220px] break-words"><span className="bg-violet-50 text-violet-900 px-2 py-1 rounded-lg text-[10px] inline-block">{item.عنواننتیجه || "—"}</span></td>
                                <td className="p-3 min-w-[200px] max-w-[320px] break-words"><span className="bg-slate-50 text-slate-700 px-2 py-1 rounded-lg text-[10px] inline-block line-clamp-3">{item.شرحتماس || "—"}</span></td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {currentData.length > 100 && <p className="text-center text-[10px] text-slate-400 py-2">و {currentData.length - 100} رکورد دیگر</p>}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {!hasAnyData && (
          <div className="bg-white/90 backdrop-blur-sm rounded-xl border border-slate-200 p-12 text-center">
            <FileSpreadsheet className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">📂 هنوز فایلی بارگذاری نشده</p>
            <p className="text-slate-400 text-xs mt-1">فایل CSV را از کارت‌های بالا بارگذاری کنید</p>
          </div>
        )}
      </div>
    </>
  );
}