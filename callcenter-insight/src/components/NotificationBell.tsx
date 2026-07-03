// components/NotificationBell.tsx
import { useState, useEffect, useRef } from "react";
import { Bell, CheckCheck, Trash2, X, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { usePhaseNotification } from "@/hooks/usePhaseNotification";

export function NotificationBell() {
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearAll } = usePhaseNotification();
  const [open, setOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // تنظیم صدای پیشفرض
  useEffect(() => {
    try {
      audioRef.current = new Audio("/notification (3).mp3");
      audioRef.current.volume = 0.5;
    } catch (err) {
      console.log("صدای نوتیفیکیشن تنظیم نشد:", err);
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    if (diff < 60000) return "لحظاتی پیش";
    if (diff < 3600000) return `${Math.floor(diff / 60000)} دقیقه پیش`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} ساعت پیش`;
    return date.toLocaleDateString("fa-IR");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative rounded-full hover:bg-white/20 transition-all"
          title="اعلان‌های فاز جدید"
        >
          <Bell className="h-5 w-5 text-white" />
          {unreadCount > 0 && (
            <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 bg-red-500 text-white text-[10px] font-bold border-2 border-white animate-pulse">
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      
      <PopoverContent className="w-80 p-0 rounded-2xl shadow-xl border-0" align="end">
        <div className="flex items-center justify-between p-3 border-b bg-gradient-to-r from-[#0057B8]/10 to-[#FF7A00]/10 rounded-t-2xl">
          <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#0057B8]" />
            اعلان‌ها
            {unreadCount > 0 && (
              <Badge className="bg-red-500 text-white text-[10px] px-1.5 py-0.5">{unreadCount} جدید</Badge>
            )}
          </h3>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="h-7 px-2 text-[10px]"
              title={soundEnabled ? "غیرفعال کردن صدا" : "فعال کردن صدا"}
            >
              {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
            </Button>
            {notifications.length > 0 && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={markAllAsRead}
                  className="h-7 px-2 text-[10px]"
                  title="علامت زدن همه به عنوان خوانده شده"
                >
                  <CheckCheck className="w-3 h-3 ml-1" />
                  همه
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearAll}
                  className="h-7 px-2 text-[10px] text-red-500 hover:text-red-600 hover:bg-red-50"
                  title="حذف همه اعلان‌ها"
                >
                  <Trash2 className="w-3 h-3 ml-1" />
                  حذف
                </Button>
              </>
            )}
          </div>
        </div>
        
        <ScrollArea className="max-h-80">
          {notifications.length === 0 ? (
            <div className="py-10 text-center text-slate-400">
              <Bell className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-xs font-medium">هیچ اعلانی وجود ندارد</p>
              <p className="text-[10px] text-slate-400 mt-1">با ایجاد فاز جدید، اعلان دریافت خواهید کرد</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={cn(
                    "p-3 cursor-pointer transition-all duration-200 hover:bg-slate-50",
                    !notif.read && "bg-blue-50/70 hover:bg-blue-100/70"
                  )}
                  onClick={() => markAsRead(notif.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-800 line-clamp-2 leading-relaxed">
                        {notif.message}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-1.5 flex items-center gap-1">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-slate-300" />
                        {formatTime(notif.timestamp)}
                      </p>
                    </div>
                    {!notif.read && (
                      <div className="w-2.5 h-2.5 rounded-full bg-red-500 mt-1 shrink-0 animate-pulse" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
        
        {notifications.length > 0 && (
          <div className="p-2 border-t bg-slate-50/80 rounded-b-2xl">
            <Button
              variant="link"
              size="sm"
              className="w-full text-[11px] text-[#0057B8] hover:text-[#0057B8]/80"
              onClick={() => {
                setOpen(false);
                window.location.href = "/phases";
              }}
            >
              مشاهده همه فازها
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}