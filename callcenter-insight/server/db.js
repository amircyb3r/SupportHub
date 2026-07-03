// server/db.js

const { Pool } = require('pg');

const pool = new Pool({
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'callcenter',
    password: process.env.DB_PASSWORD || 'password',
    port: parseInt(process.env.DB_PORT || '5432'),
});

// تابع کمکی برای اجرای کوئری
async function query(text, params = []) {
    try {
        const start = Date.now();
        const result = await pool.query(text, params);
        const duration = Date.now() - start;
        console.log('📊 Executed query:', { text, duration, rows: result.rowCount });
        return result;
    } catch (error) {
        console.error('❌ Query error:', error);
        throw error;
    }
}

// ============================================
// کوئری‌های چت با پارامتر
// ============================================

// 1. دریافت کانال‌های یک کاربر
async function getUserChannels(userId) {
    return await query(`
        SELECT 
            cc.id,
            cc.name,
            cc.description,
            cc.channel_type,
            cc.created_by,
            cc.is_direct,
            cc.direct_user_id,
            cc.created_at,
            cc.updated_at,
            (SELECT COUNT(*) FROM chat_channel_members WHERE channel_id = cc.id) as member_count,
            (SELECT COUNT(*) FROM chat_messages WHERE channel_id = cc.id 
             AND created_at > NOW() - INTERVAL '24 hours') as today_messages
        FROM chat_channels cc
        INNER JOIN chat_channel_members ccm ON cc.id = ccm.channel_id
        WHERE ccm.user_id = $1
          AND cc.is_direct = false
        ORDER BY cc.created_at DESC
    `, [userId]);
}

// 2. دریافت دایرکت مسیج‌های یک کاربر
async function getUserDirectMessages(userId) {
    return await query(`
        SELECT 
            cc.id,
            cc.name,
            cc.description,
            cc.channel_type,
            cc.created_by,
            cc.is_direct,
            cc.direct_user_id,
            cc.created_at,
            cc.updated_at,
            u.id as direct_user_id,
            u.username,
            u.full_name,
            u.avatar_url,
            (SELECT COUNT(*) FROM chat_messages WHERE channel_id = cc.id 
             AND created_at > NOW() - INTERVAL '24 hours') as today_messages
        FROM chat_channels cc
        INNER JOIN chat_channel_members ccm ON cc.id = ccm.channel_id
        INNER JOIN users u ON cc.direct_user_id = u.id
        WHERE ccm.user_id = $1
          AND cc.is_direct = true
        ORDER BY cc.created_at DESC
    `, [userId]);
}

// 3. دریافت پیام‌های یک کانال
async function getChannelMessages(channelId, limit = 50, offset = 0) {
    return await query(`
        SELECT 
            cm.id,
            cm.channel_id,
            cm.sender_id,
            cm.parent_message_id,
            cm.content,
            cm.message_type,
            cm.storage_location,
            cm.storage_key,
            cm.is_edited,
            cm.is_deleted,
            cm.is_pinned,
            cm.reply_count,
            cm.created_at,
            cm.updated_at,
            u.username,
            u.full_name,
            u.avatar_url
        FROM chat_messages cm
        LEFT JOIN users u ON cm.sender_id = u.id
        WHERE cm.channel_id = $1
          AND cm.is_deleted = false
        ORDER BY cm.created_at DESC
        LIMIT $2 OFFSET $3
    `, [channelId, limit, offset]);
}

// 4. دریافت ترد (ریپلای‌های یک پیام)
async function getMessageThread(parentMessageId) {
    return await query(`
        SELECT 
            cm.id,
            cm.channel_id,
            cm.sender_id,
            cm.parent_message_id,
            cm.content,
            cm.message_type,
            cm.is_edited,
            cm.is_deleted,
            cm.is_pinned,
            cm.reply_count,
            cm.created_at,
            cm.updated_at,
            u.username,
            u.full_name,
            u.avatar_url
        FROM chat_messages cm
        LEFT JOIN users u ON cm.sender_id = u.id
        WHERE cm.parent_message_id = $1
          AND cm.is_deleted = false
        ORDER BY cm.created_at ASC
    `, [parentMessageId]);
}

