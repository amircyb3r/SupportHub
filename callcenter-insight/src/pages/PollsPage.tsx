import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Vote,
  Plus,
  MessageSquare,
  Send,
  Download,
  Archive,
  Clock,
  FileText,
  Image as ImageIcon,
  ListChecks,
  ThumbsUp,
  FileUp,
  Trash2,
  RefreshCw,
  Users,
  TrendingUp,
  Calendar,
  Filter,
  Activity,
  Award,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { usePoll } from "@/hooks/usePoll";
import * as XLSX from "xlsx";
import { PollType, Poll } from "@/types/poll";

const BackgroundWithRockets = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden">
    <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-indigo-900 to-purple-900" />
    {[...Array(60)].map((_, i) => (
      <div
        key={i}
        className="absolute rounded-full bg-white"
        style={{
          width: Math.random() * 2 + 1,
          height: Math.random() * 2 + 1,
          left: Math.random() * 100 + "%",
          top: Math.random() * 100 + "%",
          opacity: 0.2 + Math.random() * 0.5,
          animation: `float ${2 + Math.random() * 4}s ease-in-out infinite`,
        }}
      />
    ))}
    <div className="absolute text-2xl left-[5%] top-[15%] animate-flyRight opacity-30">🚀</div>
    <div className="absolute text-xl left-[88%] top-[55%] animate-flyLeft opacity-30">🛸</div>
    <div className="absolute text-xl left-[15%] top-[75%] animate-flyUp opacity-30">📡</div>
    <div className="absolute text-lg left-[75%] top-[25%] animate-flyDown opacity-30">🚀</div>
    <div className="absolute text-2xl left-[45%] top-[85%] animate-flyRight opacity-30">🌐</div>
    <style>{`
      @keyframes float { 0%,100% { transform: translateY(0px) translateX(0px); } 50% { transform: translateY(-15px) translateX(8px); } }
      @keyframes flyRight { 0% { transform: translateX(0); opacity: 0.3; } 100% { transform: translateX(200px); opacity: 0; } }
      @keyframes flyLeft { 0% { transform: translateX(0); opacity: 0.3; } 100% { transform: translateX(-200px); opacity: 0; } }
      @keyframes flyUp { 0% { transform: translateY(0); opacity: 0.3; } 100% { transform: translateY(-160px); opacity: 0; } }
      @keyframes flyDown { 0% { transform: translateY(0); opacity: 0.3; } 100% { transform: translateY(160px); opacity: 0; } }
    `}</style>
  </div>
);

const POLL_TYPES: { value: PollType; label: string; icon: React.ReactNode; description: string; color: string }[] = [
  { value: "multiple", label: "چند گزینه‌ای", icon: <ListChecks className="w-4 h-4" />, description: "کارشناسان از بین گزینه‌ها انتخاب می‌کنند", color: "from-blue-500 to-cyan-500" },
  { value: "yesno", label: "بله/خیر", icon: <ThumbsUp className="w-4 h-4" />, description: "نظرسنجی ساده با دو گزینه بله و خیر", color: "from-emerald-500 to-teal-500" },
  { value: "text", label: "متنی (نظری)", icon: <FileText className="w-4 h-4" />, description: "کارشناسان نظر خود را می‌نویسند", color: "from-purple-500 to-pink-500" },
  { value: "file", label: "تصویری/مستندات", icon: <FileUp className="w-4 h-4" />, description: "کارشناسان می‌توانند عکس یا فایل ضمیمه کنند", color: "from-orange-500 to-red-500" },
];

const COLORS = ["#0057B8", "#FF7A00", "#10B981", "#8B5CF6", "#EF4444", "#F59E0B", "#06B6D4", "#EC4899"];

const getTopVote = (poll: Poll) => {
  if (!poll.responses || poll.responses.length === 0) return null;
  if (poll.type === "multiple" || poll.type === "yesno") {
    const counts: Record<string, { count: number; text: string }> = {};
    poll.responses.forEach((r: any) => {
      if (r.optionId) {
        const optText = poll.options?.find((o: any) => o.id === r.optionId)?.text || r.optionId;
        if (!counts[optText]) {
          counts[optText] = { count: 0, text: optText };
        }
        counts[optText].count++;
      }
    });
    const top = Object.values(counts).sort((a, b) => b.count - a.count)[0];
    return top;
  }
  return null;
};

