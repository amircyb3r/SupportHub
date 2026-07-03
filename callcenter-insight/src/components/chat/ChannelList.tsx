// src/components/chat/ChannelList.tsx
// لیست کانال‌ها با دیزاین پویا، گرافیک بهبودیافته و پس‌زمینه‌ی شیشه‌ای

import React, { useMemo } from 'react';
import { ChatChannel, User } from '@/types/chat';
import { Hash, MessageCircle, Users, Lock, Globe, Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChannelListProps {
    channels: ChatChannel[];
    selectedChannel?: string;
    onSelectChannel: (channelId: string) => void;
    currentUser: User;
}

// رنگ‌های گرادیانت برای آواتارهای کانال
const CHANNEL_COLORS = [
    'from-blue-500 to-cyan-400',
    'from-purple-500 to-pink-400',
    'from-emerald-500 to-teal-400',
    'from-orange-500 to-amber-400',
    'from-rose-500 to-red-400',
    'from-indigo-500 to-violet-400',
    'from-fuchsia-500 to-purple-400',
    'from-sky-500 to-blue-400',
    'from-lime-500 to-green-400',
    'from-amber-500 to-yellow-400',
    'from-cyan-500 to-blue-400',
    'from-pink-500 to-rose-400',
];

const ChannelList: React.FC<ChannelListProps> = ({
    channels,
    selectedChannel,
    onSelectChannel,
    currentUser,
}) => {
    // تخصیص رنگ ثابت به هر کانال بر اساس id
    const channelColorMap = useMemo(() => {
        const map = new Map<string, string>();
        channels.forEach((channel, index) => {
            map.set(channel.id, CHANNEL_COLORS[index % CHANNEL_COLORS.length]);
        });
        return map;
    }, [channels]);

    // گرفتن حروف اول نام کانال برای آواتار
    const getInitials = (name: string) => {
        return name
            .split(' ')
            .slice(0, 2)
            .map(word => word.charAt(0).toUpperCase())
            .join('');
    };

    // آیکون مناسب برای هر کانال
    const getChannelIcon = (channel: ChatChannel) => {
        if (channel.is_direct) return <MessageCircle className="w-4 h-4" />;
        if ((channel as any).channel_type === 'private') return <Lock className="w-4 h-4" />;
        if ((channel as any).channel_type === 'public') return <Globe className="w-4 h-4" />;
        return <Hash className="w-4 h-4" />;
    };

    // رنگ پس‌زمینه برای کانال‌های بدون آواتار
    const getChannelColor = (channelId: string) => {
        return channelColorMap.get(channelId) || CHANNEL_COLORS[0];
    };

    return (
        <div className="space-y-1.5 px-1.5 py-2">
            {/* هدر لیست کانال‌ها (اختیاری) */}
            <div className="flex items-center justify-between px-2 py-1.5 mb-2">
                <span className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                    کانال‌ها
                </span>
                <span className="text-[10px] text-gray-400 dark:text-gray-500">
                    {channels.length} عدد
                </span>
            </div>

            {channels.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-white/40 dark:bg-gray-800/40 backdrop-blur-sm flex items-center justify-center mb-3 border border-white/20 dark:border-gray-700/30">
                        <MessageCircle className="w-8 h-8 text-gray-300 dark:text-gray-600" />
                    </div>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                        کانالی وجود ندارد
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        یک کانال جدید ایجاد کنید
                    </p>
                </div>
            ) : (
                channels.map((channel) => {
                    const isActive = selectedChannel === channel.id;
                    const avatarUrl = (channel as any).avatar_url;
                    const colorGradient = getChannelColor(channel.id);
                    const initials = getInitials(channel.name);
                    const hasUnread = channel.unread_count && channel.unread_count > 0;
                    const unreadCount = channel.unread_count || 0;

                    return (
                        <div
                            key={channel.id}
                            onClick={() => onSelectChannel(channel.id)}
                            className={cn(
                                'group relative flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-200',
                                // پس‌زمینه‌ی شیشه‌ای با بک‌دراپ‌بلور
                                isActive
                                    ? 'bg-gradient-to-r from-indigo-500/15 via-blue-500/10 to-transparent dark:from-indigo-500/20 dark:via-blue-500/15 backdrop-blur-sm border border-indigo-400/20 dark:border-indigo-400/15 shadow-lg shadow-indigo-500/10 dark:shadow-indigo-500/5'
                                    : 'hover:bg-white/30 dark:hover:bg-white/5 backdrop-blur-sm hover:backdrop-blur-md hover:shadow-md hover:shadow-gray-200/10 dark:hover:shadow-gray-700/10 hover:-translate-y-px border border-transparent hover:border-gray-200/30 dark:hover:border-gray-700/30'
                            )}
                        >
                            {/* نوار نشانگر فعال */}
                            {isActive && (
                                <span className="absolute right-0 top-1/2 -translate-y-1/2 h-8 w-1 rounded-r-full bg-gradient-to-b from-indigo-500 to-blue-500 shadow-md shadow-indigo-500/30" />
                            )}

                            {/* آواتار کانال */}
                            <div className="relative flex-shrink-0">
                                {avatarUrl ? (
                                    <img
                                        src={avatarUrl}
                                        alt={channel.name}
                                        className={cn(
                                            'w-11 h-11 rounded-xl object-cover ring-2 transition-all duration-300',
                                            isActive
                                                ? 'ring-indigo-400 shadow-md shadow-indigo-400/20 scale-105'
                                                : 'ring-white/50 dark:ring-gray-700/50 group-hover:ring-gray-300/70 dark:group-hover:ring-gray-600/70 group-hover:scale-105'
                                        )}
                                    />
                                ) : (
                                    <div
                                        className={cn(
                                            'w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-sm transition-all duration-300 bg-gradient-to-r',
                                            colorGradient,
                                            isActive
                                                ? 'shadow-md shadow-indigo-400/20 scale-105'
                                                : 'shadow-sm group-hover:shadow-md group-hover:scale-105'
                                        )}
                                    >
                                        {channel.is_direct ? (
                                            <MessageCircle className="w-5 h-5" />
                                        ) : (
                                            initials || '#'
                                        )}
                                    </div>
                                )}

                                {/* نشانگر نوع کانال (در گوشه آواتار) */}
                                {!avatarUrl && !channel.is_direct && (
                                    <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm shadow-sm flex items-center justify-center border border-white/50 dark:border-gray-700/50">
                                        {getChannelIcon(channel)}
                                    </div>
                                )}
                            </div>

                            {/* نام کانال */}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span
                                        className={cn(
                                            'text-sm font-medium truncate transition-colors',
                                            isActive
                                                ? 'text-indigo-700 dark:text-indigo-300'
                                                : hasUnread
                                                    ? 'text-gray-900 dark:text-gray-100 font-semibold'
                                                    : 'text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-gray-100'
                                        )}
                                    >
                                        {channel.name}
                                    </span>
                                    {hasUnread && (
                                        <span className="flex-shrink-0 w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                                    )}
                                </div>
                                <div className="flex items-center gap-2 text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
                                    {channel.member_count && (
                                        <span className="flex items-center gap-0.5">
                                            <Users className="w-3 h-3" />
                                            {channel.member_count}
                                        </span>
                                    )}
                                    {channel.today_messages !== undefined && channel.today_messages > 0 && (
                                        <>
                                            <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                                            <span>{channel.today_messages} پیام امروز</span>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* شمارنده پیام‌های نخوانده */}
                            {hasUnread && (
                                <div className="flex-shrink-0 flex items-center justify-center min-w-[26px] h-[26px] px-2 rounded-full bg-gradient-to-r from-indigo-500 to-blue-500 text-white text-xs font-bold shadow-md shadow-indigo-500/30 transition-all duration-200 group-hover:scale-110 group-hover:shadow-lg">
                                    {unreadCount > 99 ? '99+' : unreadCount}
                                </div>
                            )}

                            {/* آیکون استار برای کانال‌های ویژه (اختیاری) */}
                            {(channel as any).is_favorite && (
                                <Star className="w-4 h-4 text-yellow-400 fill-yellow-400 flex-shrink-0" />
                            )}
                        </div>
                    );
                })
            )}
        </div>
    );
};

export default ChannelList;