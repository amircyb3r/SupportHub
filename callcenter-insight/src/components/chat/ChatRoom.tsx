// src/components/chat/ChatRoom.tsx
// اضافه کردن پراپ onChannelInfo برای ارسال اطلاعات کانال به صفحه والد

import React, { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react';
import { useChat } from '@/hooks/useChat';
import { useAuth } from '@/hooks/useAuth';
import { useSocket } from '@/hooks/useSocket';
import Message from './Message';
import MessageInput from './MessageInput';
import ChannelList from './ChannelList';
import ThreadPanel from './ThreadPanel';
import PollComposer from './PollComposer';
import PollMessage from './PollMessage';
import NewDirectMessageModal from './Newdirectmessagemodal';
import { ChatMessage, User, getRoleInfo } from '@/types/chat';
import { 
    MessageCircle, UserPlus, Search, X, Users, Menu, Moon, Sun, Hash, 
    Plus, Pin, Bell, BellOff, Settings, Trash2, 
    Edit2, Camera, ChevronDown, MessageSquarePlus
} from 'lucide-react';
import api from '@/lib/api';

// ============================================
// ✅ اضافه کردن onChannelInfo به interface
// ============================================
interface ChatRoomProps {
    channelId?: string;
    onChannelSelect?: (channelId: string) => void;
    onChannelInfo?: (name?: string, memberCount?: number) => void;
}

interface PinnedMessage {
    id: string;
    content: string;
    sender_name: string;
    pinned_at: string;
}

interface ChannelMember {
    id: string;
    user_id: string;
    username: string;
    full_name: string;
    role: string;
    is_admin: boolean;
}

const mapLocalUserToUser = (localUser: any): User => {
    if (!localUser) {
        return { 
            id: '', 
            username: '', 
            email: '', 
            full_name: 'کاربر', 
            role: 'agent', 
            status: 'offline',
            avatar_url: undefined
        };
    }
    return {
        id: localUser.id || '',
        username: localUser.email?.split('@')[0] || localUser.username || localUser.id || 'user',
        email: localUser.email || '',
        full_name: localUser.full_name || localUser.email || 'کاربر',
        role: localUser.role || 'agent',
        status: localUser.status || 'offline',
        avatar_url: localUser.avatar_url || undefined,
    };
};

const ChatRoom: React.FC<ChatRoomProps> = ({ channelId, onChannelSelect, onChannelInfo }) => {
    const [selectedChannel, setSelectedChannel] = useState(channelId);
    const [threadMessage, setThreadMessage] = useState<ChatMessage | null>(null);
    const [showSearch, setShowSearch] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [channelSearchTerm, setChannelSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<ChatMessage[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [sidebarTab, setSidebarTab] = useState<'channels' | 'dms'>('channels');
    const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
        if (typeof window === 'undefined') return true;
        const saved = window.localStorage.getItem('chat-dark-mode');
        return saved === null ? true : saved === 'true';
    });
    const [threadPanelOpen, setThreadPanelOpen] = useState(false);
    const [selectedThreadMessage, setSelectedThreadMessage] = useState<ChatMessage | null>(null);
    const [threadReplies, setThreadReplies] = useState<ChatMessage[]>([]);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesContainerRef = useRef<HTMLDivElement>(null);
    const [threadRepliesMap] = useState<Record<string, ChatMessage[]>>({});
    const [openThreads] = useState<Set<string>>(new Set());

    // مرجع همیشه‌به‌روز از تردی که الان بازه (برای جلوگیری از stale closure داخل listener سوکت)
    const selectedThreadMessageRef = useRef<ChatMessage | null>(null);
    useEffect(() => {
        selectedThreadMessageRef.current = selectedThreadMessage;
    }, [selectedThreadMessage]);

    // شناسه ریپلای‌هایی که قبلاً (چه با ارسال خودمون، چه با socket) پردازش شدن
    const processedThreadReplyIds = useRef<Set<string>>(new Set());

    // کاربرانی که الان در حال تایپ هستن (userId -> نام نمایشی)
    const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});

    const [showCreateChannel, setShowCreateChannel] = useState(false);
    const [newChannelName, setNewChannelName] = useState('');
    const [newChannelDesc, setNewChannelDesc] = useState('');
    const [isCreatingChannel, setIsCreatingChannel] = useState(false);

    const [pinnedMessage, setPinnedMessage] = useState<PinnedMessage | null>(null);
    const [showPinned, setShowPinned] = useState(true);

    const [channelMembers, setChannelMembers] = useState<ChannelMember[]>([]);
    const [showMembers, setShowMembers] = useState(false);
    const [showAddMember, setShowAddMember] = useState(false);
    const [addMemberEmail, setAddMemberEmail] = useState('');
    const [isAddingMember, setIsAddingMember] = useState(false);

    const [isChannelAdmin, setIsChannelAdmin] = useState(false);
    const [showChannelSettings, setShowChannelSettings] = useState(false);
    const [editChannelName, setEditChannelName] = useState('');
    const [channelAvatarFile, setChannelAvatarFile] = useState<File | null>(null);
    const [channelAvatarPreview, setChannelAvatarPreview] = useState<string | null>(null);
    const channelAvatarInputRef = useRef<HTMLInputElement>(null);

    const [notificationsEnabled, setNotificationsEnabled] = useState(false);
    const [toasts, setToasts] = useState<Array<{id: number; senderName: string; content: string; channelName?: string}>>([]);
    const toastIdRef = useRef(0);
    const [showPollComposer, setShowPollComposer] = useState(false);
    const [notifPermission, setNotifPermission] = useState<NotificationPermission>('default');

    // ── گفتگوهای خصوصی (پیوی) ──
    const [directMessages, setDirectMessages] = useState<any[]>([]);
    const [showNewDM, setShowNewDM] = useState(false);
    const [isStartingDM, setIsStartingDM] = useState(false);

    const { user: localUser } = useAuth();
    const { socket, isConnected: socketConnected } = useSocket();
    const user = mapLocalUserToUser(localUser);
    const userRole = localUser?.role || 'agent';
    const roleInfo = getRoleInfo(userRole);

    const {
        messages,
        setMessages,
        channels,
        loading,
        sendMessage,
        addReaction,
        editMessage,
        deleteMessage,
        loadMessages,
        loadChannels,
        markMessageReceived,
        isConnected: chatConnected
    } = useChat(selectedChannel);

    const isConnected = socketConnected && chatConnected;

    // ============================================
    // ✅ ارسال اطلاعات کانال به والد (ChatPage)
    // ============================================
    useEffect(() => {
        if (onChannelInfo) {
            const currentInfoChannel = channels.find(c => c.id === selectedChannel) || directMessages.find(d => d.id === selectedChannel);
            onChannelInfo(
                currentInfoChannel?.name,
                currentInfoChannel?.is_direct ? undefined : (channelMembers.length > 0 ? channelMembers.length : currentInfoChannel?.member_count)
            );
        }
    }, [selectedChannel, channels, directMessages, channelMembers, onChannelInfo]);

    // ── واکنش (افزودن/حذف) ──
    // 🔥 اصلاح: قبلاً اینجا یک removeReaction جداگانه با آپدیت آپتیمیستیک خودش
    // وجود داشت که موازی با addReaction در useChat کار می‌کرد و چون کلید
    // دیداپ (processedReactionIds) فقط داخل useChat نگه‌داری می‌شه، حذف از
    // این مسیر هیچ‌وقت به‌عنوان «پردازش‌شده» علامت نمی‌خورد و باعث ناهماهنگی
    // بین حالت محلی و echo سوکت می‌شد. حالا addReaction خودش toggle می‌کند
    // (هم افزودن، هم حذف) و تنها منبع حقیقت برای ریکشن‌هاست.

    // ── چک وضعیت نوتیف ──
    useEffect(() => {
        if ('Notification' in window) {
            setNotifPermission(Notification.permission);
            setNotificationsEnabled(Notification.permission === 'granted');
        }
    }, []);

    // ── Toast helper ──
    const showToast = useCallback((senderName: string, content: string, channelName?: string) => {
        const id = ++toastIdRef.current;
        setToasts(prev => [...prev.slice(-4), { id, senderName, content, channelName }]);
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
    }, []);

    // ── نوتیف پیام جدید از socket ──
    // 🔥 اصلاح: طبق نیاز کاربر، نوتیف دسکتاپ (سیستمی/ویندوزی) باید برای
    // *هر* پیام جدید از هر کاربر دیگری نمایش داده شود — همیشه، فارغ از
    // این‌که صفحه فوکوس دارد یا نه و فارغ از این‌که کدام کانال در حال
    // حاضر در صفحه باز است. این دقیقاً معادل رفتار اپ‌های دسکتاپ مثل
    // تلگرام/دیسکورد است که حتی با پنجره باز هم نوتیف سیستمی می‌فرستند.
    //
    // پیش‌نیاز این‌که این پیام واقعاً به سوکت برسد: کلاینت باید عضو room
    // همه‌ی کانال‌هایی که کاربر در آن‌هاست بماند — این با حذف
    // "leave_chat_channel" در افکت join (پایین‌تر) تضمین شده است؛ سرور
    // هم خودش موقع "register" تمام کانال‌های عضویتی را auto-join می‌کند.
    //
    // toast داخل صفحه جدا مدیریت می‌شود: فقط برای پیام‌های کانالی غیر از
    // کانال بازشده (چون برای کانال باز، خودِ پیام در لیست پیام‌ها ظاهر
    // می‌شود و توست اضافه لازم نیست).
    useEffect(() => {
        if (!socket) return;
        const handleNewMessage = (msg: ChatMessage) => {
            if (msg.sender_id === user.id) return;

            const ch = (channels as any[]).find((c: any) => c.id === msg.channel_id);

            // toast داخل صفحه: فقط وقتی پیام مربوط به کانالی غیر از کانال بازشده است
            if (msg.channel_id !== selectedChannel) {
                showToast(
                    (msg as any).sender_full_name || (msg as any).sender_username || (msg as any).sender?.full_name || 'کاربر',
                    msg.content?.slice(0, 80) || '',
                    ch?.name
                );
            }

            // 🔥 نوتیف دسکتاپ از اینجا حذف شد: حالا GlobalNotification.tsx
            // (که در کل اپ همیشه mount است) مسئول نوتیف دسکتاپ پیام‌های چت
            // است؛ این‌جا اگه دوباره صداش می‌زدیم، وقتی چت بازه، دو بار
            // نوتیف می‌رفت. این‌جا فقط toast داخل صفحه می‌مونه (بالاتر).
        };
        socket.on('new_chat_message', handleNewMessage);
        return () => { socket.off('new_chat_message', handleNewMessage); };
    }, [socket, notificationsEnabled, user.id, selectedChannel, channels, showToast]);



    // ── Poll socket listeners ──
    useEffect(() => {
        if (!socket) return;
        const handlePollCreated = (data: any) => {
            if (data.channelId === selectedChannel) {
                const createdAt = new Date().toISOString();
                setMessages((prev: any[]) => {
                    // اضافه کردن پیام poll به لیست اگه قبلاً نباشه
                    if (prev.find((m: any) => m.id === data.messageId)) return prev;
                    return [...prev, {
                        id: data.messageId,
                        channel_id: data.channelId,
                        message_type: 'poll',
                        poll: data.poll,
                        content: `📊 نظرسنجی: ${data.poll?.question || ''}`,
                        created_at: createdAt,
                        sender_id: data.poll?.created_by,
                    }];
                });
                // 🔥 این پیام رو به useChat هم اطلاع بده تا polling پشتیبان
                // (هر ۵ ثانیه) دوباره به اشتباه به‌عنوان «پیام جدید» اضافه‌ش
                // نکنه؛ همون دلیلی که نظرسنجی دو بار روی صفحه نشون داده می‌شد.
                markMessageReceived(data.messageId, createdAt);
            }
        };
        const handlePollUpdated = (data: any) => {
            if (data.channelId === selectedChannel) {
                setMessages((prev: any[]) => prev.map((m: any) => {
                    if (m.id !== data.poll?.message_id) return m;
                    const prevPoll: any = (m as any).poll || {};
                    return {
                        ...m,
                        poll: {
                            ...prevPoll,
                            ...data.poll,
                            // 🔥 my_votes کاملاً شخصیه (مال کاربری که الان رای داد یا
                            // بست). این payload برای کل کانال broadcast میشه، پس
                            // هیچ‌وقت نباید my_votes محلیِ خودِ کاربر رو بازنویسی
                            // کنه؛ وگرنه بقیه فکر می‌کنن خودشون رای داده‌ن و دیگه
                            // نمی‌تونن رای بدن. هر کاربر my_votes خودش رو فقط از
                            // پاسخ مستقیم API رای‌دادنش می‌گیره (در PollMessage).
                            my_votes: prevPoll.my_votes || [],
                        },
                    };
                }));
            }
        };
        socket.on('chat_poll_created', handlePollCreated);
        socket.on('chat_poll_updated', handlePollUpdated);
        return () => {
            socket.off('chat_poll_created', handlePollCreated);
            socket.off('chat_poll_updated', handlePollUpdated);
        };
    }, [socket, selectedChannel, markMessageReceived]);

    const sendDesktopNotification = (msg: ChatMessage, channelName?: string) => {
        if (!('Notification' in window) || Notification.permission !== 'granted') return;
        const senderName = msg.sender?.full_name || 'پیام جدید';
        const title = channelName ? `${senderName} · ${channelName}` : senderName;
        const notif = new Notification(
            title,
            {
                body: msg.content?.slice(0, 100) || '',
                icon: '/favicon.ico',
                tag: msg.id,
                badge: '/favicon.ico',
            }
        );
        notif.onclick = () => {
            window.focus();
            if (msg.channel_id) handleSelectChannel(msg.channel_id);
            notif.close();
        };
    };

    const requestNotificationPermission = async () => {
        if (!('Notification' in window)) return;
        const perm = await Notification.requestPermission();
        setNotifPermission(perm);
        setNotificationsEnabled(perm === 'granted');
        return perm;
    };

    // 🔥 اصلاح: قبلاً این تابع به state داخلی notifPermission تکیه می‌کرد
    // که فقط در mount (و داخل requestNotificationPermission) آپدیت
    // می‌شد. اگر آن effect اولیه به هر دلیلی (تایمینگ، چندبار mount شدن
    // کامپوننت، ناوبری بین صفحات بدون reload کامل) با مقدار قدیمی/نادرست
    // ست شده باشد، notifPermission در state می‌توانست با وضعیت واقعی
    // مرورگر (Notification.permission) ناهماهنگ بماند و کلیک روی دکمه
    // عملاً هیچ تغییری در UI ایجاد نمی‌کرد. حالا همیشه از مقدار زنده‌ی
    // Notification.permission می‌خوانیم، نه از state ذخیره‌شده.
    const toggleNotifications = async () => {
        if (!('Notification' in window)) return;

        if (notificationsEnabled) {
            setNotificationsEnabled(false);
            return;
        }

        const livePermission = Notification.permission;
        setNotifPermission(livePermission);

        if (livePermission === 'granted') {
            setNotificationsEnabled(true);
        } else if (livePermission === 'denied') {
            // مرورگر دیگه پرامپت نمی‌ده؛ کاربر باید دستی از تنظیمات سایت اجازه بده
            alert('اعلان‌ها قبلاً مسدود شده‌اند. برای فعال کردن، از تنظیمات سایت (آیکون قفل/i کنار آدرس) دسترسی نوتیفیکیشن را فعال کنید.');
        } else {
            await requestNotificationPermission();
        }
    };

    // ── عضویت در کانال ──
    // 🔥 اصلاح مهم: قبلاً در cleanup این افکت، "leave_chat_channel" فرستاده
    // می‌شد. یعنی هر بار که کاربر کانال را عوض می‌کرد (یا کامپوننت
    // unmount می‌شد)، سرور او را از room همان کانال بیرون می‌انداخت
    // (socket.leave). نتیجه این بود که کاربر فقط در room کانالِ *فعلاً
    // بازشده* می‌ماند، نه در همه‌ی کانال‌هایی که واقعاً عضو آن‌هاست.
    // وقتی پیام جدیدی در یک کانال دیگر می‌رسید، سرور آن را روی
    // `channel_${channelId}` broadcast می‌کرد، اما این سوکت دیگر عضو آن
    // room نبود — پس نه toast و نه نوتیفیکیشن دسکتاپ هیچ‌وقت برای پیام‌های
    // کانال‌های دیگر نمایش داده نمی‌شد؛ دقیقاً برعکس چیزی که برای نوتیف
    // پیام‌های جدید لازم است.
    //
    // سرور خودش موقع رویداد "register" (در useSocket.ts) تمام کانال‌هایی
    // که کاربر در chat_channel_members عضو آن‌هاست را auto-join می‌کند،
    // پس کلاینت اصلاً نباید از هیچ کانالی leave بزند. اینجا فقط برای
    // اطمینان (مثلاً اگر کاربر تازه به کانالی اضافه شده) دوباره join را
    // تکرار می‌کنیم؛ هیچ "leave" ای در cleanup وجود ندارد.
    useEffect(() => {
        if (!socket || !isConnected || !selectedChannel) return;
        socket.emit("join_chat_channel", selectedChannel);
    }, [socket, isConnected, selectedChannel]);

    // ── ریل‌تایم کردن پین/آنپین پیام برای همه‌ی اعضای کانال ──
    // قبلاً وقتی یک نفر پیامی را پین/آنپین می‌کرد، بقیه‌ی کاربران تا رفرش
    // صفحه متوجه نمی‌شدند چون هیچ listener ای برای این رویدادها وجود نداشت.
    useEffect(() => {
        if (!socket || !selectedChannel) return;

        const handlePinned = (data: { channelId: string; messageId: string }) => {
            if (data.channelId !== selectedChannel) return;
            loadPinnedMessage(selectedChannel);
        };
        const handleUnpinned = (data: { channelId: string }) => {
            if (data.channelId !== selectedChannel) return;
            setPinnedMessage(null);
        };

        socket.on("chat_message_pinned", handlePinned);
        socket.on("chat_message_unpinned", handleUnpinned);
        return () => {
            socket.off("chat_message_pinned", handlePinned);
            socket.off("chat_message_unpinned", handleUnpinned);
        };
    }, [socket, selectedChannel]);

    // ── ریل‌تایم کردن ترد: گوش دادن به پیام‌های جدید کانال و فیلتر کردن ریپلای‌ها ──
    // 🔥 اصلاح اصلی: قبلاً وقتی یک ریپلای از طریق سوکت می‌رسید، فقط در صورتی
    // که ترد همان پیام در همان لحظه باز بود به لیست ریپلای‌ها اضافه می‌شد،
    // اما reply_count روی پیام والد (در لیست اصلی پیام‌ها) هیچ‌وقت برای بقیه‌ی
    // کاربران آپدیت نمی‌شد. در نتیجه نشانگر «N پاسخ در ترد» زیر پیام، برای
    // کسی که آن لحظه آن صفحه را باز نکرده بود، بدون رفرش صفحه هیچ‌وقت ظاهر
    // نمی‌شد یا آپدیت نمی‌شد. حالا reply_count همیشه (چه ترد باز باشد چه نه)
    // برای همه‌ی کاربران به‌صورت ریل‌تایم آپدیت می‌شود.
    useEffect(() => {
        if (!socket || !selectedChannel) return;

        const handleThreadReply = (msg: ChatMessage & { parent_reply_count?: number | null }) => {
            if (!msg.parent_message_id) return;
            if (msg.channel_id !== selectedChannel) return;
            if (processedThreadReplyIds.current.has(msg.id)) return;
            processedThreadReplyIds.current.add(msg.id);

            // آپدیت شمارنده‌ی پاسخ‌ها روی پیام والد در لیست اصلی، برای همه (نه فقط وقتی ترد بازه)
            setMessages(prev => prev.map(m =>
                m.id === msg.parent_message_id
                    ? {
                        ...m,
                        reply_count: typeof msg.parent_reply_count === 'number'
                            ? msg.parent_reply_count
                            : (m.reply_count || 0) + 1,
                    }
                    : m
            ));

            // اگر ترد همین پیام باز باشد، ریپلای را هم به لیست ریپلای‌ها اضافه کن
            if (selectedThreadMessageRef.current?.id === msg.parent_message_id) {
                setThreadReplies(prev =>
                    prev.some(r => r.id === msg.id) ? prev : [...prev, msg]
                );
            }
        };

        socket.on("new_chat_message", handleThreadReply);
        return () => { socket.off("new_chat_message", handleThreadReply); };
    }, [socket, selectedChannel, setThreadReplies, setMessages]);

    // ── ریل‌تایم کردن ادیت/حذف پیام برای پنل ترد ──
    // useChat فقط لیست اصلی پیام‌ها (messages) رو سینک می‌کنه، اما پیام
    // والد باز در پنل ترد (selectedThreadMessage) و لیست ریپلای‌ها
    // (threadReplies) جدا نگه‌داری می‌شن؛ پس باید این دوتا رو هم جدا
    // به‌روزرسانی کنیم وگرنه برای بقیه‌ی کاربرانی که ترد رو باز نگه داشتن،
    // ادیت/حذفِ یک ریپلای یا حتی خودِ پیام والد بدون رفرش دیده نمی‌شه.
    useEffect(() => {
        if (!socket || !selectedChannel) return;

        const handleEdited = (data: { messageId: string; channelId: string; content: string; is_edited: boolean }) => {
            if (data.channelId !== selectedChannel) return;

            if (selectedThreadMessageRef.current?.id === data.messageId) {
                setSelectedThreadMessage(prev => prev ? ({ ...prev, content: data.content, is_edited: data.is_edited } as ChatMessage) : prev);
            }
            setThreadReplies(prev => prev.map(r =>
                r.id === data.messageId ? ({ ...r, content: data.content, is_edited: data.is_edited } as ChatMessage) : r
            ));
        };

        const handleDeleted = (data: { messageId: string; channelId: string; parentMessageId?: string | null }) => {
            if (data.channelId !== selectedChannel) return;

            // اگر خودِ پیام والد تردِ بازشده حذف شد، کلاً پنل ترد رو ببند
            if (selectedThreadMessageRef.current?.id === data.messageId) {
                closeThreadPanel();
                return;
            }
            setThreadReplies(prev => prev.filter(r => r.id !== data.messageId));
        };

        socket.on("chat_message_edited", handleEdited);
        socket.on("chat_message_deleted", handleDeleted);
        return () => {
            socket.off("chat_message_edited", handleEdited);
            socket.off("chat_message_deleted", handleDeleted);
        };
    }, [socket, selectedChannel, setThreadReplies]);

    // ── نشانگر «در حال تایپ» ──
    useEffect(() => {
        if (!socket || !selectedChannel) return;

        const handleTyping = (data: { userId: string; username: string; isTyping: boolean; channelId?: string }) => {
            if (data.userId === user.id) return;
            setTypingUsers(prev => {
                const updated = { ...prev };
                if (data.isTyping) {
                    updated[data.userId] = data.username || 'کاربر';
                } else {
                    delete updated[data.userId];
                }
                return updated;
            });
        };

        socket.on("chat_typing", handleTyping);
        return () => {
            socket.off("chat_typing", handleTyping);
        };
    }, [socket, selectedChannel, user.id]);

    // وقتی کانال عوض می‌شه، وضعیت تایپ و ریپلای‌های پردازش‌شده رو ریست کن
    useEffect(() => {
        setTypingUsers({});
        processedThreadReplyIds.current = new Set();
    }, [selectedChannel]);

    // ── اسکرول خودکار ──
    const scrollToBottom = useCallback(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, []);

    useLayoutEffect(() => {
        if (!searchTerm.trim()) scrollToBottom();
    }, [messages, scrollToBottom, searchTerm]);

    // ── بارگذاری اولیه ──
    useEffect(() => { loadChannels(); loadDirectMessages(); }, []);

    useEffect(() => {
        if (selectedChannel) {
            loadMessages(selectedChannel);
            setThreadPanelOpen(false);
            setSelectedThreadMessage(null);
            setThreadReplies([]);
            loadPinnedMessage(selectedChannel);
            loadChannelMembers(selectedChannel);
        }
    }, [selectedChannel]);

    // ── دریافت آنی گفتگوی خصوصی جدیدی که شخص دیگری با من شروع کرده ──
    useEffect(() => {
        if (!socket) return;
        const handleNewDM = (data: any) => {
            if (data.recipientId !== user.id) return;
            const mapped = {
                id: data.id,
                name: data.other_user?.full_name || data.name || 'کاربر',
                is_direct: true,
                direct_user_id: data.direct_user_id,
                avatar_url: data.avatar_url || data.other_user?.avatar_url || undefined,
                member_count: 2,
                today_messages: 0,
                unread_count: 0,
                other_user: data.other_user,
            };
            setDirectMessages(prev => (prev.some(d => d.id === mapped.id) ? prev : [mapped, ...prev]));
            socket.emit('join_chat_channel', data.id);
        };
        socket.on('chat_direct_message_created', handleNewDM);
        return () => { socket.off('chat_direct_message_created', handleNewDM); };
    }, [socket, user.id]);

    // ── پیام پین شده ──
    const loadPinnedMessage = async (channelId: string) => {
        try {
            const res = await api.get(`/chat/channels/${channelId}/pinned`);
            setPinnedMessage(res.data.pinned_message || null);
            setShowPinned(true);
        } catch {
            setPinnedMessage(null);
        }
    };

    // ✅ پین/آنپین کردن پیام (toggle): اگه پیام از قبل پین بود، پین برداشته می‌شه
    const pinMessage = async (messageId: string) => {
        if (!selectedChannel) return;
        try {
            if (pinnedMessage?.id === messageId) {
                await api.post(`/chat/channels/${selectedChannel}/unpin`);
                setPinnedMessage(null);
            } else {
                await api.post(`/chat/channels/${selectedChannel}/pin`, { message_id: messageId });
                loadPinnedMessage(selectedChannel);
            }
        } catch (e) { console.error(e); }
    };

    const unpinMessage = async () => {
        if (!selectedChannel) return;
        try {
            await api.post(`/chat/channels/${selectedChannel}/unpin`);
            setPinnedMessage(null);
        } catch (e) { console.error(e); }
    };

    // ── اعضای کانال ──
    const loadChannelMembers = async (channelId: string) => {
        try {
            const res = await api.get(`/chat/channels/${channelId}/members`);
            setChannelMembers(res.data.members || []);
            const me = (res.data.members || []).find((m: ChannelMember) => m.user_id === user.id);
            const isSystemAdmin = ['admin', 'supervisor'].includes(userRole as string);
            setIsChannelAdmin(me?.is_admin || isSystemAdmin);
        } catch {
            setChannelMembers([]);
        }
    };

    const addMember = async () => {
        if (!addMemberEmail.trim() || !selectedChannel) return;
        setIsAddingMember(true);
        try {
            await api.post(`/chat/channels/${selectedChannel}/members`, { email: addMemberEmail.trim() });
            setAddMemberEmail('');
            setShowAddMember(false);
            loadChannelMembers(selectedChannel);
        } catch (e) { console.error(e); }
        finally { setIsAddingMember(false); }
    };

    const removeMember = async (userId: string) => {
        if (!selectedChannel) return;
        try {
            await api.delete(`/chat/channels/${selectedChannel}/members/${userId}`);
            loadChannelMembers(selectedChannel);
        } catch (e) { console.error(e); }
    };

    // ── تنظیمات کانال (ادمین) ──
    const updateChannelName = async () => {
        if (!editChannelName.trim() || !selectedChannel) return;
        try {
            await api.patch(`/chat/channels/${selectedChannel}`, { name: editChannelName.trim() });
            loadChannels();
            setShowChannelSettings(false);
        } catch (e) { console.error(e); }
    };

    const updateChannelAvatar = async () => {
        if (!channelAvatarFile || !selectedChannel) return;
        const formData = new FormData();
        formData.append('avatar', channelAvatarFile);
        try {
            await api.post(`/chat/channels/${selectedChannel}/avatar`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            loadChannels();
            setChannelAvatarFile(null);
            setChannelAvatarPreview(null);
        } catch (e) { console.error(e); }
    };

    const deleteChannel = async () => {
        if (!selectedChannel || !window.confirm('آیا از حذف این کانال مطمئن هستید؟')) return;
        try {
            await api.delete(`/chat/channels/${selectedChannel}`);
            setSelectedChannel(undefined);
            setShowChannelSettings(false);
            loadChannels();
        } catch (e) { console.error(e); }
    };

    const handleChannelAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setChannelAvatarFile(file);
        setChannelAvatarPreview(URL.createObjectURL(file));
    };

    // ── گفتگوهای خصوصی (پیوی) ──
    const loadDirectMessages = useCallback(async () => {
        try {
            const res = await api.get('/chat/direct-messages');
            const mapped = (res.data.directMessages || []).map((dmItem: any) => ({
                id: dmItem.id,
                name: dmItem.other_user?.full_name || dmItem.name || 'کاربر',
                is_direct: true,
                direct_user_id: dmItem.direct_user_id,
                avatar_url: dmItem.avatar_url || dmItem.other_user?.avatar_url || undefined,
                member_count: 2,
                today_messages: 0,
                unread_count: 0,
                other_user: dmItem.other_user,
            }));
            setDirectMessages(mapped);
        } catch (e) {
            console.error('Failed to load direct messages:', e);
        }
    }, []);

    // جستجوی کاربر و شروع/بازکردن گفتگوی خصوصی با او
    const startDirectMessage = useCallback(async (targetUserId: string) => {
        setIsStartingDM(true);
        try {
            const res = await api.post('/chat/direct-messages', { user_id: targetUserId });
            const dmItem = res.data.directMessage;
            const mapped = {
                id: dmItem.id,
                name: dmItem.other_user?.full_name || dmItem.name || 'کاربر',
                is_direct: true,
                direct_user_id: dmItem.direct_user_id,
                avatar_url: dmItem.avatar_url || dmItem.other_user?.avatar_url || undefined,
                member_count: 2,
                today_messages: 0,
                unread_count: 0,
                other_user: dmItem.other_user,
            };
            setDirectMessages(prev => {
                if (prev.some(d => d.id === mapped.id)) return prev;
                return [mapped, ...prev];
            });
            setShowNewDM(false);
            handleSelectChannel(mapped.id);
        } catch (e) {
            console.error('Failed to start direct message:', e);
            throw e;
        } finally {
            setIsStartingDM(false);
        }
    }, []);

    // ── ساخت کانال جدید ──
    const createChannel = async () => {
        if (!newChannelName.trim()) return;
        setIsCreatingChannel(true);
        try {
            await api.post('/chat/channels', {
                name: newChannelName.trim(),
                description: newChannelDesc.trim(),
            });
            setNewChannelName('');
            setNewChannelDesc('');
            setShowCreateChannel(false);
            loadChannels();
        } catch (e) { console.error(e); }
        finally { setIsCreatingChannel(false); }
    };

    // ── جستجو ──
    const handleSearch = useCallback(async () => {
        if (!searchTerm.trim() || !selectedChannel) { setSearchResults([]); return; }
        setIsSearching(true);
        try {
            const response = await api.get(`/chat/search`, {
                params: { q: searchTerm.trim(), channelId: selectedChannel }
            });
            setSearchResults(response.data.messages || []);
        } catch { setSearchResults([]); }
        finally { setIsSearching(false); }
    }, [searchTerm, selectedChannel]);

    useEffect(() => {
        const delay = setTimeout(() => {
            searchTerm.trim() ? handleSearch() : setSearchResults([]);
        }, 500);
        return () => clearTimeout(delay);
    }, [searchTerm, handleSearch]);

    // ── ترد ──
    const openThreadPanel = useCallback(async (message: ChatMessage) => {
        setSelectedThreadMessage(message);
        setThreadPanelOpen(true);
        try {
            const response = await api.get(`/chat/thread/${message.id}`);
            const replies: ChatMessage[] = response.data.replies || [];
            replies.forEach(r => processedThreadReplyIds.current.add(r.id));
            setThreadReplies(replies);
        } catch { setThreadReplies([]); }
    }, []);

    const closeThreadPanel = useCallback(() => {
        setThreadPanelOpen(false);
        setSelectedThreadMessage(null);
        setThreadReplies([]);
    }, []);

    // ── ارسال پاسخ در ترد ──
    // 🔥 اصلاح: قبلاً شناسه‌ی ریپلای فقط بعد از resolve شدن api.post به
    // processedThreadReplyIds اضافه می‌شد؛ همین فاصله باعث می‌شد گاهی echo
    // سوکت زودتر از پاسخ HTTP برسد و یک ریپلای تکراری/شمارش دوبل برای خودِ
    // فرستنده ایجاد شود (دقیقاً مثل باگ ریکشن). حالا یک id موقت بلافاصله
    // قبل از فراخوانی سرور رزرو می‌شود.
    const handleSendThreadReply = useCallback(async (content: string, attachments?: string[]) => {
        if (!selectedThreadMessage || !selectedChannel) return;
        const hasText = !!content.trim();
        const hasAttachments = !!attachments && attachments.length > 0;
        if (!hasText && !hasAttachments) return;

        try {
            const response = await api.post("/chat/messages", {
                channel_id: selectedChannel,
                content: content.trim(),
                parent_message_id: selectedThreadMessage.id,
                attachments: hasAttachments ? attachments : undefined,
            });
            const newReply: ChatMessage = response.data.message;
            // علامت‌گذاری به عنوان پردازش‌شده (قبل از اینکه echo سوکت برسه، چون از قبل await شده)
            processedThreadReplyIds.current.add(newReply.id);

            setThreadReplies(prev =>
                prev.some(r => r.id === newReply.id) ? prev : [...prev, newReply]
            );

            // عدد واقعی reply_count از سرور می‌آد (دقیق‌تر از حدس +۱ محلی)
            const serverCount = response.data.parent_reply_count;
            setMessages(prev =>
                prev.map(msg =>
                    msg.id === selectedThreadMessage.id
                        ? { ...msg, reply_count: typeof serverCount === 'number' ? serverCount : (msg.reply_count || 0) + 1 }
                        : msg
                )
            );

            setTimeout(() => {
                const container = document.querySelector('.thread-messages-container');
                if (container) container.scrollTop = container.scrollHeight;
            }, 100);
        } catch (error) { console.error('Failed to send reply:', error); }
    }, [selectedThreadMessage, selectedChannel, setMessages, setThreadReplies]);

    // ── ارسال پیام اصلی ──
    const handleSendMessage = (content: string, attachments?: string[]) => {
        sendMessage(content, undefined, attachments);
    };

    const handleSelectChannel = (id: string) => {
        setSelectedChannel(id);
        setThreadMessage(null);
        setThreadPanelOpen(false);
        setSelectedThreadMessage(null);
        setThreadReplies([]);
        onChannelSelect?.(id);
        if (window.innerWidth < 768) setIsSidebarOpen(false);
    };

    const currentChannel = channels.find(c => c.id === selectedChannel) || directMessages.find(d => d.id === selectedChannel);
    const displayedMessages = searchTerm.trim() && searchResults.length > 0 ? searchResults : messages;
    const mainMessages = displayedMessages.filter(m => !m.parent_message_id);

    if (!localUser) return null;

    const dm = isDarkMode;

    return (
        <>
        <div
            className={`flex h-full w-full ${dm ? 'dark' : ''}`}
            dir="rtl"
            style={{ fontFamily: "'Vazirmatn', 'Tahoma', sans-serif" }}
        >
            <div className={`flex h-full w-full ${dm ? 'bg-gray-950' : 'bg-slate-100'}`}>

                {/* ─── سایدبار ─── */}
                <aside className={`
                    fixed md:relative z-50 md:z-0
                    w-72 h-full flex flex-col
                    transition-transform duration-300
                    ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'}
                    ${dm ? 'bg-gray-900 border-gray-800' : 'bg-white border-slate-200'}
                    border-l shadow-xl md:shadow-none
                `}>
                    {/* لوگو */}
                    <div className={`flex items-center gap-2.5 px-4 py-3.5 border-b ${dm ? 'border-gray-800' : 'border-slate-100'}`}>
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center flex-shrink-0 shadow-sm shadow-indigo-500/30">
                            <MessageCircle className="w-4 h-4 text-white" />
                        </div>
                        <span className={`font-bold text-[15px] tracking-tight ${dm ? 'text-white' : 'text-slate-800'}`}>
                            چت سازمانی
                        </span>
                        <div className="flex items-center gap-1 mr-auto">
                            <span className={`hidden md:flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-full ${
                                isConnected
                                    ? dm ? 'bg-emerald-900/30 text-emerald-400' : 'bg-emerald-50 text-emerald-600'
                                    : dm ? 'bg-red-900/30 text-red-400' : 'bg-red-50 text-red-500'
                            }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-400'}`} />
                                {isConnected ? 'آنلاین' : 'آفلاین'}
                            </span>
                            <button
                                onClick={() => setIsSidebarOpen(false)}
                                className={`md:hidden p-1.5 rounded-md ${dm ? 'text-gray-400 hover:bg-gray-800' : 'text-slate-400 hover:bg-slate-100'}`}
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* جستجو */}
                    <div className={`px-3.5 pt-3 pb-3 border-b ${dm ? 'border-gray-800' : 'border-slate-100'}`}>
                        <div className="relative">
                            <Search className={`absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none ${dm ? 'text-gray-500' : 'text-slate-400'}`} />
                            <input
                                type="text"
                                placeholder={sidebarTab === 'channels' ? 'جستجوی کانال...' : 'جستجوی گفتگو...'}
                                value={channelSearchTerm}
                                onChange={e => setChannelSearchTerm(e.target.value)}
                                className={`w-full pr-9 pl-8 py-2 text-sm rounded-xl border outline-none transition-colors
                                    ${dm
                                        ? 'bg-gray-800/70 border-gray-700 text-gray-200 placeholder-gray-500 focus:border-indigo-500 focus:bg-gray-800'
                                        : 'bg-slate-50 border-slate-200 text-slate-700 placeholder-slate-400 focus:border-indigo-400 focus:bg-white'
                                    }`}
                            />
                            {channelSearchTerm && (
                                <button
                                    onClick={() => setChannelSearchTerm('')}
                                    className={`absolute left-2 top-1/2 -translate-y-1/2 p-0.5 rounded-md ${dm ? 'text-gray-500 hover:bg-gray-700 hover:text-gray-300' : 'text-slate-400 hover:bg-slate-200 hover:text-slate-600'}`}
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            )}
                        </div>

                        {/* تب‌های کانال / پیوی */}
                        <div className={`mt-3 relative flex items-center gap-1 p-1 rounded-xl ${dm ? 'bg-gray-800/60' : 'bg-slate-100'}`}>
                            <div
                                className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-lg transition-transform duration-300 ease-out shadow-sm ${
                                    dm ? 'bg-gray-700' : 'bg-white'
                                } ${sidebarTab === 'dms' ? '-translate-x-[calc(100%+4px)]' : 'translate-x-0'}`}
                            />
                            <button
                                onClick={() => setSidebarTab('channels')}
                                className={`relative z-10 flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-200 ${
                                    sidebarTab === 'channels'
                                        ? (dm ? 'text-white' : 'text-indigo-600')
                                        : (dm ? 'text-gray-400 hover:text-gray-200' : 'text-slate-500 hover:text-slate-700')
                                }`}
                            >
                                <Hash className="w-3.5 h-3.5" />
                                کانال‌ها
                                {channels.length > 0 && (
                                    <span className={`text-[10px] px-1.5 rounded-full ${sidebarTab === 'channels' ? (dm ? 'bg-gray-600' : 'bg-indigo-50 text-indigo-600') : (dm ? 'bg-gray-700' : 'bg-slate-200')}`}>
                                        {channels.length}
                                    </span>
                                )}
                            </button>
                            <button
                                onClick={() => setSidebarTab('dms')}
                                className={`relative z-10 flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-200 ${
                                    sidebarTab === 'dms'
                                        ? (dm ? 'text-white' : 'text-indigo-600')
                                        : (dm ? 'text-gray-400 hover:text-gray-200' : 'text-slate-500 hover:text-slate-700')
                                }`}
                            >
                                <MessageCircle className="w-3.5 h-3.5" />
                                پیوی
                                {directMessages.length > 0 && (
                                    <span className={`text-[10px] px-1.5 rounded-full ${sidebarTab === 'dms' ? (dm ? 'bg-gray-600' : 'bg-indigo-50 text-indigo-600') : (dm ? 'bg-gray-700' : 'bg-slate-200')}`}>
                                        {directMessages.length}
                                    </span>
                                )}
                                {directMessages.some((d: any) => d.unread_count > 0) && sidebarTab !== 'dms' && (
                                    <span className="absolute top-0.5 left-3 w-1.5 h-1.5 rounded-full bg-indigo-500 z-20" />
                                )}
                            </button>
                        </div>

                        <button
                            onClick={() => sidebarTab === 'channels' ? setShowCreateChannel(true) : setShowNewDM(true)}
                            className="mt-2.5 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-600 hover:to-blue-600 text-white text-sm font-medium shadow-sm shadow-indigo-500/20 hover:shadow-md hover:shadow-indigo-500/30 transition-all duration-200 active:scale-[0.98]"
                        >
                            <Plus className="w-4 h-4" />
                            {sidebarTab === 'channels' ? 'کانال جدید' : 'گفتگوی خصوصی جدید'}
                        </button>
                    </div>

                    {/* لیست */}
                    <div className="flex-1 overflow-y-auto py-2 px-2">
                        {sidebarTab === 'channels' ? (
                            channels.filter(c => c.name.toLowerCase().includes(channelSearchTerm.toLowerCase())).length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-14 text-center px-4">
                                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3 ${dm ? 'bg-gray-800' : 'bg-slate-100'}`}>
                                        <Hash className={`w-6 h-6 ${dm ? 'text-gray-600' : 'text-slate-300'}`} />
                                    </div>
                                    <p className={`text-sm font-medium ${dm ? 'text-gray-400' : 'text-slate-500'}`}>
                                        {channelSearchTerm ? 'کانالی پیدا نشد' : 'هنوز کانالی نساختید'}
                                    </p>
                                    {!channelSearchTerm && (
                                        <button
                                            onClick={() => setShowCreateChannel(true)}
                                            className="mt-2 text-xs font-semibold text-indigo-500 hover:text-indigo-600"
                                        >
                                            + ساخت اولین کانال
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <ChannelList
                                    channels={channels.filter(c =>
                                        c.name.toLowerCase().includes(channelSearchTerm.toLowerCase())
                                    )}
                                    selectedChannel={selectedChannel}
                                    onSelectChannel={handleSelectChannel}
                                    currentUser={user}
                                />
                            )
                        ) : (
                            directMessages.filter((d: any) => d.name.toLowerCase().includes(channelSearchTerm.toLowerCase())).length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-14 text-center px-4">
                                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3 ${dm ? 'bg-gray-800' : 'bg-slate-100'}`}>
                                        <MessageCircle className={`w-6 h-6 ${dm ? 'text-gray-600' : 'text-slate-300'}`} />
                                    </div>
                                    <p className={`text-sm font-medium ${dm ? 'text-gray-400' : 'text-slate-500'}`}>
                                        {channelSearchTerm ? 'گفتگویی پیدا نشد' : 'هنوز گفتگوی خصوصی‌ای ندارید'}
                                    </p>
                                    {!channelSearchTerm && (
                                        <button
                                            onClick={() => setShowNewDM(true)}
                                            className="mt-2 text-xs font-semibold text-indigo-500 hover:text-indigo-600"
                                        >
                                            + شروع یک گفتگوی خصوصی
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <ChannelList
                                    channels={directMessages.filter((d: any) =>
                                        d.name.toLowerCase().includes(channelSearchTerm.toLowerCase())
                                    )}
                                    selectedChannel={selectedChannel}
                                    onSelectChannel={handleSelectChannel}
                                    currentUser={user}
                                />
                            )
                        )}
                    </div>

                    {/* پروفایل کاربر + نوتیف */}
                    <div className={`px-3.5 py-3 border-t flex items-center gap-2.5 ${dm ? 'border-gray-800 bg-gray-900' : 'border-slate-100 bg-slate-50'}`}>
                        <div className="relative flex-shrink-0">
                            {user.avatar_url ? (
                                <img 
                                    src={user.avatar_url} 
                                    alt={user.full_name || user.username || 'کاربر'}
                                    className="w-9 h-9 rounded-full object-cover ring-2 ring-white dark:ring-gray-700"
                                />
                            ) : (
                                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center text-white text-sm font-bold">
                                    {user.full_name?.charAt(0) || user.email?.charAt(0) || 'U'}
                                </div>
                            )}
                            <span className={`absolute -bottom-0.5 -left-0.5 w-3 h-3 rounded-full border-2 ${dm ? 'border-gray-900' : 'border-slate-50'} ${isConnected ? 'bg-emerald-500' : 'bg-red-400'}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className={`text-sm font-medium truncate ${dm ? 'text-gray-200' : 'text-slate-700'}`}>
                                {user.full_name || user.email || 'کاربر'}
                            </p>
                            <p className={`text-[11px] flex items-center gap-1 ${dm ? 'text-gray-500' : 'text-slate-400'}`}>
                                {user.role === 'shiftlead' ? '🔹 سرشیفت' : '🔸 کارشناس'}
                            </p>
                        </div>
                        <div className={`flex items-center gap-0.5 rounded-lg p-0.5 ${dm ? 'bg-gray-800/60' : 'bg-white border border-slate-200'}`}>
                            <button
                                onClick={toggleNotifications}
                                title={notificationsEnabled ? 'غیرفعال کردن اعلان' : 'فعال کردن اعلان'}
                                className={`p-1.5 rounded-md transition-colors ${
                                    notificationsEnabled
                                        ? 'text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30'
                                        : dm ? 'text-gray-400 hover:bg-gray-700' : 'text-slate-400 hover:bg-slate-100'
                                }`}
                            >
                                {notificationsEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                            </button>
                            <button
                                onClick={() => {
                                    const next = !dm;
                                    setIsDarkMode(next);
                                    window.localStorage.setItem('chat-dark-mode', String(next));
                                }}
                                title={dm ? 'حالت روشن' : 'حالت تیره'}
                                className={`p-1.5 rounded-md ${dm ? 'text-gray-400 hover:bg-gray-700' : 'text-slate-400 hover:bg-slate-100'} transition-colors`}
                            >
                                {dm ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                            </button>
                        </div>
                    </div>
                </aside>

                {/* ─── منطقه اصلی چت ─── */}
                <main className={`flex-1 flex flex-col min-w-0 h-full`}>

                    {/* هدر */}
                    <header className={`flex items-center justify-between px-5 py-3 border-b flex-shrink-0
                        ${dm ? 'bg-gray-900 border-gray-800' : 'bg-white border-slate-200'}
                    `}>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setIsSidebarOpen(true)}
                                className={`md:hidden p-2 rounded-lg ${dm ? 'text-gray-400 hover:bg-gray-800' : 'text-slate-500 hover:bg-slate-100'}`}
                            >
                                <Menu className="w-5 h-5" />
                            </button>
                            {currentChannel ? (
                                <div className="flex items-center gap-2.5">
                                    {(currentChannel as any).avatar_url ? (
                                        <img src={(currentChannel as any).avatar_url} className="w-9 h-9 rounded-xl object-cover" alt="" />
                                    ) : (
                                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                                            (currentChannel as any).is_direct
                                                ? 'bg-gradient-to-br from-emerald-500 to-teal-400'
                                                : 'bg-gradient-to-br from-indigo-500 to-blue-500'
                                        }`}>
                                            {(currentChannel as any).is_direct
                                                ? <MessageCircle className="w-4 h-4 text-white" />
                                                : <Hash className="w-4 h-4 text-white" />
                                            }
                                        </div>
                                    )}
                                    <div>
                                        <h2 className={`text-sm font-semibold ${dm ? 'text-white' : 'text-slate-800'}`}>
                                            {currentChannel.name}
                                        </h2>
                                        {(currentChannel as any).is_direct ? (
                                            <p className={`text-xs flex items-center gap-1.5 ${dm ? 'text-gray-500' : 'text-slate-400'}`}>
                                                گفتگوی خصوصی
                                            </p>
                                        ) : (
                                            <p className={`text-xs flex items-center gap-1.5 ${dm ? 'text-gray-500' : 'text-slate-400'}`}>
                                                <Users className="w-3 h-3" />
                                                {currentChannel.member_count} عضو
                                                <span className="w-1 h-1 rounded-full bg-current inline-block opacity-40" />
                                                {currentChannel.today_messages} پیام امروز
                                            </p>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <span className={`text-sm font-medium ${dm ? 'text-gray-400' : 'text-slate-400'}`}>
                                    یک کانال انتخاب کنید
                                </span>
                            )}
                        </div>

                        <div className={`flex items-center gap-0.5 rounded-xl p-0.5 ${dm ? 'bg-gray-800/60' : 'bg-slate-100'}`}>
                            <button
                                onClick={() => { setShowSearch(!showSearch); if (showSearch) { setSearchTerm(''); setSearchResults([]); } }}
                                title="جستجوی پیام"
                                className={`p-2 rounded-lg transition-colors ${
                                    showSearch
                                        ? (dm ? 'bg-gray-700 text-indigo-400' : 'bg-white text-indigo-600 shadow-sm')
                                        : dm ? 'text-gray-400 hover:bg-gray-700' : 'text-slate-500 hover:bg-white/70'
                                }`}
                            >
                                <Search className="w-4 h-4" />
                            </button>

                            {selectedChannel && !(currentChannel as any)?.is_direct && (
                                <button
                                    onClick={() => setShowMembers(!showMembers)}
                                    className={`p-2 rounded-lg transition-colors ${
                                        showMembers
                                            ? (dm ? 'bg-gray-700 text-indigo-400' : 'bg-white text-indigo-600 shadow-sm')
                                            : dm ? 'text-gray-400 hover:bg-gray-700' : 'text-slate-500 hover:bg-white/70'
                                    }`}
                                    title="اعضای کانال"
                                >
                                    <UserPlus className="w-4 h-4" />
                                </button>
                            )}

                            {selectedChannel && isChannelAdmin && !(currentChannel as any)?.is_direct && (
                                <button
                                    onClick={() => {
                                        setEditChannelName(currentChannel?.name || '');
                                        setShowChannelSettings(true);
                                    }}
                                    className={`p-2 rounded-lg transition-colors ${dm ? 'text-gray-400 hover:bg-gray-700' : 'text-slate-500 hover:bg-white/70'}`}
                                    title="تنظیمات کانال"
                                >
                                    <Settings className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </header>

                    {pinnedMessage && showPinned && (
                        <div className={`px-5 py-2 border-b flex items-start gap-2 text-xs flex-shrink-0 ${
                            dm ? 'bg-indigo-950/40 border-indigo-800/40 text-indigo-300' : 'bg-indigo-50 border-indigo-100 text-indigo-700'
                        }`}>
                            <Pin className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                                <span className="font-semibold">{pinnedMessage.sender_name}: </span>
                                <span className="truncate">{pinnedMessage.content}</span>
                            </div>
                            {isChannelAdmin && (
                                <button
                                    onClick={unpinMessage}
                                    className="text-[11px] font-medium opacity-70 hover:opacity-100 flex-shrink-0"
                                    title="برداشتن پین"
                                >
                                    برداشتن پین
                                </button>
                            )}
                            <button onClick={() => setShowPinned(false)} title="مخفی کردن (فقط برای من)">
                                <X className="w-3.5 h-3.5 opacity-60 hover:opacity-100" />
                            </button>
                        </div>
                    )}

                    {showSearch && (
                        <div className={`px-5 py-2.5 border-b flex items-center gap-3 flex-shrink-0
                            ${dm ? 'bg-gray-900 border-gray-800' : 'bg-white border-slate-100'}
                        `}>
                            <div className="relative flex-1">
                                <Search className={`absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 ${dm ? 'text-gray-500' : 'text-slate-400'}`} />
                                <input
                                    autoFocus
                                    type="text"
                                    placeholder="جستجو در پیام‌ها..."
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                    className={`w-full pr-9 pl-3 py-2 text-sm rounded-lg border outline-none
                                        ${dm
                                            ? 'bg-gray-800 border-gray-700 text-gray-200 placeholder-gray-500 focus:border-indigo-500'
                                            : 'bg-slate-50 border-slate-200 text-slate-700 placeholder-slate-400 focus:border-indigo-400'
                                        }`}
                                />
                            </div>
                            {isSearching && <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />}
                            {searchTerm && !isSearching && (
                                <span className={`text-xs flex-shrink-0 ${dm ? 'text-gray-500' : 'text-slate-400'}`}>
                                    {searchResults.length} نتیجه
                                </span>
                            )}
                            <button
                                onClick={() => { setShowSearch(false); setSearchTerm(''); setSearchResults([]); }}
                                className={`p-1.5 rounded-md flex-shrink-0 ${dm ? 'text-gray-500 hover:bg-gray-800' : 'text-slate-400 hover:bg-slate-100'}`}
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    )}

                    <div
                        ref={messagesContainerRef}
                        className={`flex-1 overflow-y-auto px-5 py-4 space-y-1
                            ${dm ? 'bg-gray-950' : 'bg-slate-50'}
                        `}
                    >
                        {loading ? (
                            <div className="flex flex-col items-center justify-center h-full gap-3">
                                <div className="w-8 h-8 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                                <span className={`text-sm ${dm ? 'text-gray-500' : 'text-slate-400'}`}>در حال بارگذاری...</span>
                            </div>
                        ) : mainMessages.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
                                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center
                                    ${dm ? 'bg-gray-800' : 'bg-white shadow-sm border border-slate-200'}
                                `}>
                                    {searchTerm
                                        ? <Search className={`w-7 h-7 ${dm ? 'text-gray-600' : 'text-slate-300'}`} />
                                        : <MessageCircle className={`w-7 h-7 ${dm ? 'text-gray-600' : 'text-slate-300'}`} />
                                    }
                                </div>
                                <div>
                                    <p className={`text-sm font-medium ${dm ? 'text-gray-400' : 'text-slate-500'}`}>
                                        {searchTerm ? 'نتیجه‌ای یافت نشد' : 'هنوز پیامی وجود ندارد'}
                                    </p>
                                    <p className={`text-xs mt-1 ${dm ? 'text-gray-600' : 'text-slate-400'}`}>
                                        {searchTerm ? 'عبارت دیگری امتحان کنید' : 'اولین پیام را ارسال کنید'}
                                    </p>
                                </div>
                            </div>
                        ) : (
                            mainMessages.map((message) => {
                                const isMine = message.sender_id === user.id;
                                // نمایش نظرسنجی
                                if ((message as any).message_type === 'poll' && (message as any).poll) {
                                    return (
                                        <div key={message.id} className="px-5 py-1">
                                            <PollMessage
                                                poll={(message as any).poll}
                                                currentUserId={user.id}
                                                isChannelAdmin={isChannelAdmin}
                                                onUpdate={(updatedPoll) => {
                                                    setMessages((prev: any[]) => prev.map((m: any) =>
                                                        m.id === message.id ? { ...m, poll: updatedPoll } : m
                                                    ));
                                                }}
                                            />
                                        </div>
                                    );
                                }
                                return (
                                    <Message
                                        key={message.id}
                                        message={message}
                                        isOwn={isMine}
                                        isDirect={!!(currentChannel as any)?.is_direct}
                                        onReply={() => openThreadPanel(message)}
                                        onReaction={(emoji) => addReaction(message.id, emoji)}
                                        onRemoveReaction={(emoji) => addReaction(message.id, emoji)}
                                        isLast={false}
                                        currentUser={user}
                                        onThreadClick={() => openThreadPanel(message)}
                                        replyCount={message.reply_count}
                                        threadReplies={threadRepliesMap[message.id] || []}
                                        isThreadOpen={openThreads.has(message.id)}
                                        onToggleThread={() => {}}
                                        onSendReply={() => {}}
                                        showReplyInput={false}
                                        isInThreadPanel={false}
                                        onPinMessage={isChannelAdmin ? pinMessage : undefined}
                                        canManage={isMine || isChannelAdmin}
                                        onEditMessage={editMessage}
                                        onDeleteMessage={deleteMessage}
                                    />
                                );
                            })
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* نشانگر در حال تایپ بودن دیگران */}
                    {selectedChannel && Object.keys(typingUsers).length > 0 && (
                        <div className={`flex-shrink-0 px-5 py-1.5 text-xs flex items-center gap-2 border-t
                            ${dm ? 'bg-gray-900 border-gray-800 text-gray-400' : 'bg-white border-slate-100 text-slate-500'}
                        `}>
                            <span className="flex items-end gap-0.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                            </span>
                            <span>{Object.values(typingUsers).join('، ')} در حال نوشتن پیام...</span>
                        </div>
                    )}

                    {selectedChannel && (
                        <div className={`flex-shrink-0 px-5 py-3 border-t
                            ${dm ? 'bg-gray-900 border-gray-800' : 'bg-white border-slate-200'}
                        `}>
                            {/* دکمه نظرسنجی فقط برای ادمین و فقط در کانال‌ها (نه پیوی) */}
                            {isChannelAdmin && !(currentChannel as any)?.is_direct && (
                                <div className="flex justify-end mb-2">
                                    <button
                                        onClick={() => setShowPollComposer(true)}
                                        className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-700 transition-colors"
                                    >
                                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>
                                        نظرسنجی
                                    </button>
                                </div>
                            )}
                            <MessageInput
                                onSend={handleSendMessage}
                                placeholder={(currentChannel as any)?.is_direct ? `پیام به ${currentChannel?.name || '...'}` : `پیام در #${currentChannel?.name || '...'}`}
                                channelId={selectedChannel}
                            />
                        </div>
                    )}
                </main>

                {threadPanelOpen && selectedThreadMessage && (
                    <ThreadPanel
                        parentMessage={selectedThreadMessage}
                        replies={threadReplies}
                        onClose={closeThreadPanel}
                        onSendReply={handleSendThreadReply}
                        currentUser={user}
                        isDarkMode={dm}
                        isChannelAdmin={isChannelAdmin}
                        onEditMessage={editMessage}
                        onDeleteMessage={deleteMessage}
                    />
                )}

                {isSidebarOpen && (
                    <div
                        className="fixed inset-0 bg-black/40 z-40 md:hidden"
                        onClick={() => setIsSidebarOpen(false)}
                    />
                )}
            </div>

            {/* مودال ساخت کانال */}
            {showCreateChannel && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowCreateChannel(false)}>
                    <div
                        className={`w-full max-w-md mx-4 rounded-2xl shadow-2xl p-6 ${dm ? 'bg-gray-900' : 'bg-white'}`}
                        onClick={e => e.stopPropagation()}
                    >
                        <h3 className={`text-lg font-bold mb-4 ${dm ? 'text-white' : 'text-slate-800'}`}>ساخت کانال جدید</h3>
                        <div className="space-y-3">
                            <div>
                                <label className={`text-xs font-medium ${dm ? 'text-gray-400' : 'text-slate-500'}`}>نام کانال *</label>
                                <input
                                    autoFocus
                                    type="text"
                                    value={newChannelName}
                                    onChange={e => setNewChannelName(e.target.value)}
                                    placeholder="مثال: عمومی"
                                    className={`w-full mt-1 px-3 py-2 rounded-lg border text-sm outline-none ${
                                        dm ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500 focus:border-indigo-500' 
                                           : 'border-slate-200 focus:border-indigo-400'
                                    }`}
                                />
                            </div>
                            <div>
                                <label className={`text-xs font-medium ${dm ? 'text-gray-400' : 'text-slate-500'}`}>توضیحات (اختیاری)</label>
                                <input
                                    type="text"
                                    value={newChannelDesc}
                                    onChange={e => setNewChannelDesc(e.target.value)}
                                    placeholder="درباره این کانال..."
                                    className={`w-full mt-1 px-3 py-2 rounded-lg border text-sm outline-none ${
                                        dm ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500 focus:border-indigo-500'
                                           : 'border-slate-200 focus:border-indigo-400'
                                    }`}
                                />
                            </div>
                        </div>
                        <div className="flex gap-2 mt-5">
                            <button
                                onClick={createChannel}
                                disabled={!newChannelName.trim() || isCreatingChannel}
                                className="flex-1 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-medium disabled:opacity-50 transition-colors"
                            >
                                {isCreatingChannel ? 'در حال ساخت...' : 'ساخت کانال'}
                            </button>
                            <button
                                onClick={() => setShowCreateChannel(false)}
                                className={`px-4 py-2 rounded-lg text-sm ${dm ? 'bg-gray-800 text-gray-300 hover:bg-gray-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'} transition-colors`}
                            >
                                انصراف
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* مودال اعضای کانال */}
            {showMembers && selectedChannel && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowMembers(false)}>
                    <div
                        className={`w-full max-w-sm mx-4 rounded-2xl shadow-2xl p-5 ${dm ? 'bg-gray-900' : 'bg-white'}`}
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <h3 className={`text-base font-bold ${dm ? 'text-white' : 'text-slate-800'}`}>
                                اعضای کانال ({channelMembers.length})
                            </h3>
                            <button onClick={() => setShowMembers(false)}>
                                <X className={`w-4 h-4 ${dm ? 'text-gray-400' : 'text-slate-400'}`} />
                            </button>
                        </div>

                        <div className="space-y-2 max-h-60 overflow-y-auto mb-3">
                            {channelMembers.map(member => (
                                <div key={member.id} className={`flex items-center gap-3 p-2 rounded-lg ${dm ? 'hover:bg-gray-800' : 'hover:bg-slate-50'}`}>
                                    <div className="w-7 h-7 rounded-full bg-indigo-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                                        {(member.full_name || member.username || 'U').charAt(0).toUpperCase()}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className={`text-sm font-medium truncate ${dm ? 'text-gray-200' : 'text-slate-700'}`}>
                                            {member.full_name || member.username}
                                        </p>
                                        {member.is_admin && (
                                            <span className="text-[10px] text-indigo-500 font-medium">ادمین</span>
                                        )}
                                    </div>
                                    {isChannelAdmin && member.user_id !== user.id && (
                                        <button
                                            onClick={() => removeMember(member.user_id)}
                                            className="p-1 text-red-400 hover:text-red-500 transition-colors"
                                            title="حذف عضو"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>

                        {isChannelAdmin && (
                            <div>
                                {showAddMember ? (
                                    <div className="flex gap-2">
                                        <input
                                            autoFocus
                                            type="email"
                                            value={addMemberEmail}
                                            onChange={e => setAddMemberEmail(e.target.value)}
                                            placeholder="ایمیل کاربر..."
                                            onKeyDown={e => e.key === 'Enter' && addMember()}
                                            className={`flex-1 px-3 py-1.5 rounded-lg border text-sm outline-none ${
                                                dm ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500 focus:border-indigo-500'
                                                   : 'border-slate-200 focus:border-indigo-400'
                                            }`}
                                        />
                                        <button
                                            onClick={addMember}
                                            disabled={isAddingMember}
                                            className="px-3 py-1.5 rounded-lg bg-indigo-500 text-white text-sm hover:bg-indigo-600 transition-colors disabled:opacity-50"
                                        >
                                            افزودن
                                        </button>
                                        <button onClick={() => setShowAddMember(false)}>
                                            <X className={`w-4 h-4 ${dm ? 'text-gray-400' : 'text-slate-400'}`} />
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        onClick={() => setShowAddMember(true)}
                                        className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-dashed text-sm transition-colors
                                            border-indigo-300 text-indigo-500 hover:bg-indigo-50 dark:border-indigo-700 dark:hover:bg-indigo-900/20"
                                    >
                                        <Plus className="w-4 h-4" />
                                        افزودن عضو
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* مودال تنظیمات کانال */}
            {showChannelSettings && isChannelAdmin && selectedChannel && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowChannelSettings(false)}>
                    <div
                        className={`w-full max-w-md mx-4 rounded-2xl shadow-2xl p-6 ${dm ? 'bg-gray-900' : 'bg-white'}`}
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between mb-5">
                            <h3 className={`text-base font-bold ${dm ? 'text-white' : 'text-slate-800'}`}>تنظیمات کانال</h3>
                            <button onClick={() => setShowChannelSettings(false)}>
                                <X className={`w-4 h-4 ${dm ? 'text-gray-400' : 'text-slate-400'}`} />
                            </button>
                        </div>

                        <div className="flex flex-col items-center mb-5">
                            <div
                                className="relative w-20 h-20 rounded-2xl overflow-hidden cursor-pointer border-2 border-dashed border-indigo-300 flex items-center justify-center group"
                                onClick={() => channelAvatarInputRef.current?.click()}
                            >
                                {channelAvatarPreview || (currentChannel as any)?.avatar_url ? (
                                    <img
                                        src={channelAvatarPreview || (currentChannel as any)?.avatar_url}
                                        className="w-full h-full object-cover"
                                        alt=""
                                    />
                                ) : (
                                    <Hash className="w-8 h-8 text-indigo-300" />
                                )}
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Camera className="w-5 h-5 text-white" />
                                </div>
                            </div>
                            <input
                                ref={channelAvatarInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleChannelAvatarChange}
                            />
                            {channelAvatarFile && (
                                <button
                                    onClick={updateChannelAvatar}
                                    className="mt-2 text-xs text-indigo-500 hover:text-indigo-600 font-medium"
                                >
                                    ذخیره عکس
                                </button>
                            )}
                        </div>

                        <div className="mb-4">
                            <label className={`text-xs font-medium ${dm ? 'text-gray-400' : 'text-slate-500'}`}>نام کانال</label>
                            <div className="flex gap-2 mt-1">
                                <input
                                    type="text"
                                    value={editChannelName}
                                    onChange={e => setEditChannelName(e.target.value)}
                                    className={`flex-1 px-3 py-2 rounded-lg border text-sm outline-none ${
                                        dm ? 'bg-gray-800 border-gray-700 text-white focus:border-indigo-500'
                                           : 'border-slate-200 focus:border-indigo-400'
                                    }`}
                                />
                                <button
                                    onClick={updateChannelName}
                                    disabled={!editChannelName.trim()}
                                    className="px-3 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-sm disabled:opacity-50 transition-colors"
                                >
                                    <Edit2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <button
                            onClick={deleteChannel}
                            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-sm font-medium transition-colors dark:bg-red-900/20 dark:hover:bg-red-900/40 dark:text-red-400"
                        >
                            <Trash2 className="w-4 h-4" />
                            حذف کانال
                        </button>
                    </div>
                </div>
            )}
        </div>
        {/* ── مودال نظرسنجی ── */}
        {showPollComposer && selectedChannel && (
            <PollComposer
                channelId={selectedChannel}
                onClose={() => setShowPollComposer(false)}
                onCreated={() => {
                    setShowPollComposer(false);
                    // پیام‌ها از socket آپدیت می‌شن، نیازی به reload نیست
                }}
            />
        )}
        {/* ── مودال گفتگوی خصوصی جدید ── */}
        {showNewDM && (
            <NewDirectMessageModal
                isDarkMode={dm}
                onClose={() => setShowNewDM(false)}
                onSelectUser={startDirectMessage}
            />
        )}
        {/* ── Toast notifications ── */}
        {toasts.length > 0 && (
            <div className="fixed bottom-6 left-6 z-[9999] flex flex-col gap-2 pointer-events-none" dir="rtl">
                {toasts.map(t => (
                    <div key={t.id} className="pointer-events-auto flex items-start gap-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg px-4 py-3 min-w-[260px] max-w-[340px]">
                        <div className="w-2 h-2 mt-1.5 rounded-full bg-indigo-500 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 truncate">
                                {t.senderName}{t.channelName ? ` در #${t.channelName}` : ''}
                            </div>
                            <div className="text-sm text-gray-700 dark:text-gray-300 truncate mt-0.5">{t.content}</div>
                        </div>
                    </div>
                ))}
            </div>
        )}
        </>
    );
};

export default ChatRoom;