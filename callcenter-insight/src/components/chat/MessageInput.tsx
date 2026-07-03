// src/components/chat/MessageInput.tsx
// ✅ اضافه‌شده: سیستم تگ @mention با پشتیبانی از @all و @نام‌کاربر

import React, { useState, useRef, useEffect } from 'react';
import { Send, Paperclip, X, Smile, Image as ImageIcon, AtSign } from 'lucide-react';
import api from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import { useAuth } from '@/hooks/useAuth';

interface ChannelMember {
    id: string;
    user_id: string;
    full_name: string;
    username?: string;
    avatar_url?: string;
}

interface MessageInputProps {
    onSend: (content: string, attachments?: string[]) => void;
    placeholder?: string;
    channelId?: string;
    // ✅ اعضای کانال برای mention picker
    channelMembers?: ChannelMember[];
}

// ─── لیست ایموجی‌ها ───
const EMOJI_GROUPS = [
    {
        label: 'احساسات',
        emojis: ['😀','😂','😍','🥰','😎','🤔','😢','😡','🤣','😊','🙂','😅','😆','🤩','😴','😷','🤗','🤭','🥳','😇']
    },
    {
        label: 'دست',
        emojis: ['👍','👎','👏','🙌','🤝','✌️','🤞','👌','🤙','💪','🖐️','👋','🫶','❤️','🔥','⭐','✅','❌','💯','🎉']
    },
    {
        label: 'اشیاء',
        emojis: ['📱','💻','📷','🎵','🎮','📚','💡','🔔','📌','📎','✏️','🗑️','🔑','💼','📦','🏆','🎯','💬','📢','🌟']
    },
];

