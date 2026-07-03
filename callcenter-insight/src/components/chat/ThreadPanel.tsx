// src/components/chat/ThreadPanel.tsx

import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage, User, getRoleInfo } from '@/types/chat';
import { X, Reply, Send, Smile, Paperclip, Image as ImageIcon, Download, MoreHorizontal, Pencil, Trash2, Check } from 'lucide-react';
import api from '@/lib/api';

interface ThreadPanelProps {
    parentMessage: ChatMessage;
    replies: ChatMessage[];
    onClose: () => void;
    onSendReply: (content: string, attachments?: string[]) => void;
    currentUser: User;
    isDarkMode: boolean;
    /** آیا کاربر فعلی ادمین کانال است (برای اجازه ادیت/حذف پیام دیگران) */
    isChannelAdmin?: boolean;
    onEditMessage?: (messageId: string, newContent: string) => void;
    onDeleteMessage?: (messageId: string) => void;
}

const QUICK_EMOJIS = ['😀','😂','❤️','👍','🔥','😎','🤔','🎉','✅','💯'];
const isImageUrl = (url: string) => /\.(jpg|jpeg|png|gif|webp|svg)(\?.*)?$/i.test(url);

// ✅ همون رندرر سبک markdown که در Message.tsx استفاده می‌شه (**بولد** و # تیتر)
// تا نمایش پیام‌ها بین لیست اصلی و پنل ترد یکسان باشه.
const renderBoldSegments = (text: string, keyPrefix: string): React.ReactNode[] => {
    const doubleStar = text.split(/\*\*(.+?)\*\*/g);
    const nodes: React.ReactNode[] = [];
    doubleStar.forEach((chunk, di) => {
        if (di % 2 === 1) {
            nodes.push(<strong key={`${keyPrefix}-d-${di}`} className="font-bold">{chunk}</strong>);
        } else {
            const singleStar = chunk.split(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g);
            singleStar.forEach((part, si) => {
                if (si % 2 === 1) {
                    nodes.push(<strong key={`${keyPrefix}-s-${di}-${si}`} className="font-bold">{part}</strong>);
                } else {
                    nodes.push(<React.Fragment key={`${keyPrefix}-t-${di}-${si}`}>{part}</React.Fragment>);
                }
            });
        }
    });
    return nodes;
};

