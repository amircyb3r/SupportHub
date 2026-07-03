// components/GlobalNotification.tsx
import { useState, useEffect, useRef } from "react";
import { Bell, X, AlertCircle, Mail, Eye, Vote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useSocket } from "@/hooks/useSocket";
import { useAuth } from "@/hooks/useAuth";

interface Notification {
  id: number;
  phaseId?: string;
  pollId?: string;
  title: string;
  message: string;
  timestamp: string;
  type?: "phase" | "incident" | "poll";
  incidentId?: string;
  issue_type?: string;
  city?: string;
  feedback_count?: number;
}

// ========== نمایش نوتیفیکیشن دسکتاپ ==========
// 🔥 اصلاح: این تابع الان لاگ تشخیصی داره و دو تا از رایج‌ترین دلایلی که
// نوتیف دسکتاپ علی‌رغم اجرا شدن کد، هیچی نشون نمی‌ده رو پوشش می‌ده:
//
// ۱) Notification.permission مقدار "granted" نیست — اکثر مرورگرهای جدید
//    (Chrome/Edge) دیگه به درخواست خودکار requestPermission() که بدون
//    کلیک مستقیم کاربر صدا زده بشه جواب نمی‌دن (سایلنت رد می‌کنن یا
//    اصلاً پاپ‌آپ اجازه رو نشون نمی‌دن). این یعنی اگه کاربر تا حالا
//    خودش رو دکمه‌ی زنگوله کلیک نکرده باشه، permission همیشه "default"
//    می‌مونه و این تابع فقط یه requestPermission ساکت صدا می‌زنه که
//    هیچ پاپ‌آپی نشون نمی‌ده.
//
// ۲) window.isSecureContext فالسه — یعنی سایت روی http (نه https و نه
//    localhost) سرو می‌شه. در این حالت کل Notification API توسط مرورگر
//    قفله و Notification.permission همیشه "denied" برمی‌گرده، فارغ از
//    اینکه کاربر چیکار کنه. این یه محدودیت امنیتی مرورگره و فقط با سرو
//    کردن سایت روی https (حتی self-signed) حل می‌شه.
const showDesktopNotification = (title: string, message: string) => {
  if (!("Notification" in window)) {
    console.warn("🔕 این مرورگر اصلاً از Notification API پشتیبانی نمی‌کنه.");
    return;
  }

  if (!window.isSecureContext) {
    console.warn(
      "🔕 نوتیف دسکتاپ کار نمی‌کنه چون سایت روی secure context (https یا localhost) سرو نمی‌شه. " +
      "مرورگر برای امنیت، Notification API رو روی http غیرفعال می‌کنه."
    );
    return;
  }

  try {
    if (Notification.permission === "granted") {
      const notification = new Notification(title, {
        body: message,
        icon: "/Shatel_Logo.png",
        silent: false,
      });
      notification.onclick = () => window.focus();
      setTimeout(() => notification.close(), 10000);
    } else if (Notification.permission === "default") {
      console.warn(
        "🔕 اجازه‌ی نوتیف هنوز گرفته نشده (permission === 'default'). " +
        "چون این فراخوانی از داخل یه ایونت سوکته نه کلیک مستقیم کاربر، مرورگر " +
        "ممکنه پاپ‌آپ اجازه رو نشون نده. باید کاربر خودش با کلیک روی یه دکمه " +
        "(مثل زنگوله توی چت) اجازه رو صریحاً تایید کنه."
      );
    } else {
      console.warn("🔕 کاربر قبلاً اجازه‌ی نوتیف رو رد کرده (permission === 'denied'). فقط از تنظیمات مرورگر قابل تغییره.");
    }
  } catch (err) {
    console.error("🔕 خطا در نمایش نوتیف دسکتاپ:", err);
  }
};

// ========== صدای بوق ساده ==========
const playSound = () => {
  try {
    const audio = new Audio("/notification (3).mp3");
    audio.volume = 0.8;
    audio.play().catch(() => {});
  } catch (err) {}
};

