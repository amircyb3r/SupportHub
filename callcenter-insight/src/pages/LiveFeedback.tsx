import { useActivePhase } from "@/hooks/usePhases";
import { useFeedbacks, useFeedbackRealtime } from "@/hooks/useFeedbacks";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Activity, MapPin, Building2, User, Globe, Clock, AlertCircle, 
  RefreshCw, List, Wifi, Smartphone, Volume2, VolumeX, Calendar,
  Send
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";

// کامپوننت پس‌زمینه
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

// تابع تبدیل تاریخ میلادی به شمسی
const toPersianDate = (date: Date) => {
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(date);
};

// تابع تولید ایمیل برای Outlook
const openOutlookWithReport = (feedbacks: any[], stats: any) => {
  // محاسبه بیشترین مشکل
  let mainIssue = "مشکل نامشخص";
  const counts: Record<string, number> = {};
  feedbacks?.forEach(f => {
    if (f.issue_type) counts[f.issue_type] = (counts[f.issue_type] || 0) + 1;
  });
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (sorted[0]) mainIssue = sorted[0][0];

  // ساخت جدول با خطوط ساده
  const separator = "=".repeat(70);
  const header = "| ردیف | نوع مشکل | شهر | IP |";
  const headerLine = "|------|----------|------|-----|";
  
  const tableRows = feedbacks?.slice(0, 20).map((f, idx) => {
    const issue = (f.issue_type || "-").substring(0, 35);
    const city = (f.city || "-").substring(0, 20);
    const ip = (f.customer_ip || "-").substring(0, 25);
    return `| ${String(idx + 1).padEnd(4)} | ${issue.padEnd(35)} | ${city.padEnd(20)} | ${ip.padEnd(25)} |`;
  }).join("\n");

  const body = `
${separator}
📋 گزارش مشکلات فنی - ${toPersianDate(new Date())}
${separator}

با سلام و احترام
همکاران محترم NOC،

در حال حاضر صف فنی با افزایش غیرعادی تماس مواجه شده و عمده گزارش‌ها مربوط به ${mainIssue} می‌باشد.

با توجه به شرایط پیک ترافیک و احتمال بروز اختلال در سطح شبکه، خواهشمند است وضعیت شبکه در لایه‌های مرتبط بررسی و در صورت وجود نوسان یا مشکل سراسری اعلام فرمایید.

مستندات شامل نوع مشکلات گزارش‌شده و IPهای مرتبط به شرح زیر ارسال می‌گردد:

🔹 صف تماس:
[عکس مربوط به صف تماس در این قسمت قرار داده شود]

🔹 فیدبک کارشناسان:

${separator}
${header}
${headerLine}
${tableRows || "| - | هیچ داده‌ای وجود ندارد | - | - |"}
${separator}

در صورت مشاهده هرگونه نوسان یا Incident، اطلاع‌رسانی فرمایید تا مدیریت تماس‌ها انجام شود.

پیشاپیش از توجه و همکاری شما کمال تشکر را دارم.

با سپاس
کارشناس مرکز تماس
  `;

  const subject = encodeURIComponent(`گزارش مشکلات فنی - ${toPersianDate(new Date())}`);
  window.location.href = `mailto:noc@example.com?subject=${subject}&body=${encodeURIComponent(body)}`;
  toast.success("در حال باز کردن Outlook...");
};

