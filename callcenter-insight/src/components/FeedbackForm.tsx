import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useActivePhase } from "@/hooks/usePhases";
import { useIssueTypes } from "@/hooks/useIssueTypes";
import { IRAN_CITIES, MOBILE_ISSUE_TYPES } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Send, AlertCircle } from "lucide-react";

const MOBILE_OPERATORS = [
  { value: "MCI", label: "همراه اول (MCI)" },
  { value: "RTL", label: "رایتل (RTL)" },
  { value: "MTN", label: "ایرانسل (MTN)" },
];

interface FieldErrors {
  issueType?: string;
  city?: string;
  simCardNumber?: string;
  connectedOperator?: string;
  area?: string;
  customerId?: string;
  customerIp?: string;
  centerName?: string;
}

const showCustomToast = () => {
  const existingToast = document.getElementById('custom-toast');
  if (existingToast) existingToast.remove();

  const toastDiv = document.createElement('div');
  toastDiv.id = 'custom-toast';
  
  toastDiv.innerHTML = `
    <div style="
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      z-index: 99999;
      min-width: 320px;
      direction: rtl;
      animation: fadeIn 0.3s ease-out;
    ">
      <div style="
        background: linear-gradient(135deg, #0057B8, #0A6FD8, #FF7A00);
        border-radius: 20px;
        padding: 20px 24px;
        color: white;
        box-shadow: 0 20px 40px rgba(0,0,0,0.3);
      ">
        <div style="display: flex; align-items: center; gap: 12px;">
          <span style="font-size: 32px;">✅</span>
          <div>
            <div style="font-weight: bold; font-size: 16px;">فیدبک شما با موفقیت ثبت شد! 🎉</div>
            <div style="font-size: 13px; margin-top: 4px;">🙏 ممنونم از همکاری شما</div>
          </div>
          <button onclick="this.closest('#custom-toast').remove()" style="background: none; border: none; color: white; font-size: 20px; margin-right: auto; cursor: pointer;">✕</button>
        </div>
      </div>
    </div>
    <style>
      @keyframes fadeIn {
        from { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
        to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      }
    </style>
  `;
  
  document.body.appendChild(toastDiv);
  setTimeout(() => toastDiv.remove(), 4000);
};