// ========== صدای هشدار برای Incident ==========
const playAlertSound = () => {
  try {
    const audio = new Audio("/alert.mp3");
    audio.volume = 0.8;
    audio.play().catch(() => {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        const audioContext = new AudioContextClass();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        oscillator.frequency.value = 1046.5;
        gainNode.gain.value = 0.4;
        oscillator.start();
        gainNode.gain.exponentialRampToValueAtTime(0.00001, audioContext.currentTime + 0.8);
        oscillator.stop(audioContext.currentTime + 0.8);
        if (audioContext.state === 'suspended') audioContext.resume();
      }
    });
  } catch (err) {}
};

// ========== ارسال ایمیل به Outlook با قالب آماده ==========
const sendEmailToTeam = (incident: any) => {
  const team = incident.issue_type?.includes("سرعت") ? "NOC" 
               : incident.issue_type?.includes("اینترنت") ? "NOC"
               : "تیم مربوطه";
  
  const subject = encodeURIComponent(`[Auto-Incident] ${incident.feedback_count}x ${incident.issue_type} در ${incident.city}`);
  
  const body = encodeURIComponent(`
⚠️ گزارش خودکار رخداد (Auto-Incident)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📊 خلاصه رخداد:
─────────────────────────────────────────
• نوع مشکل: ${incident.issue_type}
• شهر: ${incident.city}
• تعداد فیدبک‌های مشابه: ${incident.feedback_count}
• زمان تشخیص: ${new Date().toLocaleString("fa-IR")}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔍 جزئیات فیدبک‌ها:
─────────────────────────────────────────
${incident.feedbackDetails || "در حال بارگیری..."}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🎯 اقدام پیشنهادی:
─────────────────────────────────────────
1. بررسی وضعیت شبکه در شهر ${incident.city}
2. بررسی تجهیزات مراکز مرتبط
3. بررسی لاگ‌های سیستم در بازه زمانی اعلام شده
4. در صورت نیاز، اطلاع‌رسانی به مشتریان

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

این ایمیل به صورت خودکار توسط سیستم Auto-Incident ارسال شده است.
لطفاً در اسرع وقت بررسی فرمایید.

📋 لینک مشاهده در داشبورد:
http://localhost:8080/incidents

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  `);
  
  window.location.href = `mailto:noc@shatel.ir?subject=${subject}&body=${body}`;
  toast.success("در حال باز کردن Outlook...");
};

