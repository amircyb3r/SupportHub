// hooks/useAuth.tsx

import { useState, useEffect, createContext, useContext, ReactNode } from "react";
import api from "@/lib/api";

type AppRole = "agent" | "shiftlead";

type LocalUser = {
  id: string;
  email: string;
  full_name: string | null;
  username?: string;
  role: AppRole;
  created_at?: string;
  avatar_url?: string | null;
  bio?: string | null;
  status_text?: string | null;
};

type ProfileData = {
  full_name: string | null;
  email: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  status_text?: string | null;
};

interface AuthContextType {
  user: LocalUser | null;
  session: string | null;
  token: string | null;
  role: AppRole | null;
  loading: boolean;
  profile: ProfileData | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const TOKEN_KEY = "local_auth_token";
const USER_ID_KEY = "user_id";

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<LocalUser | null>(null);
  const [session, setSession] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  // ── دریافت اطلاعات کامل پروفایل ──
  const fetchProfile = async (authToken: string): Promise<ProfileData> => {
    try {
      const res = await fetch("/api/profile", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        return await res.json();
      }
      return { full_name: null, email: null };
    } catch {
      return { full_name: null, email: null };
    }
  };

  // ── به‌روزرسانی پروفایل ──
  const refreshProfile = async () => {
    const currentToken = localStorage.getItem(TOKEN_KEY);
    if (!currentToken) return;
    try {
      const profileData = await fetchProfile(currentToken);
      setProfile(profileData);
      setUser((prev) =>
        prev
          ? {
              ...prev,
              full_name: profileData.full_name ?? prev.full_name,
              avatar_url: profileData.avatar_url ?? prev.avatar_url,
              bio: profileData.bio ?? prev.bio,
              status_text: profileData.status_text ?? prev.status_text,
            }
          : null
      );
    } catch (error) {
      console.error("Failed to refresh profile:", error);
    }
  };

  // ── Bootstrap اولیه ──
  useEffect(() => {
    const bootstrap = async () => {
      const storedToken = localStorage.getItem(TOKEN_KEY);
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const res = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${storedToken}` },
        });
        const me = await parseJson<LocalUser>(res);

        // دریافت اطلاعات کامل پروفایل
        const profileData = await fetchProfile(storedToken);

        // تکمیل username در صورت نیاز
        if (!me.username) {
          me.username = me.email?.split("@")[0] || me.full_name || `user_${me.id.slice(0, 8)}`;
        }

        setToken(storedToken);
        setSession(storedToken);
        setUser({
          ...me,
          avatar_url: profileData.avatar_url ?? null,
          bio: profileData.bio ?? null,
          status_text: profileData.status_text ?? null,
        });
        setRole(me.role);
        setProfile({
          full_name: me.full_name ?? null,
          email: me.email ?? null,
          avatar_url: profileData.avatar_url ?? null,
          bio: profileData.bio ?? null,
          status_text: profileData.status_text ?? null,
        });
        localStorage.setItem(USER_ID_KEY, me.id);
      } catch {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_ID_KEY);
        setToken(null);
        setSession(null);
        setUser(null);
        setRole(null);
        setProfile(null);
      } finally {
        setLoading(false);
      }
    };

    bootstrap();
  }, []);

  // ── ورود ──
  const signIn = async (email: string, password: string) => {
    try {
      if (!email.endsWith("@shatel.ir")) {
        return { error: "فقط ایمیل‌های دامنه @shatel.ir مجاز هستند" };
      }

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await parseJson<{ token: string; user: LocalUser }>(res);

      if (!data.user.username) {
        data.user.username = data.user.email?.split("@")[0] || `user_${data.user.id.slice(0, 8)}`;
      }

      // دریافت اطلاعات کامل پروفایل
      const profileData = await fetchProfile(data.token);

      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(USER_ID_KEY, data.user.id);

      setToken(data.token);
      setSession(data.token);
      setUser({
        ...data.user,
        avatar_url: profileData.avatar_url ?? null,
        bio: profileData.bio ?? null,
        status_text: profileData.status_text ?? null,
      });
      setRole(data.user.role);
      setProfile({
        full_name: data.user.full_name ?? null,
        email: data.user.email ?? null,
        avatar_url: profileData.avatar_url ?? null,
        bio: profileData.bio ?? null,
        status_text: profileData.status_text ?? null,
      });

      return { error: null };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : "خطا در ورود",
      };
    }
  };

  // ── ثبت‌نام ──
  const signUp = async (email: string, password: string, fullName: string) => {
    try {
      if (!email.endsWith("@shatel.ir")) {
        return { error: "فقط ایمیل‌های دامنه @shatel.ir مجاز هستند" };
      }

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, fullName }),
      });

      const data = await parseJson<{ token: string; user: LocalUser }>(res);

      if (!data.user.username) {
        data.user.username = data.user.email?.split("@")[0] || `user_${data.user.id.slice(0, 8)}`;
      }

      // دریافت اطلاعات کامل پروفایل (برای کاربر جدید، پروفایل ساخته می‌شود)
      const profileData = await fetchProfile(data.token);

      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(USER_ID_KEY, data.user.id);

      setToken(data.token);
      setSession(data.token);
      setUser({
        ...data.user,
        avatar_url: profileData.avatar_url ?? null,
        bio: profileData.bio ?? null,
        status_text: profileData.status_text ?? null,
      });
      setRole(data.user.role);
      setProfile({
        full_name: data.user.full_name ?? null,
        email: data.user.email ?? null,
        avatar_url: profileData.avatar_url ?? null,
        bio: profileData.bio ?? null,
        status_text: profileData.status_text ?? null,
      });

      return { error: null };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : "خطا در ثبت‌نام",
      };
    }
  };

  // ── خروج ──
  const signOut = async () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_ID_KEY);
    setToken(null);
    setSession(null);
    setUser(null);
    setRole(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        token,
        role,
        loading,
        profile,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be inside AuthProvider");
  }
  return ctx;
}