// hooks/usePhaseNotification.ts
import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";

export interface PhaseNotification {
  id: number;
  phaseId: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

// ========== صدای بوق ==========
let lastPlayedTime = 0;
const playNotificationSound = () => {
  const now = Date.now();
  if (now - lastPlayedTime < 3000) return;
  lastPlayedTime = now;
  
  try {
    const audio = new Audio("/notification (3).mp3");
    audio.volume = 0.7;
    audio.play().catch(() => {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          const audioContext = new AudioContextClass();
          const oscillator = audioContext.createOscillator();
          const gainNode = audioContext.createGain();
          oscillator.connect(gainNode);
          gainNode.connect(audioContext.destination);
          oscillator.frequency.value = 880;
          gainNode.gain.value = 0.3;
          oscillator.start();
          gainNode.gain.exponentialRampToValueAtTime(0.00001, audioContext.currentTime + 0.5);
          oscillator.stop(audioContext.currentTime + 0.5);
          if (audioContext.state === 'suspended') audioContext.resume();
        }
      } catch (e) {}
    });
  } catch (err) {}
};

// کلید برای ذخیره آخرین نوتیفیکیشن دیده شده (PER USER)
const getLastSeenKey = () => {
  const userId = localStorage.getItem('user_id') || 'anonymous';
  return `last_seen_notification_${userId}`;
};

const getLastSeenId = (): number => {
  const stored = localStorage.getItem(getLastSeenKey());
  return stored ? parseInt(stored, 10) : 0;
};

const setLastSeenId = (id: number) => {
  localStorage.setItem(getLastSeenKey(), id.toString());
};

// کلید برای ذخیره نوتیفیکیشن‌های خوانده شده (PER USER)
const getReadKey = () => {
  const userId = localStorage.getItem('user_id') || 'anonymous';
  return `read_notifications_${userId}`;
};

export function usePhaseNotification() {
  const [notifications, setNotifications] = useState<PhaseNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showPanel, setShowPanel] = useState(false);
  const lastSeenIdRef = useRef<number>(getLastSeenId());
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // بارگذاری نوتیفیکیشن‌ها از API
  const loadNotifications = useCallback(async () => {
    try {
      const token = localStorage.getItem("local_auth_token");
      if (!token) {
        console.log("⚠️ No token found, skipping notification fetch");
        return;
      }

      // دریافت نوتیفیکیشن‌ها از بک‌اند با توکن
      const response = await fetch('/api/notifications', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      });
      
      if (!response.ok) throw new Error('خطا در دریافت نوتیفیکیشن');
      
      const allNotifications: PhaseNotification[] = await response.json();
      
      // دریافت لیست نوتیفیکیشن‌های خوانده شده این کاربر
      const readKey = getReadKey();
      const readIds = JSON.parse(localStorage.getItem(readKey) || '[]');
      
      // علامت‌گذاری خوانده شده‌ها
      const notificationsWithReadStatus = allNotifications.map(n => ({
        ...n,
        read: readIds.includes(n.id)
      }));
      
      setNotifications(notificationsWithReadStatus);
      
      // پیدا کردن نوتیفیکیشن‌های جدید
      const newNotifications = notificationsWithReadStatus.filter(n => n.id > lastSeenIdRef.current && !n.read);
      
      if (newNotifications.length > 0) {
        const latest = newNotifications[newNotifications.length - 1];
        
        // پخش صدا
        playNotificationSound();
        
        // نمایش toast
        toast.info(`📢 فاز جدید: ${latest.title}`, {
          duration: 10000,
          description: "برای ثبت فیدبک کلیک کنید.",
          action: {
            label: "مشاهده",
            onClick: () => {
              window.location.href = "/phases";
            },
          },
        });
        
        // آپدیت lastSeenId
        const maxId = Math.max(...notificationsWithReadStatus.map(n => n.id));
        lastSeenIdRef.current = maxId;
        setLastSeenId(maxId);
      }
      
      // محاسبه تعداد خوانده نشده
      const unread = notificationsWithReadStatus.filter(n => !n.read).length;
      setUnreadCount(unread);
      
    } catch (err) {
      console.error("خطا در دریافت نوتیفیکیشن:", err);
    }
  }, []);

  // Polling هر 3 ثانیه
  useEffect(() => {
    loadNotifications();
    pollingIntervalRef.current = setInterval(loadNotifications, 3000);
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, [loadNotifications]);

  const markAsRead = useCallback(async (id: number) => {
    const token = localStorage.getItem("local_auth_token");
    
    // ذخیره در localStorage مخصوص کاربر
    const readKey = getReadKey();
    const readIds = JSON.parse(localStorage.getItem(readKey) || '[]');
    if (!readIds.includes(id)) {
      readIds.push(id);
      localStorage.setItem(readKey, JSON.stringify(readIds));
    }
    
    // به‌روزرسانی state
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    setUnreadCount(prev => Math.max(0, prev - 1));
    
    // ارسال به بک‌اند (اختیاری)
    if (token) {
      try {
        await fetch(`/api/notifications/${id}/read`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
        });
      } catch (err) {
        console.error("خطا در ثبت خوانده شده:", err);
      }
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    const token = localStorage.getItem("local_auth_token");
    const readKey = getReadKey();
    const allIds = notifications.map(n => n.id);
    localStorage.setItem(readKey, JSON.stringify(allIds));
    
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setUnreadCount(0);
    
    if (token) {
      try {
        await fetch('/api/notifications/mark-all-read', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({ notificationIds: allIds })
        });
      } catch (err) {
        console.error("خطا در ثبت همه خوانده شده:", err);
      }
    }
  }, [notifications]);

  const clearAll = useCallback(() => {
    const readKey = getReadKey();
    localStorage.setItem(readKey, JSON.stringify([]));
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  return {
    notifications,
    unreadCount,
    showPanel,
    setShowPanel,
    markAsRead,
    markAllAsRead,
    clearAll,
  };
}