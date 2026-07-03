// src/contexts/ChatContext.tsx

import React, { createContext, useContext, useState, ReactNode } from 'react';

interface ChatChannel {
    id: string;
    name: string;
    description?: string;
    channel_type: 'public' | 'private' | 'direct';
    created_by: string;
    is_direct: boolean;
    direct_user_id?: string;
    created_at: string;
    updated_at: string;
    unread_count?: number;
}

interface ChatMessage {
    id: string;
    channel_id: string;
    sender_id: string;
    content: string;
    message_type: 'text' | 'image' | 'file' | 'system';
    is_edited: boolean;
    is_deleted: boolean;
    is_pinned: boolean;
    reply_count: number;
    reactions?: any[];
    created_at: string;
    updated_at: string;
}

interface ChatContextType {
    channels: ChatChannel[];
    setChannels: (channels: ChatChannel[]) => void;
    currentChannel: ChatChannel | null;
    setCurrentChannel: (channel: ChatChannel | null) => void;
    messages: ChatMessage[];
    setMessages: (messages: ChatMessage[]) => void;
    unreadCount: number;
    setUnreadCount: (count: number) => void;
    addMessage: (message: ChatMessage) => void;
    updateMessage: (message: ChatMessage) => void;
    deleteMessage: (messageId: string) => void;
    addReaction: (messageId: string, userId: string, emoji: string) => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export const ChatProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [channels, setChannels] = useState<ChatChannel[]>([]);
    const [currentChannel, setCurrentChannel] = useState<ChatChannel | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);

    const addMessage = (message: ChatMessage) => {
        setMessages(prev => [...prev, message]);
    };

    const updateMessage = (message: ChatMessage) => {
        setMessages(prev => prev.map(msg => 
            msg.id === message.id ? message : msg
        ));
    };

    const deleteMessage = (messageId: string) => {
        setMessages(prev => prev.map(msg => 
            msg.id === messageId ? { ...msg, is_deleted: true } : msg
        ));
    };

    const addReaction = (messageId: string, userId: string, emoji: string) => {
        setMessages(prev => prev.map(msg => {
            if (msg.id === messageId) {
                const existingReactions = msg.reactions || [];
                const existingIndex = existingReactions.findIndex(
                    (r: any) => r.user_id === userId && r.emoji === emoji
                );
                
                if (existingIndex !== -1) {
                    return msg;
                }
                
                return {
                    ...msg,
                    reactions: [
                        ...existingReactions,
                        { message_id: messageId, user_id: userId, emoji, created_at: new Date().toISOString() }
                    ]
                };
            }
            return msg;
        }));
    };

    return (
        <ChatContext.Provider
            value={{
                channels,
                setChannels,
                currentChannel,
                setCurrentChannel,
                messages,
                setMessages,
                unreadCount,
                setUnreadCount,
                addMessage,
                updateMessage,
                deleteMessage,
                addReaction,
            }}
        >
            {children}
        </ChatContext.Provider>
    );
};

export const useChatContext = () => {
    const context = useContext(ChatContext);
    if (!context) {
        throw new Error('useChatContext must be used within a ChatProvider');
    }
    return context;
};