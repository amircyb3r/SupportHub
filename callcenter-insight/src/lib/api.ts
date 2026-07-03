// src/lib/api.ts

import axios from "axios";

// ✅ از آدرس نسبی استفاده کن (از طریق پروکسی Vite)
const API_BASE_URL = "/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
  timeout: 30000, // ✅ 30 ثانیه تایم‌اوت
});

// اینترسپتور برای اضافه کردن توکن
api.interceptors.request.use(
  (config) => {
    // ✅ کلید صحیح توکن: local_auth_token
    const token = localStorage.getItem("local_auth_token");
    
    // ✅ فقط در محیط development لاگ کن
    if (import.meta.env.DEV) {
      console.log("🔑 Token found:", token ? `Yes (${token.substring(0, 30)}...)` : "No");
      console.log("📡 Request:", config.method?.toUpperCase(), config.url);
    }
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      if (import.meta.env.DEV) {
        console.warn("⚠️ No token found in localStorage!");
      }
    }
    
    return config;
  },
  (error) => {
    console.error("❌ Request interceptor error:", error);
    return Promise.reject(error);
  }
);

// اینترسپتور برای مدیریت خطاها
api.interceptors.response.use(
  (response) => {
    if (import.meta.env.DEV) {
      console.log("✅ Response:", response.status, response.config.url);
    }
    return response;
  },
  (error) => {
    // ✅ خطاهای شبکه رو بهتر مدیریت کن
    if (error.code === "ERR_NETWORK") {
      console.error("❌ Network Error: Cannot connect to server");
      return Promise.reject({
        message: "ارتباط با سرور برقرار نشد. لطفاً بعداً تلاش کنید.",
        code: "NETWORK_ERROR",
        status: 0,
      });
    }
    
    if (error.code === "ECONNABORTED") {
      console.error("❌ Request timeout");
      return Promise.reject({
        message: "درخواست به دلیل تاخیر زیاد لغو شد. لطفاً دوباره تلاش کنید.",
        code: "TIMEOUT",
        status: 408,
      });
    }
    
    if (error.response) {
      // ✅ خطای ۴۰۴ رو مدیریت کن
      if (error.response.status === 404) {
        console.warn("⚠️ API endpoint not found:", error.config?.url);
        // ❌ برای API های چت که 404 می‌دهند، خطا رو نشون نده
        if (error.config?.url?.includes("/chat/")) {
          return Promise.reject({
            message: "سرویس چت در دسترس نیست",
            code: "CHAT_NOT_AVAILABLE",
            status: 404,
          });
        }
        return Promise.reject({
          message: "سرویس مورد نظر یافت نشد",
          code: "NOT_FOUND",
          status: 404,
        });
      }
      
      // ✅ خطای ۴۰۱ (Unauthorized)
      if (error.response.status === 401) {
        console.log("🔐 Unauthorized! Redirecting to login...");
        localStorage.removeItem("local_auth_token");
        localStorage.removeItem("user_id");
        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
        return Promise.reject({
          message: "نشست شما منقضی شده است. لطفاً دوباره وارد شوید.",
          code: "UNAUTHORIZED",
          status: 401,
        });
      }
      
      // ✅ خطای ۴۰۳ (Forbidden)
      if (error.response.status === 403) {
        console.warn("⛔ Access denied:", error.config?.url);
        return Promise.reject({
          message: "شما دسترسی به این بخش را ندارید",
          code: "FORBIDDEN",
          status: 403,
        });
      }
      
      // ✅ خطای ۵۰۰
      if (error.response.status >= 500) {
        console.error("❌ Server Error:", error.response.data);
        return Promise.reject({
          message: "خطای داخلی سرور. لطفاً بعداً تلاش کنید.",
          code: "SERVER_ERROR",
          status: error.response.status,
        });
      }
      
      return Promise.reject({
        message: error.response.data?.error || error.response.data?.message || "خطا در ارتباط با سرور",
        status: error.response.status,
        data: error.response.data,
      });
    }
    
    if (error.request) {
      console.error("❌ No response received:", error.request);
      return Promise.reject({
        message: "پاسخی از سرور دریافت نشد",
        code: "NO_RESPONSE",
        status: 0,
      });
    }
    
    console.error("❌ Request Error:", error.message);
    return Promise.reject({
      message: error.message || "خطا در ارسال درخواست",
      code: "REQUEST_ERROR",
      status: 0,
    });
  }
);

export default api;