export function GlobalNotification() {
  const { socket } = useSocket();
  const { user } = useAuth();
  const [latestNotif, setLatestNotif] = useState<Notification | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isIncident, setIsIncident] = useState(false);
  const [isPoll, setIsPoll] = useState(false);
  const [incidentDetails, setIncidentDetails] = useState<any>(null);
  const bannerTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // دریافت جزئیات کامل Incident
  const fetchIncidentDetails = async (incidentId: string) => {
    try {
      const res = await fetch(`/api/incidents/${incidentId}`);
      const data = await res.json();
      setIncidentDetails(data);
      return data;
    } catch (err) {
      console.error("Error fetching incident details:", err);
      return null;
    }
  };

  // 🔥 اصلاح: درخواست خودکار requestPermission() بدون کلیک کاربر توی
  // مرورگرهای جدید عملاً هیچ کاری نمی‌کنه (نه پاپ‌آپ نشون می‌ده، نه رد
  // می‌کنه؛ permission همون "default" می‌مونه برای همیشه). به‌جاش یه
  // toast واقعی با دکمه نشون می‌دیم؛ کلیک روی دکمه یه user gesture واقعیه
  // و مرورگر بهش جواب می‌ده.
  useEffect(() => {
    if (!("Notification" in window) || !window.isSecureContext) return;
    if (Notification.permission !== "default") return;

    const t = setTimeout(() => {
      toast("اعلان‌های دسکتاپ رو فعال کن", {
        description: "تا وقتی پیام جدید میاد، حتی بیرون از این تب هم متوجه بشی.",
        duration: 15000,
        action: {
          label: "فعال‌سازی",
          onClick: () => {
            Notification.requestPermission().then((perm) => {
              if (perm === "granted") {
                toast.success("اعلان‌های دسکتاپ فعال شد ✅");
              } else if (perm === "denied") {
                toast.error("اعلان‌ها رد شد. برای فعال‌سازی دوباره باید از تنظیمات مرورگر تغییرش بدی.");
              }
            });
          },
        },
      });
    }, 2000); // کمی تاخیر تا اول صفحه لود بشه و تجربه کاربری بهتر باشه

    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!socket) return;

    // نوتیفیکیشن معمولی (فاز جدید و نظرسنجی)
    socket.on("new-notification", (notification: Notification) => {
      playSound();
      
      if (notification.type === "poll") {
        showDesktopNotification("📊 نظرسنجی جدید", notification.message);
        setLatestNotif(notification);
        setIsIncident(false);
        setIsPoll(true);
        setShowBanner(true);
        
        if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
        bannerTimeoutRef.current = setTimeout(() => setShowBanner(false), 10000);
        
        // ✅ بدون action - فقط نمایش اطلاع
        toast.info(`📊 نظرسنجی جدید`, {
          duration: 10000,
          description: notification.message,
        });
      } 
      else if (notification.type === "phase") {
        showDesktopNotification("📢 فاز جدید", notification.message);
        setLatestNotif({ ...notification, type: "phase" });
        setIsIncident(false);
        setIsPoll(false);
        setShowBanner(true);
        
        if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
        bannerTimeoutRef.current = setTimeout(() => setShowBanner(false), 8000);
        
        toast.info(`📢 فاز جدید: ${notification.title}`, {
          duration: 8000,
          description: "لطفاً برای ثبت فیدبک اقدام کنید.",
        });
      }
    });

    // هشدار Incident
    socket.on("incident-alert", async (incident: any) => {
      console.log("🚨 دریافت هشدار Incident:", incident);
      
      const details = await fetchIncidentDetails(incident.incidentId);
      
      playAlertSound();
      showDesktopNotification("🚨 هشدار بحرانی!", incident.message);
      
      setIncidentDetails(details);
      setLatestNotif({
        id: incident.id,
        phaseId: incident.incidentId,
        title: incident.title,
        message: incident.message,
        timestamp: incident.timestamp,
        type: "incident",
        incidentId: incident.incidentId,
        issue_type: details?.issue_type,
        city: details?.city,
        feedback_count: details?.feedback_count,
      });
      setIsIncident(true);
      setIsPoll(false);
      setShowBanner(true);
      
      if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
      bannerTimeoutRef.current = setTimeout(() => setShowBanner(false), 20000);
      
      toast.error(incident.message, {
        duration: 20000,
        description: `${details?.feedback_count} فیدبک مشابه در ${details?.city}`,
        action: {
          label: "مشاهده",
          onClick: () => window.location.href = "/incidents",
        },
      });
    });

    // ── نوتیف دسکتاپ برای پیام‌های چت ──
    // 🔥 این بخش جدید اضافه شد: قبلاً نوتیف دسکتاپ پیام‌های چت فقط داخل
    // ChatRoom.tsx پیاده‌سازی شده بود؛ یعنی فقط وقتی کاربر همون لحظه
    // صفحه چت رو باز داشت کار می‌کرد و وقتی روی صفحه‌های دیگه‌ی سایت بود
    // (یا حتی صفحه چت رو اصلاً مونت نکرده بود)، هیچ نوتیفی نمی‌رفت.
    // GlobalNotification همیشه (در کل اپ) مونته، پس اینجا درست‌ترین جاست.
    socket.on("new_chat_message", (msg: any) => {
      // پیام خودِ کاربر رو نباید به خودش نوتیف بده
      if (!msg || String(msg.sender_id) === String(user?.id)) return;

      const senderName =
        msg.sender?.full_name || msg.sender_full_name || msg.sender_username || "پیام جدید";
      const preview = (msg.content || "").slice(0, 100);

      playSound();
      showDesktopNotification(senderName, preview);

      toast.message(senderName, {
        duration: 6000,
        description: preview,
        action: {
          label: "مشاهده",
          onClick: () => {
            // مسیر صفحه چت رو با مسیر واقعی پروژه‌ت هماهنگ کن اگه فرق داره
            window.location.href = "/chat";
          },
        },
      });
    });

    return () => {
      socket.off("new-notification");
      socket.off("incident-alert");
      socket.off("new_chat_message");
      if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
    };
  }, [socket, user?.id]);

  const handleSendEmail = () => {
    if (incidentDetails) {
      sendEmailToTeam(incidentDetails);
    } else if (latestNotif?.incidentId) {
      fetchIncidentDetails(latestNotif.incidentId).then(details => {
        sendEmailToTeam(details);
      });
    }
  };

  const getBannerColor = () => {
    if (isIncident) return "from-red-600 to-red-800";
    if (isPoll) return "from-purple-600 to-indigo-600";
    return "from-[#0057B8] to-[#FF7A00]";
  };

  const getIcon = () => {
    if (isIncident) return <AlertCircle className="w-5 h-5 text-white" />;
    if (isPoll) return <Vote className="w-5 h-5 text-white" />;
    return <Bell className="w-5 h-5 text-white" />;
  };

  return (
    <>
      {showBanner && latestNotif && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-md animate-in slide-in-from-top-5 duration-300">
          <div className={`relative rounded-2xl shadow-2xl border border-white/20 overflow-hidden bg-gradient-to-r ${getBannerColor()}`}>
            <div className="relative p-4">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0">
                  <div className={`w-10 h-10 rounded-full bg-white/20 flex items-center justify-center ${!isIncident && "animate-pulse"}`}>
                    {getIcon()}
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="text-white font-bold text-sm">
                      {isIncident ? "🚨 هشدار بحرانی!" : isPoll ? "📊 نظرسنجی جدید" : "📢 فاز جدید ایجاد شد!"}
                    </h4>
                    {isIncident && (
                      <span className="inline-block w-2 h-2 rounded-full bg-red-300 animate-pulse" />
                    )}
                  </div>
                  <p className="text-white/90 text-sm font-medium mt-1 leading-relaxed">
                    {latestNotif.message}
                  </p>
                  {isIncident && incidentDetails && (
                    <div className="mt-2 text-white/80 text-xs space-y-1">
                      <p>📍 {incidentDetails.city} | 📊 {incidentDetails.feedback_count} فیدبک</p>
                      <p>📋 {incidentDetails.issue_type}</p>
                    </div>
                  )}
                  <div className="flex gap-2 mt-3">
                    {/* ✅ فقط برای incident و phase دکمه نمایش داده بشه، برای poll نه */}
                    {!isPoll && (
                      <Button
                        size="sm"
                        className="bg-white text-slate-800 hover:bg-white/90 h-7 px-3 text-xs rounded-full"
                        onClick={() => {
                          if (isIncident) {
                            window.location.href = "/incidents";
                          } else {
                            window.location.href = "/phases";
                          }
                          setShowBanner(false);
                        }}
                      >
                        <Eye className="w-3.5 h-3.5 ml-1" />
                        {isIncident ? "مشاهده جزئیات" : "مشاهده فازها"}
                      </Button>
                    )}
                    {isIncident && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="bg-white/20 hover:bg-white/30 text-white h-7 px-3 text-xs rounded-full"
                        onClick={handleSendEmail}
                      >
                        <Mail className="w-3.5 h-3.5 ml-1" />
                        ارسال ایمیل به واحد مربوطه
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-white/80 hover:text-white hover:bg-white/20 h-7 w-7 rounded-full shrink-0"
                      onClick={() => setShowBanner(false)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/30">
                <div className="h-full bg-white animate-shrink rounded-full" />
              </div>
            </div>
          </div>
          <style>{`
            @keyframes shrink {
              from { width: 100%; }
              to { width: 0%; }
            }
            @keyframes slide-in-from-top-5 {
              from { transform: translateY(-20px); opacity: 0; }
              to { transform: translateY(0); opacity: 1; }
            }
            .animate-shrink { animation: shrink 10s linear forwards; }
            .animate-in { animation: slide-in-from-top-5 0.3s ease-out; }
          `}</style>
        </div>
      )}
    </>
  );
}