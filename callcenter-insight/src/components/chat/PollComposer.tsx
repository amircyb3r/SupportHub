// src/components/chat/PollComposer.tsx
import React, { useState } from 'react';
import { X, Plus, Trash2, BarChart2 } from 'lucide-react';
import api from '@/lib/api';

interface PollComposerProps {
    channelId: string;
    onClose: () => void;
    onCreated: () => void;
}

const PollComposer: React.FC<PollComposerProps> = ({ channelId, onClose, onCreated }) => {
    const [question, setQuestion] = useState('');
    const [options, setOptions] = useState(['', '']);
    const [isMultiple, setIsMultiple] = useState(false);
    const [isAnonymous, setIsAnonymous] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const addOption = () => {
        if (options.length < 8) setOptions([...options, '']);
    };

    const removeOption = (idx: number) => {
        if (options.length <= 2) return;
        setOptions(options.filter((_, i) => i !== idx));
    };

    const updateOption = (idx: number, val: string) => {
        const next = [...options];
        next[idx] = val;
        setOptions(next);
    };

    const handleSubmit = async () => {
        if (!question.trim()) { setError('سوال نظرسنجی الزامی است'); return; }
        const validOptions = options.map(o => o.trim()).filter(Boolean);
        if (validOptions.length < 2) { setError('حداقل ۲ گزینه لازم است'); return; }

        setLoading(true);
        setError('');
        try {
            await api.post(`/chat/channels/${channelId}/polls`, {
                question: question.trim(),
                options: validOptions,
                is_multiple_choice: isMultiple,
                is_anonymous: isAnonymous,
            });
            onCreated();
            onClose();
        } catch (err: any) {
            setError(err?.response?.data?.error || 'خطا در ساخت نظرسنجی');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
            dir="rtl"
            onClick={e => e.target === e.currentTarget && onClose()}
        >
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
                {/* هدر */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-indigo-900/20 dark:to-blue-900/20">
                    <div className="flex items-center gap-2">
                        <BarChart2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">ساخت نظرسنجی</h3>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-200/60 dark:hover:bg-gray-700 transition-colors">
                        <X className="w-4 h-4 text-gray-500" />
                    </button>
                </div>

                <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                    {/* سوال */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">سوال نظرسنجی</label>
                        <textarea
                            className="w-full px-3 py-2.5 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            rows={2}
                            placeholder="سوال خود را بنویسید..."
                            value={question}
                            onChange={e => setQuestion(e.target.value)}
                            maxLength={200}
                        />
                    </div>

                    {/* گزینه‌ها */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">گزینه‌ها</label>
                        <div className="space-y-2">
                            {options.map((opt, i) => (
                                <div key={i} className="flex items-center gap-2">
                                    <span className="text-xs text-gray-400 w-5 text-center">{i + 1}</span>
                                    <input
                                        className="flex-1 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                        placeholder={`گزینه ${i + 1}`}
                                        value={opt}
                                        onChange={e => updateOption(i, e.target.value)}
                                        maxLength={100}
                                    />
                                    <button
                                        onClick={() => removeOption(i)}
                                        disabled={options.length <= 2}
                                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-30"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                        {options.length < 8 && (
                            <button
                                onClick={addOption}
                                className="mt-2 flex items-center gap-1.5 text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 font-medium"
                            >
                                <Plus className="w-4 h-4" />
                                افزودن گزینه
                            </button>
                        )}
                    </div>

                    {/* تنظیمات */}
                    <div className="space-y-2.5 pt-1">
                        <label className="flex items-center gap-2.5 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                className="w-4 h-4 rounded accent-indigo-600"
                                checked={isMultiple}
                                onChange={e => setIsMultiple(e.target.checked)}
                            />
                            <span className="text-sm text-gray-700 dark:text-gray-300">چند‌انتخابی (می‌توان چند گزینه را انتخاب کرد)</span>
                        </label>
                        <label className="flex items-center gap-2.5 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                className="w-4 h-4 rounded accent-indigo-600"
                                checked={isAnonymous}
                                onChange={e => setIsAnonymous(e.target.checked)}
                            />
                            <span className="text-sm text-gray-700 dark:text-gray-300">رای‌گیری ناشناس</span>
                        </label>
                    </div>

                    {error && (
                        <p className="text-sm text-red-500 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">{error}</p>
                    )}
                </div>

                {/* فوتر */}
                <div className="flex items-center gap-2 px-5 py-4 border-t border-gray-200 dark:border-gray-700">
                    <button
                        onClick={handleSubmit}
                        disabled={loading}
                        className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
                    >
                        {loading ? 'در حال ارسال...' : 'ساخت نظرسنجی'}
                    </button>
                    <button
                        onClick={onClose}
                        className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    >
                        انصراف
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PollComposer;