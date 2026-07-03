import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Network, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ShatelLogo from "@/assets/Shatel_Logo.png";

export default function Login() {
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [floatingShapes, setFloatingShapes] = useState<
    Array<{ id: number; type: string; left: string; size: string; duration: string; delay: string }>
  >([]);

  useEffect(() => {
    const shapes = Array.from({ length: 15 }).map((_, i) => {
      const types = ["circle", "square", "triangle"];
      return {
        id: i,
        type: types[Math.floor(Math.random() * types.length)],
        left: `${Math.random() * 100}%`,
        size: `${Math.random() * 60 + 20}px`,
        duration: `${Math.random() * 20 + 10}s`,
        delay: `${Math.random() * 10}s`,
      };
    });
    setFloatingShapes(shapes);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await signIn(loginEmail, loginPassword);

    if (res.error) {
      setError(res.error);
    } else {
      navigate("/");
    }

    setLoading(false);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await signUp(signupEmail, signupPassword, signupName);

    if (res.error) setError(res.error);
    else setSuccess("حساب شما ساخته شد. اکنون می‌توانید وارد شوید.");

    setLoading(false);
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center overflow-hidden bg-slate-900 p-4">
      <style>{`
        @keyframes float-up {
          0% { transform: translateY(100vh) rotate(0deg); opacity: 0; }
          10% { opacity: 0.15; }
          90% { opacity: 0.15; }
          100% { transform: translateY(-200px) rotate(360deg); opacity: 0; }
        }
        @keyframes pulse-slow {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: .7; transform: scale(1.05); }
        }
        .shape-triangle {
          width: 0; height: 0;
          background: transparent !important;
          border-left: calc(var(--size) / 2) solid transparent;
          border-right: calc(var(--size) / 2) solid transparent;
          border-bottom: var(--size) solid;
        }
      `}</style>

      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div
          className="absolute -top-[20%] -left-[10%] w-[60%] h-[60%] rounded-full opacity-30 mix-blend-screen filter blur-[100px]"
          style={{ backgroundColor: "#005baa", animation: "pulse-slow 8s ease-in-out infinite" }}
        />
        <div
          className="absolute top-[30%] -right-[10%] w-[50%] h-[50%] rounded-full opacity-20 mix-blend-screen filter blur-[100px]"
          style={{ backgroundColor: "#ff6600", animation: "pulse-slow 10s ease-in-out infinite reverse" }}
        />
      </div>

      <div className="absolute inset-0 pointer-events-none z-0">
        {floatingShapes.map((shape) => (
          <div
            key={shape.id}
            className={`absolute bottom-[-100px] ${shape.type === "triangle" ? "shape-triangle" : ""} ${
              shape.type === "circle" ? "rounded-full" : "rounded-lg"
            }`}
            style={
              {
                left: shape.left,
                width: shape.type !== "triangle" ? shape.size : undefined,
                height: shape.type !== "triangle" ? shape.size : undefined,
                "--size": shape.size,
                backgroundColor:
                  shape.type !== "triangle"
                    ? shape.id % 2 === 0
                      ? "rgba(0,91,170,0.15)"
                      : "rgba(255,102,0,0.15)"
                    : undefined,
                borderBottomColor:
                  shape.type === "triangle"
                    ? shape.id % 2 === 0
                      ? "rgba(0,91,170,0.15)"
                      : "rgba(255,102,0,0.15)"
                    : undefined,
                animation: `float-up ${shape.duration} linear infinite`,
                animationDelay: shape.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <div className="relative z-10 w-full max-w-md">
        <Card className="backdrop-blur-xl bg-white/95 border-white/20 shadow-2xl overflow-hidden">
          <div className="absolute top-0 w-full h-1.5 bg-gradient-to-r from-[#005baa] via-sky-400 to-[#ff6600]"></div>

          <CardHeader className="text-center space-y-4 pt-10 pb-6">
            <div className="relative mx-auto w-24 h-24">
              <div className="absolute inset-0 rounded-full bg-[#005baa]/20 animate-ping duration-1000" />
              <div className="relative h-full w-full rounded-full bg-white flex items-center justify-center shadow-xl border-[3px] border-slate-100 overflow-hidden p-3.5 z-10">
                <img
                  src={ShatelLogo}
                  alt="Shatel Logo"
                  className="w-full h-full object-contain scale-95 drop-shadow-sm"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                    e.currentTarget.parentElement!.innerHTML =
                      '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#005baa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>';
                  }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <CardTitle className="text-3xl font-black text-slate-800 tracking-tight">SupportHub</CardTitle>
              <CardDescription className="text-slate-500 font-medium text-sm flex items-center justify-center gap-2">
                <Network className="w-4 h-4 text-[#ff6600]" />
                سامانه هوشمند پشتیبانی فنی
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="px-8 pb-10">
            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-8 bg-slate-100 p-1 rounded-xl">
                <TabsTrigger value="login" className="rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#005baa] data-[state=active]:shadow-sm transition-all">
                  ورود به سیستم
                </TabsTrigger>
                <TabsTrigger value="signup" className="rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#005baa] data-[state=active]:shadow-sm transition-all">
                  ثبت‌نام کارشناس
                </TabsTrigger>
              </TabsList>

              <TabsContent value="login" className="mt-0">
                <form onSubmit={handleLogin} className="space-y-5">
                  <div className="space-y-2">
                    <Label className="text-slate-700 font-bold ml-1">پست الکترونیک</Label>
                    <Input
                      dir="ltr"
                      type="email"
                      placeholder="user@shatel.ir"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                      className="h-12 bg-white/50 focus:bg-white border-slate-200 focus:border-[#005baa] transition-all text-left"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-slate-700 font-bold ml-1">رمز عبور</Label>
                    <Input
                      dir="ltr"
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                      className="h-12 bg-white/50 focus:bg-white border-slate-200 focus:border-[#005baa] transition-all"
                    />
                  </div>

                  {error && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-100 text-sm text-red-600 flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 mt-0.5 text-red-500 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <Button
                    type="submit"
                    className="w-full h-12 text-base font-bold text-white transition-all mt-2 shadow-lg shadow-blue-900/20"
                    style={{ background: "linear-gradient(to right, #005baa, #0ea5e9)" }}
                    disabled={loading}
                  >
                    {loading ? "در حال اعتبارسنجی..." : "ورود به داشبورد"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup" className="mt-0">
                <form onSubmit={handleSignup} className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-slate-700 font-bold ml-1">نام و نام خانوادگی</Label>
                    <Input
                      value={signupName}
                      onChange={(e) => setSignupName(e.target.value)}
                      required
                      placeholder="مثال: علی رضایی"
                      className="h-11 bg-white/50 focus:bg-white border-slate-200 focus:border-[#005baa] transition-all"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-slate-700 font-bold ml-1">ایمیل سازمانی</Label>
                    <Input
                      dir="ltr"
                      type="email"
                      placeholder="user@shatel.ir"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      required
                      className="h-11 bg-white/50 focus:bg-white border-slate-200 focus:border-[#005baa] transition-all text-left"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-slate-700 font-bold ml-1">رمز عبور</Label>
                    <Input
                      dir="ltr"
                      type="password"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="حداقل ۶ کاراکتر"
                      className="h-11 bg-white/50 focus:bg-white border-slate-200 focus:border-[#005baa] transition-all"
                    />
                  </div>

                  {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded border border-red-100">{error}</p>}
                  {success && <p className="text-sm text-emerald-600 bg-emerald-50 p-3 rounded-lg border border-emerald-100 font-medium text-center">{success}</p>}

                  <Button
                    type="submit"
                    className="w-full h-11 font-bold bg-slate-800 hover:bg-slate-700 text-white transition-all mt-2"
                    disabled={loading}
                  >
                    {loading ? "در حال ثبت اطلاعات..." : "ایجاد حساب کاربری"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}