// 5. دریافت واکنش‌های یک پیام
async function getMessageReactions(messageId) {
    return await query(`
        SELECT 
            emoji,
            COUNT(*) as count,
            array_agg(user_id) as users
        FROM chat_reactions
        WHERE message_id = $1
        GROUP BY emoji
    `, [messageId]);
}

// 6. ایجاد پیام جدید
async function createMessage(channelId, senderId, content, parentMessageId = null) {
    return await query(`
        INSERT INTO chat_messages (channel_id, sender_id, content, parent_message_id)
        VALUES ($1, $2, $3, $4)
        RETURNING *
    `, [channelId, senderId, content, parentMessageId]);
}

// 7. اضافه کردن واکنش به پیام
async function addReaction(messageId, userId, emoji) {
    return await query(`
        INSERT INTO chat_reactions (message_id, user_id, emoji)
        VALUES ($1, $2, $3)
        ON CONFLICT (message_id, user_id, emoji) DO NOTHING
    `, [messageId, userId, emoji]);
}

// 8. حذف واکنش از پیام
async function removeReaction(messageId, userId, emoji) {
    return await query(`
        DELETE FROM chat_reactions
        WHERE message_id = $1 AND user_id = $2 AND emoji = $3
    `, [messageId, userId, emoji]);
}

// 9. علامت‌گذاری خواندن پیام
async function markMessageAsRead(messageId, userId) {
    return await query(`
        INSERT INTO chat_read_receipts (message_id, user_id)
        VALUES ($1, $2)
        ON CONFLICT (message_id, user_id) DO UPDATE SET read_at = NOW()
    `, [messageId, userId]);
}

// 10. ایجاد کانال جدید
async function createChannel(name, description, channelType, createdBy, isDirect = false, directUserId = null) {
    return await query(`
        INSERT INTO chat_channels (name, description, channel_type, created_by, is_direct, direct_user_id)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
    `, [name, description, channelType, createdBy, isDirect, directUserId]);
}

// 11. اضافه کردن عضو به کانال
async function addChannelMember(channelId, userId, role = 'member') {
    return await query(`
        INSERT INTO chat_channel_members (channel_id, user_id, role)
        VALUES ($1, $2, $3)
        ON CONFLICT (channel_id, user_id) DO NOTHING
    `, [channelId, userId, role]);
}

// 12. بررسی عضویت کاربر در کانال
async function isChannelMember(channelId, userId) {
    const result = await query(`
        SELECT 1 FROM chat_channel_members
        WHERE channel_id = $1 AND user_id = $2
    `, [channelId, userId]);
    return result.rows.length > 0;
}

// 13. دریافت تعداد پیام‌های خوانده‌نشده
async function getUnreadCount(channelId, userId) {
    const result = await query(`
        SELECT 
            COUNT(*) as count
        FROM chat_messages cm
        WHERE cm.channel_id = $1
          AND cm.created_at > COALESCE(
              (SELECT last_read_at FROM chat_channel_members 
               WHERE channel_id = $1 AND user_id = $2),
              NOW() - INTERVAL '1 day'
          )
          AND cm.sender_id != $2
          AND cm.is_deleted = false
    `, [channelId, userId]);
    return parseInt(result.rows[0]?.count || '0');
}

// 14. جستجو در پیام‌ها
async function searchMessages(channelId, searchTerm) {
    return await query(`
        SELECT 
            cm.id,
            cm.channel_id,
            cm.sender_id,
            cm.content,
            cm.created_at,
            u.username,
            u.full_name,
            u.avatar_url
        FROM chat_messages cm
        LEFT JOIN users u ON cm.sender_id = u.id
        WHERE cm.channel_id = $1
          AND cm.content ILIKE '%' || $2 || '%'
          AND cm.is_deleted = false
        ORDER BY cm.created_at DESC
        LIMIT 50
    `, [channelId, searchTerm]);
}

module.exports = {
    query,
    getUserChannels,
    getUserDirectMessages,
    getChannelMessages,
    getMessageThread,
    getMessageReactions,
    createMessage,
    addReaction,
    removeReaction,
    markMessageAsRead,
    createChannel,
    addChannelMember,
    isChannelMember,
    getUnreadCount,
    searchMessages,
    pool
};