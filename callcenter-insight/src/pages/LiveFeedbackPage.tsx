import { useState, useEffect, useRef, useMemo } from "react";
import {
  useFeedbacks,
  useFeedbackRealtime,
  type FeedbackFilters,
} from "@/hooks/useFeedbacks";
import { usePhases } from "@/hooks/usePhases";
import { useIssueTypes } from "@/hooks/useIssueTypes";
import { IRAN_CITIES } from "@/lib/constants";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Download,
  List,
  Clock,
  AlertTriangle,
  MapPin,
  Activity,
  Filter,
  Calendar,
  Search,
  Volume2,
  VolumeX,
  Send,
  RefreshCw,
  Phone,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";

type IpType = "CGNAT" | "Static" | "Dynamic";

// ✅ تابع تشخیص نوع IP
function getIpType(ip?: string | null): IpType | null {
  if (!ip) return null;
  
  if (ip.startsWith("100.")) {
    return "CGNAT";
  }
  
  const firstOctet = parseInt(ip.split(".")[0]);
  if (!isNaN(firstOctet)) {
    const staticRanges = [84, 94, 80, 81, 82, 83, 85, 86, 87, 88, 89, 90, 91, 92, 93, 95];
    if (staticRanges.includes(firstOctet)) {
      return "Static";
    }
    if (firstOctet >= 90 && firstOctet <= 99) {
      return "Static";
    }
    if (firstOctet >= 80 && firstOctet <= 89) {
      return "Static";
    }
  }
  
  return "Dynamic";
}

// ✅ تابع آیکون نوع IP
function getIpTypeIcon(type: IpType | null) {
  switch (type) {
    case "CGNAT":
      return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700">🌐 CGNAT</span>;
    case "Static":
      return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">🔒 Static</span>;
    case "Dynamic":
      return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">🔄 Dynamic</span>;
    default:
      return <span className="text-slate-400">—</span>;
  }
}