export default function FeedbackForm() {
  const { user } = useAuth();
  const { data: activePhase } = useActivePhase();
  const { data: issueTypes } = useIssueTypes();
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const [issueType, setIssueType] = useState("");
  const [city, setCity] = useState("");
  const [centerName, setCenterName] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [customerIp, setCustomerIp] = useState("");
  const [simCardNumber, setSimCardNumber] = useState("");
  const [connectedOperator, setConnectedOperator] = useState("");
  const [area, setArea] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const isMobile = MOBILE_ISSUE_TYPES.includes(issueType);

  const validateField = (field: string, value: string): string | undefined => {
    switch (field) {
      case "issueType": return !value ? "نوع مشکل الزامی است" : undefined;
      case "city": return !value ? "شهر الزامی است" : undefined;
      case "simCardNumber": return isMobile && !value ? "شماره سیمکارت الزامی است" : undefined;
      case "connectedOperator": return isMobile && !value ? "اپراتور متصل الزامی است" : undefined;
      case "area": return isMobile && !value ? "شهر و منطقه الزامی است" : undefined;
      case "customerId": return !isMobile && !value ? "شناسه مشترک الزامی است" : undefined;
      case "customerIp": return !isMobile && !value ? "IP مشترک الزامی است" : undefined;
      case "centerName": return !isMobile && !value ? "نام مرکز مخابراتی الزامی است" : undefined;
      default: return undefined;
    }
  };

  const validateForm = (): boolean => {
    const newErrors: FieldErrors = {};
    newErrors.issueType = validateField("issueType", issueType);
    newErrors.city = validateField("city", city);
    if (isMobile) {
      newErrors.simCardNumber = validateField("simCardNumber", simCardNumber);
      newErrors.connectedOperator = validateField("connectedOperator", connectedOperator);
      newErrors.area = validateField("area", area);
    } else {
      newErrors.customerId = validateField("customerId", customerId);
      newErrors.customerIp = validateField("customerIp", customerIp);
      newErrors.centerName = validateField("centerName", centerName);
    }
    setErrors(newErrors);
    return !Object.values(newErrors).some(error => error !== undefined);
  };

  const handleFieldChange = (field: string, value: string, setter: (v: string) => void) => {
    setter(value);
    if (touched[field]) {
      const error = validateField(field, value);
      setErrors(prev => ({ ...prev, [field]: error }));
    }
  };

  const handleBlur = (field: string) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    let value = "";
    if (field === "issueType") value = issueType;
    if (field === "city") value = city;
    if (field === "simCardNumber") value = simCardNumber;
    if (field === "connectedOperator") value = connectedOperator;
    if (field === "area") value = area;
    if (field === "customerId") value = customerId;
    if (field === "customerIp") value = customerIp;
    if (field === "centerName") value = centerName;
    const error = validateField(field, value);
    setErrors(prev => ({ ...prev, [field]: error }));
  };

  const resetForm = () => {
    setIssueType(""); setCity(""); setCenterName(""); setCustomerId(""); setCustomerIp("");
    setSimCardNumber(""); setConnectedOperator(""); setArea(""); setDescription("");
    setErrors({}); setTouched({});
    setTimeout(() => firstFieldRef.current?.focus(), 100);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePhase) return toast.error("هیچ فاز فعالی وجود ندارد.");
    if (!user) return toast.error("کاربر وارد نشده است.");
    if (!validateForm()) {
      setTouched({ issueType: true, city: true, ...(isMobile ? { simCardNumber: true, connectedOperator: true, area: true } : { customerId: true, customerIp: true, centerName: true }) });
      return toast.error("❌ لطفاً همه فیلدهای الزامی را پر کنید");
    }

    setSubmitting(true);
    try {
      const payload: any = {
        phase_id: activePhase.id, issue_type: issueType, city, description: description || null,
        created_by: user.id, is_mobile_issue: isMobile,
      };
      if (isMobile) {
        payload.sim_card_number = simCardNumber || null;
        payload.connected_operator = connectedOperator || null;
        payload.area = area || null;
      } else {
        payload.customer_id = customerId || null;
        payload.customer_ip = customerIp || null;
        payload.center_name = centerName || null;
      }

      const res = await fetch("/api/feedbacks", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("خطا در ثبت");

      showCustomToast();
      resetForm();
    } catch (err: any) {
      toast.error("❌ خطا در ثبت فیدبک");
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (formRef.current && !submitting && activePhase) handleSubmit(e as any);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [issueType, city, simCardNumber, connectedOperator, area, customerId, customerIp, centerName, submitting, activePhase, isMobile]);

  if (!activePhase) {
    return (
      <Card className="max-w-2xl mx-auto shadow-lg">
        <CardContent className="py-16 text-center">
          <AlertCircle className="w-12 h-12 text-orange-500 mx-auto mb-4" />
          <h3 className="text-lg font-bold">سیستم در حالت انتظار</h3>
          <p className="text-slate-500">هیچ فاز فعالی برای ثبت فیدبک وجود ندارد.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      {/* پس‌زمینه گرادیان پررنگ سفید → آبی شاتل → نارنجی شاتل */}
      <div style={{ 
        position: 'fixed', 
        top: 0, 
        left: 0, 
        right: 0, 
        bottom: 0, 
        zIndex: -1, 
        background: 'linear-gradient(135deg, #FFFFFF 0%, #80B5E0 30%, #0057B8 60%, #FF7A00 85%, #FFB347 100%)',
        overflow: 'hidden' 
      }}>
        
        {/* ستاره‌ها و جرقه‌ها */}
        {[...Array(50)].map((_, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              width: Math.random() * 3 + 1 + 'px',
              height: Math.random() * 3 + 1 + 'px',
              backgroundColor: `rgba(255, 255, 255, ${0.4 + Math.random() * 0.6})`,
              borderRadius: '50%',
              left: Math.random() * 100 + '%',
              top: Math.random()  * 100 + '%',
              animation: `twinkle ${2 + Math.random() * 3}s ease-in-out infinite`,
            }}
          />
        ))}

        {/* ایموجی‌های راکت و اینترنت و آنتن */}
        <div style={{ position: 'absolute', fontSize: '28px', left: '5%', top: '15%', animation: 'flyRight 8s linear infinite', opacity: 0.5 }}>🚀</div>
        <div style={{ position: 'absolute', fontSize: '24px', left: '88%', top: '55%', animation: 'flyLeft 10s linear infinite', opacity: 0.5 }}>🛸</div>
        <div style={{ position: 'absolute', fontSize: '26px', left: '15%', top: '75%', animation: 'flyUp 9s linear infinite', opacity: 0.5 }}>📡</div>
        <div style={{ position: 'absolute', fontSize: '22px', left: '75%', top: '25%', animation: 'flyDown 11s linear infinite', opacity: 0.5 }}>🚀</div>
        <div style={{ position: 'absolute', fontSize: '30px', left: '45%', top: '85%', animation: 'flyRight 12s linear infinite', opacity: 0.5 }}>🌐</div>
        <div style={{ position: 'absolute', fontSize: '20px', left: '60%', top: '10%', animation: 'flyUp 7s linear infinite', opacity: 0.5 }}>⭐</div>
        <div style={{ position: 'absolute', fontSize: '26px', left: '30%', top: '40%', animation: 'flyLeft 13s linear infinite', opacity: 0.4 }}>📶</div>
        <div style={{ position: 'absolute', fontSize: '24px', left: '80%', top: '80%', animation: 'flyDown 8s linear infinite', opacity: 0.5 }}>🚀</div>
        <div style={{ position: 'absolute', fontSize: '22px', left: '50%', top: '30%', animation: 'flyRight 9s linear infinite', opacity: 0.5 }}>💫</div>
        <div style={{ position: 'absolute', fontSize: '28px', left: '10%', top: '50%', animation: 'flyUp 11s linear infinite', opacity: 0.5 }}>🛰️</div>
      </div>

      <style>{`
        @keyframes flyRight {
          0% { transform: translateX(0) translateY(0); opacity: 0.5; }
          100% { transform: translateX(200px) translateY(-35px); opacity: 0; }
        }
        @keyframes flyLeft {
          0% { transform: translateX(0) translateY(0); opacity: 0.5; }
          100% { transform: translateX(-200px) translateY(30px); opacity: 0; }
        }
        @keyframes flyUp {
          0% { transform: translateX(0) translateY(0); opacity: 0.5; }
          100% { transform: translateX(30px) translateY(-160px); opacity: 0; }
        }
        @keyframes flyDown {
          0% { transform: translateX(0) translateY(0); opacity: 0.5; }
          100% { transform: translateX(-30px) translateY(160px); opacity: 0; }
        }
        @keyframes twinkle {
          0%, 100% { opacity: 0.1; }
          50% { opacity: 0.6; }
        }
      `}</style>

      {/* فرم بدون دور اضافی */}
      <Card className="relative bg-white/85 backdrop-blur-md rounded-2xl shadow-2xl border-0 overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00]"></div>

        <CardHeader className="pb-4 pt-6">
          <div className="flex justify-between items-center">
            <CardTitle className="flex items-center gap-2 text-xl font-bold">
              <div className="bg-gradient-to-r from-[#0057B8] to-[#FF7A00] p-2 rounded-lg shadow-md">
                <Send className="w-5 h-5 text-white" />
              </div>
              <span className="bg-gradient-to-r from-[#0057B8] to-[#FF7A00] bg-clip-text text-transparent">
                ثبت فیدبک پشتیبانی
              </span>
            </CardTitle>
            <div className="text-xs bg-white/70 text-[#0057B8] px-3 py-1 rounded-full shadow-sm">
              🚀 {activePhase.title}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-slate-700 text-sm">نوع مشکل <span className="text-[#FF7A00]">*</span></Label>
                <Select value={issueType} onValueChange={setIssueType}>
                  <SelectTrigger className="bg-white border-gray-200 focus:border-[#0057B8] shadow-sm">
                    <SelectValue placeholder="انتخاب کنید" />
                  </SelectTrigger>
                  <SelectContent>
                    {issueTypes?.map((t: any) => (
                      <SelectItem key={t.id || t} value={t.name || t}>{t.name || t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.issueType && touched.issueType && <p className="text-red-500 text-xs mt-1">{errors.issueType}</p>}
              </div>

              <div className="space-y-1">
                <Label className="text-slate-700 text-sm">شهر <span className="text-[#FF7A00]">*</span></Label>
                <Select value={city} onValueChange={setCity}>
                  <SelectTrigger className="bg-white border-gray-200 focus:border-[#0057B8] shadow-sm">
                    <SelectValue placeholder="انتخاب شهر" />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    {IRAN_CITIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
                {errors.city && touched.city && <p className="text-red-500 text-xs mt-1">{errors.city}</p>}
              </div>
            </div>

            <div className="bg-white/40 rounded-xl p-4 space-y-3">
              {isMobile ? (
                <>
                  <div className="space-y-1">
                    <Label className="text-slate-700 text-sm">📱 شماره سیمکارت <span className="text-[#FF7A00]">*</span></Label>
                    <Input
                      ref={firstFieldRef}
                      dir="ltr"
                      value={simCardNumber}
                      onChange={(e) => setSimCardNumber(e.target.value)}
                      onBlur={() => handleBlur("simCardNumber")}
                      className="bg-white border-gray-200 focus:border-[#0057B8] shadow-sm"
                      placeholder="09xxxxxxxxx"
                    />
                    {errors.simCardNumber && touched.simCardNumber && <p className="text-red-500 text-xs">{errors.simCardNumber}</p>}
                  </div>

                  <div className="space-y-1">
                    <Label className="text-slate-700 text-sm">📡 اپراتور متصل <span className="text-[#FF7A00]">*</span></Label>
                    <Select value={connectedOperator} onValueChange={setConnectedOperator}>
                      <SelectTrigger className="bg-white border-gray-200 shadow-sm">
                        <SelectValue placeholder="انتخاب اپراتور" />
                      </SelectTrigger>
                      <SelectContent>
                        {MOBILE_OPERATORS.map(op => <SelectItem key={op.value} value={op.value}>{op.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {errors.connectedOperator && touched.connectedOperator && <p className="text-red-500 text-xs">{errors.connectedOperator}</p>}
                  </div>

                  <div className="space-y-1">
                    <Label className="text-slate-700 text-sm">📍 شهر و منطقه <span className="text-[#FF7A00]">*</span></Label>
                    <Input
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      onBlur={() => handleBlur("area")}
                      className="bg-white border-gray-200 focus:border-[#0057B8] shadow-sm"
                      placeholder="مثال: تهران - منطقه 1"
                    />
                    {errors.area && touched.area && <p className="text-red-500 text-xs">{errors.area}</p>}
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-1">
                    <Label className="text-slate-700 text-sm">🆔 شناسه مشترک <span className="text-[#FF7A00]">*</span></Label>
                    <Input
                      ref={firstFieldRef}
                      dir="ltr"
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      onBlur={() => handleBlur("customerId")}
                      className="bg-white border-gray-200 focus:border-[#0057B8] shadow-sm"
                      placeholder="شناسه مشترک"
                    />
                    {errors.customerId && touched.customerId && <p className="text-red-500 text-xs">{errors.customerId}</p>}
                  </div>

                  <div className="space-y-1">
                    <Label className="text-slate-700 text-sm">🌐 IP مشترک <span className="text-[#FF7A00]">*</span></Label>
                    <Input
                      dir="ltr"
                      value={customerIp}
                      onChange={(e) => setCustomerIp(e.target.value)}
                      onBlur={() => handleBlur("customerIp")}
                      className="bg-white border-gray-200 focus:border-[#0057B8] shadow-sm"
                      placeholder="192.168.x.x"
                    />
                    {errors.customerIp && touched.customerIp && <p className="text-red-500 text-xs">{errors.customerIp}</p>}
                  </div>

                  <div className="space-y-1">
                    <Label className="text-slate-700 text-sm">🏢 نام مرکز مخابراتی <span className="text-[#FF7A00]">*</span></Label>
                    <Input
                      value={centerName}
                      onChange={(e) => setCenterName(e.target.value)}
                      onBlur={() => handleBlur("centerName")}
                      className="bg-white border-gray-200 focus:border-[#0057B8] shadow-sm"
                      placeholder="نام مرکز مخابراتی"
                    />
                    {errors.centerName && touched.centerName && <p className="text-red-500 text-xs">{errors.centerName}</p>}
                  </div>
                </>
              )}
            </div>

            <div className="space-y-1">
              <Label className="text-slate-700 text-sm">📝 توضیحات تکمیلی <span className="text-slate-400 text-xs">(اختیاری)</span></Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="bg-white border-gray-200 focus:border-[#0057B8] resize-none shadow-sm"
                placeholder="توضیحات بیشتر درباره مشکل مشترک..."
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00] hover:shadow-xl transition-all text-white font-semibold py-5 rounded-xl text-base"
              disabled={submitting || !issueType || !city}
            >
              {submitting ? "⏳ در حال ارسال..." : "🚀 ثبت فیدبک (Ctrl+Enter)"}
            </Button>

            <p className="text-xs text-center text-slate-400">💡 نکته: برای ثبت سریع از کلید ترکیبی Ctrl+Enter استفاده کنید</p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}