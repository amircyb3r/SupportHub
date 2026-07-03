// src/hooks/usePoll.ts
import { useState, useEffect, useCallback } from "react";
import { Poll, PollResponse, PollType } from "@/types/poll";
import { useAuth } from "./useAuth";
import { toast } from "sonner";
import api from "@/lib/api";

// تابع کمکی برای تبدیل snake_case به camelCase در کل شیء
const toCamelCase = (obj: any): any => {
  if (obj === null || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(toCamelCase);
  
  const newObj: any = {};
  for (const key in obj) {
    const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
    newObj[camelKey] = toCamelCase(obj[key]);
  }
  return newObj;
};

export function usePoll() {
  const { user } = useAuth();
  const [activePoll, setActivePoll] = useState<Poll | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [userResponse, setUserResponse] = useState<PollResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [historyPolls, setHistoryPolls] = useState<Poll[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);

  // فقط نظرسنجی فعال رو میگیره (1 رکورد)
  const fetchActivePoll = useCallback(async () => {
    try {
      const activeRes = await api.get("/polls/active");
      const active = activeRes.data ? toCamelCase(activeRes.data) : null;
      setActivePoll(active);

      if (active && user) {
        const responses = active.responses || [];
        const voted = responses.some((r: PollResponse) => r.userId === user.id);
        
        if (active.allowMultipleVotes === true) {
          setHasVoted(false);
          setUserResponse(null);
        } else {
          setHasVoted(voted);
          setUserResponse(responses.find((r: PollResponse) => r.userId === user.id) || null);
        }
      } else {
        setHasVoted(false);
        setUserResponse(null);
      }
    } catch (error: any) {
      console.error("🔴 Error fetching active poll:", error);
    }
  }, [user]);

  // فقط تاریخچه رو با صفحه‌بندی 10 تایی میگیره
  const fetchHistory = useCallback(async (
    limit: number = 10,
    offset: number = 0,
    search?: string,
    startDate?: string,
    endDate?: string
  ) => {
    setHistoryLoading(true);
    try {
      const params: any = { limit, offset };
      if (search) params.search = search;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      
      const response = await api.get("/polls/history", { params });
      const data = response.data;
      const history = toCamelCase(data.polls || []);
      
      if (offset === 0) {
        setHistoryPolls(history);
      } else {
        setHistoryPolls(prev => [...prev, ...history]);
      }
      
      setHistoryTotal(data.total || 0);
      setHistoryHasMore(data.hasMore || false);
      
      return { polls: history, total: data.total, hasMore: data.hasMore };
    } catch (error: any) {
      console.error("🔴 Error fetching history:", error);
      toast.error("خطا در دریافت تاریخچه نظرسنجی‌ها");
      return { polls: [], total: 0, hasMore: false };
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  // بارگذاری اولیه (10 تای اول)
  const loadInitialHistory = useCallback(() => {
    return fetchHistory(10, 0);
  }, [fetchHistory]);

  // بارگذاری 10 تای بعدی
  const loadMoreHistory = useCallback(() => {
    if (!historyHasMore || historyLoading) return;
    return fetchHistory(10, historyPolls.length);
  }, [fetchHistory, historyHasMore, historyLoading, historyPolls.length]);

  // رفرش کل دیتا (فقط فعال و 10 تای اول تاریخچه)
  const refreshData = useCallback(async () => {
    setIsLoading(true);
    await Promise.all([fetchActivePoll(), loadInitialHistory()]);
    setIsLoading(false);
  }, [fetchActivePoll, loadInitialHistory]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const createPoll = async (
    question: string,
    type: PollType,
    options?: string[],
    allowMultipleVotes?: boolean
  ) => {
    if (!user) {
      toast.error("برای ایجاد نظرسنجی باید وارد شوید");
      return false;
    }

    try {
      let pollOptions = undefined;
      if (type === "multiple" && options && options.length >= 2) {
        pollOptions = options.filter(opt => opt.trim()).map((opt, idx) => ({ id: idx.toString(), text: opt }));
      }
      if (type === "yesno") {
        pollOptions = [{ id: "yes", text: "✅ بله" }, { id: "no", text: "❌ خیر" }];
      }

      const payload: any = { question, type };
      if (pollOptions) payload.options = pollOptions;
      payload.allowMultipleVotes = allowMultipleVotes === true;

      const response = await api.post("/polls", payload);
      if (response.data) {
        await refreshData();
        toast.success("نظرسنجی با موفقیت ایجاد شد");
        return true;
      }
      return false;
    } catch (error: any) {
      console.error("🔴 Create poll error:", error);
      toast.error(error.response?.data?.error || "خطا در ایجاد نظرسنجی");
      return false;
    }
  };

  const submitVote = async (optionId?: string, answerText?: string, file?: File, comment?: string) => {
    if (!user || !activePoll) {
      toast.error("خطا: نظرسنجی فعالی وجود ندارد");
      return false;
    }

    try {
      if (file) {
        toast.warning("آپلود فایل فعلاً غیرفعال است");
        return false;
      }

      const response = await api.post(`/polls/${activePoll.id}/respond`, {
        optionId,
        answerText,
        fileUrl: null,
        fileName: null,
        comment: comment?.trim(),
      });

      if (response.data) {
        await refreshData();
        return true;
      }
      return false;
    } catch (error: any) {
      console.error("🔴 Submit vote error:", error);
      if (error.response?.status === 400 && error.response?.data?.error === "شما قبلاً در این نظرسنجی شرکت کرده‌اید") {
        alert("❌ شما قبلاً در این نظرسنجی رأی داده‌اید!\nامکان ثبت رأی مجدد وجود ندارد.");
      } else {
        toast.error(error.response?.data?.error || "خطا در ثبت نظر");
      }
      return false;
    }
  };

  const closePoll = async (pollId: string) => {
    try {
      const response = await api.post(`/polls/${pollId}/close`);
      if (response.data) {
        await refreshData();
        toast.success("نظرسنجی بسته شد");
        return true;
      }
      return false;
    } catch (error: any) {
      console.error("🔴 Close poll error:", error);
      toast.error(error.response?.data?.error || "خطا در بستن نظرسنجی");
      return false;
    }
  };

  return {
    activePoll,
    hasVoted,
    userResponse,
    isLoading,
    historyPolls,
    historyTotal,
    historyHasMore,
    historyLoading,
    fetchHistory,
    loadInitialHistory,
    loadMoreHistory,
    createPoll,
    submitVote,
    closePoll,
    refreshData,
  };
}