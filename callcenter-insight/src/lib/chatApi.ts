// src/lib/chatApi.ts

import api from './api';
import { 
    ChatChannel, 
    ChatMessage, 
    CreateChannelData, 
    SendMessageData 
} from '../types/chat';

// 🔴 توجه: این api از Supabase استفاده می‌کند
// اما ما برای چت از سرور اختصاصی استفاده می‌کنیم

const CHAT_API_URL = import.meta.env.VITE_CHAT_API_URL || 'http://localhost:3001/api/chat';

export const chatApi = {
    // ================================
    // کانال‌ها
    // ================================
    
    async getChannels(): Promise<ChatChannel[]> {
        const response = await api.get(`${CHAT_API_URL}/channels`);
        return response.data.channels;
    },
    
    async getDirectMessages(): Promise<ChatChannel[]> {
        const response = await api.get(`${CHAT_API_URL}/direct-messages`);
        return response.data.directMessages;
    },
    
    async createChannel(data: CreateChannelData): Promise<ChatChannel> {
        const response = await api.post(`${CHAT_API_URL}/channels`, data);
        return response.data.channel;
    },
    
    async addMember(channelId: string, userId: string): Promise<void> {
        await api.post(`${CHAT_API_URL}/channels/${channelId}/members`, { userIds: [userId] });
    },
    
    // ================================
    // پیام‌ها
    // ================================
    
    async getMessages(channelId: string, limit = 50, offset = 0): Promise<ChatMessage[]> {
        const response = await api.get(`${CHAT_API_URL}/messages/${channelId}`, {
            params: { limit, offset }
        });
        return response.data.messages;
    },
    
    async sendMessage(data: SendMessageData): Promise<ChatMessage> {
        const response = await api.post(`${CHAT_API_URL}/messages`, data);
        return response.data.message;
    },
    
    async getThread(messageId: string): Promise<{ parentMessage: ChatMessage; replies: ChatMessage[] }> {
        const response = await api.get(`${CHAT_API_URL}/thread/${messageId}`);
        return response.data;
    },
    
    // ================================
    // واکنش‌ها
    // ================================
    
    async addReaction(messageId: string, emoji: string): Promise<void> {
        await api.post(`${CHAT_API_URL}/reactions/${messageId}`, { emoji });
    },
    
    async removeReaction(messageId: string, emoji: string): Promise<void> {
        await api.delete(`${CHAT_API_URL}/reactions/${messageId}`, { data: { emoji } });
    }
};