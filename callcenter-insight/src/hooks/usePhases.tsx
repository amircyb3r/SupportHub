import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// const API_BASE = "http://localhost:3001";  // کامنت کن
const API_BASE = "http://84.241.51.65:3001";   // اضافه کن با IP خودت
export interface Phase {
  id: string;
  title: string;
  status: string;
  created_at: string;
  closed_at: string | null;
  created_by: string | null;
  ai_summary?: string | null;
}

async function parseJson<T>(res: Response): Promise<T> {
  let data: any = null;

  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message = data?.error || data?.message || `HTTP ${res.status}`;
    throw new Error(message);
  }

  return data as T;
}

// ========== تابع پخش صدای بوق (فقط برای کاربر ایجاد‌کننده فاز) ==========
const playNotificationSound = () => {
  try {
    const audio = new Audio("/notification (3).mp3");
    audio.volume = 0.7;
    audio.play().catch((err) => {
      console.log("صدا پخش نشد، استفاده از Web Audio API:", err);
      playSimpleBeep();
    });
  } catch (err) {
    playSimpleBeep();
  }
};

const playSimpleBeep = () => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    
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
    
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
  } catch (err) {
    console.log("Web Audio API پشتیبانی نمی‌شود");
  }
};

// ========== تابع ارسال نوتیفیکیشن به بک‌اند ==========
const sendPhaseNotificationToBackend = async (phaseTitle: string, phaseId: string) => {
  try {
    const token = localStorage.getItem("local_auth_token");
    
    const response = await fetch(`${API_BASE}/api/notifications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        phaseId: phaseId,
        title: phaseTitle,
        message: `📢 فاز جدید "${phaseTitle}" ایجاد شد. لطفاً فیدبک‌های خود را ثبت کنید.`
      }),
    });

    if (!response.ok) {
      throw new Error("خطا در ارسال نوتیفیکیشن");
    }

    console.log("✅ نوتیفیکیشن به بک‌اند ارسال شد");
    return { success: true };
  } catch (err) {
    console.error("❌ خطا در ارسال نوتیفیکیشن به بک‌اند:", err);
    return { success: false, error: err };
  }
};

export function usePhases(limit = 20) {
  return useQuery({
    queryKey: ["phases", limit],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/api/phases?limit=${limit}`, {
        credentials: "include",
      });
      return parseJson<Phase[]>(res);
    },
    staleTime: 60_000,
  });
}

export function useLatestPhases(limit = 10) {
  return useQuery({
    queryKey: ["latest-phases", limit],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/api/phases?limit=${limit}`, {
        credentials: "include",
      });
      return parseJson<Phase[]>(res);
    },
    staleTime: 60_000,
  });
}

export function useActivePhase() {
  return useQuery({
    queryKey: ["active-phase"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/api/phases/active`, {
        credentials: "include",
      });
      return parseJson<Phase | null>(res);
    },
    staleTime: 30_000,
  });
}

export function useCreatePhase() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (title: string) => {
      const trimmed = title.trim();
      if (!trimmed) throw new Error("عنوان فاز الزامی است");

      const res = await fetch(`${API_BASE}/api/phases`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });

      return parseJson<Phase>(res);
    },
    onSuccess: async (data, title) => {
      qc.invalidateQueries({ queryKey: ["phases"] });
      qc.invalidateQueries({ queryKey: ["latest-phases"] });
      qc.invalidateQueries({ queryKey: ["active-phase"] });
      
      // 🎯 ارسال نوتیفیکیشن به بک‌اند برای همه کاربران
      await sendPhaseNotificationToBackend(title, data.id);
      
      // پخش صدا برای خود سرشیفت (اختیاری)
      playNotificationSound();
      
      toast.success(`✅ فاز "${title}" ایجاد شد`, {
        duration: 5000,
        description: "🔔 به همه کارشناسان اعلان ارسال شد.",
      });
    },
    onError: (error: Error) => {
      toast.error(error.message || "خطا در ایجاد فاز");
    },
  });
}

export function useClosePhase() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (phaseId: string) => {
      toast.loading("در حال بستن فاز و تحلیل داده‌ها...", { id: "close-phase" });

      const res = await fetch(`${API_BASE}/api/phases/${phaseId}/close`, {
        method: "POST",
        credentials: "include",
      });

      return parseJson<Phase>(res);
    },
    onSuccess: () => {
      toast.success("فاز با موفقیت بسته شد", { id: "close-phase" });
      qc.invalidateQueries({ queryKey: ["phases"] });
      qc.invalidateQueries({ queryKey: ["latest-phases"] });
      qc.invalidateQueries({ queryKey: ["active-phase"] });
    },
    onError: (error: Error) => {
      toast.error(error.message || "خطا در بستن فاز", { id: "close-phase" });
    },
  });
}