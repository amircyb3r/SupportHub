// src/components/chat/PollMessage.tsx
import React, { useState } from 'react';
import { BarChart2, CheckCircle2, Circle, Lock } from 'lucide-react';
import api from '@/lib/api';

interface PollOption {
    id: string;
    text: string;
    position: number;
    vote_count: number;
}

interface Poll {
    id: string;
    question: string;
    is_multiple_choice: boolean;
    is_anonymous: boolean;
    is_closed: boolean;
    ends_at?: string;
    total_votes: number;
    options: PollOption[];
    my_votes: string[];
    creator_name?: string;
}

interface PollMessageProps {
    poll: Poll;
    currentUserId: string;
    isChannelAdmin: boolean;
    onUpdate: (updatedPoll: Poll) => void;
}

const PollMessage: React.FC<PollMessageProps> = ({ poll, currentUserId, isChannelAdmin, onUpdate }) => {
    const [selected, setSelected] = useState<string[]>(poll.my_votes || []);
    const [loading, setLoading] = useState(false);
    const [voted, setVoted] = useState(poll.my_votes?.length > 0);
    const [localPoll, setLocalPoll] = useState(poll);

    // sync with incoming socket updates
    React.useEffect(() => {
        setLocalPoll(poll);
        setSelected(poll.my_votes || []);
        setVoted((poll.my_votes || []).length > 0);
    }, [poll]);

    const isClosed = localPoll.is_closed || (localPoll.ends_at ? new Date(localPoll.ends_at) < new Date() : false);
    const showResults = voted || isClosed;

    const toggleOption = (optId: string) => {
        if (voted || isClosed) return;
        if (localPoll.is_multiple_choice) {
            setSelected(prev =>
                prev.includes(optId) ? prev.filter(id => id !== optId) : [...prev, optId]
            );
        } else {
            setSelected([optId]);
        }
    };

    const submitVote = async () => {
        if (selected.length === 0 || loading) return;
        setLoading(true);
        try {
            const res = await api.post(`/chat/polls/${localPoll.id}/vote`, { option_ids: selected });
            const updatedPoll = res.data.poll;
            setLocalPoll(updatedPoll);
            setVoted(true);
            onUpdate(updatedPoll);
        } catch (err: any) {
            console.error('Vote error:', err);
        } finally {
            setLoading(false);
        }
    };

    const closePoll = async () => {
        try {
            await api.patch(`/chat/polls/${localPoll.id}/close`);
        } catch (err) {
            console.error('Close poll error:', err);
        }
    };

    const retractVote = async () => {
        if (loading) return;
        setLoading(true);
        try {
            const res = await api.delete(`/chat/polls/${localPoll.id}/vote`);
            const updatedPoll = res.data.poll;
            setLocalPoll(updatedPoll);
            setVoted(false);
            setSelected([]);
            onUpdate(updatedPoll);
        } catch (err: any) {
            console.error('Retract vote error:', err);
        } finally {
            setLoading(false);
        }
    };

    const maxVotes = Math.max(...localPoll.options.map(o => o.vote_count), 1);

    return (
        <div className="my-1 max-w-sm">
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden shadow-sm">
                {/* هدر */}
                <div className="px-4 pt-4 pb-3 border-b border-gray-100 dark:border-gray-700/60">
                    <div className="flex items-start gap-2">
                        <BarChart2 className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                        <div>
                            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 leading-snug">{localPoll.question}</p>
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                                {localPoll.is_multiple_choice ? 'چند‌انتخابی' : 'تک‌انتخابی'}
                                {localPoll.is_anonymous ? ' · ناشناس' : ''}
                                {isClosed ? ' · بسته شده' : ''}
                            </p>
                        </div>
                        {isClosed && <Lock className="w-3.5 h-3.5 text-gray-400 mr-auto mt-0.5 flex-shrink-0" />}
                    </div>
                </div>

                {/* گزینه‌ها */}
                <div className="px-4 py-3 space-y-2">
                    {localPoll.options.map(opt => {
                        const isMyVote = selected.includes(opt.id) || (voted && (localPoll.my_votes || []).includes(opt.id));
                        const pct = localPoll.total_votes > 0
                            ? Math.round((opt.vote_count / localPoll.total_votes) * 100)
                            : 0;
                        const isLeading = opt.vote_count === maxVotes && opt.vote_count > 0 && isClosed;

                        return (
                            <div
                                key={opt.id}
                                onClick={() => !voted && !isClosed && toggleOption(opt.id)}
                                className={`relative overflow-hidden rounded-xl border transition-all duration-150 ${
                                    (!voted && !isClosed) ? 'cursor-pointer' : 'cursor-default'
                                } ${
                                    selected.includes(opt.id)
                                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                        : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 bg-gray-50/50 dark:bg-gray-700/30'
                                }`}
                            >
                                {/* نوار نتیجه */}
                                {showResults && (
                                    <div
                                        className={`absolute inset-y-0 right-0 transition-all duration-500 ${
                                            isLeading ? 'bg-indigo-200/50 dark:bg-indigo-700/30' : 'bg-gray-200/40 dark:bg-gray-600/20'
                                        }`}
                                        style={{ width: `${pct}%` }}
                                    />
                                )}

                                <div className="relative flex items-center gap-2.5 px-3 py-2.5">
                                    {!voted && !isClosed ? (
                                        localPoll.is_multiple_choice ? (
                                            <div className={`w-4 h-4 rounded border-2 flex-shrink-0 flex items-center justify-center ${
                                                selected.includes(opt.id) ? 'border-indigo-500 bg-indigo-500' : 'border-gray-300 dark:border-gray-500'
                                            }`}>
                                                {selected.includes(opt.id) && <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>}
                                            </div>
                                        ) : (
                                            <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
                                                selected.includes(opt.id) ? 'border-indigo-500' : 'border-gray-300 dark:border-gray-500'
                                            }`}>
                                                {selected.includes(opt.id) && <div className="w-2 h-2 rounded-full bg-indigo-500" />}
                                            </div>
                                        )
                                    ) : (
                                        isMyVote
                                            ? <CheckCircle2 className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                                            : <Circle className="w-4 h-4 text-gray-300 dark:text-gray-600 flex-shrink-0" />
                                    )}

                                    <span className={`text-sm flex-1 ${
                                        isMyVote ? 'font-medium text-indigo-700 dark:text-indigo-300' : 'text-gray-700 dark:text-gray-300'
                                    }`}>{opt.text}</span>

                                    {showResults && (
                                        <span className="text-xs text-gray-500 dark:text-gray-400 font-medium flex-shrink-0">{pct}%</span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* فوتر */}
                <div className="px-4 pb-4">
                    {!voted && !isClosed && (
                        <button
                            onClick={submitVote}
                            disabled={selected.length === 0 || loading}
                            className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
                        >
                            {loading ? 'در حال ثبت...' : 'ثبت رای'}
                        </button>
                    )}

                    {/* دکمه پس گرفتن/تغییر رای — فقط وقتی رای ثبت شده و نظرسنجی باز باشه */}
                    {voted && !isClosed && (
                        <button
                            onClick={retractVote}
                            disabled={loading}
                            className="w-full py-2 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50 mt-1"
                        >
                            {loading ? 'در حال پردازش...' : 'پس گرفتن رای ‏(تغییر جواب)'}
                        </button>
                    )}

                    <div className="flex items-center justify-between mt-2">
                        <span className="text-xs text-gray-400 dark:text-gray-500">
                            {localPoll.total_votes} رای
                        </span>
                        {isChannelAdmin && !isClosed && (
                            <button
                                onClick={closePoll}
                                className="text-xs text-red-500 hover:text-red-600 font-medium"
                            >
                                بستن نظرسنجی
                            </button>
                        )}
                        {isClosed && (
                            <span className="text-xs text-gray-400 dark:text-gray-500">نتیجه نهایی</span>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PollMessage;