// src/components/chat/Message.tsx

import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, getRoleInfo, User } from '@/types/chat';
import { Reply, ThumbsUp, Heart, Smile, MessageSquare, Pin, MoreHorizontal, Download, Pencil, Trash2, Check, X as XIcon } from 'lucide-react';

interface MessageProps {
    message: ChatMessage;
    isOwn: boolean;
    /** اگه این پیام داخل یک گفتگوی خصوصی (پیوی) باشه، true. فقط تو پیوی پیام‌های ما راست و پیام‌های مخاطب چپ می‌شن؛ تو کانال‌ها همه‌ی پیام‌ها (چه خودمون چه بقیه) راست‌چین می‌مونن. */
    isDirect?: boolean;
    onReply: () => void;
    onReaction: (emoji: string) => void;
    onRemoveReaction?: (emoji: string) => void;
    isLast?: boolean;
    onThreadClick?: () => void;
    currentUser?: User;
    replyCount?: number;
    threadReplies?: ChatMessage[];
    isThreadOpen?: boolean;
    onToggleThread?: () => void;
    onSendReply?: (content: string, parentId: string) => void;
    showReplyInput?: boolean;
    isInThreadPanel?: boolean;
    onPinMessage?: (messageId: string) => void;
    /** اگه کاربر فعلی اجازه ادیت/حذف این پیام رو داره (فرستنده خودش یا ادمین کانال) */
    canManage?: boolean;
    onEditMessage?: (messageId: string, newContent: string) => void;
    onDeleteMessage?: (messageId: string) => void;
    /** اگه پیام بلافاصله بعد از پیام قبلیِ همون فرستنده باشه (در یک بازه زمانی کوتاه)، آواتار/هدر تکراری نشون داده نمی‌شه */
    isGrouped?: boolean;
}

// ✅ لیست ایموجی‌ها
const QUICK_EMOJIS = [
    // ===== احساسات مثبت =====
    '😊', '😄', '😍', '🥰', '😘', '🤩', '🥳', '😎', '🤗', '🫶',
    '💖', '💗', '💕', '💜', '💙', '💚', '💛', '🧡', '❤️', '❤️‍🔥',
    '😇', '🥹', '😌', '😚', '😙', '😗', '😏', '😋', '😛', '🫠',
    
    // ===== خنده و شوخی =====
    '😂', '🤣', '😅', '😆', '🤭', '😜', '🤪', '😝', '🫢', '🙃',
    '😹', '😺', '😸', '😻', '😽', '🙀', '😿', '😾', '😈', '👿',
    
    // ===== تعجب و شوک =====
    '😮', '😲', '😱', '🤯', '🫣', '😳', '🤨', '🧐', '🤔', '😶',
    '🫥', '😐', '😑', '😬', '🫡', '😤', '😠', '😡', '🤬', '👹',
    
    // ===== ناراحتی و همدردی =====
    '😢', '😭', '😔', '😟', '😞', '😣', '😖', '😩', '🥺', '😿',
    '💔', '😰', '😨', '😥', '😓', '🥲', '😕', '😪', '😫', '😵',
    
    // ===== تایید و موافقت (✅) =====
    '✅', '✔️', '☑️', '🆗', '👌', '🤙', '🫡', '💯', '🔟', '🏅',
    '👍', '🙌', '👏', '🤝', '💪', '✨', '⭐', '🌟', '💫', '🎯',
    
    // ===== مخالفت و رد (❌) =====
    '❌', '⛔', '🚫', '🛑', '👎', '🤷', '🤦', '🙅', '🙆', '💀',
    '😒', '🙄', '😑', '😤', '😠', '😡', '🤬', '👿', '💢', '🗯️',
    
    // ===== واکنش‌های اجتماعی =====
    '🙏', '💐', '🌹', '🌺', '🌸', '🌷', '🌻', '🌼', '💝', '🎁',
    '🎈', '🎉', '🎊', '🥳', '🍾', '🥂', '🍻', '🎂', '🍰', '🧁',
    
    // ===== پشتیبانی و تشویق =====
    '💪', '🏋️', '🧘', '💆', '💇', '🙆', '🙋', '💁', '🙇', '🤷',
    '🧏', '🤦', '🤷‍♂️', '🤷‍♀️', '🙅‍♂️', '🙅‍♀️', '🙆‍♂️', '🙆‍♀️', '💁‍♂️', '💁‍♀️',
    
    // ===== سوال و تردید =====
    '🤔', '🧐', '🤨', '😕', '😟', '😯', '😮', '😲', '🫤', '🤥',
    '🤫', '🤭', '🫢', '🫣', '🤗', '🤩', '🧐', '🤓', '😎', '🥸',
];
const isImageUrl = (url: string) => /\.(jpg|jpeg|png|gif|webp|svg)(\?.*)?$/i.test(url);

