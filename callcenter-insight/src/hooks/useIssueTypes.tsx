import { useQuery } from "@tanstack/react-query";

type IssueTypeItem = {
  id: string;
  name: string;
};

export type ServiceType =
  | "مالی / فروش"
  | "سیم‌کارتی"
  | "FTTH"
  | "XDSL"
  | "عمومی"
  | "PTP"           // ← اصلاح: با حروف بزرگ و اضافه کردن کاما
  | "شاتل تاک"      // ← اضافه شد
  | "POTS";         // ← اصلاح: با حروف بزرگ

export const ISSUE_TYPE_SERVICE_MAP: Record<string, ServiceType> = {
  "مشکل مالی سوال مربوط به فروش": "مالی / فروش",

  "اسکای فایبریا شاتل موبایل افت سرعت": "سیم‌کارتی",
  "قطع به علت مشکل در دیتای شاتل": "سیم‌کارتی",
  "اسکای فایبریا شاتل موبایل no page": "سیم‌کارتی",

  "آماده نصب(فیبر - adsl)": "FTTH",
  "چراغ GPON چشمک زن": "FTTH",
  "مشکل دان شدن سرویس PTP": "PTP",        // ← اصلاح
  "config یا ONT مودم": "FTTH",
  "چراغ Internet خاموش (FTTH)": "FTTH",
  "مشکل افت سرعت سرویس PTP": "PTP",       // ← اصلاح
  "مشکل Power در ONT": "FTTH",
  "مشکل وایرلس FTTH": "FTTH",
  "قطعی پی در پی FTTH": "FTTH",
  "چراغ GPON خاموش یا قرمز": "FTTH",

  "قطع شدن پی در پی (قطع pppoe)": "XDSL",
  "مشکلات مروبط به pots": "POTS",         // ← اصلاح
  "جابجایی پورت": "XDSL",
  "چراغ Status مودم خاموش است مشکل داخلی": "XDSL",
  "مشکل با نویز و سیگنال": "XDSL",
  "اینترنت مشترک قطع است (Error678)": "XDSL",
  "سوال فنی در مورد پارامترهای خط": "XDSL",
  "مشکل با بوق خط": "POTS",               // ← اضافه شد (مربوط به POTS)
  "قطع شدن پی در پی (قطع status)": "XDSL",
  "اینترنت مشترک قطع است (Error691)": "XDSL",

  "مشکل با بازی آنلاین": "عمومی",
  "مشکل فنی با نماوا": "عمومی",
  "مشکل nopageسرویس های ثابت": "عمومی",
  "عدم باز شدن سایتی خاص": "عمومی",
  "عدم ارسال ایمیل از طریق Outlook": "عمومی",
  "مشکل با فیلتر شکن ها": "عمومی",
  "مشکل با مسنجرها و شبکه های اجتماعی داخلی": "عمومی",
  "افت سرعت مشکل داخلی (مشکل پینگ تایم)": "عمومی",
  "مشکل vpn سازمانی": "عمومی",
  "افت سرعت مشکل داخلی (در دانلود)": "عمومی",
  "مشکل فنی با My Shatel": "عمومی",
  "سوال فنی (آیا connect هستند)": "عمومی",
  "مشکل از مرورگر": "عمومی",
  "مشکل با دوربین p2p": "عمومی",
  "Wireless مشکلات": "عمومی",
  "مشکل با ترافیک مصرفی": "عمومی",
  "بررسی تجهیزات": "عمومی",
  "افت سرعت مشکل داخلی (در باز شدن سایت)": "عمومی",
  "مشکلات مربوط به shateltalk": "شاتل تاک",    // ← اصلاح
  "مشکلات شبکه داخلی(مشکل گوشی - سیستم و ...)": "عمومی",
  "سوال فنی داشتند": "عمومی",
  "مشکل فنی با CGNAT": "عمومی",
  "مشکل با Static IP": "عمومی",
  "قطع به علت مشکل خارج از شبکه شاتل": "عمومی",
};

export function getServiceTypeFromIssue(issueType?: string | null): ServiceType {
  if (!issueType) return "عمومی";
  return ISSUE_TYPE_SERVICE_MAP[issueType] ?? "عمومی";
}

export function useIssueTypes() {
  return useQuery<string[]>({
    queryKey: ["issue-types"],
    queryFn: async () => {
      const res = await fetch("/api/issue-types", {
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data: IssueTypeItem[] = await res.json();
      return data.map((item) => item.name);
    },
    staleTime: Infinity,
  });
}