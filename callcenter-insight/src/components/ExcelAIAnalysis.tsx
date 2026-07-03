import React, { useState } from 'react';
import { Button } from './ui/button';
import { Loader2, AlertCircle, Sparkles } from 'lucide-react';

type AnalysisResult = {
  id: string;
  content: string;
  analysis: string;
};

interface ExcelAIAnalysisProps {
  excelData: any[];
  analysisStats: any;
  sourceLabel: string;
  keywords: string[];
  dataKey: string;
}

const API_PROXY_URL = '/gapgpt/chat/completions';
const API_KEY = "sk-LO4REWd5Rc6RVFc2AupaD6wRDw6YToXKlukomctA2frL44tq";

const ExcelAIAnalysis: React.FC<ExcelAIAnalysisProps> = ({
  excelData,
  analysisStats,
  sourceLabel,
  keywords,
  dataKey
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const analyzeWithAI = async () => {
    if (!excelData.length) {
      setError('داده‌ای برای تحلیل وجود ندارد');
      return;
    }
    setIsLoading(true);
    setError(null);

    // ========== آماده‌سازی داده‌های آماری (حتی با مقادیر کم) ==========
    const total = excelData.length;
    
    const issueCounts: Record<string, number> = {};
    const centerCounts: Record<string, number> = {};
    const cityCounts: Record<string, number> = {};
    const ipRangeCounts: Record<string, number> = {};
    const issueToCenters: Record<string, Record<string, number>> = {};
    const issueToIpRanges: Record<string, Record<string, number>> = {};
    const issueToCities: Record<string, Record<string, number>> = {};
    
    let ipTypeCounts = { CGNAT: 0, Static: 0, Dynamic: 0 };
    let speedIssues: string[] = [];
    let networkIssues: string[] = [];

    excelData.forEach((item: any) => {
      const issue = item.issue_type || item[dataKey] || 'نامشخص';
      issueCounts[issue] = (issueCounts[issue] || 0) + 1;

      const center = item.center_name || 'نامشخص';
      centerCounts[center] = (centerCounts[center] || 0) + 1;
      if (!issueToCenters[issue]) issueToCenters[issue] = {};
      issueToCenters[issue][center] = (issueToCenters[issue][center] || 0) + 1;

      const city = item.city || 'نامشخص';
      cityCounts[city] = (cityCounts[city] || 0) + 1;
      if (!issueToCities[issue]) issueToCities[issue] = {};
      issueToCities[issue][city] = (issueToCities[issue][city] || 0) + 1;

      const ip = item.customer_ip;
      if (ip && typeof ip === 'string' && ip.split('.').length === 4) {
        const parts = ip.split('.');
        const first = parseInt(parts[0], 10);
        const range = `${parts[0]}.${parts[1]}.x.x`;
        ipRangeCounts[range] = (ipRangeCounts[range] || 0) + 1;
        if (!issueToIpRanges[issue]) issueToIpRanges[issue] = {};
        issueToIpRanges[issue][range] = (issueToIpRanges[issue][range] || 0) + 1;
        
        if (first === 100) ipTypeCounts.CGNAT++;
        else if (first >= 80 && first <= 99) ipTypeCounts.Static++;
        else ipTypeCounts.Dynamic++;
      }
      
      if (/افت سرعت|سرعت پایین|کندی/i.test(issue)) speedIssues.push(issue);
      if (/شبکه داخلی|قطع اینترنت|قطعی/i.test(issue)) networkIssues.push(issue);
    });

    const topIssues = Object.entries(issueCounts).sort((a,b)=>b[1]-a[1]).slice(0,3);
    const topCenters = Object.entries(centerCounts).sort((a,b)=>b[1]-a[1]).slice(0,3);
    const topIpRanges = Object.entries(ipRangeCounts).sort((a,b)=>b[1]-a[1]).slice(0,3);
    const firstIssue = topIssues[0]?.[0];
    
    // حتی اگر داده کم است، از همین اطلاعات استفاده کن
    const firstIssueCenters = firstIssue ? Object.entries(issueToCenters[firstIssue] || {}).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([c,ct]) => `${c} (${ct})`).join('، ') : 'مشخص نیست (از داده موجود: مرکز اولویت‌دار نیست)';
    const firstIssueRanges = firstIssue ? Object.entries(issueToIpRanges[firstIssue] || {}).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([r,ct]) => `${r} (${ct})`).join('، ') : 'مشخص نیست (رنج IP غالب از داده استخراج نمی‌شود)';

    const prompt = `
شما یک تحلیلگر ارشد NOC هستید. داده‌های موجود (حتی اگر ناقص باشند) را بررسی کن. **اگر اسم دقیق چیزی مشخص نیست، از همان داده‌های موجود حداکثر استفاده را ببر و برای هر بخش یک حدس منطقی و عملی بزن**. ممنوع است بگویید "اطلاعات ارائه نشده" یا "نامشخص" بدون ارائه فرضیه.

📊 **داده‌های عددی موجود**:
- کل رکوردها: ${total}
- سه مشکل اصلی (نام و تعداد): ${topIssues.map(i => `${i[0]} (${i[1]})`).join('، ')}
- سه مرکز اصلی (نام و تعداد): ${topCenters.map(c => `${c[0]} (${c[1]})`).join('، ')}
- سه رنج IP اصلی (نام و تعداد): ${topIpRanges.map(r => `${r[0]} (${r[1]})`).join('، ')}
- نوع IP: CGNAT ${ipTypeCounts.CGNAT} | Static ${ipTypeCounts.Static} | Dynamic ${ipTypeCounts.Dynamic}
- تعداد مشکلات افت سرعت: ${speedIssues.length}
- تعداد مشکلات شبکه داخلی: ${networkIssues.length}

🔍 برای مشکل اول ("${firstIssue || 'نامشخص'}"):
- مراکز مرتبط: ${firstIssueCenters}
- رنج‌های IP مرتبط: ${firstIssueRanges}

🔍 کلمات کلیدی جستجو: ${keywords.length ? keywords.join('، ') : 'ندارد'}

🎯 **وظیفه (اجباری - حتی با داده کم)**:
1️⃣ **نقاط اشتراک (بر اساس داده‌های موجود)**:
   - کدام مرکز یا رنج IP در داده‌ها بیشترین فراوانی را دارد؟ (اسم و تعداد را بگو)
   - اگر داده مشخص نیست، بر اساس **نوع IP غالب** (مثلاً CGNAT یا Dynamic) یک فرضیه بزن.
   - یک همبستگی فرضی مثال بزن: مثلاً «اگر رنج ${topIpRanges[0]?.[0] || '85.12.x.x'} بیشترین فراوانی را دارد، ممکن است مرتبط با ... باشد».

2️⃣ **ریشه‌یابی احتمالی (با استفاده از ضعیف‌ترین داده)**:
   - بر اساس نوع IP غالب و رنج‌های موجود، یک سناریوی محتمل برای مشکل بنویس.
   - اگر پراکندگی کامل است، بگو «به دلیل پراکندگی، احتمال مشکل عمومی در Core شبکه یا نقص در سرویس CDN وجود دارد».

3️⃣ **توصیه عملی فوری (حداکثر ۲ خط)**:
   - دقیقاً بنویس تیم پشتیبانی چه کاری انجام دهد. از روی داده‌های موجود اسم ببر: مثلاً «رنج IP ${topIpRanges[0]?.[0] || '100.64.x.x'} را به مدت ۲ ساعت مانیتور کنید» یا «لاگ‌های مرکز ${topCenters[0]?.[0] || 'تهران'} را برای خطاهای BGP بررسی کنید».

⚠️ **هشدار**: 
- از جملات «الگویی نیست» و «اطلاعات کافی در دست نیست» استفاده نکن. همیشه یک تحلیل فرضی و عملی بنویس.
- اگر داده خیلی کم است، بگو «با داده‌های محدود فعلی، محتمل‌ترین سناریو این است که ... برای نتیجه‌گیری قطعی نیاز به [داده اضافه] داریم».
`;

    try {
      const response = await fetch(API_PROXY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o',
          messages: [
            { role: 'system', content: 'تحلیلگر NOC. حتی با داده کم، یک تحلیل فرضی و عملی بنویس. از تکرار "نامشخص" و "الگویی نیست" پرهیز کن. تا حد امکان از اعداد و نام‌های موجود استفاده کن.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.4,
          max_tokens: 800,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`خطای ${response.status}: ${errorText}`);
      }
      const data = await response.json();
      const aiMessage = data.choices?.[0]?.message?.content;
      if (aiMessage && aiMessage.length > 10) {
        setResult({
          id: Date.now().toString(),
          content: prompt,
          analysis: aiMessage.trim(),
        });
      } else {
        throw new Error('پاسخ نامعتبر');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'مشکل در ارتباط با هوش مصنوعی');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-4 border rounded-lg bg-white/90 backdrop-blur-sm shadow-sm mt-4">
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs">
            {sourceLabel}
          </span>
          🧠 تحلیل هوشمند (GPT-4o)
        </h3>
        <Button onClick={analyzeWithAI} disabled={isLoading} className="h-8 text-xs">
          {isLoading ? (
            <>
              <Loader2 className="w-3 h-3 ml-1 animate-spin" /> تحلیل...
            </>
          ) : (
            '✨ تحلیل عمیق'
          )}
        </Button>
      </div>

      {error && (
        <div className="mt-2 text-red-500 text-sm flex items-center gap-1">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      {result && (
        <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
          <h4 className="font-bold text-sm mb-2 flex items-center gap-1">
            <Sparkles className="w-4 h-4 text-[#FF7A00]" /> 🔍 تحلیل عملی:
          </h4>
          <div className="text-xs whitespace-pre-wrap leading-relaxed">
            {result.analysis.split('\n').map((line, idx) => (
              <p key={idx} className="mb-1">
                {line}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ExcelAIAnalysis;