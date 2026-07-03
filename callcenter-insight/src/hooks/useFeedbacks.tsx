import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

export interface Feedback {
  id: string;
  phase_id: string;
  issue_type: string;
  city: string | null;
  center_name: string | null;
  customer_id: string | null;
  customer_ip: string | null;
  sim_card_number: string | null;
  connected_operator: string | null;
  area: string | null;
  description: string | null;
  created_by: string | null;
  created_by_name?: string | null;
  created_at: string;
  is_mobile_issue: boolean;
  // اضافه کردن فیلد ip به عنوان alias برای customer_ip (برای راحتی)
  ip?: string | null;
}

export interface FeedbackFilters {
  phaseId?: string;
  phaseIds?: string[];
  dateFrom?: string;
  dateTo?: string;
  issueTypes?: string[];
  city?: string;
  centerName?: string;
  createdBy?: string;
  search?: string;
}

function buildQueryString(filters: FeedbackFilters = {}) {
  const params = new URLSearchParams();

  if (filters.phaseId && filters.phaseId !== "none") {
    params.set("phaseId", filters.phaseId);
  }

  if (filters.dateFrom) {
    params.set("dateFrom", filters.dateFrom);
  }

  if (filters.dateTo) {
    params.set("dateTo", filters.dateTo);
  }

  if (filters.city) {
    params.set("city", filters.city);
  }

  if (filters.centerName) {
    params.set("centerName", filters.centerName);
  }

  if (filters.createdBy) {
    params.set("createdBy", filters.createdBy);
  }

  if (filters.search?.trim()) {
    params.set("search", filters.search.trim());
  }

  if (filters.phaseIds?.length) {
    filters.phaseIds
      .filter(Boolean)
      .forEach((phaseId) => params.append("phaseIds", phaseId));
  }

  if (filters.issueTypes?.length) {
    filters.issueTypes
      .filter(Boolean)
      .forEach((issueType) => params.append("issueTypes", issueType));
  }

  return params.toString();
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }

  return data as T;
}

export function useFeedbacks(filters: FeedbackFilters = {}, enabled = true) {
  return useQuery({
    queryKey: ["feedbacks", filters],
    enabled,
    staleTime: 5000,
    queryFn: async () => {
      const queryString = buildQueryString(filters);
      const res = await fetch(`/api/feedbacks${queryString ? `?${queryString}` : ""}`);
      const data = await parseJson<Feedback[]>(res);
      
      // اضافه کردن فیلد ip به عنوان alias برای customer_ip
      return data.map((item) => ({
        ...item,
        ip: item.customer_ip,
      }));
    },
  });
}

export function useFeedbackRealtime(enabled = true) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const interval = setInterval(() => {
      qc.invalidateQueries({ queryKey: ["feedbacks"] });
    }, 10000);

    return () => clearInterval(interval);
  }, [qc, enabled]);
}