// src/types/chat.ts

export interface User {
    id: string;
    username: string;
    email: string;
    full_name: string;
    avatar_url?: string | null;  // ✅ اضافه شد
    status?: 'online' | 'offline' | 'away';
    role?: 'agent' | 'shiftlead' | 'admin' | 'super_admin';
}

export interface ChatChannel {
    id: string;
    name: string;
    description?: string;
    channel_type: 'public' | 'private' | 'direct';
    created_by: string;
    is_direct: boolean;
    direct_user_id?: string;
    created_at: string;
    updated_at: string;
    members?: User[];
    member_count?: number;
    today_messages?: number;
    directUser?: User;
    unread_count?: number;
    avatar_url?: string | null;  // ✅ اضافه شد (برای آواتار کانال)
}

export interface ChatMessage {
    id: string;
    channel_id: string;
    sender_id: string;
    sender?: User;
    parent_message_id?: string | null;
    content: string;
    message_type: 'text' | 'image' | 'file' | 'system';
    is_edited: boolean;
    is_deleted: boolean;
    is_pinned: boolean;
    reply_count: number;
    reactions?: ChatReaction[];
    replies?: ChatMessage[];
    created_at: string;
    updated_at: string;
    attachments?: string[];  // ✅ اضافه شد (برای فایل‌های پیوست)
}

export interface ChatReaction {
    message_id: string;
    user_id: string;
    emoji: string;
    created_at: string;
}

export interface CreateChannelData {
    name: string;
    description?: string;
    type: 'public' | 'private';
    members?: string[];
}

export interface SendMessageData {
    channel_id: string;
    content: string;
    parent_message_id?: string | null;
}

export interface Notification {
    id: string;
    user_id: string;
    type: 'message' | 'mention' | 'reply' | 'reaction' | 'channel_invite';
    channel_id?: string;
    message_id?: string;
    sender_id?: string;
    content: string;
    is_read: boolean;
    created_at: string;
    read_at?: string;
}

// ✅ تابع کامل برای نقش‌ها
export const getRoleInfo = (role?: string) => {
    switch (role) {
        case 'shiftlead':
            return {
                label: '🔹 سرشیفت فنی',
                bgColor: 'bg-amber-100 dark:bg-amber-900/40',
                textColor: 'text-amber-700 dark:text-amber-300',
                borderColor: 'border-amber-300 dark:border-amber-700',
                avatarGradient: 'from-amber-500 to-orange-500',
                badgeColor: 'bg-amber-500'
            };
        case 'admin':
            return {
                label: '🛡️ مدیریت فنی',
                bgColor: 'bg-purple-100 dark:bg-purple-900/40',
                textColor: 'text-purple-700 dark:text-purple-300',
                borderColor: 'border-purple-300 dark:border-purple-700',
                avatarGradient: 'from-purple-500 to-pink-500',
                badgeColor: 'bg-purple-500'
            };
        case 'super_admin':
            return {
                label: '🌟 مدیریت ارشد فنی',
                bgColor: 'bg-red-100 dark:bg-red-900/40',
                textColor: 'text-red-700 dark:text-red-300',
                borderColor: 'border-red-300 dark:border-red-700',
                avatarGradient: 'from-red-500 to-rose-500',
                badgeColor: 'bg-red-500'
            };
        case 'agent':
            return {
                label: '🔸 کارشناس فنی',
                bgColor: 'bg-blue-100 dark:bg-blue-900/40',
                textColor: 'text-blue-700 dark:text-blue-300',
                borderColor: 'border-blue-300 dark:border-blue-700',
                avatarGradient: 'from-blue-500 to-cyan-500',
                badgeColor: 'bg-blue-500'
            };
        default:
            return {
                label: '👤 کاربر',
                bgColor: 'bg-gray-100 dark:bg-gray-700/50',
                textColor: 'text-gray-700 dark:text-gray-300',
                borderColor: 'border-gray-300 dark:border-gray-600',
                avatarGradient: 'from-gray-400 to-gray-500',
                badgeColor: 'bg-gray-500'
            };
    }
};