// ✅ رندر سبک متن پیام با پشتیبانی از:
//   - **متن** → بولد
//   - # متن در ابتدای یک خط → همان خط با فونت بزرگ‌تر (مثل تیتر) نمایش داده می‌شه
// این یک پارسر markdown کامل نیست؛ فقط همین دو حالت ساده رو که خود کاربر خواست پشتیبانی می‌کنه.
// چون خروجی همیشه React node هست (نه dangerouslySetInnerHTML)، خطر XSS وجود نداره.
const renderBoldSegments = (text: string, keyPrefix: string): React.ReactNode[] => {
    // ابتدا **متن** (دوستاره) رو جدا می‌کنیم تا با تک‌ستاره تداخل نداشته باشه
    const doubleStar = text.split(/\*\*(.+?)\*\*/g);
    const nodes: React.ReactNode[] = [];
    doubleStar.forEach((chunk, di) => {
        if (di % 2 === 1) {
            nodes.push(<strong key={`${keyPrefix}-d-${di}`} className="font-bold">{chunk}</strong>);
        } else {
            // حالا *متن* (تک‌ستاره) رو توی هر بخش متنی پردازش می‌کنیم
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
        // بررسی می‌کنه که خط با "# " شروع بشه
        const headingMatch = line.match(/^#\s+(.*)$/);
        
        // اگه خط تیتر بود، با سایز خیلی بزرگ (5 برابر) نمایش بده
        const lineNode = headingMatch ? (
            <span className="text-5xl font-extrabold leading-snug block my-3">
                {renderBoldSegments(headingMatch[1], `h-${lineIdx}`)}
            </span>
        ) : (
            // اگه خط معمولی بود، با سایز عادی نمایش بده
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

const Message: React.FC<MessageProps> = ({
    message,
    isOwn,
    isDirect = false,
    onReply,
    onReaction,
    onRemoveReaction,
    isLast,
    onThreadClick,
    currentUser,
    replyCount,
    isInThreadPanel = false,
    onPinMessage,
    canManage = false,
    onEditMessage,
    onDeleteMessage,
    isGrouped = false,
}) => {
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editValue, setEditValue] = useState(message.content || '');
    const editTextareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (isEditing) {
            setEditValue(message.content || '');
            // فوکوس روی فیلد ادیت و قرار دادن کرسر در انتهای متن
            requestAnimationFrame(() => {
                const el = editTextareaRef.current;
                if (el) {
                    el.focus();
                    el.setSelectionRange(el.value.length, el.value.length);
                }
            });
        }
    }, [isEditing]); // eslint-disable-line react-hooks/exhaustive-deps

    const startEditing = () => {
        setEditValue(message.content || '');
        setIsEditing(true);
        setShowMenu(false);
    };

    const cancelEditing = () => {
        setIsEditing(false);
        setEditValue(message.content || '');
    };

    const saveEdit = () => {
        const trimmed = editValue.trim();
        if (!trimmed || trimmed === message.content) {
            setIsEditing(false);
            return;
        }
        onEditMessage?.(message.id, trimmed);
        setIsEditing(false);
    };

    const handleEditKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            saveEdit();
        } else if (e.key === 'Escape') {
            cancelEditing();
        }
    };

    const handleDelete = () => {
        setShowMenu(false);
        if (window.confirm('آیا از حذف این پیام مطمئن هستید؟')) {
            onDeleteMessage?.(message.id);
        }
    };

    if (message.is_deleted) {
        return (
            <div className="flex justify-center my-2">
                <span className="text-gray-400 text-sm italic">این پیام حذف شده است</span>
            </div>
        );
    }

    let sender: User;
    if (isOwn && currentUser) {
        sender = currentUser;
    } else if (message.sender) {
        sender = message.sender;
    } else {
        sender = {
            id: message.sender_id || '',
            username: 'کاربر',
            email: '',
            full_name: 'کاربر',
            role: 'agent',
            avatar_url: undefined,
        };
    }

    const displayName = sender.full_name || sender.username || sender.email?.split('@')[0] || 'کاربر';
    const role = sender.role || 'agent';
    const roleInfo = getRoleInfo(role);
    const time = new Date(message.created_at).toLocaleTimeString('fa-IR', {
        hour: '2-digit',
        minute: '2-digit'
    });

    const totalReplies = replyCount || message.reply_count || 0;

    // ✅ گروه‌بندی واکنش‌ها با شمارش
    const groupedReactions = message.reactions?.reduce((acc, r) => {
        if (!acc[r.emoji]) {
            acc[r.emoji] = { count: 0, users: [] };
        }
        acc[r.emoji].count += 1;
        acc[r.emoji].users.push(r.user_id);
        return acc;
    }, {} as Record<string, { count: number; users: string[] }>) || {};

    // ✅ بررسی واکنش کاربر فعلی
    const hasReacted = (emoji: string) => {
        return message.reactions?.some(r => r.user_id === currentUser?.id && r.emoji === emoji) || false;
    };

    // ✅ هندل کلیک (اضافه/حذف)
    const handleReactionToggle = (emoji: string) => {
        if (hasReacted(emoji)) {
            onRemoveReaction?.(emoji);
        } else {
            onReaction(emoji);
        }
        setShowEmojiPicker(false);
    };

    const attachments: string[] = (message as any).attachments || [];
    const imageAttachments = attachments.filter(isImageUrl);
    const fileAttachments = attachments.filter(url => !isImageUrl(url));

    // فقط تو پیوی، پیام مخاطب مقابل سمت چپ نشون داده می‌شه؛ تو کانال‌ها (و پیام‌های خودمون تو پیوی) همیشه راست
    const alignLeft = isDirect && !isOwn;

    return (
        <div
            className={`flex gap-3 items-start group w-full ${isGrouped ? 'mt-0.5' : 'mt-2.5'} ${alignLeft ? 'justify-end' : 'justify-start'}`}
            onMouseLeave={() => { setShowEmojiPicker(false); setShowMenu(false); }}
        >
            {/* آواتار: تو پیوی برای پیام‌های خودمون نشون داده نمی‌شه (نیازی نیست) */}
            {!(isDirect && isOwn) && (
            <div className={`flex-shrink-0 mt-0.5 w-9 flex items-start justify-center ${alignLeft ? 'order-2' : 'order-1'}`}>
                {isGrouped ? (
                    <span className="text-[9px] text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity pt-2 select-none">
                        {time}
                    </span>
                ) : sender.avatar_url ? (
                    <img 
                        src={sender.avatar_url} 
                        alt={displayName}
                        className="w-11 h-11 rounded-full object-cover ring-2 ring-white dark:ring-gray-800 shadow-md"
                    />
                ) : (
                    <div className={`w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm bg-gradient-to-r ${roleInfo.avatarGradient} ring-2 ring-white dark:ring-gray-800 shadow-md`}>
                        {displayName.charAt(0).toUpperCase()}
                    </div>
                )}
            </div>
            )}

            {/* محتوای پیام */}
            <div className={`flex flex-col max-w-[75%] ${alignLeft ? 'order-1 items-end' : 'order-2 items-start'}`}>

                {/* هدر (در پیام‌های گروه‌شده تکرار نمی‌شه) */}
                {!isGrouped && (
                    <div className={`flex items-center gap-2 mb-1 ${alignLeft ? 'flex-row-reverse' : ''}`}>
                        <span className="text-base font-semibold text-gray-800 dark:text-gray-200">
                            {isOwn ? 'شما' : displayName}
                        </span>
                        {!isOwn && (
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${roleInfo.bgColor} ${roleInfo.textColor} ${roleInfo.borderColor} border`}>
                                {roleInfo.label}
                            </span>
                        )}
                        <span className="text-[10px] text-gray-400">{time}</span>
                    </div>
                )}

                {/* باکس پیام */}
                <div className={`relative rounded-2xl px-4 py-2.5 ${
                    isOwn
                        ? 'bg-indigo-500 text-white'
                        : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white'
                } ${alignLeft ? 'rounded-br-none' : 'rounded-bl-none'} shadow-sm border border-gray-200 dark:border-gray-700 ${isEditing ? 'min-w-[240px]' : ''}`}>

                    {isEditing ? (
                        <div className="flex flex-col gap-2">
                            <textarea
                                ref={editTextareaRef}
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onKeyDown={handleEditKeyDown}
                                rows={Math.min(Math.max(editValue.split('\n').length, 1), 6)}
                                className={`w-full resize-none rounded-lg px-2 py-1.5 text-sm leading-relaxed outline-none ${
                                    isOwn
                                        ? 'bg-indigo-600/40 text-white placeholder-indigo-200 focus:ring-2 focus:ring-white/30'
                                        : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-400/40'
                                }`}
                            />
                            <div className="flex items-center justify-end gap-1.5">
                                <button
                                    onClick={cancelEditing}
                                    className={`p-1.5 rounded-lg transition-colors ${
                                        isOwn ? 'hover:bg-white/15 text-white/90' : 'hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-500 dark:text-gray-300'
                                    }`}
                                    title="انصراف (Esc)"
                                >
                                    <XIcon className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    onClick={saveEdit}
                                    disabled={!editValue.trim()}
                                    className={`p-1.5 rounded-lg transition-colors disabled:opacity-40 ${
                                        isOwn ? 'bg-white/20 hover:bg-white/30 text-white' : 'bg-indigo-500 hover:bg-indigo-600 text-white'
                                    }`}
                                    title="ذخیره (Enter)"
                                >
                                    <Check className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            {message.content && (
                                <p className="break-words text-base leading-relaxed whitespace-pre-wrap">
                                    {renderMessageContent(message.content)}
                                </p>
                            )}

                            {(message as any).is_edited && (
                                <span className={`text-[10px] italic ${isOwn ? 'text-indigo-100/80' : 'text-gray-400'}`}>
                                    (ویرایش شده)
                                </span>
                            )}
                        </>
                    )}

                    {!isEditing && imageAttachments.length > 0 && (
                        <div className={`mt-2 grid gap-1.5 ${imageAttachments.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                            {imageAttachments.map((url, i) => (
                                <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                                    <img
                                        src={url}
                                        alt="تصویر"
                                        className="rounded-xl max-h-60 w-full object-cover cursor-pointer hover:opacity-90 transition-opacity"
                                    />
                                </a>
                            ))}
                        </div>
                    )}

                    {!isEditing && fileAttachments.length > 0 && (
                        <div className="mt-2 space-y-1">
                            {fileAttachments.map((url, i) => {
                                const fileName = url.split('/').pop() || 'فایل';
                                return (
                                    <a
                                        key={i}
                                        href={url}
                                        download
                                        className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                                            isOwn
                                                ? 'bg-indigo-600/50 hover:bg-indigo-600/70 text-white'
                                                : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300'
                                        }`}
                                    >
                                        <Download className="w-3.5 h-3.5 flex-shrink-0" />
                                        <span className="truncate max-w-[160px]">{fileName}</span>
                                    </a>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* ✅ نمایش واکنش‌ها با شمارش */}
                {Object.keys(groupedReactions).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                        {Object.entries(groupedReactions).map(([emoji, data]) => (
                            <button
                                key={emoji}
                                onClick={() => handleReactionToggle(emoji)}
                                aria-pressed={hasReacted(emoji)}
                                aria-label={`واکنش ${emoji}، ${data.count} نفر`}
                                className={`text-sm px-2 py-0.5 rounded-full shadow-sm transition-all duration-150 flex items-center gap-1 active:scale-90 ${
                                    hasReacted(emoji)
                                        ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 border border-indigo-300 dark:border-indigo-700'
                                        : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300'
                                }`}
                            >
                                <span>{emoji}</span>
                                <span key={data.count} className="text-[10px] font-medium tabular-nums">{data.count}</span>
                            </button>
                        ))}
                    </div>
                )}

                {/* دکمه‌های اکشن */}
                {!isEditing && (
                <div className="flex items-center gap-0.5 mt-1 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-150">
                    <button
                        onClick={onReply}
                        className="p-1.5 text-gray-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
                        title="پاسخ در ترد"
                    >
                        <Reply className="w-3.5 h-3.5" />
                    </button>
                    
                    {/* ✅ ایموجی‌های سریع */}
                    {QUICK_EMOJIS.slice(0, 4).map(emoji => (
                        <button
                            key={emoji}
                            onClick={() => handleReactionToggle(emoji)}
                            className={`p-1.5 transition-colors rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 ${
                                hasReacted(emoji)
                                    ? 'text-indigo-500'
                                    : 'text-gray-400 hover:text-indigo-500'
                            }`}
                            title={emoji}
                        >
                            <span className="text-base">{emoji}</span>
                        </button>
                    ))}
                    
                    {/* ✅ دکمه ایموجی‌های بیشتر */}
                    <div className="relative">
                        <button
                            onClick={() => setShowEmojiPicker(p => !p)}
                            className="p-1.5 text-gray-400 hover:text-yellow-500 transition-colors rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
                            title="ایموجی بیشتر"
                        >
                            <Smile className="w-3.5 h-3.5" />
                        </button>
                        {showEmojiPicker && (
                            <div className="absolute bottom-8 left-0 bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 p-2 z-50 w-[280px] max-h-[200px] overflow-y-auto">
                                <div className="grid grid-cols-7 gap-0.5">
                                    {QUICK_EMOJIS.map(e => (
                                        <button
                                            key={e}
                                            onClick={() => handleReactionToggle(e)}
                                            className={`w-8 h-8 flex items-center justify-center text-base rounded transition-colors hover:scale-110 ${
                                                hasReacted(e)
                                                    ? 'bg-indigo-100 dark:bg-indigo-900/40 ring-1 ring-indigo-400'
                                                    : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                                            }`}
                                        >
                                            {e}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {(onPinMessage || canManage) && !isEditing && (
                        <div className="relative">
                            <button
                                onClick={() => setShowMenu(p => !p)}
                                className="p-1.5 text-gray-400 hover:text-gray-600 transition-colors rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
                                title="بیشتر"
                            >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                            {showMenu && (
                                <div className="absolute bottom-8 left-0 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 py-1 z-50 min-w-[140px]">
                                    {onPinMessage && (
                                        <button
                                            onClick={() => { onPinMessage(message.id); setShowMenu(false); }}
                                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                                        >
                                            <Pin className="w-3.5 h-3.5" />
                                            {(message as any).is_pinned ? 'برداشتن پین' : 'پین کردن'}
                                        </button>
                                    )}
                                    {canManage && onEditMessage && (
                                        <button
                                            onClick={startEditing}
                                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                                        >
                                            <Pencil className="w-3.5 h-3.5" />
                                            ویرایش پیام
                                        </button>
                                    )}
                                    {canManage && onDeleteMessage && (
                                        <button
                                            onClick={handleDelete}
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
                )}

                {/* دکمه ترد */}
                {totalReplies > 0 && !isInThreadPanel && (
                    <button
                        onClick={onThreadClick}
                        className="mt-1.5 text-xs text-indigo-500 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300 transition-colors flex items-center gap-1.5 group/thread"
                    >
                        <MessageSquare className="w-3 h-3" />
                        <span key={totalReplies} className="tabular-nums">{totalReplies} پاسخ در ترد</span>
                        <span className="opacity-0 group-hover/thread:opacity-100 transition-opacity text-[10px]">←</span>
                    </button>
                )}
            </div>
        </div>
    );
};

export default Message;