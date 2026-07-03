// src/components/chat/NewDirectMessageModal.tsx
// مودال جستجوی کاربر برای شروع گفتگوی خصوصی (پیوی)

import React, { useState, useEffect, useCallback } from 'react';
import { X, Search, MessageCircle } from 'lucide-react';
import api from '@/lib/api';

interface SearchedUser {
    id: string;
    username: string;
    email: string;
    full_name: string;
    role: string;
    avatar_url?: string | null;
}

interface NewDirectMessageModalProps {
    onClose: () => void;
    onSelectUser: (userId: string) => void | Promise<void>;
    isDarkMode?: boolean;
}

const NewDirectMessageModal: React.FC<NewDirectMessageModalProps> = ({
    onClose,
    onSelectUser,
    isDarkMode,
}) => {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchedUser[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [startingId, setStartingId] = useState<string | null>(null);

    const dm = isDarkMode;

    const search = useCallback(async (q: string) => {
        if (!q.trim()) {
            setResults([]);
            return;
        }
        setLoading(true);
        setError('');
        try {
            const res = await api.get('/chat/users/search', { params: { q: q.trim() } });
            setResults(res.data.users || []);
        } catch (err) {
            console.error('User search error:', err);
            setError('خطا در جستجوی کاربران');
            setResults([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => search(query), 350);
        return () => clearTimeout(timer);
    }, [query, search]);

    const handlePick = async (user: SearchedUser) => {
        if (startingId) return;
        setStartingId(user.id);
        try {
            await onSelectUser(user.id);
        } catch (err) {
            console.error('Failed to start direct message:', err);
            setError('خطا در شروع گفتگوی خصوصی');
        } finally {
            setStartingId(null);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm"
            dir="rtl"
            onClick={(e) => e.target === e.currentTarget && onClose()}
        >
            <div
                className={`w-full max-w-md mx-4 rounded-2xl shadow-2xl overflow-hidden ${
                    dm ? 'bg-gray-900' : 'bg-white'
                }`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* هدر */}
                <div
                    className={`flex items-center justify-between px-5 py-4 border-b ${
                        dm ? 'border-gray-800' : 'border-gray-200'
                    }`}
                >
                    <div className="flex items-center gap-2">
                        <MessageCircle className="w-5 h-5 text-indigo-500" />
                        <h3 className={`text-base font-semibold ${dm ? 'text-white' : 'text-gray-900'}`}>
                            گفتگوی خصوصی جدید
                        </h3>
                    </div>
                    <button
                        onClick={onClose}
                        className={`p-1.5 rounded-lg transition-colors ${
                            dm ? 'hover:bg-gray-800 text-gray-400' : 'hover:bg-gray-100 text-gray-500'
                        }`}
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-4">
                    {/* جستجو */}
                    <div className="relative mb-3">
                        <Search
                            className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 ${
                                dm ? 'text-gray-500' : 'text-gray-400'
                            }`}
                        />
                        <input
                            autoFocus
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="جستجوی نام یا ایمیل کاربر..."
                            className={`w-full pr-9 pl-3 py-2.5 rounded-xl border text-sm outline-none transition-colors
                                ${
                                    dm
                                        ? 'bg-gray-800 border-gray-700 text-gray-200 placeholder-gray-500 focus:border-indigo-500'
                                        : 'bg-gray-50 border-gray-200 text-gray-700 placeholder-gray-400 focus:border-indigo-400'
                                }`}
                        />
                    </div>

                    {error && (
                        <p className="text-xs text-red-500 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg mb-2">
                            {error}
                        </p>
                    )}

                    {/* نتایج */}
                    <div className="max-h-72 overflow-y-auto space-y-1">
                        {loading && (
                            <div className="flex justify-center py-6">
                                <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                            </div>
                        )}

                        {!loading && query.trim() && results.length === 0 && !error && (
                            <p className={`text-sm text-center py-6 ${dm ? 'text-gray-500' : 'text-gray-400'}`}>
                                کاربری یافت نشد
                            </p>
                        )}

                        {!loading && !query.trim() && (
                            <p className={`text-sm text-center py-6 ${dm ? 'text-gray-500' : 'text-gray-400'}`}>
                                نام یا ایمیل شخص مورد نظر را جستجو کنید
                            </p>
                        )}

                        {results.map((u) => (
                            <button
                                key={u.id}
                                onClick={() => handlePick(u)}
                                disabled={!!startingId}
                                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-right transition-colors disabled:opacity-60
                                    ${dm ? 'hover:bg-gray-800' : 'hover:bg-gray-50'}`}
                            >
                                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-blue-400 flex items-center justify-center text-white text-sm font-bold flex-shrink-0 overflow-hidden">
                                    {u.avatar_url ? (
                                        <img
                                            src={u.avatar_url}
                                            alt={u.full_name}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        (u.full_name || u.email || '?').charAt(0).toUpperCase()
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className={`text-sm font-medium truncate ${dm ? 'text-gray-200' : 'text-gray-800'}`}>
                                        {u.full_name || u.email}
                                    </p>
                                    <p className={`text-xs truncate ${dm ? 'text-gray-500' : 'text-gray-400'}`}>
                                        {u.email}
                                    </p>
                                </div>
                                {startingId === u.id && (
                                    <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin flex-shrink-0" />
                                )}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default NewDirectMessageModal;