export default function LiveFeedback() {
  const { data: activePhase, isLoading: phaseLoading } = useActivePhase();
  useFeedbackRealtime();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lastCount, setLastCount] = useState(0);
  const [newFeedbackCount, setNewFeedbackCount] = useState(0);
  const [newFeedbackIds, setNewFeedbackIds] = useState<Set<string>>(new Set());
  const [autoRefresh, setAutoRefresh] = useState(true);

  const { data: feedbacks, isLoading: feedbacksLoading, refetch } = useFeedbacks({
    phaseId: activePhase?.id,
  });

  // رفرش خودکار
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      refetch();
    }, 10000);
    return () => clearInterval(interval);
  }, [autoRefresh, refetch]);

  // راه‌اندازی صدا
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

  // تشخیص فیدبک جدید و پخش صدا
  useEffect(() => {
    if (feedbacks && lastCount > 0 && feedbacks.length > lastCount) {
      const newCount = feedbacks.length - lastCount;
      const newIds = feedbacks.slice(0, newCount).map(f => f.id);
      
      setNewFeedbackIds(prev => {
        const newSet = new Set(prev);
        newIds.forEach(id => newSet.add(id));
        return newSet;
      });
      setTimeout(() => {
        setNewFeedbackIds(prev => {
          const newSet = new Set(prev);
          newIds.forEach(id => newSet.delete(id));
          return newSet;
        });
      }, 3000);
      
      if (soundEnabled && audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(e => console.log("Audio error:", e));
      }
      
      setNewFeedbackCount(newCount);
      setTimeout(() => setNewFeedbackCount(0), 5000);
    }
    setLastCount(feedbacks?.length || 0);
  }, [feedbacks, lastCount, soundEnabled]);

  // محاسبه آمار
  const stats = {
    total: feedbacks?.length || 0,
    topIssue: (() => {
      const counts: Record<string, number> = {};
      feedbacks?.forEach(f => {
        if (f.issue_type) counts[f.issue_type] = (counts[f.issue_type] || 0) + 1;
      });
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      return sorted[0] ? { name: sorted[0][0], count: sorted[0][1] } : null;
    })(),
    topCity: (() => {
      const counts: Record<string, number> = {};
      feedbacks?.forEach(f => {
        if (f.city) counts[f.city] = (counts[f.city] || 0) + 1;
      });
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      return sorted[0] ? { name: sorted[0][0], count: sorted[0][1] } : null;
    })(),
  };

  if (phaseLoading) {
    return (
      <div className="relative min-h-screen flex items-center justify-center">
        <BackgroundWithRockets />
        <div className="relative z-10 bg-white/80 backdrop-blur-md rounded-2xl p-8 text-center shadow-xl">
          <RefreshCw className="w-8 h-8 text-[#0057B8] animate-spin mx-auto mb-3" />
          <p className="text-slate-600">در حال بارگذاری فاز فعال...</p>
        </div>
      </div>
    );
  }

  if (!activePhase) {
    return (
      <div className="relative min-h-screen flex items-center justify-center">
        <BackgroundWithRockets />
        <div className="relative z-10 bg-white/80 backdrop-blur-md rounded-2xl p-8 text-center shadow-xl">
          <AlertCircle className="w-12 h-12 text-[#FF7A00] mx-auto mb-3" />
          <h2 className="text-xl font-bold text-slate-800">هیچ فاز فعالی وجود ندارد</h2>
          <p className="text-slate-500 mt-2">لطفاً ابتدا یک فاز جدید ایجاد کنید</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <BackgroundWithRockets />
      
      <div className="relative z-10 space-y-6 p-5 min-h-full">
        {/* هدر */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00] p-5 text-white shadow-xl">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.15),transparent_70%)]" />
          <div className="relative flex flex-wrap justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 p-2.5 rounded-xl backdrop-blur">
                <Activity className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-bold">فیدبک زنده</h1>
                <p className="text-white/80 text-sm mt-1">مشاهده لحظه‌ای بازخوردهای ثبت‌شده</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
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
              <Button 
                size="sm" 
                variant="ghost" 
                className="bg-white/10 hover:bg-white/20 text-white" 
                onClick={() => setAutoRefresh(!autoRefresh)}
              >
                <RefreshCw className={`w-4 h-4 ${autoRefresh ? "animate-spin" : ""}`} />
              </Button>
              <Button 
                size="sm" 
                className="bg-[#FF7A00] hover:bg-[#FF7A00]/90 text-white" 
                onClick={() => openOutlookWithReport(feedbacks, stats)}
              >
                <Send className="w-4 h-4 ml-1" />
                ارسال به NOC
              </Button>
              <Badge className="bg-white/20 text-white border-white/30 text-sm px-4 py-1.5">
                🚀 {activePhase.title}
              </Badge>
            </div>
          </div>
        </div>

        {/* کارت‌های آمار */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-slate-500 text-sm">کل فیدبک‌ها</p>
                  <p className="text-2xl font-bold text-slate-800">{stats.total}</p>
                </div>
                <div className="bg-blue-100 p-2 rounded-lg"><Activity className="w-5 h-5 text-[#0057B8]" /></div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-slate-500 text-sm">تاریخ امروز</p>
                  <p className="text-base font-bold text-slate-800">{toPersianDate(new Date())}</p>
                </div>
                <div className="bg-green-100 p-2 rounded-lg"><Calendar className="w-5 h-5 text-green-600" /></div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div className="flex-1 min-w-0">
                  <p className="text-slate-500 text-sm">مشکل پرتکرار</p>
                  <p className="text-sm font-bold text-slate-800 break-words whitespace-normal">
                    {stats.topIssue?.name || "—"}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{stats.topIssue?.count || 0} مورد</p>
                </div>
                <div className="bg-orange-100 p-2 rounded-lg"><AlertCircle className="w-5 h-5 text-[#FF7A00]" /></div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* لیست فیدبک‌ها */}
        <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg overflow-hidden">
          <CardHeader className="pb-3 border-b bg-slate-50/50">
            <CardTitle className="flex items-center gap-2 text-slate-800">
              <List className="w-5 h-5 text-[#0057B8]" />
              فیدبک‌های ثبت‌شده
              <Badge className="bg-[#0057B8] text-white mr-2">{stats.total}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {feedbacksLoading ? (
              <div className="flex items-center justify-center py-12">
                <RefreshCw className="w-6 h-6 text-[#0057B8] animate-spin" />
                <span className="mr-2 text-slate-500">در حال دریافت فیدبک‌ها...</span>
              </div>
            ) : feedbacks?.length ? (
              <div className="divide-y divide-slate-100">
                {feedbacks.map((item) => {
                  const isNew = newFeedbackIds.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`p-4 transition-all duration-300 hover:bg-slate-50/50 ${
                        isNew ? "bg-gradient-to-r from-blue-50 to-orange-50/50" : ""
                      }`}
                    >
                      <div className="flex flex-wrap justify-between items-start gap-3 mb-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100">
                            {item.issue_type}
                          </Badge>
                          {item.city && (
                            <Badge variant="outline" className="text-slate-600">
                              <MapPin className="w-3 h-3 ml-1" /> {item.city}
                            </Badge>
                          )}
                          {isNew && (
                            <Badge className="bg-green-100 text-green-700 animate-pulse">
                              🆕 جدید
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-slate-400">
                          <Clock className="w-3 h-3" />
                          {new Date(item.created_at).toLocaleString("fa-IR")}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                        {item.center_name && (
                          <div className="flex items-center gap-2 text-slate-600">
                            <Building2 className="w-4 h-4 text-slate-400" />
                            <span className="text-xs">{item.center_name}</span>
                          </div>
                        )}
                        {(item.customer_id || item.sim_card_number) && (
                          <div className="flex items-center gap-2 text-slate-600">
                            <User className="w-4 h-4 text-slate-400" />
                            <span className="text-xs font-mono">{item.customer_id || item.sim_card_number}</span>
                          </div>
                        )}
                        {item.customer_ip && (
                          <div className="flex items-center gap-2 text-slate-600">
                            <Globe className="w-4 h-4 text-slate-400" />
                            <span className="text-xs font-mono">{item.customer_ip}</span>
                          </div>
                        )}
                        {item.connected_operator && (
                          <div className="flex items-center gap-2 text-slate-600">
                            <Smartphone className="w-4 h-4 text-slate-400" />
                            <span className="text-xs">{item.connected_operator}</span>
                          </div>
                        )}
                      </div>

                      {item.description && (
                        <div className="mt-3 pt-2 border-t border-slate-100 text-sm text-slate-500">
                          <p className="text-xs">{item.description}</p>
                        </div>
                      )}

                      {item.area && (
                        <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                          <Wifi className="w-3 h-3" />
                          <span>ناحیه: {item.area}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 text-slate-400">
                <Activity className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>هنوز هیچ فیدبکی برای این فاز ثبت نشده است</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}