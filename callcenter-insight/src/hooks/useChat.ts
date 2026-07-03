// src/hooks/useChat.ts

import { useState, useEffect, useCallback, useRef } from "react";
import { useSocket } from "./useSocket";
import { useAuth } from "./useAuth";
import api from "@/lib/api";
import { ChatMessage, ChatChannel, User, ChatReaction } from "@/types/chat";

export const useChat = (channelId?: string) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [channels, setChannels] = useState<ChatChannel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { socket, isConnected } = useSocket();
  const { user } = useAuth();

  const processedIds = useRef<Set<string>>(new Set());
  const pollingInterval = useRef<NodeJS.Timeout | null>(null);
  const latestMessageAt = useRef<string | null>(null);

  // ✅ شناسه‌های واکنش‌هایی که قبلاً پردازش شدن (برای جلوگیری از دو بار اضافه شدن)
  const processedReactionIds = useRef<Set<string>>(new Set());

  const mapUser = (userData: any): User => {
    if (!userData) {
      return {
        id: '',
        username: '',
        email: '',
        full_name: 'کاربر',
        role: 'agent',
        status: 'offline',
        avatar_url: undefined,
      };
    }
    return {
      id: userData.id || '',
      username: userData.email?.split('@')[0] || userData.username || userData.id || 'user',
      email: userData.email || '',
      full_name: userData.full_name || userData.email || 'کاربر',
      role: userData.role || 'agent',
      status: userData.status || 'offline',
      avatar_url: userData.avatar_url || undefined,
    };
  };

  const mapMessage = (msg: any): ChatMessage => ({
    ...msg,
    sender: msg.sender ? {
      ...mapUser(msg.sender),
      avatar_url: msg.sender.avatar_url || undefined,
    } : undefined,
    reactions: (msg.reactions || []).map((r: any) => ({
      message_id: msg.id,
      user_id: r.user_id,
      emoji: r.emoji,
      created_at: r.created_at || new Date().toISOString(),
    })),
    updated_at: msg.updated_at || msg.created_at,
    parent_message_id: msg.parent_message_id || null,
    attachments: Array.isArray(msg.attachments) ? msg.attachments : [],
  });

  const loadChannels = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get("/chat/channels");
      const mappedChannels: ChatChannel[] = (response.data.channels || []).map((ch: any) => ({
        ...ch,
        channel_type: ch.channel_type || 'public',
        members: (ch.members || []).map((m: any) => mapUser(m)),
        member_count: ch.member_count || 0,
        today_messages: ch.today_messages || 0,
        avatar_url: ch.avatar_url || undefined,
      }));
      setChannels(mappedChannels);
    } catch (err: any) {
      console.error("❌ Failed to load channels:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const response = await api.get(`/chat/messages/${id}`);
      const rawMessages: any[] = response.data.messages || [];

      const mapped: ChatMessage[] = rawMessages.map(mapMessage).reverse();

      processedIds.current = new Set(mapped.map(m => m.id));

      if (mapped.length > 0) {
        latestMessageAt.current = mapped[mapped.length - 1].created_at;
      }

      setMessages(mapped);
    } catch (err: any) {
      console.error("❌ Failed to load messages:", err);
    }
  }, []);

  const pollNewMessages = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const params: Record<string, string> = {};
      if (latestMessageAt.current) params.since = latestMessageAt.current;

      const response = await api.get(`/chat/messages/${id}`, { params });
      const rawMessages: any[] = response.data.messages || [];
      const mapped: ChatMessage[] = rawMessages.map(mapMessage).reverse();

      const newOnes = mapped.filter(msg => !processedIds.current.has(msg.id));
      if (newOnes.length === 0) return;

      newOnes.forEach(msg => {
        processedIds.current.add(msg.id);
        if (!latestMessageAt.current || msg.created_at > latestMessageAt.current) {
          latestMessageAt.current = msg.created_at;
        }
      });

      setMessages(prev => [...prev, ...newOnes]);
    } catch (err: any) {
      console.error("❌ Polling failed:", err);
    }
  }, []);

  // ✅ برای پیام‌هایی که از بیرون این هوک (مثلاً listener رویداد نظرسنجی
  // داخل ChatRoom) مستقیم به state اضافه می‌شن. اگر اینجا ثبت نشن،
  // processedIds هیچ‌وقت ازشون خبردار نمی‌شه و polling پشتیبان (هر ۵
  // ثانیه) چون آی‌دی رو "جدید" تشخیص می‌ده، دوباره به لیست اضافه‌ش
  // می‌کنه => همون پیام دو بار روی صفحه نشون داده می‌شد.
  const markMessageReceived = useCallback((id: string, createdAt?: string) => {
    processedIds.current.add(id);
    const ts = createdAt || new Date().toISOString();
    if (!latestMessageAt.current || ts > latestMessageAt.current) {
      latestMessageAt.current = ts;
    }
  }, []);

  const sendMessage = useCallback(async (content: string, parentMessageId?: string, attachments?: string[]) => {
    const hasText = !!content.trim();
    const hasAttachments = !!attachments && attachments.length > 0;
    if (!channelId || (!hasText && !hasAttachments) || !user) return;

    try {
      const response = await api.post("/chat/messages", {
        channel_id: channelId,
        content: content.trim(),
        parent_message_id: parentMessageId || null,
        attachments: hasAttachments ? attachments : undefined,
      });

      const mappedMessage: ChatMessage = mapMessage(response.data.message);
      processedIds.current.add(mappedMessage.id);

      setMessages(prev => {
        if (prev.some(m => m.id === mappedMessage.id)) return prev;
        let updated = [...prev, mappedMessage];
        if (parentMessageId) {
          updated = updated.map(msg =>
            msg.id === parentMessageId
              ? { ...msg, reply_count: response.data.parent_reply_count ?? (msg.reply_count || 0) + 1 }
              : msg
          );
        }
        return updated;
      });

      return mappedMessage;
    } catch (err: any) {
      console.error("❌ Failed to send message:", err);
      throw err;
    }
  }, [channelId, user]);

  // ========== addReaction با مدیریت تکراری ==========
  // 🔥 نکته مهم: کلید دیداپ (processedReactionIds) باید قبل از فراخوانی API
  // ثبت شود، نه بعد از آن. اگر بعد از await ثبت می‌شد، یک پنجره‌ی زمانی
  // ایجاد می‌شد که در آن، رویداد سوکت (که سرور همزمان برای خودِ فرستنده هم
  // ارسال می‌کند) ممکن بود زودتر از resolve شدن خود api.post برسد؛
  // در آن لحظه چون کلید هنوز ثبت نشده بود، هندلر سوکت واکنش را یک بار اضافه
  // می‌کرد و بعد از resolve شدن api.post، آپدیت آپتیمیستیک محلی هم یک بار
  // دیگر همان واکنش را اضافه می‌کرد => همان باگی که عدد روی صفحه‌ی خودِ
  // فرستنده ۲ نشان می‌داد ولی برای بقیه درست ۱ بود.
  const addReaction = useCallback(async (messageId: string, emoji: string) => {
    const message = messages.find(m => m.id === messageId);
    const hasReacted = message?.reactions?.some(r => r.user_id === user?.id && r.emoji === emoji) || false;
    const reactionKey = `${messageId}-${user?.id}-${emoji}`;

    // ثبت فوری کلید، قبل از هرگونه await
    processedReactionIds.current.add(reactionKey);

    // پاکسازی کلید بعد از مهلت کافی برای رسیدن echo سوکت
    const clearKey = () => {
      setTimeout(() => {
        processedReactionIds.current.delete(reactionKey);
      }, 4000);
    };

    try {
      if (hasReacted) {
        // آپدیت آپتیمیستیک فوری (قبل از تماس با سرور) برای حس سریع‌تر UI
        setMessages(prev => prev.map(msg => {
          if (msg.id === messageId) {
            return {
              ...msg,
              reactions: msg.reactions?.filter(r => !(r.user_id === user?.id && r.emoji === emoji)) || []
            };
          }
          return msg;
        }));
        await api.delete(`/chat/reactions/${messageId}`, { data: { emoji } });
        console.log(`🗑️ Reaction removed: ${emoji} from message ${messageId}`);
      } else {
        const newReaction: ChatReaction = {
          message_id: messageId,
          user_id: user?.id || '',
          emoji,
          created_at: new Date().toISOString(),
        };
        setMessages(prev => prev.map(msg => {
          if (msg.id === messageId) {
            if (msg.reactions?.some(r => r.user_id === user?.id && r.emoji === emoji)) return msg;
            return {
              ...msg,
              reactions: [...(msg.reactions || []), newReaction]
            };
          }
          return msg;
        }));
        await api.post(`/chat/reactions/${messageId}`, { emoji });
        console.log(`✅ Reaction added: ${emoji} to message ${messageId}`);
      }
      clearKey();
    } catch (err) {
      console.error("❌ Failed to toggle reaction:", err);
      // اگر سرور خطا داد، آپدیت آپتیمیستیک را برگردان (rollback)
      setMessages(prev => prev.map(msg => {
        if (msg.id !== messageId) return msg;
        const already = msg.reactions?.some(r => r.user_id === user?.id && r.emoji === emoji) || false;
        if (hasReacted && !already) {
          // باید حذف می‌شد ولی شکست خورد => واکنش را برگردان
          return {
            ...msg,
            reactions: [...(msg.reactions || []), {
              message_id: messageId,
              user_id: user?.id || '',
              emoji,
              created_at: new Date().toISOString(),
            }]
          };
        }
        if (!hasReacted && already) {
          // باید اضافه می‌شد ولی شکست خورد => واکنش را حذف کن
          return {
            ...msg,
            reactions: msg.reactions?.filter(r => !(r.user_id === user?.id && r.emoji === emoji)) || []
          };
        }
        return msg;
      }));
      processedReactionIds.current.delete(reactionKey);
    }
  }, [user, messages]);

  // ========== ادیت پیام ==========
  // اجازه ادیت روی فرانت‌اند کنترل نمی‌شود (سرور هم خودش چک می‌کند که
  // فقط فرستنده یا ادمین کانال بتواند ادیت کند)، اما برای UX سریع‌تر
  // آپدیت آپتیمیستیک انجام می‌شود و در صورت خطا برمی‌گردد.
  const editMessage = useCallback(async (messageId: string, content: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;

    const previous = messages.find(m => m.id === messageId);
    setMessages(prev => prev.map(msg =>
      msg.id === messageId ? { ...msg, content: trimmed, is_edited: true } as ChatMessage : msg
    ));

    try {
      await api.patch(`/chat/messages/${messageId}`, { content: trimmed });
    } catch (err) {
      console.error("❌ Failed to edit message:", err);
      if (previous) {
        setMessages(prev => prev.map(msg => msg.id === messageId ? previous : msg));
      }
      throw err;
    }
  }, [messages]);

  // ========== حذف پیام ==========
  // به محض تایید سرور، پیام کاملاً از لیست محلی حذف می‌شود (نه فقط
  // علامت‌گذاری به‌عنوان حذف‌شده)، چون قرار است دیگر اصلاً نشان داده نشود.
  const deleteMessage = useCallback(async (messageId: string) => {
    const previousMessages = messages;
    setMessages(prev => prev.filter(msg => msg.id !== messageId));

    try {
      await api.delete(`/chat/messages/${messageId}`);
    } catch (err) {
      console.error("❌ Failed to delete message:", err);
      setMessages(previousMessages);
      throw err;
    }
  }, [messages]);

  // ========== WebSocket Listeners ==========
  useEffect(() => {
    if (!socket || !isConnected) {
      console.log("⏳ Socket not ready for listeners");
      return;
    }

    console.log("🎧 Setting up WebSocket listeners for reactions...");

    const handleNewMessage = (message: any) => {
      if (message.channel_id !== channelId) return;
      if (processedIds.current.has(message.id)) {
        console.log("⚠️ Duplicate via socket, ignored:", message.id);
        return;
      }

      const mappedMessage: ChatMessage = mapMessage(message);
      processedIds.current.add(mappedMessage.id);
      if (!latestMessageAt.current || mappedMessage.created_at > latestMessageAt.current) {
        latestMessageAt.current = mappedMessage.created_at;
      }
      setMessages(prev => [...prev, mappedMessage]);
      console.log("✅ New message via WebSocket:", mappedMessage.id);
    };

    const handleReactionAdded = (data: { messageId: string; userId: string; emoji: string }) => {
      const reactionKey = `${data.messageId}-${data.userId}-${data.emoji}`;
      if (processedReactionIds.current.has(reactionKey)) {
        console.log(`⚠️ Reaction already processed, ignoring: ${reactionKey}`);
        return;
      }

      console.log(`📩 Reaction added via WebSocket:`, data);
      setMessages(prev => prev.map(msg => {
        if (msg.id === data.messageId) {
          const existingReactions = msg.reactions || [];
          const alreadyExists = existingReactions.some(r => r.user_id === data.userId && r.emoji === data.emoji);
          if (alreadyExists) return msg;
          const newReaction: ChatReaction = {
            message_id: data.messageId,
            user_id: data.userId,
            emoji: data.emoji,
            created_at: new Date().toISOString(),
          };
          return {
            ...msg,
            reactions: [...existingReactions, newReaction]
          };
        }
        return msg;
      }));
    };

    const handleReactionRemoved = (data: { messageId: string; userId: string; emoji: string }) => {
      const reactionKey = `${data.messageId}-${data.userId}-${data.emoji}`;
      if (processedReactionIds.current.has(reactionKey)) {
        console.log(`⚠️ Reaction already processed, ignoring: ${reactionKey}`);
        return;
      }

      console.log(`🗑️ Reaction removed via WebSocket:`, data);
      setMessages(prev => prev.map(msg => {
        if (msg.id === data.messageId) {
          return {
            ...msg,
            reactions: msg.reactions?.filter(r => !(r.user_id === data.userId && r.emoji === data.emoji)) || []
          };
        }
        return msg;
      }));
    };

    // ✅ ادیت پیام: محتوای پیام را در لیست محلی برای همه به‌روز کن
    const handleMessageEdited = (data: { messageId: string; channelId: string; content: string; is_edited: boolean }) => {
      if (data.channelId !== channelId) return;
      setMessages(prev => prev.map(msg =>
        msg.id === data.messageId ? { ...msg, content: data.content, is_edited: data.is_edited } as ChatMessage : msg
      ));
    };

    // ✅ حذف پیام: پیام را کاملاً از لیست محلی بردار (نه فقط علامت‌گذاری)
    const handleMessageDeleted = (data: { messageId: string; channelId: string; parentMessageId?: string | null; parentReplyCount?: number | null }) => {
      if (data.channelId !== channelId) return;
      setMessages(prev => {
        const withoutDeleted = prev.filter(msg => msg.id !== data.messageId);
        if (!data.parentMessageId) return withoutDeleted;
        return withoutDeleted.map(msg =>
          msg.id === data.parentMessageId
            ? { ...msg, reply_count: typeof data.parentReplyCount === 'number' ? data.parentReplyCount : Math.max((msg.reply_count || 1) - 1, 0) }
            : msg
        );
      });
    };

    socket.on("new_chat_message", handleNewMessage);
    socket.on("chat_reaction_added", handleReactionAdded);
    socket.on("chat_reaction_removed", handleReactionRemoved);
    socket.on("chat_message_edited", handleMessageEdited);
    socket.on("chat_message_deleted", handleMessageDeleted);

    return () => {
      console.log("🧹 Cleaning up WebSocket listeners...");
      socket.off("new_chat_message", handleNewMessage);
      socket.off("chat_reaction_added", handleReactionAdded);
      socket.off("chat_reaction_removed", handleReactionRemoved);
      socket.off("chat_message_edited", handleMessageEdited);
      socket.off("chat_message_deleted", handleMessageDeleted);
    };
  }, [socket, isConnected, channelId]);

  // ========== Polling (backup) ==========
  useEffect(() => {
    if (!channelId) return;

    const timer = setTimeout(() => {
      pollingInterval.current = setInterval(() => {
        pollNewMessages(channelId);
      }, 5000);
    }, 1000);

    return () => {
      clearTimeout(timer);
      if (pollingInterval.current) {
        clearInterval(pollingInterval.current);
        pollingInterval.current = null;
      }
    };
  }, [channelId, pollNewMessages]);

  // Reset state when channel changes
  useEffect(() => {
    processedIds.current = new Set();
    latestMessageAt.current = null;
    setMessages([]);
    processedReactionIds.current = new Set(); // ریست کردن واکنش‌ها
  }, [channelId]);

  return {
    messages,
    setMessages,
    channels,
    loading,
    error,
    loadChannels,
    loadMessages,
    sendMessage,
    addReaction,
    editMessage,
    deleteMessage,
    isConnected,
    markMessageReceived,
  };
};