// ✅ کامپوننت نمایش توضیحات با قابلیت گسترش
function ExpandableDescription({ description, maxLength = 60 }: { description: string | null; maxLength?: number }) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  if (!description || description === "—") {
    return <span className="text-slate-400">—</span>;
  }
  
  const needsExpansion = description.length > maxLength;
  const displayText = isExpanded ? description : description.slice(0, maxLength);
  
  return (
    <div className="relative">
      <div className="text-sm text-slate-600 break-words whitespace-normal leading-relaxed">
        {needsExpansion && !isExpanded ? `${displayText}...` : displayText}
      </div>
      {needsExpansion && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-xs text-[#FF7A00] hover:text-[#FF7A00]/80 mt-1 flex items-center gap-1 transition-colors"
        >
          {isExpanded ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>مشاهده کمتر</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>مشاهده بیشتر</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}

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
    <div style={{ position: "absolute", fontSize: "24px", left: "5%", top: "15%", animation: "flyRight 8s linear infinite", opacity: 0.4 }}>🚀</div>
    <div style={{ position: "absolute", fontSize: "20px", left: "88%", top: "55%", animation: "flyLeft 10s linear infinite", opacity: 0.4 }}>🛸</div>
    <div style={{ position: "absolute", fontSize: "22px", left: "15%", top: "75%", animation: "flyUp 9s linear infinite", opacity: 0.4 }}>📡</div>
    <div style={{ position: "absolute", fontSize: "18px", left: "75%", top: "25%", animation: "flyDown 11s linear infinite", opacity: 0.4 }}>🚀</div>
    <div style={{ position: "absolute", fontSize: "26px", left: "45%", top: "85%", animation: "flyRight 12s linear infinite", opacity: 0.4 }}>🌐</div>
    <style>{`
      @keyframes flyRight { 0% { transform: translateX(0); opacity: 0.4; } 100% { transform: translateX(200px); opacity: 0; } }
      @keyframes flyLeft { 0% { transform: translateX(0); opacity: 0.4; } 100% { transform: translateX(-200px); opacity: 0; } }
      @keyframes flyUp { 0% { transform: translateY(0); opacity: 0.4; } 100% { transform: translateY(-160px); opacity: 0; } }
      @keyframes flyDown { 0% { transform: translateY(0); opacity: 0.4; } 100% { transform: translateY(160px); opacity: 0; } }
      @keyframes twinkle { 0%, 100% { opacity: 0.1; } 50% { opacity: 0.5; } }
      @keyframes shake {
        0%, 100% { transform: translateX(0) rotate(0deg); }
        10%, 30%, 50%, 70%, 90% { transform: translateX(-2px) rotate(-1deg); }
        20%, 40%, 60%, 80% { transform: translateX(2px) rotate(1deg); }
      }
    `}</style>
  </div>
);

// ✅ تابع تبدیل تاریخ با اعتبارسنجی کامل
const toPersianDate = (date: any): string => {
  if (!date) return "—";
  try {
    let dateObj: Date;
    if (typeof date === "string") {
      const cleanDate = date.replace(/\s/g, "");
      dateObj = new Date(cleanDate);
      if (isNaN(dateObj.getTime())) {
        dateObj = new Date(cleanDate.replace(" ", "T"));
      }
    } else if (date instanceof Date) {
      dateObj = date;
    } else {
      return "—";
    }

    if (isNaN(dateObj.getTime())) return "—";

    return new Intl.DateTimeFormat("fa-IR", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(dateObj);
  } catch {
    return "—";
  }
};

const useCurrentTime = () => {
  const [time, setTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      setTime(
        new Intl.DateTimeFormat("fa-IR", {
          timeZone: "Asia/Tehran",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }).format(new Date())
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return time;
};

const openOutlookWithReport = (
  feedbacks: any[],
  stats: any,
  team: "noc" | "software" | "mobile" | "sales" = "noc"
) => {
  let teamName = "";
  let email = "";
  let customMessage = "";

  switch (team) {
    case "software":
      teamName = "تیم نرم‌افزار";
      email = "rt-software@shatel.ir";
      customMessage =
        "پیرو بررسی‌های صورت گرفته، مشکلات نرم‌افزاری و باگ‌های سیستمی باعث افزایش غیرعادی تماس در صف فنی شده است.";
      break;
    case "mobile":
      teamName = "شاتل موبایل";
      email = "back-office@shatel.ir";
      customMessage =
        "صف تماس به دلیل عمده فیدبک‌های مربوط به سیم‌کارت، آنتندهی و قطعی موبایل دچار نوسان شده است.";
      break;
    case "sales":
      teamName = "تیم فروش";
      email = "grp-sales-master@rasana.ir";
      customMessage =
        "پیرو بررسی‌های صورت گرفته، افزایش تماس‌های مرتبط با مشکلات فروش، ثبت‌نام، فعالسازی و تعرفه‌ها باعث ایجاد صف تماس شده است.";
      break;
    default:
      teamName = "NOC";
      email = "noc@example.com";
      customMessage =
        "پیرو بررسی‌های صورت گرفته، مشکلات مربوط به شبکه و اینترنت باعث افزایش غیرعادی تماس در صف فنی شده است.";
  }

  const feedbacksList = feedbacks
    ?.slice(0, 50)
    .map((f, idx) => {
      const identifier = f.customer_id || f.sim_card_number || "—";
      return `
${idx + 1}️⃣ شناسه/سیمکارت: ${identifier}
   شهر: ${f.city || "—"} | مرکز: ${f.center_name || "—"}
   IP: ${f.customer_ip || "—"} (${getIpType(f.customer_ip) || "Unknown"})
   نوع مشکل: ${f.issue_type || "—"}
   توضیحات: ${f.description || "—"}
   ${"-".repeat(50)}`;
    })
    .join("\n");

  const body = `
با سلام و احترام
همکاران محترم ${teamName}،

${customMessage}

مستندات:

[عکس مربوط به صف تماس در این قسمت قرار داده شود]

🔹 جزئیات فیدبک‌های ثبت‌شده:

${"=".repeat(70)}
${feedbacksList || "⛔ هیچ فیدبکی در بازه انتخابی یافت نشد"}
${"=".repeat(70)}

📊 خلاصه آماری:
- تعداد کل فیدبک‌ها: ${stats.total}
- مشکل پرتکرار: ${stats.topIssue?.name || "—"} (${stats.topIssue?.count || 0} مورد)
- شهر پر مشکل: ${stats.topCity?.name || "—"} (${stats.topCity?.count || 0} مورد)

لطفاً موارد مربوطه را بررسی داشته باشید.

با سپاس
کارشناس مرکز تماس
  `;

  const subject = encodeURIComponent(
    `گزارش مشکلات فنی - ${toPersianDate(new Date())} - ${teamName}`
  );
  window.location.href = `mailto:${email}?subject=${subject}&body=${encodeURIComponent(body)}`;
  toast.success(`در حال ارسال به ${teamName}...`);
};

export default function LiveFeedbackPage() {
  useFeedbackRealtime();

  const { data: allPhases = [] } = usePhases();
  const { data: issueTypes = [] } = useIssueTypes();

  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lastCount, setLastCount] = useState(0);
  const [newFeedbackCount, setNewFeedbackCount] = useState(0);
  const [showFilters, setShowFilters] = useState(true);

  const [selectedPhases, setSelectedPhases] = useState<string[]>([]);
  const [isPhasePopoverOpen, setIsPhasePopoverOpen] = useState(false);

  const [filters, setFilters] = useState<Omit<FeedbackFilters, "phaseId" | "phaseIds">>({});

  const [selectedIssueTypes, setSelectedIssueTypes] = useState<string[]>([]);
  const [isIssueTypesOpen, setIsIssueTypesOpen] = useState(false);

  const [selectedIpTypes, setSelectedIpTypes] = useState<IpType[]>([]);

  const [tempDateFrom, setTempDateFrom] = useState("");
  const [tempDateTo, setTempDateTo] = useState("");
  const [dateError, setDateError] = useState("");
  
  // فازهای موجود در بازه زمانی انتخاب شده
  const [availablePhasesInDateRange, setAvailablePhasesInDateRange] = useState<any[]>([]);

  const currentTehranTime = useCurrentTime();

  // ۱۰ فاز آخر (مرتب شده بر اساس تاریخ نزولی)
  const latestTenPhases = useMemo(() => {
    return [...allPhases]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 10);
  }, [allPhases]);

  // فازهایی که باید در لیست نمایش داده شوند
  // اگر بازه زمانی انتخاب شده باشه، همه فازهای اون بازه رو نشون بده، در غیر این صورت ۱۰ فاز آخر
  const phasesToDisplay = useMemo(() => {
    if (tempDateFrom && tempDateTo && !dateError && availablePhasesInDateRange.length > 0) {
      // وقتی تاریخ انتخاب شده، همه فازهای موجود در بازه رو برگردون (بدون محدودیت)
      return availablePhasesInDateRange;
    }
    // پیشفرض: ۱۰ فاز آخر
    return latestTenPhases;
  }, [tempDateFrom, tempDateTo, dateError, availablePhasesInDateRange, latestTenPhases]);

  // تابع برای پیدا کردن فازهای موجود در بازه زمانی (همه فازها بدون محدودیت)
  const findPhasesInDateRange = (dateFrom: string, dateTo: string) => {
    if (!dateFrom || !dateTo) {
      setAvailablePhasesInDateRange([]);
      return;
    }

    const fromDate = new Date(dateFrom);
    fromDate.setHours(0, 0, 0, 0);
    
    const toDate = new Date(dateTo);
    toDate.setHours(23, 59, 59, 999);

    // فیلتر کردن همه فازها بدون محدودیت تعداد
    const filteredPhases = allPhases.filter(phase => {
      const phaseDate = new Date(phase.created_at);
      return phaseDate >= fromDate && phaseDate <= toDate;
    }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    setAvailablePhasesInDateRange(filteredPhases);
    
    // اگر فاز جدیدی در بازه وجود داره که قبلاً انتخاب نشده، اونها رو به selectedPhases اضافه نکن
    // فقط آخرین فاز رو به عنوان پیشفرض انتخاب کن (اگر هیچ فازی انتخاب نشده بود)
    if (filteredPhases.length > 0 && selectedPhases.length === 0 && !tempDateFrom && !tempDateTo) {
      // فقط در حالت پیشفرض (بدون فیلتر تاریخ) آخرین فاز رو انتخاب کن
      const latestPhaseId = filteredPhases[0]?.id;
      if (latestPhaseId) {
        setSelectedPhases([latestPhaseId]);
      }
    }
  };

  // وقتی تاریخ تغییر میکنه، فازهای موجود در بازه رو پیدا کن
  useEffect(() => {
    if (tempDateFrom && tempDateTo && !dateError) {
      findPhasesInDateRange(tempDateFrom, tempDateTo);
    } else {
      setAvailablePhasesInDateRange([]);
    }
  }, [tempDateFrom, tempDateTo, dateError, allPhases]);

  // بررسی اعتبار تاریخ
  useEffect(() => {
    if (tempDateFrom && tempDateTo) {
      const fromDate = new Date(tempDateFrom);
      const toDate = new Date(tempDateTo);
      if (fromDate > toDate) {
        setDateError("تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد");
      } else {
        setDateError("");
      }
    } else {
      setDateError("");
    }
  }, [tempDateFrom, tempDateTo]);

  // مقداردهی اولیه: آخرین فاز رو به صورت پیشفرض انتخاب کن
  useEffect(() => {
    if (latestTenPhases.length > 0 && selectedPhases.length === 0 && !tempDateFrom && !tempDateTo) {
      const latestPhaseId = latestTenPhases[0]?.id;
      if (latestPhaseId) {
        setSelectedPhases([latestPhaseId]);
      }
    }
  }, [latestTenPhases, tempDateFrom, tempDateTo]);

  const hasCompleteDateRange = !!tempDateFrom && !!tempDateTo && !dateError;

  const hasAnyOtherFilter =
    hasCompleteDateRange ||
    !!filters.search ||
    !!filters.city ||
    !!filters.centerName ||
    !!filters.createdBy ||
    selectedIssueTypes.length > 0 ||
    selectedIpTypes.length > 0;

  const shouldFetch = selectedPhases.length > 0 || hasAnyOtherFilter;

  const finalApiFilters = useMemo(() => {
    if (!shouldFetch) return {};

    const dateFilters: { dateFrom?: string; dateTo?: string } = {};
    if (hasCompleteDateRange && !dateError) {
      dateFilters.dateFrom = tempDateFrom;
      dateFilters.dateTo = tempDateTo;
    }

    const issueTypeFilter = selectedIssueTypes.length > 0 
      ? { issueTypes: selectedIssueTypes }
      : {};

    // اگر فازهای متعددی انتخاب شده
    if (selectedPhases.length > 0) {
      return {
        ...filters,
        ...dateFilters,
        ...issueTypeFilter,
        phaseIds: selectedPhases,
      };
    }

    return { ...filters, ...dateFilters, ...issueTypeFilter };
  }, [filters, selectedPhases, shouldFetch, tempDateFrom, tempDateTo, hasCompleteDateRange, dateError, selectedIssueTypes]);

  const { data: feedbacks, isLoading, refetch } = useFeedbacks(finalApiFilters, shouldFetch);
  
  const displayFeedbacks = useMemo(() => {
    const baseFeedbacks = shouldFetch ? feedbacks || [] : [];
    
    if (selectedIpTypes.length === 0) return baseFeedbacks;
    
    return baseFeedbacks.filter((f) => {
      const ipType = getIpType(f.customer_ip);
      return ipType && selectedIpTypes.includes(ipType);
    });
  }, [feedbacks, selectedIpTypes, shouldFetch]);

  useEffect(() => {
    fetch("/api/profiles")
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const map: Record<string, string> = {};
        data.forEach((p: any) => {
          map[p.user_id] = p.full_name || p.email || p.user_id;
        });
        setProfiles(map);
      })
      .catch((err) => console.error("Failed to load profiles:", err));
  }, []);

  useEffect(() => {
    audioRef.current = new Audio("/notification.mp3");
    audioRef.current.preload = "auto";
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (displayFeedbacks && lastCount > 0 && displayFeedbacks.length > lastCount) {
      const newCount = displayFeedbacks.length - lastCount;
      if (soundEnabled && audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch((e) => console.log("Audio error:", e));
      }
      setNewFeedbackCount(newCount);
      const timeout = setTimeout(() => setNewFeedbackCount(0), 5000);
      return () => clearTimeout(timeout);
    }
    setLastCount(displayFeedbacks?.length || 0);
  }, [displayFeedbacks, lastCount, soundEnabled]);

  useEffect(() => {
    if (!shouldFetch) return;
    const interval = setInterval(() => {
      refetch();
    }, 2000);
    return () => clearInterval(interval);
  }, [refetch, shouldFetch]);

  const stats = {
    total: displayFeedbacks?.length || 0,
    topIssue: (() => {
      const counts: Record<string, number> = {};
      displayFeedbacks?.forEach((f) => {
        if (f.issue_type) counts[f.issue_type] = (counts[f.issue_type] || 0) + 1;
      });
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      return sorted[0] ? { name: sorted[0][0], count: sorted[0][1] } : null;
    })(),
    topCity: (() => {
      const counts: Record<string, number> = {};
      displayFeedbacks?.forEach((f) => {
        if (f.city) counts[f.city] = (counts[f.city] || 0) + 1;
      });
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      return sorted[0] ? { name: sorted[0][0], count: sorted[0][1] } : null;
    })(),
  };

  const exportToExcel = () => {
    if (!displayFeedbacks?.length) {
      toast.error("هیچ داده‌ای برای خروجی وجود ندارد");
      return;
    }

    const rows = displayFeedbacks.map((f) => ({
      "زمان": toPersianDate(f.created_at),
      "نوع مشکل": f.issue_type,
      "شهر": f.city || "",
      "مرکز": f.center_name || "",
      "شناسه مشترک/سیمکارت": f.customer_id || f.sim_card_number || "",
      "IP": f.customer_ip || "",
      "نوع IP": getIpType(f.customer_ip) || "Unknown",
      "کارشناس": profiles[f.created_by] || f.created_by,
      "توضیحات": f.description || "",
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Feedbacks");
    XLSX.writeFile(wb, `feedbacks_${new Date().toISOString().slice(0, 19)}.xlsx`);
    toast.success("خروجی با موفقیت گرفته شد 📊");
  };

  const resetFilters = () => {
    setSelectedPhases(latestTenPhases.length > 0 ? [latestTenPhases[0]?.id] : []);
    setFilters({});
    setSelectedIssueTypes([]);
    setSelectedIpTypes([]);
    setTempDateFrom("");
    setTempDateTo("");
    setDateError("");
    setLastCount(0);
    setAvailablePhasesInDateRange([]);
    toast.info("فیلترها ریست شدند");
  };

  useEffect(() => {
    if (!shouldFetch) {
      setLastCount(0);
      setNewFeedbackCount(0);
    }
  }, [shouldFetch]);

  const handleCall = (number: string, teamName: string) => {
    window.location.href = `tel:${number}`;
    toast.info(`در حال تماس با ${teamName} (${number})...`);
  };

  const toggleIssueType = (type: string) => {
    setSelectedIssueTypes(prev =>
      prev.includes(type)
        ? prev.filter(t => t !== type)
        : [...prev, type]
    );
  };

  const toggleIpType = (type: IpType) => {
    setSelectedIpTypes(prev =>
      prev.includes(type)
        ? prev.filter(t => t !== type)
        : [...prev, type]
    );
  };

  const togglePhase = (phaseId: string) => {
    setSelectedPhases(prev =>
      prev.includes(phaseId)
        ? prev.filter(id => id !== phaseId)
        : [...prev, phaseId]
    );
  };

  const toggleAllPhases = () => {
    if (selectedPhases.length === phasesToDisplay.length && phasesToDisplay.length > 0) {
      setSelectedPhases([]);
    } else {
      setSelectedPhases(phasesToDisplay.map(p => p.id));
    }
  };

  return (
    <>
      <BackgroundWithRockets />

      <div className="relative z-10 space-y-5 p-5 min-h-full">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00] p-5 text-white shadow-xl">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.15),transparent_70%)]" />
          <div className="relative flex flex-wrap justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 p-2.5 rounded-xl backdrop-blur">
                <List className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-bold">پایش لحظه‌ای فیدبک‌ها</h1>
                <p className="text-white/80 text-sm mt-1">
                  مشاهده و مدیریت بازخوردهای ثبت‌شده در لحظه
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {newFeedbackCount > 0 && (
                <Badge className="bg-red-500 text-white animate-pulse px-3 py-1.5">
                  +{newFeedbackCount} جدید
                </Badge>
              )}

              <Button
                size="sm"
                variant="ghost"
                className="bg-white/10 hover:bg-white/20 text-white"
                onClick={() => setSoundEnabled(!soundEnabled)}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </Button>

              <div className="bg-white/10 rounded-full p-1.5">
                <RefreshCw className="w-4 h-4 text-white animate-spin" />
              </div>

              <Badge
                variant="outline"
                className="bg-white/10 text-white border-white/20 font-mono text-sm font-bold tracking-wider"
              >
                <Clock className="w-3 h-3 ml-1" />
                <span className="font-bold text-white drop-shadow-sm">{currentTehranTime}</span>
              </Badge>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-slate-500 text-sm">کل فیدبک‌ها</p>
                  <p className="text-2xl font-bold text-slate-800">{stats.total}</p>
                </div>
                <div className="bg-blue-100 p-2 rounded-lg">
                  <Activity className="w-5 h-5 text-[#0057B8]" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-slate-500 text-sm">تاریخ امروز</p>
                  <p className="text-sm font-bold text-slate-800">{toPersianDate(new Date())}</p>
                </div>
                <div className="bg-green-100 p-2 rounded-lg">
                  <Calendar className="w-5 h-5 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div className="flex-1 min-w-0">
                  <p className="text-slate-500 text-sm">مشکل پرتکرار</p>
                  <p className="text-xs font-bold text-slate-800 break-words whitespace-normal">
                    {stats.topIssue?.name || "—"}
                  </p>
                  <p className="text-xs text-slate-500">{stats.topIssue?.count || 0} مورد</p>
                </div>
                <div className="bg-orange-100 p-2 rounded-lg">
                  <AlertTriangle className="w-5 h-5 text-[#FF7A00]" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-slate-500 text-sm">شهر پر مشکل</p>
                  <p className="text-sm font-bold text-slate-800 truncate max-w-[120px]">
                    {stats.topCity?.name || "—"}
                  </p>
                  <p className="text-xs text-slate-500">{stats.topCity?.count || 0} مورد</p>
                </div>
                <div className="bg-purple-100 p-2 rounded-lg">
                  <MapPin className="w-5 h-5 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="bg-[#FF7A00] hover:bg-[#FF7A00]/90 text-white" onClick={() => openOutlookWithReport(displayFeedbacks, stats, "noc")}>
              <Send className="w-4 h-4 ml-1" />
              ارسال به NOC
            </Button>
            <Button size="sm" className="bg-[#FF7A00] hover:bg-[#FF7A00]/90 text-white" onClick={() => openOutlookWithReport(displayFeedbacks, stats, "software")}>
              <Send className="w-4 h-4 ml-1" />
              ارسال به تیم نرم‌افزار
            </Button>
            <Button size="sm" className="bg-[#FF7A00] hover:bg-[#FF7A00]/90 text-white" onClick={() => openOutlookWithReport(displayFeedbacks, stats, "mobile")}>
              <Send className="w-4 h-4 ml-1" />
              ارسال به شاتل موبایل
            </Button>
            <Button size="sm" className="bg-[#FF7A00] hover:bg-[#FF7A00]/90 text-white" onClick={() => openOutlookWithReport(displayFeedbacks, stats, "sales")}>
              <Send className="w-4 h-4 ml-1" />
              ارسال به تیم فروش
            </Button>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#FF7A00]/20 flex items-center justify-center">
                <Phone className="w-4 h-4 text-[#FF7A00]" />
              </div>
              <span className="text-sm text-white font-medium">تماس</span>
            </div>

            <div className="h-8 w-px bg-white/20"></div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" className="bg-white/10 hover:bg-[#FF7A00] text-white border border-white/20 hover:border-[#FF7A00] rounded-lg px-3 h-8 text-xs font-medium transition-all duration-200 hover:scale-105 hover:animate-[shake_0.4s_ease-in-out]" onClick={() => handleCall("444", "نرم‌افزار")}>📱 نرم‌افزار</Button>
              <Button size="sm" className="bg-white/10 hover:bg-[#FF7A00] text-white border border-white/20 hover:border-[#FF7A00] rounded-lg px-3 h-8 text-xs font-medium transition-all duration-200 hover:scale-105 hover:animate-[shake_0.4s_ease-in-out]" onClick={() => handleCall("623", "NOC A")}>🌐 NOC-A</Button>
              <Button size="sm" className="bg-white/10 hover:bg-[#FF7A00] text-white border border-white/20 hover:border-[#FF7A00] rounded-lg px-3 h-8 text-xs font-medium transition-all duration-200 hover:scale-105 hover:animate-[shake_0.4s_ease-in-out]" onClick={() => handleCall("625", "NOC B")}>🌐 NOC-B</Button>
              <Button size="sm" className="bg-white/10 hover:bg-[#FF7A00] text-white border border-white/20 hover:border-[#FF7A00] rounded-lg px-3 h-8 text-xs font-medium transition-all duration-200 hover:scale-105 hover:animate-[shake_0.4s_ease-in-out]" onClick={() => handleCall("624", "NOC C")}>🌐 NOC-C</Button>
              <Button size="sm" className="bg-white/10 hover:bg-[#FF7A00] text-white border border-white/20 hover:border-[#FF7A00] rounded-lg px-3 h-8 text-xs font-medium transition-all duration-200 hover:scale-105 hover:animate-[shake_0.4s_ease-in-out]" onClick={() => handleCall("627", "NOC D")}>🌐 NOC-D</Button>
              <Button size="sm" className="bg-white/10 hover:bg-[#FF7A00] text-white border border-white/20 hover:border-[#FF7A00] rounded-lg px-3 h-8 text-xs font-medium transition-all duration-200 hover:scale-105 hover:animate-[shake_0.4s_ease-in-out]" onClick={() => handleCall("8520", "تیم فروش")}>🛒 فروش</Button>
              <Button size="sm" className="bg-white/10 hover:bg-[#FF7A00] text-white border border-white/20 hover:border-[#FF7A00] rounded-lg px-3 h-8 text-xs font-medium transition-all duration-200 hover:scale-105 hover:animate-[shake_0.4s_ease-in-out]" onClick={() => handleCall("9219", "شاتل موبایل")}>📡 شاتل موبایل</Button>
            </div>
          </div>
        </div>

        <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg overflow-hidden">
          <div
            className="flex justify-between items-center p-4 cursor-pointer hover:bg-slate-50/50 transition-colors"
            onClick={() => setShowFilters(!showFilters)}
          >
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-[#0057B8]" />
              <h3 className="font-semibold text-slate-800">فیلترهای جستجو</h3>
              <Badge variant="secondary" className="text-xs">پیشرفته</Badge>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation();
                  resetFilters();
                }}
                className="text-xs"
              >
                ریست فیلترها
              </Button>
              <span className="text-slate-400">{showFilters ? "▲" : "▼"}</span>
            </div>
          </div>

          {showFilters && (
            <CardContent className="pt-0 pb-4 border-t">
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3 mt-4">
                <div className="md:col-span-1">
                  <Label className="text-xs text-slate-500">فازها (چندگانه)</Label>
                  <Popover open={isPhasePopoverOpen} onOpenChange={setIsPhasePopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start h-9 bg-white font-normal"
                      >
                        {selectedPhases.length > 0 ? (
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="text-xs">انتخاب شده:</span>
                            <Badge className="bg-blue-100 text-blue-700 text-xs">
                              {selectedPhases.length} فاز
                            </Badge>
                          </div>
                        ) : (
                          <span className="text-slate-500 text-sm">
                            {tempDateFrom && tempDateTo && !dateError && availablePhasesInDateRange.length > 0
                              ? `${availablePhasesInDateRange.length} فاز موجود در بازه`
                              : `${latestTenPhases.length} فاز آخر`}
                          </span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-96 p-2 max-h-80 overflow-y-auto" align="start">
                      <div className="space-y-2">
                        <div className="flex justify-between items-center border-b pb-2">
                          <span className="text-sm font-medium">
                            {tempDateFrom && tempDateTo && !dateError && availablePhasesInDateRange.length > 0
                              ? `فازهای موجود در بازه (${availablePhasesInDateRange.length})`
                              : `۱۰ فاز آخر (${latestTenPhases.length})`}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-xs"
                            onClick={toggleAllPhases}
                          >
                            {selectedPhases.length === phasesToDisplay.length && phasesToDisplay.length > 0 ? "لغو همه" : "انتخاب همه"}
                          </Button>
                        </div>
                        {phasesToDisplay.length === 0 && (
                          <div className="text-center py-4 text-slate-500">
                            {tempDateFrom && tempDateTo && !dateError 
                              ? "فازی در بازه زمانی انتخاب شده وجود ندارد"
                              : "هیچ فازی موجود نیست"}
                          </div>
                        )}
                        {phasesToDisplay.map((phase) => (
                          <label
                            key={phase.id}
                            className="flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg cursor-pointer"
                          >
                            <Checkbox
                              checked={selectedPhases.includes(phase.id)}
                              onCheckedChange={() => togglePhase(phase.id)}
                            />
                            <div className="flex-1">
                              <span className="text-sm text-slate-700">{phase.title}</span>
                              <span className="text-xs text-slate-400 mr-2">
                                {phase.status === "OPEN" ? "🟢" : "⚫"}
                              </span>
                              <span className="text-xs text-slate-400 mr-2">
                                {toPersianDate(phase.created_at)}
                              </span>
                            </div>
                          </label>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                  {tempDateFrom && tempDateTo && !dateError && availablePhasesInDateRange.length > 0 && (
                    <p className="text-xs text-green-600 mt-1">
                      ✅ {availablePhasesInDateRange.length} فاز در بازه زمانی یافت شد
                    </p>
                  )}
                  {!tempDateFrom || !tempDateTo || dateError ? (
                    <p className="text-xs text-blue-500 mt-1">
                      آخرین فاز به صورت پیشفرض انتخاب شده است
                    </p>
                  ) : null}
                </div>

                <div>
                  <Label className="text-xs text-slate-500">نوع مشکل (چندگانه)</Label>
                  <Popover open={isIssueTypesOpen} onOpenChange={setIsIssueTypesOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start h-9 bg-white font-normal"
                      >
                        {selectedIssueTypes.length > 0 ? (
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="text-xs">انتخاب شده:</span>
                            <Badge className="bg-blue-100 text-blue-700 text-xs">
                              {selectedIssueTypes.length} مورد
                            </Badge>
                          </div>
                        ) : (
                          <span className="text-slate-500 text-sm">انتخاب نوع مشکل...</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80 p-2 max-h-80 overflow-y-auto" align="start">
                      <div className="space-y-2">
                        <div className="flex justify-between items-center border-b pb-2">
                          <span className="text-sm font-medium">انتخاب نوع مشکل</span>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-xs"
                            onClick={() => setSelectedIssueTypes([])}
                          >
                            ریست
                          </Button>
                        </div>
                        {issueTypes?.map((type) => (
                          <label
                            key={type}
                            className="flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={selectedIssueTypes.includes(type)}
                              onChange={() => toggleIssueType(type)}
                              className="w-4 h-4 rounded border-slate-300"
                            />
                            <span className="text-sm text-slate-700">{type}</span>
                          </label>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                <div>
                  <Label className="text-xs text-slate-500">نوع IP</Label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    <Button
                      size="sm"
                      variant={selectedIpTypes.includes("CGNAT") ? "default" : "outline"}
                      className={selectedIpTypes.includes("CGNAT") ? "bg-purple-600 hover:bg-purple-700" : "bg-white"}
                      onClick={() => toggleIpType("CGNAT")}
                    >
                      🌐 CGNAT
                    </Button>
                    <Button
                      size="sm"
                      variant={selectedIpTypes.includes("Static") ? "default" : "outline"}
                      className={selectedIpTypes.includes("Static") ? "bg-blue-600 hover:bg-blue-700" : "bg-white"}
                      onClick={() => toggleIpType("Static")}
                    >
                      🔒 Static
                    </Button>
                    <Button
                      size="sm"
                      variant={selectedIpTypes.includes("Dynamic") ? "default" : "outline"}
                      className={selectedIpTypes.includes("Dynamic") ? "bg-green-600 hover:bg-green-700" : "bg-white"}
                      onClick={() => toggleIpType("Dynamic")}
                    >
                      🔄 Dynamic
                    </Button>
                  </div>
                </div>

                <div>
                  <Label className="text-xs text-slate-500">شهر</Label>
                  <Select
                    value={filters.city || "all"}
                    onValueChange={(v) =>
                      setFilters((p) => ({
                        ...p,
                        city: v === "all" ? undefined : v,
                      }))
                    }
                  >
                    <SelectTrigger className="h-9 bg-white">
                      <SelectValue placeholder="همه شهرها" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">همه شهرها</SelectItem>
                      {IRAN_CITIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs text-slate-500">مرکز</Label>
                  <Input
                    className="h-9 bg-white"
                    placeholder="نام مرکز..."
                    value={filters.centerName || ""}
                    onChange={(e) =>
                      setFilters((p) => ({
                        ...p,
                        centerName: e.target.value || undefined,
                      }))
                    }
                  />
                </div>

                <div>
                  <Label className="text-xs text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> از تاریخ (میلادی)
                  </Label>
                  <Input
                    className="h-9 bg-white"
                    type="date"
                    value={tempDateFrom}
                    onChange={(e) => setTempDateFrom(e.target.value)}
                  />
                </div>

                <div>
                  <Label className="text-xs text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> تا تاریخ (میلادی)
                  </Label>
                  <Input
                    className="h-9 bg-white"
                    type="date"
                    value={tempDateTo}
                    onChange={(e) => setTempDateTo(e.target.value)}
                  />
                </div>

                {dateError && (
                  <div className="md:col-span-3 lg:col-span-4">
                    <div className="text-xs text-red-500 flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3" />
                      ⚠️ {dateError}
                    </div>
                  </div>
                )}

                <div className="md:col-span-3 lg:col-span-4">
                  <Label className="text-xs text-slate-500">جستجوی آزاد</Label>
                  <div className="relative">
                    <Search className="absolute right-3 top-2.5 w-4 h-4 text-slate-400" />
                    <Input
                      className="h-9 bg-white pr-9"
                      placeholder="شناسه، IP، سیمکارت، توضیحات..."
                      value={filters.search || ""}
                      onChange={(e) =>
                        setFilters((p) => ({
                          ...p,
                          search: e.target.value || undefined,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-4">
                <Button size="sm" variant="outline" onClick={exportToExcel}>
                  <Download className="w-4 h-4 ml-1" />
                  خروجی Excel
                </Button>
              </div>
            </CardContent>
          )}
        </Card>

        <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="text-right whitespace-nowrap">⏱ زمان</TableHead>
                  <TableHead className="text-right whitespace-nowrap">📋 نوع مشکل</TableHead>
                  <TableHead className="text-right whitespace-nowrap">📍 شهر</TableHead>
                  <TableHead className="text-right whitespace-nowrap">🏢 مرکز</TableHead>
                  <TableHead className="text-right whitespace-nowrap">🆔 شناسه/سیمکارت</TableHead>
                  <TableHead className="text-right whitespace-nowrap">🌐 IP</TableHead>
                  <TableHead className="text-right whitespace-nowrap">🏷️ نوع IP</TableHead>
                  <TableHead className="text-right whitespace-nowrap">👤 کارشناس</TableHead>
                  <TableHead className="text-right whitespace-nowrap min-w-[250px]">📝 توضیحات</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {isLoading && shouldFetch && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-12 text-slate-400">
                      ⏳ در حال بارگذاری...
                    </TableCell>
                  </TableRow>
                )}

                {!isLoading && displayFeedbacks?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-12 text-slate-400">
                      📭 هیچ فیدبکی یافت نشد
                    </TableCell>
                  </TableRow>
                )}

                {displayFeedbacks?.map((f) => (
                  <TableRow key={f.id} className="hover:bg-slate-50/50">
                    <TableCell className="text-xs whitespace-nowrap font-mono">
                      {toPersianDate(f.created_at)}
                    </TableCell>
                    <TableCell className="text-sm max-w-[200px]">
                      <span className="inline-block px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full text-xs whitespace-normal break-words">
                        {f.issue_type}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">{f.city || "—"}</TableCell>
                    <TableCell className="text-sm">{f.center_name || "—"}</TableCell>
                    <TableCell className="text-sm font-mono" dir="ltr">
                      {f.customer_id || f.sim_card_number || "—"}
                    </TableCell>
                    <TableCell className="text-sm font-mono" dir="ltr">
                      {f.customer_ip || "—"}
                    </TableCell>
                    <TableCell className="text-sm">
                      {getIpTypeIcon(getIpType(f.customer_ip))}
                    </TableCell>
                    <TableCell className="text-sm">{profiles[f.created_by] || "—"}</TableCell>
                    <TableCell className="text-sm">
                      <ExpandableDescription description={f.description} maxLength={60} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="p-3 border-t text-xs text-slate-400 text-center">
            نمایش {displayFeedbacks?.length || 0} رکورد • بروزرسانی لحظه‌ای
          </div>
        </Card>
      </div>
    </>
  );
}