const renderMessageContent = (content: string): React.ReactNode => {
    const lines = content.split('\n');
    return lines.map((line, lineIdx) => {
        const headingMatch = line.match(/^#\s+(.*)$/);
        const lineNode = headingMatch ? (
            <span className="text-base font-extrabold leading-snug">
                {renderBoldSegments(headingMatch[1], `h-${lineIdx}`)}
            </span>
        ) : (
            <>{renderBoldSegments(line, `l-${lineIdx}`)}</>
        );
        return (
            <React.Fragment key={lineIdx}>
                {lineIdx > 0 && <br />}
                {lineNode}
            </React.Fragment>
        );
    });
};

const ThreadPanel: React.FC<ThreadPanelProps> = ({
    parentMessage,
    replies,
    onClose,
    onSendReply,
    currentUser,
    isDarkMode,
    isChannelAdmin = false,
    onEditMessage,
    onDeleteMessage,
}) => {
    const [replyContent, setReplyContent] = useState('');
    const [showEmoji, setShowEmoji] = useState(false);
    const [attachments, setAttachments] = useState<Array<{ url: string; name: string; type: string; preview?: string }>>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const emojiRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const imageInputRef = useRef<HTMLInputElement>(null);

    // ✅ ادیت/حذف: شناسه‌ی پیامی که الان در حال ادیت است (هم می‌تونه پیام اصلی ترد باشه، هم یه ریپلای)
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editValue, setEditValue] = useState('');
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const editTextareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (editingId) {
            requestAnimationFrame(() => {
                const el = editTextareaRef.current;
                if (el) {
                    el.focus();
                    el.setSelectionRange(el.value.length, el.value.length);
                }
            });
        }
    }, [editingId]);

    const startEditing = (message: ChatMessage) => {
        setEditingId(message.id);
        setEditValue(message.content || '');
        setOpenMenuId(null);
    };

    const cancelEditing = () => {
        setEditingId(null);
        setEditValue('');
    };

    const saveEdit = (message: ChatMessage) => {
        const trimmed = editValue.trim();
        if (!trimmed || trimmed === message.content) {
            setEditingId(null);
            return;
        }
        onEditMessage?.(message.id, trimmed);
        setEditingId(null);
    };

    const handleEditKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>, message: ChatMessage) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            saveEdit(message);
        } else if (e.key === 'Escape') {
            cancelEditing();
        }
    };

    const handleDelete = (message: ChatMessage) => {
        setOpenMenuId(null);
        if (window.confirm('آیا از حذف این پیام مطمئن هستید؟')) {
            onDeleteMessage?.(message.id);
            if (message.id === parentMessage.id) {
                onClose();
            }
        }
    };

    const canManage = (message: ChatMessage) =>
        (message.sender_id === currentUser.id || isChannelAdmin) && !!(onEditMessage || onDeleteMessage);

    useEffect(() => {
        setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
    }, [replies]);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (emojiRef.current && !emojiRef.current.contains(e.target as Node)) {
                setShowEmoji(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (!uploadError) return;
        const t = setTimeout(() => setUploadError(null), 5000);
        return () => clearTimeout(t);
    }, [uploadError]);

    const handleSendReply = () => {
        const hasText = !!replyContent.trim();
        const hasAttachments = attachments.length > 0;
        if (!hasText && !hasAttachments) return;

        // ارسال به handler در ChatRoom که thread_only: true میده
        onSendReply(replyContent.trim(), hasAttachments ? attachments.map(a => a.url) : undefined);
        setReplyContent('');
        setAttachments([]);
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, isImage: boolean) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (!files.length) return;

        setUploadError(null);
        setIsUploading(true);
        let failedCount = 0;
        for (const file of files) {
            const preview = isImage || file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
            const formData = new FormData();
            formData.append('file', file);
            try {
                const res = await api.post('/chat/upload', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                setAttachments(prev => [...prev, {
                    url: res.data.url,
                    name: file.name,
                    type: isImage || file.type.startsWith('image/') ? 'image' : 'file',
                    preview
                }]);
            } catch (err: any) {
                failedCount += 1;
                if (preview) URL.revokeObjectURL(preview);
                const serverMessage = err?.response?.data?.error;
                if (serverMessage) setUploadError(serverMessage);
            }
        }
        setIsUploading(false);
        if (failedCount > 0 && !uploadError) {
            setUploadError('آپلود برخی فایل‌ها با خطا مواجه شد');
        }
    };

    const removeAttachment = (index: number) => {
        setAttachments(prev => {
            const updated = [...prev];
            if (updated[index].preview) URL.revokeObjectURL(updated[index].preview!);
            updated.splice(index, 1);
            return updated;
        });
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendReply();
        }
    };

    const insertEmoji = (emoji: string) => {
        setReplyContent(prev => prev + emoji);
        setShowEmoji(false);
    };

    const sender = parentMessage.sender || {
        id: parentMessage.sender_id || '',
        username: 'کاربر',
        email: '',
        full_name: 'کاربر',
        role: 'agent'
    };
    const roleInfo = getRoleInfo(sender.role);

    return (
        <div
            className={`
                w-[420px] h-full border-r border-gray-200/60 dark:border-gray-700/60
                bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl
                flex flex-col shadow-2xl transition-all duration-300 flex-shrink-0
                ${isDarkMode ? 'dark' : ''}
            `}
            ref={containerRef}
        >
            {/* هدر */}
            <div className="border-b border-gray-200/60 dark:border-gray-700/60 px-4 py-3 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-3">
                    <button
                        onClick={onClose}
                        className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                    >
                        <X className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    </button>
                    <div>
                        <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                            ترد
                            <span className="relative flex h-1.5 w-1.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                            </span>
                        </h3>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                            {replies.length} پاسخ • به‌صورت آنی به‌روزرسانی می‌شود
                        </p>
                    </div>
                </div>
            </div>

            {/* پیام اصلی */}
            <div className="border-b border-gray-200/60 dark:border-gray-700/60 p-4 bg-gray-50/80 dark:bg-gray-800/30 flex-shrink-0">
                <div className="flex gap-3 group">
                    <div className="flex-shrink-0">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-bold bg-gradient-to-r ${roleInfo.avatarGradient} ring-2 ring-white dark:ring-gray-700 shadow-md`}>
                            {(sender.full_name || sender.username || 'U').charAt(0).toUpperCase()}
                        </div>
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                {sender.full_name || sender.username || 'کاربر'}
                            </span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${roleInfo.bgColor} ${roleInfo.textColor} ${roleInfo.borderColor} border`}>
                                {roleInfo.label}
                            </span>
                            <span className="text-[10px] text-gray-400">
                                {new Date(parentMessage.created_at).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}
                            </span>

                            {canManage(parentMessage) && editingId !== parentMessage.id && (
                                <div className="relative mr-auto">
                                    <button
                                        onClick={() => setOpenMenuId(p => p === parentMessage.id ? null : parentMessage.id)}
                                        className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-md hover:bg-gray-200/60 dark:hover:bg-gray-700/60 transition-colors md:opacity-0 md:group-hover:opacity-100"
                                        title="بیشتر"
                                    >
                                        <MoreHorizontal className="w-3.5 h-3.5" />
                                    </button>
                                    {openMenuId === parentMessage.id && (
                                        <div className="absolute left-0 top-7 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 py-1 z-50 min-w-[140px]">
                                            {onEditMessage && (
                                                <button
                                                    onClick={() => startEditing(parentMessage)}
                                                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                                                >
                                                    <Pencil className="w-3.5 h-3.5" />
                                                    ویرایش پیام
                                                </button>
                                            )}
                                            {onDeleteMessage && (
                                                <button
                                                    onClick={() => handleDelete(parentMessage)}
                                                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                    حذف پیام
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {editingId === parentMessage.id ? (
                            <div className="mt-1.5 flex flex-col gap-2">
                                <textarea
                                    ref={editTextareaRef}
                                    value={editValue}
                                    onChange={(e) => setEditValue(e.target.value)}
                                    onKeyDown={(e) => handleEditKeyDown(e, parentMessage)}
                                    rows={Math.min(Math.max(editValue.split('\n').length, 1), 6)}
                                    className="w-full resize-none rounded-lg px-2 py-1.5 text-sm leading-relaxed outline-none bg-white dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-600 focus:ring-2 focus:ring-indigo-400/40"
                                />
                                <div className="flex items-center justify-end gap-1.5">
                                    <button
                                        onClick={cancelEditing}
                                        className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-500 dark:text-gray-300 transition-colors"
                                        title="انصراف (Esc)"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        onClick={() => saveEdit(parentMessage)}
                                        disabled={!editValue.trim()}
                                        className="p-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white transition-colors disabled:opacity-40"
                                        title="ذخیره (Enter)"
                                    >
                                        <Check className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <p className="text-base text-gray-800 dark:text-gray-200 mt-1 break-words leading-relaxed whitespace-pre-wrap">
                                {renderMessageContent(parentMessage.content)}
                                {(parentMessage as any).is_edited && (
                                    <span className="text-[10px] italic text-gray-400 mr-1.5">(ویرایش شده)</span>
                                )}
                            </p>
                        )}

                        {/* تصاویر پیام اصلی */}
                        {editingId !== parentMessage.id && (parentMessage as any).attachments && (parentMessage as any).attachments.filter(isImageUrl).length > 0 && (
                            <div className="mt-2 grid grid-cols-2 gap-1.5">
                                {(parentMessage as any).attachments.filter(isImageUrl).map((url: string, i: number) => (
                                    <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                                        <img src={url} alt="" className="rounded-lg w-full max-h-32 object-cover" />
                                    </a>
                                ))}
                            </div>
                        )}
                        {/* فایل‌های پیام اصلی (غیر تصویری) */}
                        {editingId !== parentMessage.id && (parentMessage as any).attachments && (parentMessage as any).attachments.filter((u: string) => !isImageUrl(u)).length > 0 && (
                            <div className="mt-2 space-y-1">
                                {(parentMessage as any).attachments.filter((u: string) => !isImageUrl(u)).map((url: string, i: number) => (
                                    <a
                                        key={i}
                                        href={url}
                                        download
                                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 transition-colors"
                                    >
                                        <Download className="w-3.5 h-3.5 flex-shrink-0" />
                                        <span className="truncate max-w-[180px]">{url.split('/').pop() || 'فایل'}</span>
                                    </a>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* لیست پاسخ‌ها */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 thread-messages-container">
                {replies.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center gap-2">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center">
                            <Reply className="w-5 h-5 text-indigo-400" />
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">هنوز پاسخی ارسال نشده</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500">اولین پاسخ را شما ارسال کنید!</p>
                    </div>
                ) : (
                    replies.map((reply) => {
                        const replySender = reply.sender || {
                            id: reply.sender_id || '',
                            username: 'کاربر',
                            email: '',
                            full_name: 'کاربر',
                            role: 'agent'
                        };
                        const replyRoleInfo = getRoleInfo(replySender.role);
                        const isOwn = reply.sender_id === currentUser.id;
                        const isEditingThis = editingId === reply.id;
                        const replyCanManage = canManage(reply);

                        return (
                            <div key={reply.id} className={`flex gap-2.5 group ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                                <div className="flex-shrink-0">
                                    <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold bg-gradient-to-r ${replyRoleInfo.avatarGradient} ring-1 ring-white dark:ring-gray-700 shadow-sm`}>
                                        {(replySender.full_name || replySender.username || 'U').charAt(0).toUpperCase()}
                                    </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className={`flex items-center gap-1.5 flex-wrap ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                                        <span className="text-xs font-semibold text-gray-900 dark:text-white">
                                            {replySender.full_name || replySender.username || 'کاربر'}
                                        </span>
                                        <span className="text-[9px] text-gray-400">
                                            {new Date(reply.created_at).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                        {replyCanManage && !isEditingThis && (
                                            <div className="relative">
                                                <button
                                                    onClick={() => setOpenMenuId(p => p === reply.id ? null : reply.id)}
                                                    className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-md hover:bg-gray-200/60 dark:hover:bg-gray-700/60 transition-colors md:opacity-0 md:group-hover:opacity-100"
                                                    title="بیشتر"
                                                >
                                                    <MoreHorizontal className="w-3 h-3" />
                                                </button>
                                                {openMenuId === reply.id && (
                                                    <div className={`absolute top-6 ${isOwn ? 'left-0' : 'right-0'} bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 py-1 z-50 min-w-[130px]`}>
                                                        {onEditMessage && (
                                                            <button
                                                                onClick={() => startEditing(reply)}
                                                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                                                            >
                                                                <Pencil className="w-3 h-3" />
                                                                ویرایش
                                                            </button>
                                                        )}
                                                        {onDeleteMessage && (
                                                            <button
                                                                onClick={() => handleDelete(reply)}
                                                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                                                            >
                                                                <Trash2 className="w-3 h-3" />
                                                                حذف
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {isEditingThis ? (
                                        <div className="mt-0.5 flex flex-col gap-1.5 max-w-[260px]">
                                            <textarea
                                                ref={editTextareaRef}
                                                value={editValue}
                                                onChange={(e) => setEditValue(e.target.value)}
                                                onKeyDown={(e) => handleEditKeyDown(e, reply)}
                                                rows={Math.min(Math.max(editValue.split('\n').length, 1), 5)}
                                                className="w-full resize-none rounded-lg px-2 py-1.5 text-sm leading-relaxed outline-none bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-400/40"
                                            />
                                            <div className={`flex items-center gap-1.5 ${isOwn ? 'justify-start' : 'justify-end'}`}>
                                                <button
                                                    onClick={cancelEditing}
                                                    className="p-1 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-500 dark:text-gray-300 transition-colors"
                                                    title="انصراف (Esc)"
                                                >
                                                    <X className="w-3 h-3" />
                                                </button>
                                                <button
                                                    onClick={() => saveEdit(reply)}
                                                    disabled={!editValue.trim()}
                                                    className="p-1 rounded-md bg-indigo-500 hover:bg-indigo-600 text-white transition-colors disabled:opacity-40"
                                                    title="ذخیره (Enter)"
                                                >
                                                    <Check className="w-3 h-3" />
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className={`rounded-xl px-3 py-2 text-base mt-0.5 break-words leading-relaxed ${
                                            isOwn
                                                ? 'bg-indigo-500 text-white'
                                                : 'bg-gray-100 dark:bg-gray-700/60 text-gray-900 dark:text-white'
                                        }`}>
                                            {reply.content && (
                                                <p className="whitespace-pre-wrap">
                                                    {renderMessageContent(reply.content)}
                                                </p>
                                            )}
                                            {(reply as any).is_edited && (
                                                <span className={`text-[9px] italic ${isOwn ? 'text-indigo-100/80' : 'text-gray-400'}`}>
                                                    (ویرایش شده)
                                                </span>
                                            )}
                                            {/* تصاویر پاسخ */}
                                            {(reply as any).attachments && (reply as any).attachments.filter(isImageUrl).length > 0 && (
                                                <div className="mt-1.5 grid grid-cols-2 gap-1">
                                                    {(reply as any).attachments.filter(isImageUrl).map((url: string, i: number) => (
                                                        <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                                                            <img src={url} alt="" className="rounded-lg w-full max-h-32 object-cover" />
                                                        </a>
                                                    ))}
                                                </div>
                                            )}
                                            {/* فایل‌های پاسخ (غیر تصویری) */}
                                            {(reply as any).attachments && (reply as any).attachments.filter((u: string) => !isImageUrl(u)).length > 0 && (
                                                <div className="mt-1.5 space-y-1">
                                                    {(reply as any).attachments.filter((u: string) => !isImageUrl(u)).map((url: string, i: number) => (
                                                        <a
                                                            key={i}
                                                            href={url}
                                                            download
                                                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                                                                isOwn
                                                                    ? 'bg-indigo-600/50 hover:bg-indigo-600/70 text-white'
                                                                    : 'bg-gray-200 dark:bg-gray-600 hover:bg-gray-300 dark:hover:bg-gray-500 text-gray-700 dark:text-gray-200'
                                                            }`}
                                                        >
                                                            <Download className="w-3 h-3 flex-shrink-0" />
                                                            <span className="truncate max-w-[140px]">{url.split('/').pop() || 'فایل'}</span>
                                                        </a>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* ورودی پاسخ */}
            <div className="border-t border-gray-200/60 dark:border-gray-700/60 p-3 bg-white/80 dark:bg-gray-900/80 flex-shrink-0 space-y-2">
                {/* اعلان خطای آپلود */}
                {uploadError && (
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-[11px] text-red-600 dark:text-red-400">
                        <span>{uploadError}</span>
                        <button onClick={() => setUploadError(null)} className="flex-shrink-0 hover:text-red-800 dark:hover:text-red-300">
                            <X className="w-3 h-3" />
                        </button>
                    </div>
                )}

                {/* پیش‌نمایش پیوست‌ها */}
                {(attachments.length > 0 || isUploading) && (
                    <div className="flex flex-wrap gap-1.5">
                        {attachments.map((att, i) => (
                            <div key={i} className="relative group">
                                {att.type === 'image' && att.preview ? (
                                    <div className="w-14 h-14 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-600">
                                        <img src={att.preview} alt={att.name} className="w-full h-full object-cover" />
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-[11px] text-gray-600 dark:text-gray-300 max-w-[120px]">
                                        <Paperclip className="w-3 h-3 flex-shrink-0" />
                                        <span className="truncate">{att.name}</span>
                                    </div>
                                )}
                                <button
                                    onClick={() => removeAttachment(i)}
                                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                                >
                                    <X className="w-2.5 h-2.5" />
                                </button>
                            </div>
                        ))}
                        {isUploading && (
                            <div className="w-14 h-14 rounded-lg border-2 border-dashed border-indigo-300 dark:border-indigo-700 flex items-center justify-center">
                                <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                            </div>
                        )}
                    </div>
                )}

                <div className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 transition-colors border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-400/20`}>
                    <Reply className="w-4 h-4 text-gray-400 flex-shrink-0" />
                    <input
                        type="text"
                        value={replyContent}
                        onChange={(e) => setReplyContent(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={`پاسخ به ${sender.full_name || sender.username || 'کاربر'}...`}
                        className="flex-1 bg-transparent border-0 focus:ring-0 text-sm text-gray-900 dark:text-white placeholder-gray-400 outline-none py-1.5"
                    />
                    {/* پیوست فایل */}
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors flex-shrink-0"
                        title="پیوست فایل"
                    >
                        <Paperclip className="w-4 h-4" />
                    </button>
                    {/* پیوست تصویر */}
                    <button
                        onClick={() => imageInputRef.current?.click()}
                        className="p-1 text-gray-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors flex-shrink-0"
                        title="ارسال تصویر"
                    >
                        <ImageIcon className="w-4 h-4" />
                    </button>
                    {/* ایموجی */}
                    <div className="relative" ref={emojiRef}>
                        <button
                            onClick={() => setShowEmoji(p => !p)}
                            className={`p-1 transition-colors ${showEmoji ? 'text-yellow-500' : 'text-gray-400 hover:text-yellow-500'}`}
                        >
                            <Smile className="w-4 h-4" />
                        </button>
                        {showEmoji && (
                            <div className="absolute bottom-9 left-0 flex gap-1 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 px-2 py-1.5 z-50">
                                {QUICK_EMOJIS.map(e => (
                                    <button key={e} onClick={() => insertEmoji(e)} className="text-lg hover:scale-125 transition-transform">
                                        {e}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    <button
                        onClick={handleSendReply}
                        disabled={!replyContent.trim() && attachments.length === 0}
                        className={`p-1.5 rounded-lg transition-colors flex-shrink-0 ${
                            replyContent.trim() || attachments.length > 0
                                ? 'bg-indigo-500 hover:bg-indigo-600 text-white'
                                : 'bg-gray-200 dark:bg-gray-700 text-gray-400 cursor-not-allowed'
                        }`}
                    >
                        <Send className="w-3.5 h-3.5" />
                    </button>
                </div>

                {/* input های مخفی فایل */}
                <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFileChange(e, false)}
                />
                <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFileChange(e, true)}
                />
            </div>
        </div>
    );
};

export default ThreadPanel;