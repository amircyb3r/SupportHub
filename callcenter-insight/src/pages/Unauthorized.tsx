// src/pages/Unauthorized.tsx
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Unauthorized() {
  const navigate = useNavigate();
  
  return (
    <div className="min-h-screen flex items-center justify-center p-5">
      <Card className="max-w-md w-full bg-white/90 backdrop-blur-sm border-0 shadow-xl overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-red-500 to-orange-500" />
        <CardContent className="p-6 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
            <ShieldAlert className="h-8 w-8 text-red-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">⛔ دسترسی غیرمجاز</h2>
          <p className="text-slate-500 mb-6">
            شما مجوز مشاهده این صفحه را ندارید.
            {` `}
            این بخش فقط برای سرشیفت‌ها قابل دسترسی است.
          </p>
          <Button 
            onClick={() => navigate("/")} 
            className="bg-[#0057B8] hover:bg-[#0057B8]/90 text-white"
          >
            <ArrowLeft className="w-4 h-4 ml-2" />
            بازگشت به داشبورد
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}