export default function PollsPage() {
  const { user } = useAuth();
  const isSupervisor = user?.role === "shiftlead";
  const {
    activePoll,
    isLoading,
    historyPolls,
    historyTotal,
    historyHasMore,
    historyLoading,
    loadInitialHistory,
    loadMoreHistory,
    fetchHistory,
    createPoll,
    submitVote,
    closePoll,
    refreshData,
  } = usePoll();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedType, setSelectedType] = useState<PollType>("multiple");
  const [newQuestion, setNewQuestion] = useState("");
  const [newOptions, setNewOptions] = useState(["", ""]);
  const [selectedOption, setSelectedOption] = useState("");
  const [answerText, setAnswerText] = useState("");
  const [comment, setComment] = useState("");
  const [showOnlyComments, setShowOnlyComments] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFilePreview, setSelectedFilePreview] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("poll");
  const [allowMultipleVotes, setAllowMultipleVotes] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    loadInitialHistory();
  }, [loadInitialHistory]);

  const handleSearch = () => {
    const hasStartDate = startDate && startDate.trim() !== "";
    const hasEndDate = endDate && endDate.trim() !== "";
    
    if (hasStartDate && !hasEndDate) {
      toast.error("❌ لطفاً تاریخ پایان را نیز وارد کنید", { position: "top-center" });
      return;
    }
    
    if (!hasStartDate && hasEndDate) {
      toast.error("❌ لطفاً تاریخ شروع را نیز وارد کنید", { position: "top-center" });
      return;
    }
    
    if (hasStartDate && hasEndDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (isNaN(start.getTime())) {
        toast.error("❌ تاریخ شروع نامعتبر است", { position: "top-center" });
        return;
      }
      
      if (isNaN(end.getTime())) {
        toast.error("❌ تاریخ پایان نامعتبر است", { position: "top-center" });
        return;
      }
      
      if (start > end) {
        toast.error("❌ تاریخ شروع نمی‌تواند از تاریخ پایان بزرگتر باشد", { position: "top-center" });
        return;
      }
    }
    
    fetchHistory(10, 0, searchQuery || undefined, startDate || undefined, endDate || undefined);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setStartDate("");
    setEndDate("");
    toast.success("فیلترها پاک شدند", { position: "top-center" });
    loadInitialHistory();
  };

  const resetForm = () => {
    setShowCreateForm(false);
    setNewQuestion("");
    setNewOptions(["", ""]);
    setSelectedType("multiple");
    setAllowMultipleVotes(false);
  };

  const handleCreatePoll = async () => {
    if (!newQuestion.trim()) {
      toast.error("لطفاً سوال نظرسنجی را وارد کنید", { position: "top-center" });
      return;
    }
    if (selectedType === "multiple") {
      const validOptions = newOptions.filter(opt => opt.trim());
      if (validOptions.length < 2) {
        toast.error("حداقل ۲ گزینه وارد کنید", { position: "top-center" });
        return;
      }
      const success = await createPoll(newQuestion, selectedType, validOptions, allowMultipleVotes);
      if (success) resetForm();
    } else {
      const success = await createPoll(newQuestion, selectedType, undefined, allowMultipleVotes);
      if (success) resetForm();
    }
  };

  const handleSubmitVote = async () => {
    if (activePoll?.type === "multiple" && !selectedOption) {
      toast.error("لطفاً یک گزینه را انتخاب کنید");
      return;
    }
    if (activePoll?.type === "yesno" && !selectedOption) {
      toast.error("لطفاً یک گزینه را انتخاب کنید");
      return;
    }
    if (activePoll?.type === "text" && !answerText.trim()) {
      toast.error("لطفاً نظر خود را بنویسید");
      return;
    }
    const success = await submitVote(
      activePoll?.type === "multiple" || activePoll?.type === "yesno" ? selectedOption : undefined,
      activePoll?.type === "text" ? answerText : undefined,
      selectedFile || undefined,
      comment
    );
    if (success) {
      setSelectedOption("");
      setAnswerText("");
      setComment("");
      setSelectedFile(null);
      setSelectedFilePreview(null);
      refreshData();
      alert("✅ نظر شما با موفقیت ثبت شد!");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("حجم فایل نباید بیشتر از 5 مگابایت باشد", { position: "top-center" });
        return;
      }
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedFilePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const exportToExcel = (poll: Poll) => {
    if (!poll) return;
    const rows = poll.responses?.map((r: any) => ({
      "کارشناس": r.userName,
      "پاسخ": poll.type === "multiple" || poll.type === "yesno" 
        ? poll.options?.find((o: any) => o.id === r.optionId)?.text || r.optionId
        : r.answerText || "—",
      "نظر/توضیحات": r.comment || "—",
      "فایل ضمیمه": r.fileName || "—",
      "زمان": new Date(r.createdAt).toLocaleString("fa-IR"),
    })) || [];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Poll_Responses");
    XLSX.writeFile(wb, `poll_${poll.id}_${new Date().toISOString().slice(0, 19)}.xlsx`);
    toast.success("خروجی Excel گرفته شد", { position: "top-center" });
  };

  const getChartData = (poll: Poll) => {
    if (!poll || (poll.type !== "multiple" && poll.type !== "yesno")) return [];
    const counts: Record<string, number> = {};
    poll.options?.forEach((opt: any) => { counts[opt.text] = 0; });
    poll.responses?.forEach((r: any) => {
      if (r.optionId) {
        const optText = poll.options?.find((o: any) => o.id === r.optionId)?.text;
        if (optText) counts[optText]++;
      }
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  };

  const getPieData = (poll: Poll) => {
    if (!poll || (poll.type !== "multiple" && poll.type !== "yesno")) return [];
    const counts: Record<string, number> = {};
    poll.options?.forEach((opt: any) => { counts[opt.text] = 0; });
    poll.responses?.forEach((r: any) => {
      if (r.optionId) {
        const optText = poll.options?.find((o: any) => o.id === r.optionId)?.text;
        if (optText) counts[optText]++;
      }
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  };

  const topVote = activePoll ? getTopVote(activePoll) : null;

  if (isLoading) {
    return (
      <>
        <BackgroundWithRockets />
        <div className="relative z-10 flex items-center justify-center min-h-screen">
          <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-8 text-center shadow-xl">
            <RefreshCw className="w-8 h-8 text-[#0057B8] animate-spin mx-auto mb-3" />
            <p className="text-slate-600">در حال بارگذاری نظرسنجی...</p>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <BackgroundWithRockets />
      <div className="relative z-10 container mx-auto px-4 py-6 space-y-6">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00] p-5 text-white shadow-xl">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.15),transparent_70%)]" />
          <div className="relative flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 p-2.5 rounded-xl backdrop-blur">
                <Vote className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-bold">📊 نظرسنجی تیم</h1>
                <p className="text-white/80 text-sm mt-1">رأی‌گیری و جمع‌آوری نظرات کارشناسان</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" className="bg-white/10 hover:bg-white/20 text-white" onClick={refreshData}>
                <RefreshCw className="w-4 h-4 ml-1" />
                بروزرسانی
              </Button>
              <Badge className="bg-white/20 text-white border-white/30 px-3 py-1 text-xs">
                {activePoll ? "نظرسنجی فعال" : "بدون نظرسنجی فعال"}
              </Badge>
            </div>
          </div>
        </div>

        {isSupervisor && !activePoll && !showCreateForm && (
          <Button
            className="w-full bg-gradient-to-r from-[#0057B8] to-[#0A6FD8] hover:from-[#0057B8]/90 hover:to-[#0A6FD8]/90 text-white h-12 shadow-lg"
            onClick={() => setShowCreateForm(true)}
          >
            <Plus className="w-5 h-5 ml-2" />
            ایجاد نظرسنجی جدید
          </Button>
        )}

        {showCreateForm && isSupervisor && !activePoll && (
          <Card className="bg-white/95 backdrop-blur-sm border-0 shadow-xl overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#0057B8] via-[#0A6FD8] to-[#FF7A00]" />
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#0057B8]" />
                ایجاد نظرسنجی جدید
              </CardTitle>
              <p className="text-sm text-slate-500">سوال و گزینه‌های مورد نظر را وارد کنید</p>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1 block">سوال نظرسنجی</label>
                <Input
                  placeholder="مثال: وضعیت اینترنت ایرانسل امروز چطور است؟"
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  className="h-11 text-base"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700 mb-2 block">نوع نظرسنجی</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {POLL_TYPES.map((type) => (
                    <button
                      key={type.value}
                      onClick={() => setSelectedType(type.value)}
                      className={`p-3 rounded-xl border-2 text-right transition-all ${
                        selectedType === type.value
                          ? `border-[#0057B8] bg-gradient-to-r ${type.color} text-white shadow-md`
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className={`flex items-center gap-2 ${selectedType === type.value ? "text-white" : "text-slate-700"}`}>
                        {type.icon}
                        <span className="text-sm font-medium">{type.label}</span>
                      </div>
                      <p className={`text-[10px] mt-1 ${selectedType === type.value ? "text-white/80" : "text-slate-400"}`}>
                        {type.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {selectedType === "multiple" && (
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-2 block">گزینه‌ها</label>
                  <div className="space-y-2">
                    {newOptions.map((opt, idx) => (
                      <div key={idx} className="flex gap-2">
                        <Input
                          placeholder={`گزینه ${idx + 1}`}
                          value={opt}
                          onChange={(e) => {
                            const newOpts = [...newOptions];
                            newOpts[idx] = e.target.value;
                            setNewOptions(newOpts);
                          }}
                          className="flex-1"
                        />
                        {newOptions.length > 2 && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              const newOpts = newOptions.filter((_, i) => i !== idx);
                              setNewOptions(newOpts);
                            }}
                          >
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    ))}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setNewOptions([...newOptions, ""])}
                      className="w-full"
                    >
                      + افزودن گزینه
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-lg">
                <input
                  type="checkbox"
                  id="allowMultiple"
                  checked={allowMultipleVotes}
                  onChange={(e) => setAllowMultipleVotes(e.target.checked)}
                  className="w-4 h-4 text-[#0057B8] rounded"
                />
                <label htmlFor="allowMultiple" className="text-sm text-slate-700 cursor-pointer">
                  کاربران می‌توانند چند بار در این نظرسنجی شرکت کنند؟
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <Button onClick={handleCreatePoll} className="flex-1 bg-[#0057B8] hover:bg-[#0057B8]/90 h-11">
                  ایجاد نظرسنجی
                </Button>
                <Button variant="outline" onClick={resetForm} className="flex-1 h-11">
                  انصراف
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {activePoll && (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="grid w-full max-w-md grid-cols-2 bg-white/50 backdrop-blur-sm p-1 rounded-xl">
              <TabsTrigger value="poll" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                <Vote className="w-4 h-4 ml-2" />
                نظرسنجی
              </TabsTrigger>
              <TabsTrigger value="results" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                <TrendingUp className="w-4 h-4 ml-2" />
                نتایج زنده
              </TabsTrigger>
            </TabsList>

            <TabsContent value="poll" className="space-y-4">
              <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-0 shadow-xl overflow-hidden">
                <div className="h-1.5 w-full bg-gradient-to-r from-[#0057B8] to-[#FF7A00]" />
                <CardHeader>
                  <div className="flex justify-between items-center flex-wrap gap-3">
                    <div className="flex items-center gap-2">
                      <div className={`p-2 rounded-xl bg-gradient-to-r ${POLL_TYPES.find((t) => t.value === activePoll.type)?.color} text-white`}>
                        {POLL_TYPES.find((t) => t.value === activePoll.type)?.icon}
                      </div>
                      <div>
                        <CardTitle className="text-lg">{activePoll.question}</CardTitle>
                        <p className="text-xs text-slate-500 mt-0.5">
                          نوع: {POLL_TYPES.find((t) => t.value === activePoll.type)?.label}
                        </p>
                      </div>
                    </div>
                    {isSupervisor && (
                      <Button size="sm" variant="outline" onClick={() => closePoll(activePoll.id)} className="text-red-500">
                        <Archive className="w-4 h-4 ml-1" />
                        بستن نظرسنجی
                      </Button>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-5">
                  {(activePoll.type === "multiple" || activePoll.type === "yesno") && (
                    <div className="space-y-3">
                      <label className="text-sm font-medium text-slate-700">گزینه مورد نظر خود را انتخاب کنید:</label>
                      <div className="grid gap-2">
                        {activePoll.options?.map((opt: any) => (
                          <label key={opt.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/50 cursor-pointer border border-slate-200 bg-white/30 transition-all">
                            <input
                              type="radio"
                              name="poll"
                              value={opt.id}
                              checked={selectedOption === opt.id}
                              onChange={() => setSelectedOption(opt.id)}
                              className="w-4 h-4 text-[#0057B8]"
                            />
                            <span className="text-sm">{opt.text}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePoll.type === "text" && (
                    <div>
                      <label className="text-sm font-medium text-slate-700 mb-2 block">نظر خود را بنویسید:</label>
                      <Textarea
                        placeholder="نظر خود را بنویسید..."
                        value={answerText}
                        onChange={(e) => setAnswerText(e.target.value)}
                        className="h-32 text-sm"
                        rows={4}
                      />
                    </div>
                  )}

                  {activePoll.type === "file" && (
                    <div>
                      <label className="text-sm font-medium text-slate-700 mb-2 block">آپلود فایل:</label>
                      <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center">
                        <input
                          type="file"
                          ref={fileInputRef}
                          onChange={handleFileChange}
                          accept="image/*,.pdf,.doc,.docx"
                          className="hidden"
                        />
                        {selectedFilePreview ? (
                          <div className="space-y-2">
                            {selectedFilePreview.startsWith("data:image") ? (
                              <img src={selectedFilePreview} alt="پیش‌نمایش" className="max-h-40 mx-auto rounded" />
                            ) : (
                              <FileText className="w-12 h-12 mx-auto text-slate-400" />
                            )}
                            <p className="text-sm text-slate-600">{selectedFile?.name}</p>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedFile(null);
                                setSelectedFilePreview(null);
                              }}
                            >
                              حذف فایل
                            </Button>
                          </div>
                        ) : (
                          <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                            <ImageIcon className="w-4 h-4 ml-2" />
                            انتخاب فایل (عکس، PDF، سند)
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {activePoll.type === "file" && (
                    <div>
                      <label className="text-sm font-medium text-slate-700 mb-2 block">توضیحات اضافی (اختیاری)</label>
                      <Textarea
                        placeholder="توضیحات اضافی خود را بنویسید..."
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        className="h-20 text-sm"
                      />
                    </div>
                  )}

                  <Button onClick={handleSubmitVote} className="w-full bg-gradient-to-r from-[#0057B8] to-[#0A6FD8] hover:from-[#0057B8]/90 hover:to-[#0A6FD8]/90 h-11 text-base">
                    <Send className="w-4 h-4 ml-2" />
                    {activePoll.type === "text" ? "ثبت نظر" : "ثبت رأی"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="results" className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-500">کل نظرات</p>
                        <p className="text-2xl font-bold text-slate-800">{activePoll.responses?.length || 0}</p>
                      </div>
                      <div className="bg-blue-100 p-2 rounded-lg"><Users className="w-5 h-5 text-[#0057B8]" /></div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-500">بیشترین رأی</p>
                        <p className="text-sm font-bold text-slate-800 truncate max-w-[130px]">
                          {topVote ? `${topVote.text} (${topVote.count})` : "—"}
                        </p>
                      </div>
                      <div className="bg-amber-100 p-2 rounded-lg"><Award className="w-5 h-5 text-amber-600" /></div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-500">شروع نظرسنجی</p>
                        <p className="text-sm font-bold text-slate-800">{new Date(activePoll.createdAt).toLocaleDateString("fa-IR")}</p>
                      </div>
                      <div className="bg-orange-100 p-2 rounded-lg"><Calendar className="w-5 h-5 text-[#FF7A00]" /></div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-500">وضعیت</p>
                        <p className="text-sm font-bold text-emerald-600">فعال</p>
                      </div>
                      <div className="bg-emerald-100 p-2 rounded-lg"><Activity className="w-5 h-5 text-emerald-600" /></div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {(activePoll.type === "multiple" || activePoll.type === "yesno") && activePoll.responses && activePoll.responses.length > 0 && (
                <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl overflow-hidden">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <BarChart className="w-5 h-5 text-[#0057B8]" />
                      تحلیل آماری نتایج
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="h-80">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={getChartData(activePoll)} layout="vertical">
                            <XAxis type="number" />
                            <YAxis type="category" dataKey="name" width={100} />
                            <Tooltip />
                            <Bar dataKey="value" fill="#0057B8" radius={[0, 8, 8, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="h-80">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={getPieData(activePoll)}
                              cx="50%"
                              cy="50%"
                              innerRadius={60}
                              outerRadius={80}
                              paddingAngle={5}
                              dataKey="value"
                              label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                            >
                              {getPieData(activePoll).map((_, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl overflow-hidden">
                <CardHeader>
                  <div className="flex justify-between items-center flex-wrap gap-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <MessageSquare className="w-5 h-5 text-[#0057B8]" />
                      نظرات ثبت‌شده ({activePoll.responses?.length || 0})
                    </CardTitle>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant={showOnlyComments ? "default" : "outline"}
                        onClick={() => setShowOnlyComments(!showOnlyComments)}
                        className={showOnlyComments ? "bg-[#0057B8] text-white" : ""}
                      >
                        <Filter className="w-4 h-4 ml-1" />
                        فقط نظرات با کامنت
                      </Button>
                      {isSupervisor && (
                        <Button size="sm" variant="outline" onClick={() => exportToExcel(activePoll)}>
                          <Download className="w-4 h-4 ml-1" />
                          خروجی Excel
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3 max-h-[500px] overflow-y-auto">
                    {(!activePoll.responses || activePoll.responses.length === 0) && (
                      <div className="text-center py-8 text-slate-400">
                        <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p>هنوز نظری ثبت نشده است</p>
                        <p className="text-xs mt-1">اولین نفری باشید که نظر می‌دهید!</p>
                      </div>
                    )}
                    {[...(activePoll.responses || [])]
                      .filter((r: any) => !showOnlyComments || r.comment)
                      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                      .map((r: any) => {
                        const isCurrentUser = r.userId === user?.id;
                        return (
                          <div
                            key={r.id}
                            className={`p-4 rounded-xl transition-all ${
                              isCurrentUser
                                ? "bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200"
                                : "bg-slate-50 hover:bg-slate-100"
                            }`}
                          >
                            <div className="flex justify-between items-start">
                              <div className="flex items-center gap-2">
                                <Avatar className="h-8 w-8">
                                  <AvatarFallback className="text-xs bg-gradient-to-r from-[#0057B8] to-[#FF7A00] text-white">
                                    {r.userName?.charAt(0) || "ک"}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <span className="text-sm font-medium text-slate-800">{r.userName}</span>
                                  {isCurrentUser && (
                                    <Badge className="text-[10px] bg-blue-100 text-blue-700 ml-2">شما</Badge>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 text-[10px] text-slate-400">
                                <Clock className="w-3 h-3" />
                                {new Date(r.createdAt).toLocaleString("fa-IR")}
                              </div>
                            </div>

                            {(activePoll.type === "multiple" || activePoll.type === "yesno") && r.optionId && (
                              <div className="mt-2">
                                <span className="text-xs text-slate-500">پاسخ: </span>
                                <span className="text-sm font-semibold text-[#0057B8]">
                                  {activePoll.options?.find((o: any) => o.id === r.optionId)?.text}
                                </span>
                              </div>
                            )}

                            {activePoll.type === "text" && r.answerText && (
                              <div className="mt-2 p-3 bg-white rounded-lg">
                                <p className="text-sm text-slate-700">📝 {r.answerText}</p>
                              </div>
                            )}

                            {activePoll.type === "file" && r.fileUrl && (
                              <div className="mt-2">
                                {r.fileUrl.startsWith("data:image") ? (
                                  <img src={r.fileUrl} alt="فایل" className="max-h-32 rounded-lg shadow-sm" />
                                ) : (
                                  <a href={r.fileUrl} download className="text-blue-600 underline text-sm flex items-center gap-1">
                                    <FileText className="w-4 h-4" /> دانلود فایل: {r.fileName}
                                  </a>
                                )}
                              </div>
                            )}

                            {r.comment && (
                              <div className="mt-2 text-sm text-slate-600 bg-white p-2 rounded-lg">
                                💬 {r.comment}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}

        {!activePoll && !showCreateForm && (
          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl overflow-hidden">
            <CardContent className="py-16 text-center">
              <Vote className="w-20 h-20 text-slate-300 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-slate-800 mb-2">هیچ نظرسنجی فعالی وجود ندارد</h2>
              <p className="text-slate-500 max-w-md mx-auto">
                {isSupervisor 
                  ? "روی دکمه «ایجاد نظرسنجی جدید» کلیک کنید"
                  : "لطفاً صبر کنید تا سرشیفت یک نظرسنجی جدید ایجاد کند"}
              </p>
            </CardContent>
          </Card>
        )}

        {isSupervisor && !activePoll && (
          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-slate-500 to-slate-600" />
            <CardHeader>
              <div className="flex justify-between items-center flex-wrap gap-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Archive className="w-5 h-5 text-slate-600" />
                  تاریخچه نظرسنجی‌های قبلی
                  <Badge variant="secondary" className="text-xs">
                    {historyTotal} مورد
                  </Badge>
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowFilters(!showFilters)}
                >
                  <Filter className="w-4 h-4 ml-1" />
                  فیلترها
                </Button>
              </div>

              {showFilters && (
                <div className="mt-4 p-4 bg-slate-50 rounded-lg space-y-3">
                  <div>
                    <label className="text-sm font-medium text-slate-700 block mb-1">جستجو بر اساس عنوان</label>
                    <Input
                      placeholder="جستجوی نظرسنجی..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-10"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-medium text-slate-700 block mb-1">از تاریخ</label>
                      <Input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        max={endDate || undefined}
                        className="h-10"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-slate-700 block mb-1">تا تاریخ</label>
                      <Input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        min={startDate || undefined}
                        className="h-10"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button onClick={handleSearch} size="sm" className="bg-[#0057B8]">
                      <Search className="w-4 h-4 ml-1" />
                      جستجو
                    </Button>
                    <Button onClick={handleResetFilters} size="sm" variant="outline">
                      <X className="w-4 h-4 ml-1" />
                      پاک کردن فیلترها
                    </Button>
                  </div>
                </div>
              )}
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {historyPolls.length === 0 && (
                  <div className="text-center py-8 text-slate-400">
                    <Archive className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>هیچ نظرسنجی قبلی یافت نشد</p>
                  </div>
                )}
                {historyPolls.map((poll: Poll) => (
                  <div key={poll.id} className="border rounded-xl p-4 hover:bg-slate-50 transition-all">
                    <div className="flex justify-between items-start flex-wrap gap-3">
                      <div className="flex-1">
                        <p className="font-semibold text-slate-800">{poll.question}</p>
                        <div className="flex flex-wrap gap-2 mt-2">
                          <Badge variant="outline" className="text-xs">
                            {POLL_TYPES.find(t => t.value === poll.type)?.label}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            <Users className="w-3 h-3 ml-1" />
                            {poll.responses?.length || 0} نظر
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            <Calendar className="w-3 h-3 ml-1" />
                            {new Date(poll.createdAt).toLocaleDateString("fa-IR")}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => exportToExcel(poll)}>
                          <Download className="w-4 h-4 ml-1" />
                          خروجی
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
                
                {historyHasMore && (
                  <div className="flex justify-center pt-4">
                    <Button
                      variant="outline"
                      onClick={loadMoreHistory}
                      disabled={historyLoading}
                      className="w-full max-w-xs"
                    >
                      {historyLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 ml-2 animate-spin" />
                          در حال بارگذاری...
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4 ml-2" />
                          بارگذاری بیشتر ({historyPolls.length} از {historyTotal})
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}