const MessageInput: React.FC<MessageInputProps> = ({
    onSend,
    placeholder = 'پیام خود را بنویسید...',
    channelId,
    channelMembers = [],
}) => {
    const [content, setContent] = useState('');
    const [isFocused, setIsFocused] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [activeEmojiGroup, setActiveEmojiGroup] = useState(0);
    const [attachments, setAttachments] = useState<Array<{ url: string; name: string; type: string; preview?: string }>>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [isDragOver, setIsDragOver] = useState(false);

    // ──────────────────────────────
    // ✅ state های mention picker
    // ──────────────────────────────
    const [mentionQuery, setMentionQuery] = useState('');
    const [showMentionPicker, setShowMentionPicker] = useState(false);
    const [mentionStartIndex, setMentionStartIndex] = useState(-1);
    const [mentionSelectedIndex, setMentionSelectedIndex] = useState(0);

    // لیست فیلترشده برای mention
    const mentionSuggestions = React.useMemo(() => {
        const query = mentionQuery.toLowerCase();
        const allOption = { id: 'all', user_id: 'all', full_name: 'همه', username: 'all' };
        const members = channelMembers.filter(m =>
            m.full_name?.toLowerCase().includes(query) ||
            m.username?.toLowerCase().includes(query)
        );
        if ('all'.includes(query) || 'همه'.includes(query)) {
            return [allOption, ...members];
        }
        return members;
    }, [mentionQuery, channelMembers]);

    const MAX_FILE_SIZE = 50 * 1024 * 1024;

    const { socket } = useSocket();
    const { user } = useAuth();
    const isTypingRef = useRef(false);
    const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const emitTyping = (isTyping: boolean) => {
        if (!socket || !channelId || !user) return;
        socket.emit('chat_typing', {
            channelId,
            userId: user.id,
            username: user.full_name || user.email || 'کاربر',
            isTyping,
        });
    };

    // ──────────────────────────────────────────────────
    // ✅ تشخیص تایپ @ و کنترل mention picker
    // ──────────────────────────────────────────────────
    const handleContentChange = (value: string) => {
        setContent(value);

        // typing indicator
        if (socket && channelId) {
            if (!isTypingRef.current) {
                isTypingRef.current = true;
                emitTyping(true);
            }
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = setTimeout(() => {
                isTypingRef.current = false;
                emitTyping(false);
            }, 2000);
        }

        // ─ تشخیص @ ─
        const textarea = textareaRef.current;
        if (!textarea) return;

        const cursorPos = textarea.selectionStart ?? value.length;
        const textBeforeCursor = value.slice(0, cursorPos);

        // پیدا کردن آخرین @ که فضا قبلش نیست
        const atMatch = textBeforeCursor.match(/@(\S*)$/);
        if (atMatch) {
            setMentionQuery(atMatch[1]);
            setMentionStartIndex(cursorPos - atMatch[0].length);
            setShowMentionPicker(true);
            setMentionSelectedIndex(0);
        } else {
            setShowMentionPicker(false);
            setMentionQuery('');
            setMentionStartIndex(-1);
        }
    };

    // ──────────────────────────────────────────────────
    // ✅ انتخاب یک mention از لیست
    // ──────────────────────────────────────────────────
    const selectMention = (member: { id: string; full_name: string; username?: string }) => {
        if (mentionStartIndex < 0) return;
        const mentionText = member.id === 'all' ? '@all' : `@${member.full_name}`;
        const before = content.slice(0, mentionStartIndex);
        const after = content.slice(textareaRef.current?.selectionStart ?? content.length);
        const newContent = `${before}${mentionText} ${after}`;
        setContent(newContent);
        setShowMentionPicker(false);
        setMentionQuery('');
        setMentionStartIndex(-1);

        // focus و cursor بعد از mention
        setTimeout(() => {
            const textarea = textareaRef.current;
            if (textarea) {
                const pos = before.length + mentionText.length + 1;
                textarea.focus();
                textarea.setSelectionRange(pos, pos);
            }
        }, 0);
    };

    useEffect(() => {
        return () => {
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            if (isTypingRef.current) {
                isTypingRef.current = false;
                emitTyping(false);
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [channelId]);

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const imageInputRef = useRef<HTMLInputElement>(null);
    const emojiPickerRef = useRef<HTMLDivElement>(null);
    const mentionPickerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px';
        }
    }, [content]);

    // بستن emoji picker با کلیک بیرون
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target as Node)) {
                setShowEmojiPicker(false);
            }
            if (mentionPickerRef.current && !mentionPickerRef.current.contains(e.target as Node)) {
                setShowMentionPicker(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSubmit = (e?: React.FormEvent) => {
        e?.preventDefault();
        const hasContent = content.trim() || attachments.length > 0;
        if (!hasContent) return;

        const attachmentUrls = attachments.map(a => a.url);
        onSend(content.trim(), attachmentUrls.length > 0 ? attachmentUrls : undefined);
        setContent('');
        setAttachments([]);
        setShowMentionPicker(false);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        if (isTypingRef.current) {
            isTypingRef.current = false;
            emitTyping(false);
        }
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
        }
    };

    // ──────────────────────────────────────────────────
    // ✅ کنترل کیبورد داخل mention picker
    // ──────────────────────────────────────────────────
    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (showMentionPicker && mentionSuggestions.length > 0) {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setMentionSelectedIndex(i => Math.min(i + 1, mentionSuggestions.length - 1));
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                setMentionSelectedIndex(i => Math.max(i - 1, 0));
                return;
            }
            if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault();
                selectMention(mentionSuggestions[mentionSelectedIndex]);
                return;
            }
            if (e.key === 'Escape') {
                setShowMentionPicker(false);
                return;
            }
        }

        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
    };

    const insertEmoji = (emoji: string) => {
        const textarea = textareaRef.current;
        if (!textarea) {
            setContent(prev => prev + emoji);
            return;
        }
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const newContent = content.slice(0, start) + emoji + content.slice(end);
        setContent(newContent);
        setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(start + emoji.length, start + emoji.length);
        }, 0);
    };

    // ✅ کلیک روی دکمه @ — باعث باز شدن mention picker می‌شه
    const handleAtButtonClick = () => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        const start = textarea.selectionStart;
        const newContent = content.slice(0, start) + '@' + content.slice(start);
        setContent(newContent);
        setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(start + 1, start + 1);
            // trigger mention detection
            const syntheticValue = newContent;
            const textBeforeCursor = syntheticValue.slice(0, start + 1);
            const atMatch = textBeforeCursor.match(/@(\S*)$/);
            if (atMatch) {
                setMentionQuery('');
                setMentionStartIndex(start);
                setShowMentionPicker(true);
                setMentionSelectedIndex(0);
            }
        }, 0);
    };

    const uploadFile = async (file: File): Promise<string | null> => {
        const formData = new FormData();
        formData.append('file', file);
        if (channelId) formData.append('channel_id', channelId);
        try {
            const res = await api.post('/chat/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            return res.data.url;
        } catch (e: any) {
            console.error('Upload failed:', e);
            const serverMessage = e?.response?.data?.error;
            if (serverMessage) setUploadError(serverMessage);
            return null;
        }
    };

    const formatFileSize = (att: { url: string; name: string; type: string }) => {
        return att.type === 'image' ? '🖼' : '📄';
    };

    const removeAttachment = (index: number) => {
        setAttachments(prev => prev.filter((_, i) => i !== index));
    };

    const uploadFiles = async (files: File[], isImage: boolean) => {
        setIsUploading(true);
        setUploadError(null);
        const results: Array<{ url: string; name: string; type: string; preview?: string }> = [];
        for (const file of files) {
            if (file.size > MAX_FILE_SIZE) {
                setUploadError(`فایل "${file.name}" بیشتر از ۵۰ مگابایت است`);
                continue;
            }
            const url = await uploadFile(file);
            if (url) {
                const preview = isImage ? await new Promise<string>(resolve => {
                    const reader = new FileReader();
                    reader.onload = e => resolve(e.target?.result as string);
                    reader.readAsDataURL(file);
                }) : undefined;
                results.push({ url, name: file.name, type: isImage ? 'image' : 'file', preview });
            }
        }
        setAttachments(prev => [...prev, ...results]);
        setIsUploading(false);
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, isImage: boolean) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        await uploadFiles(files, isImage);
        e.target.value = '';
    };

    // drag & drop
    const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragOver(true); };
    const handleDragLeave = () => setIsDragOver(false);
    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragOver(false);
        const files = Array.from(e.dataTransfer.files);
        if (!files.length) return;
        const images = files.filter(f => f.type.startsWith('image/'));
        const others = files.filter(f => !f.type.startsWith('image/'));
        if (images.length) await uploadFiles(images, true);
        if (others.length) await uploadFiles(others, false);
    };

    const canSend = content.trim().length > 0 || attachments.length > 0;

    return (
        <div
            className="relative flex flex-col gap-2"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
        >
            {isDragOver && (
                <div className="absolute inset-0 z-30 rounded-xl border-2 border-dashed border-indigo-400 bg-indigo-50/90 dark:bg-indigo-950/80 flex items-center justify-center pointer-events-none">
                    <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-300 font-medium text-sm">
                        <Paperclip className="w-4 h-4" />
                        فایل را اینجا رها کنید
                    </div>
                </div>
            )}

            {uploadError && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
                    <span>{uploadError}</span>
                    <button onClick={() => setUploadError(null)} className="flex-shrink-0 hover:text-red-800 dark:hover:text-red-300">
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {(attachments.length > 0 || isUploading) && (
                <div className="flex flex-wrap gap-2 px-1">
                    {attachments.map((att, i) => (
                        <div key={i} className="relative group">
                            {att.type === 'image' && att.preview ? (
                                <div className="w-20 h-20 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-600 shadow-sm">
                                    <img src={att.preview} alt={att.name} className="w-full h-full object-cover" />
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-xs text-gray-600 dark:text-gray-300 max-w-[160px]">
                                    <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-[9px] font-bold">
                                        {formatFileSize(att)}
                                    </span>
                                    <span className="truncate">{att.name}</span>
                                </div>
                            )}
                            <button
                                onClick={() => removeAttachment(i)}
                                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                            >
                                <X className="w-3 h-3" />
                            </button>
                        </div>
                    ))}
                    {isUploading && (
                        <div className="w-20 h-20 rounded-xl border-2 border-dashed border-indigo-300 dark:border-indigo-700 flex flex-col items-center justify-center gap-1">
                            <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                            <span className="text-[9px] text-indigo-500">در حال آپلود</span>
                        </div>
                    )}
                </div>
            )}

            {/* ─── mention picker ─── */}
            {showMentionPicker && mentionSuggestions.length > 0 && (
                <div
                    ref={mentionPickerRef}
                    className="absolute bottom-full mb-2 right-0 left-0 z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl overflow-hidden max-h-52 overflow-y-auto"
                    dir="rtl"
                >
                    <div className="px-3 py-1.5 border-b border-gray-100 dark:border-gray-700/60">
                        <span className="text-xs text-gray-400 dark:text-gray-500">تگ کردن اعضا</span>
                    </div>
                    {mentionSuggestions.map((m, i) => (
                        <button
                            key={m.id}
                            onMouseDown={(e) => { e.preventDefault(); selectMention(m); }}
                            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-right transition-colors ${
                                i === mentionSelectedIndex
                                    ? 'bg-indigo-50 dark:bg-indigo-900/30'
                                    : 'hover:bg-gray-50 dark:hover:bg-gray-700/50'
                            }`}
                        >
                            {m.id === 'all' ? (
                                <span className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-500 text-sm flex-shrink-0">
                                    📢
                                </span>
                            ) : (m as any).avatar_url ? (
                                <img src={(m as any).avatar_url} alt={m.full_name} className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
                            ) : (
                                <span className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-sm text-gray-600 dark:text-gray-400 flex-shrink-0 font-medium">
                                    {m.full_name?.[0] || '؟'}
                                </span>
                            )}
                            <div className="flex flex-col items-start min-w-0">
                                <span className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                                    {m.full_name}
                                </span>
                                {m.id === 'all' ? (
                                    <span className="text-xs text-indigo-500">همه اعضا را تگ کن</span>
                                ) : (
                                    <span className="text-xs text-gray-400 dark:text-gray-500">@{m.username || m.full_name}</span>
                                )}
                            </div>
                        </button>
                    ))}
                </div>
            )}

            {/* ─── اینپوت اصلی ─── */}
            <div className={`flex items-end gap-2 rounded-xl border transition-all duration-200 ${
                isFocused
                    ? 'border-indigo-400 ring-2 ring-indigo-400/20'
                    : 'border-gray-200 dark:border-gray-600'
            } bg-white dark:bg-gray-800`}>

                {/* دکمه فایل */}
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                    title="پیوست فایل"
                >
                    <Paperclip className="w-5 h-5" />
                </button>

                {/* دکمه تصویر */}
                <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="p-2.5 text-gray-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors"
                    title="ارسال تصویر"
                >
                    <ImageIcon className="w-5 h-5" />
                </button>

                {/* ✅ دکمه @ (mention) */}
                <button
                    type="button"
                    onClick={handleAtButtonClick}
                    className={`p-2.5 transition-colors ${showMentionPicker ? 'text-indigo-500' : 'text-gray-400 hover:text-indigo-500 dark:hover:text-indigo-400'}`}
                    title="تگ کردن عضو"
                >
                    <AtSign className="w-5 h-5" />
                </button>

                <textarea
                    ref={textareaRef}
                    value={content}
                    onChange={(e) => handleContentChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    placeholder={placeholder}
                    rows={1}
                    className="flex-1 py-2.5 px-0 bg-transparent border-0 focus:ring-0 resize-none text-gray-900 dark:text-white placeholder-gray-400 outline-none min-h-[44px] max-h-[120px] text-sm"
                />

                {/* دکمه ایموجی */}
                <div className="relative" ref={emojiPickerRef}>
                    <button
                        type="button"
                        onClick={() => setShowEmojiPicker(p => !p)}
                        className={`p-2.5 transition-colors ${showEmojiPicker ? 'text-yellow-500' : 'text-gray-400 hover:text-yellow-500'}`}
                        title="ایموجی"
                    >
                        <Smile className="w-5 h-5" />
                    </button>

                    {showEmojiPicker && (
                        <div className="absolute bottom-12 left-0 w-72 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden z-50">
                            <div className="flex border-b border-gray-100 dark:border-gray-700">
                                {EMOJI_GROUPS.map((group, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => setActiveEmojiGroup(idx)}
                                        className={`flex-1 py-2 text-xs font-medium transition-colors ${
                                            activeEmojiGroup === idx
                                                ? 'text-indigo-500 border-b-2 border-indigo-500'
                                                : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                                        }`}
                                    >
                                        {group.label}
                                    </button>
                                ))}
                            </div>
                            <div className="grid grid-cols-10 gap-0 p-2 max-h-48 overflow-y-auto">
                                {EMOJI_GROUPS[activeEmojiGroup].emojis.map((emoji, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => insertEmoji(emoji)}
                                        className="w-7 h-7 flex items-center justify-center text-lg hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                                    >
                                        {emoji}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* دکمه ارسال */}
                <button
                    type="button"
                    onClick={() => handleSubmit()}
                    disabled={!canSend || isUploading}
                    className={`m-1.5 p-2 rounded-lg transition-all ${
                        canSend && !isUploading
                            ? 'bg-indigo-500 hover:bg-indigo-600 text-white shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50'
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-400 cursor-not-allowed'
                    }`}
                >
                    <Send className="w-5 h-5" />
                </button>
            </div>

            <input ref={fileInputRef} type="file" multiple className="hidden" onChange={(e) => handleFileChange(e, false)} />
            <input ref={imageInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFileChange(e, true)} />
        </div>
    );
};

export default MessageInput;