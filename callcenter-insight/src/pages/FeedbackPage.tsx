import { useActivePhase } from "@/hooks/usePhases";
import { useAuth } from "@/hooks/useAuth";
import FeedbackForm from "@/components/FeedbackForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, AlertCircle, Calendar, Clock, Sparkles, Eye, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

// کامپوننت پس‌زمینه فضایی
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
    <div style={{ position: 'absolute', fontSize: '24px', left: '5%', top: '15%', animation: 'flyRight 9s linear infinite', opacity: 0.35 }}>🚀</div>
    <div style={{ position: 'absolute', fontSize: '20px', left: '88%', top: '55%', animation: 'flyLeft 11s linear infinite', opacity: 0.35 }}>🛸</div>
    <div style={{ position: 'absolute', fontSize: '22px', left: '15%', top: '75%', animation: 'flyUp 8s linear infinite', opacity: 0.35 }}>📡</div>
    <div style={{ position: 'absolute', fontSize: '18px', left: '75%', top: '25%', animation: 'flyDown 10s linear infinite', opacity: 0.35 }}>🚀</div>
    <div style={{ position: 'absolute', fontSize: '24px', left: '45%', top: '85%', animation: 'flyRight 12s linear infinite', opacity: 0.35 }}>🌐</div>
    <style>{`
      @keyframes flyRight { 0% { transform: translateX(0); opacity: 0.35; } 100% { transform: translateX(180px); opacity: 0; } }
      @keyframes flyLeft { 0% { transform: translateX(0); opacity: 0.35; } 100% { transform: translateX(-180px); opacity: 0; } }
      @keyframes flyUp { 0% { transform: translateY(0); opacity: 0.35; } 100% { transform: translateY(-140px); opacity: 0; } }
      @keyframes flyDown { 0% { transform: translateY(0); opacity: 0.35; } 100% { transform: translateY(140px); opacity: 0; } }
      @keyframes twinkle { 0%, 100% { opacity: 0.1; } 50% { opacity: 0.4; } }
    `}</style>
  </div>
);

// تبدیل تاریخ به فارسی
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

export default function FeedbackPage() {
  const { data: activePhase } = useActivePhase();
  const { role } = useAuth();
  const isShiftLead = role === "shiftlead";

  return (
    <>
      <BackgroundWithRockets />
      
      <div className="relative z-10 space-y-6 min-h-full p-5">
        {/* هدر با انیمیشن */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00] p-5 text-white shadow-xl">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.15),transparent_70%)]" />
            <div className="relative flex items-center gap-3">
              <div className="bg-white/20 p-2.5 rounded-xl backdrop-blur">
                <Activity className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-bold">📝 ثبت فیدبک جدید</h1>
                <p className="text-white/80 text-sm mt-0.5">مشکلات و بازخوردهای خود را ثبت کنید</p>
              </div>
            </div>
          </div>
        </motion.div>

        {activePhase ? (
          <>
            {/* کارت وضعیت فاز فعال - طراحی شیک و جمع‌وجور */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, delay: 0.1 }}
            >
              <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl overflow-hidden">
                <div className="h-1 w-full bg-gradient-to-r from-emerald-400 to-green-500" />
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="bg-emerald-100 p-2 rounded-xl">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">فاز فعال</p>
                        <p className="font-bold text-slate-800 text-sm">{activePhase.title}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{toPersianDate(activePhase.created_at)}</span>
                      </div>
                      <Badge className="bg-emerald-100 text-emerald-700 border border-emerald-200">
                        🟢 فعال
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* فرم ثبت فیدبک */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <FeedbackForm />
            </motion.div>
          </>
        ) : (
          // حالت بدون فاز فعال
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
          >
            <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00]" />
              
              <CardContent className="py-12 text-center">
                <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-orange-50 to-orange-100 shadow-inner">
                  <AlertCircle className="h-12 w-12 text-[#FF7A00]" />
                </div>
                
                <h2 className="text-2xl font-bold text-slate-800 mb-3">
                  ⚠️ هیچ فاز فعالی وجود ندارد
                </h2>
                
                <p className="text-slate-500 max-w-md mx-auto mb-6 leading-relaxed">
                  برای ثبت فیدبک جدید، ابتدا باید یک فاز فعال توسط سرشیفت ایجاد شود.
                  {!isShiftLead && " لطفاً با سرشیفت هماهنگ کنید."}
                </p>
                
                <div className="flex justify-center gap-3 flex-wrap">
                  <Badge className="bg-[#0057B8]/10 text-[#0057B8] px-4 py-2 text-sm">
                    🔒 بدون فاز فعال
                  </Badge>
                  <Badge className="bg-[#FF7A00]/10 text-[#FF7A00] px-4 py-2 text-sm">
                    📝 ثبت فیدبک غیرفعال
                  </Badge>
                </div>
                
                {isShiftLead && (
                  <div className="mt-8 pt-4 border-t border-slate-100">
                    <Button
                      onClick={() => window.location.href = "/phases"}
                      className="bg-gradient-to-r from-[#0057B8] to-[#0A6FD8] hover:from-[#0057B8]/90 hover:to-[#0A6FD8]/90 text-white rounded-xl px-6"
                    >
                      <Eye className="w-4 h-4 ml-2" />
                      رفتن به صفحه مدیریت فازها
                    </Button>
                    <p className="text-xs text-slate-400 mt-3">
                      ⏰ برای ایجاد فاز جدید و فعال کردن فرم ثبت فیدبک
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </>
  );
}