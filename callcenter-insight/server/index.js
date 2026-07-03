// server/index.js
// فایل کامل با تمام مسیرهای قبلی + مسیرهای نظرسنجی عمومی + مسیرهای نظرسنجی چت
// اصلاح شده: اضافه شدن مسیرهای گم‌شده برای نظرسنجی داخل چت

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("./db");
const { randomUUID } = require("crypto");
const http = require("http");
const socketIo = require("socket.io");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
const server = http.createServer(app);

// ============================================
// CORS
// ============================================
const corsOptions = {
  origin: [
    "http://localhost:8080",
    "http://84.241.51.65:8080",
    "http://84.241.51.65:3001",
    "http://localhost:3001",
    "http://127.0.0.1:8080",
    "http://127.0.0.1:3001",
  ],
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
};

app.use(cors(corsOptions));
app.use(express.json());

// ============================================
// آپلود فایل (Multer)
// ============================================
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      "image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml",
      "application/pdf", "text/plain", "text/csv",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/zip", "application/x-zip-compressed",
    ];
    if (allowed.includes(file.mimetype) || file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("نوع فایل مجاز نیست"), false);
    }
  },
});

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";

// ============================================
// بررسی و ایجاد ستون‌های مورد نیاز
// ============================================
(async () => {
  try {
    // ستون allow_multiple_votes در جدول polls (برای نظرسنجی عمومی)
    const col1 = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='polls' AND column_name='allow_multiple_votes'
    `);
    if (col1.rows.length === 0) {
      await pool.query(`
        ALTER TABLE polls ADD COLUMN allow_multiple_votes BOOLEAN DEFAULT false
      `);
      console.log("✅ ستون allow_multiple_votes به polls اضافه شد");
    }

    // ستون is_active در polls
    const col2 = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='polls' AND column_name='is_active'
    `);
    if (col2.rows.length === 0) {
      await pool.query(`
        ALTER TABLE polls ADD COLUMN is_active BOOLEAN DEFAULT true
      `);
      console.log("✅ ستون is_active به polls اضافه شد");
    }

    // ستون attachments در chat_messages
    const attachCheck = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='chat_messages' AND column_name='attachments'
    `);
    if (attachCheck.rows.length === 0) {
      await pool.query(`
        ALTER TABLE chat_messages ADD COLUMN attachments JSONB DEFAULT '[]'::jsonb
      `);
      console.log("✅ ستون attachments به chat_messages اضافه شد");
    }
  } catch (err) {
    console.error("❌ خطا در بررسی/ساخت ستون‌ها:", err);
  }
})();

// ============================================
// Auth Middleware
// ============================================
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    console.error("Auth middleware error:", err);
    return res.status(401).json({ error: "Invalid token" });
  }
};

// ============================================
// Socket.IO
// ============================================
const io = socketIo(server, {
  cors: corsOptions,
  transports: ["websocket", "polling"],
});

const onlineUsers = new Map();

io.on("connection", (socket) => {
  console.log("🔌 New client connected:", socket.id);

  socket.on("register", async (userId) => {
    onlineUsers.set(userId, socket.id);
    console.log(`✅ User ${userId} registered, socket: ${socket.id}`);
    io.emit("users_online", Array.from(onlineUsers.keys()));
    try {
      const { rows: memberChannels } = await pool.query(
        `SELECT channel_id FROM chat_channel_members WHERE user_id = $1`,
        [userId]
      );
      for (const row of memberChannels) {
        socket.join(`channel_${row.channel_id}`);
      }
      console.log(`🔔 User ${userId} auto-joined ${memberChannels.length} channel rooms`);
    } catch (err) {
      console.error("Auto-join channels error:", err.message);
    }
  });

  socket.on("register_chat", (data) => {
    const { userId, username, role } = data;
    onlineUsers.set(userId, { socketId: socket.id, username, role });
    console.log(`💬 User ${username} registered for chat`);
    io.emit("chat_users_online", Array.from(onlineUsers.keys()));
  });

  socket.on("send_chat_message", async (data) => {
    try {
      const { channelId, content, senderId, parentMessageId } = data;
      const result = await pool.query(
        `INSERT INTO chat_messages (channel_id, sender_id, content, parent_message_id)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [channelId, senderId, content, parentMessageId || null]
      );
      const newMessage = result.rows[0];
      const userResult = await pool.query(
        `SELECT id, email, full_name, role FROM users WHERE id = $1`,
        [senderId]
      );
      const sender = userResult.rows[0];
      const messageWithSender = {
        ...newMessage,
        sender: sender ? {
          id: sender.id,
          username: sender.email || sender.full_name || "کاربر",
          email: sender.email || "",
          full_name: sender.full_name || "کاربر",
          role: sender.role || "agent",
        } : null,
      };
      io.to(`channel_${channelId}`).emit("new_chat_message", messageWithSender);
      if (parentMessageId) {
        io.to(`channel_${channelId}`).emit("new_thread_reply", {
          parentMessageId,
          reply: messageWithSender
        });
      }
      console.log(`📤 Message sent to channel ${channelId}:`, messageWithSender.id);
    } catch (error) {
      console.error("Error sending chat message:", error);
      socket.emit("chat_error", { message: "Failed to send message" });
    }
  });

  socket.on("join_chat_channel", (channelId) => {
    socket.join(`channel_${channelId}`);
    console.log(`👤 User joined channel: ${channelId}`);
  });

  socket.on("leave_chat_channel", (channelId) => {
    socket.leave(`channel_${channelId}`);
    console.log(`👤 User left channel: ${channelId}`);
  });

  socket.on("chat_typing", (data) => {
    const { channelId, userId, username, isTyping } = data;
    socket.to(`channel_${channelId}`).emit("chat_typing", {
      userId,
      username,
      isTyping,
    });
  });

  socket.on("add_chat_reaction", async (data) => {
    try {
      const { messageId, userId, emoji } = data;
      await pool.query(
        `INSERT INTO chat_reactions (message_id, user_id, emoji)
         VALUES ($1, $2, $3) ON CONFLICT (message_id, user_id, emoji) DO NOTHING`,
        [messageId, userId, emoji]
      );
      const channelResult = await pool.query(
        `SELECT channel_id FROM chat_messages WHERE id = $1`,
        [messageId]
      );
      if (channelResult.rows.length > 0) {
        const channelId = channelResult.rows[0].channel_id;
        io.to(`channel_${channelId}`).emit("chat_reaction_added", {
          messageId,
          userId,
          emoji,
        });
      }
    } catch (error) {
      console.error("Error adding reaction:", error);
    }
  });

  socket.on("remove_chat_reaction", async (data) => {
    try {
      const { messageId, userId, emoji } = data;
      await pool.query(
        `DELETE FROM chat_reactions 
         WHERE message_id = $1 AND user_id = $2 AND emoji = $3`,
        [messageId, userId, emoji]
      );
      const channelResult = await pool.query(
        `SELECT channel_id FROM chat_messages WHERE id = $1`,
        [messageId]
      );
      if (channelResult.rows.length > 0) {
        const channelId = channelResult.rows[0].channel_id;
        io.to(`channel_${channelId}`).emit("chat_reaction_removed", {
          messageId,
          userId,
          emoji,
        });
      }
    } catch (error) {
      console.error("Error removing reaction:", error);
    }
  });

  socket.on("disconnect", () => {
    for (const [userId, data] of onlineUsers.entries()) {
      const socketId = typeof data === "object" ? data.socketId : data;
      if (socketId === socket.id) {
        onlineUsers.delete(userId);
        console.log(`❌ User ${userId} disconnected`);
        io.emit("chat_users_online", Array.from(onlineUsers.keys()));
        break;
      }
    }
  });
});

// ========== ارسال نوتیفیکیشن ==========
const broadcastNotification = (notification) => {
  console.log(`📢 Broadcasting notification to ${onlineUsers.size} online users:`, notification);
  io.emit("new-notification", notification);
};

// ============================================
// 📌 API های اصلی (همه مسیرهای قبلی)
// ============================================

// ---------- Health ----------
app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

// ---------- Phases ----------
app.get("/api/phases", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, title, status, created_at, closed_at, created_by, ai_summary 
       FROM phases ORDER BY created_at DESC LIMIT 20`
    );
    res.json(result.rows);
  } catch (err) {
    console.error("GET /api/phases error:", err);
    res.status(500).json({ error: "خطا در دریافت فازها" });
  }
});

app.get("/api/phases/active", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, title, status, created_at, closed_at, created_by, ai_summary 
       FROM phases WHERE status = 'OPEN' ORDER BY created_at DESC LIMIT 1`
    );
    res.json(result.rows[0] || null);
  } catch (err) {
    console.error("GET /api/phases/active error:", err);
    res.status(500).json({ error: "خطا در دریافت فاز فعال" });
  }
});

// ---------- Feedbacks ----------
app.get("/api/feedbacks", async (req, res) => {
  try {
    const { phaseId } = req.query;
    let query = `
      SELECT 
        f.id, f.phase_id, f.issue_type, f.city, f.center_name,
        f.customer_id, f.customer_ip, f.sim_card_number,
        f.connected_operator, f.area, f.description,
        f.created_by, COALESCE(p.full_name, 'کارشناس نامشخص') AS created_by_name,
        p.email AS created_by_email, f.created_at, f.is_mobile_issue
      FROM feedbacks f
      LEFT JOIN profiles p ON p.id = f.created_by
      WHERE 1=1
    `;
    const values = [];
    if (phaseId) {
      query += ` AND f.phase_id = $1`;
      values.push(phaseId);
    }
    query += ` ORDER BY f.created_at DESC LIMIT 500`;
    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    console.error("GET /api/feedbacks error:", err);
    res.status(500).json({ error: "خطا در دریافت فیدبک‌ها" });
  }
});

// ---------- Active Users ----------
app.get("/api/active-users", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT DISTINCT u.id, u.full_name, u.email, us.last_activity
       FROM user_sessions us
       JOIN users u ON u.id = us.user_id
       WHERE us.is_active = TRUE AND us.last_activity > NOW() - INTERVAL '30 seconds'`
    );
    res.json(result.rows);
  } catch (err) {
    console.error("GET /api/active-users error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ---------- Profiles ----------
app.get("/api/profiles", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, user_id, full_name, email, created_at
       FROM profiles ORDER BY created_at DESC NULLS LAST`
    );
    res.json(result.rows);
  } catch (err) {
    console.error("GET /api/profiles error:", err);
    res.status(500).json({ error: "خطا در دریافت پروفایل‌ها" });
  }
});

// ---------- Issue Types ----------
app.get("/api/issue-types", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name FROM issue_types ORDER BY name ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error("GET /api/issue-types error:", err);
    res.status(500).json({ error: "خطا در دریافت نوع مشکلات" });
  }
});

// ---------- Register Session ----------
app.post("/api/register-session", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    await pool.query(`UPDATE user_sessions SET is_active = FALSE WHERE user_id = $1`, [userId]);
    const sessionId = randomUUID();
    await pool.query(
      `INSERT INTO user_sessions (id, user_id, session_token, login_time, last_activity, is_active)
       VALUES ($1, $2, $3, NOW(), NOW(), TRUE)`,
      [sessionId, userId, sessionId]
    );
    res.json({ success: true, message: "Session registered", sessionId });
  } catch (err) {
    console.error("Register session error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================
// 🆕 API های چت (همه مسیرهای قبلی)
// ============================================

// 1. دریافت کانال‌های کاربر
app.get("/api/chat/channels", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(
      `SELECT 
        cc.id, cc.name, cc.description, cc.channel_type, cc.created_by,
        cc.is_direct, cc.direct_user_id, cc.created_at, cc.updated_at, cc.avatar_url,
        (SELECT COUNT(*) FROM chat_channel_members WHERE channel_id = cc.id) as member_count,
        (SELECT COUNT(*) FROM chat_messages WHERE channel_id = cc.id 
         AND created_at > NOW() - INTERVAL '24 hours') as today_messages
      FROM chat_channels cc
      INNER JOIN chat_channel_members ccm ON cc.id = ccm.channel_id
      WHERE ccm.user_id = $1 AND cc.is_direct = false
      ORDER BY cc.created_at DESC`,
      [userId]
    );
    res.json({ channels: result.rows });
  } catch (error) {
    console.error("GET /api/chat/channels error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 2. دریافت دایرکت مسیج‌ها
app.get("/api/chat/direct-messages", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(
      `SELECT 
        cc.id, cc.is_direct, cc.created_at, cc.updated_at,
        u.id as other_user_id, u.email as username, u.full_name, u.role, p.avatar_url
      FROM chat_channels cc
      INNER JOIN chat_channel_members ccm ON cc.id = ccm.channel_id AND ccm.user_id = $1
      INNER JOIN chat_channel_members ccm2 ON cc.id = ccm2.channel_id AND ccm2.user_id != $1
      INNER JOIN users u ON ccm2.user_id = u.id
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE cc.is_direct = true
      ORDER BY cc.created_at DESC`,
      [userId]
    );
    const directMessages = result.rows.map((row) => ({
      id: row.id,
      is_direct: true,
      name: row.full_name || row.username,
      created_at: row.created_at,
      updated_at: row.updated_at,
      direct_user_id: row.other_user_id,
      avatar_url: row.avatar_url || null,
      other_user: {
        id: row.other_user_id,
        username: row.username,
        email: row.username,
        full_name: row.full_name || row.username,
        role: row.role || "agent",
        avatar_url: row.avatar_url || null,
      },
    }));
    res.json({ directMessages });
  } catch (error) {
    console.error("GET /api/chat/direct-messages error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 2b. شروع/دریافت گفتگوی خصوصی با یک کاربر (get-or-create)
app.post("/api/chat/direct-messages", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { user_id: targetUserId } = req.body;

    if (!targetUserId) {
      return res.status(400).json({ error: "شناسه کاربر مقصد الزامی است" });
    }
    if (String(targetUserId) === String(userId)) {
      return res.status(400).json({ error: "نمی‌توانید با خودتان گفتگوی خصوصی بسازید" });
    }

    const targetUserRes = await pool.query(
      `SELECT id, email, full_name, role FROM users WHERE id = $1`,
      [targetUserId]
    );
    if (targetUserRes.rows.length === 0) {
      return res.status(404).json({ error: "کاربر مورد نظر پیدا نشد" });
    }
    const targetUser = targetUserRes.rows[0];

    // آیا قبلاً گفتگوی خصوصی بین این دو کاربر وجود دارد؟
    const existing = await pool.query(
      `SELECT cc.id, cc.created_at, cc.updated_at
       FROM chat_channels cc
       JOIN chat_channel_members m1 ON m1.channel_id = cc.id AND m1.user_id = $1
       JOIN chat_channel_members m2 ON m2.channel_id = cc.id AND m2.user_id = $2
       WHERE cc.is_direct = true
       LIMIT 1`,
      [userId, targetUserId]
    );

    let channel;
    let isNew = false;
    if (existing.rows.length > 0) {
      channel = existing.rows[0];
    } else {
      isNew = true;
      const created = await pool.query(
        `INSERT INTO chat_channels (name, channel_type, created_by, is_direct, direct_user_id)
         VALUES ($1, $2, $3, true, $4) RETURNING id, created_at, updated_at`,
        [`dm-${String(userId).slice(0, 8)}-${String(targetUserId).slice(0, 8)}`, "direct", userId, targetUserId]
      );
      channel = created.rows[0];
      await pool.query(
        `INSERT INTO chat_channel_members (channel_id, user_id, role)
         VALUES ($1, $2, 'member'), ($1, $3, 'member')
         ON CONFLICT (channel_id, user_id) DO NOTHING`,
        [channel.id, userId, targetUserId]
      );

      // اگر طرف مقابل همین الان آنلاینه، بلافاصله سوکتش رو به room این کانال جدید join کن
      const targetSocketEntry = onlineUsers.get(String(targetUserId)) || onlineUsers.get(targetUserId);
      if (targetSocketEntry) {
        const targetSocketId =
          typeof targetSocketEntry === "object" ? targetSocketEntry.socketId : targetSocketEntry;
        const targetSocket = io.sockets.sockets.get(targetSocketId);
        if (targetSocket) {
          targetSocket.join(`channel_${channel.id}`);
        }
      }
    }

    const profileRes = await pool.query(`SELECT avatar_url FROM profiles WHERE user_id = $1`, [
      targetUserId,
    ]);
    const otherAvatarUrl = profileRes.rows[0]?.avatar_url || null;

    // 🔧 JWT فقط id/email/role رو داره و full_name نداره، پس باید از دیتابیس بخونیمش
    // وگرنه به جای اسم، ایمیل خود کاربر برای طرف مقابل نمایش داده می‌شه
    const meRes = await pool.query(`SELECT full_name FROM users WHERE id = $1`, [userId]);
    const myFullName = meRes.rows[0]?.full_name || req.user.email;

    const directMessage = {
      id: channel.id,
      is_direct: true,
      name: targetUser.full_name || targetUser.email,
      created_at: channel.created_at,
      updated_at: channel.updated_at,
      direct_user_id: targetUser.id,
      avatar_url: otherAvatarUrl,
      other_user: {
        id: targetUser.id,
        username: targetUser.email,
        email: targetUser.email,
        full_name: targetUser.full_name || targetUser.email,
        role: targetUser.role || "agent",
        avatar_url: otherAvatarUrl,
      },
    };

    // به طرف مقابل (اگه آنلاینه) خبر بده که یک گفتگوی خصوصی جدید باهاش ساخته شده
    if (isNew) {
      const myProfileRes = await pool.query(`SELECT avatar_url FROM profiles WHERE user_id = $1`, [
        userId,
      ]);
      io.to(`channel_${channel.id}`).emit("chat_direct_message_created", {
        id: channel.id,
        is_direct: true,
        name: myFullName,
        created_at: channel.created_at,
        updated_at: channel.updated_at,
        direct_user_id: userId,
        avatar_url: myProfileRes.rows[0]?.avatar_url || null,
        other_user: {
          id: userId,
          username: req.user.email,
          email: req.user.email,
          full_name: myFullName,
          role: req.user.role || "agent",
          avatar_url: myProfileRes.rows[0]?.avatar_url || null,
        },
        recipientId: targetUserId,
      });
    }

    res.status(isNew ? 201 : 200).json({ directMessage });
  } catch (error) {
    console.error("POST /api/chat/direct-messages error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 2c. جستجوی کاربران (برای شروع گفتگوی خصوصی)
app.get("/api/chat/users/search", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { q } = req.query;
    if (!q || !String(q).trim()) {
      return res.json({ users: [] });
    }
    const result = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.role, p.avatar_url
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE u.id != $1
         AND (u.full_name ILIKE $2 OR u.email ILIKE $2)
       ORDER BY u.full_name ASC NULLS LAST
       LIMIT 20`,
      [userId, `%${String(q).trim()}%`]
    );
    const users = result.rows.map((row) => ({
      id: row.id,
      username: row.email,
      email: row.email,
      full_name: row.full_name || row.email,
      role: row.role || "agent",
      avatar_url: row.avatar_url || null,
    }));
    res.json({ users });
  } catch (error) {
    console.error("GET /api/chat/users/search error:", error);
    res.status(500).json({ error: "خطا در جستجوی کاربران" });
  }
});

// 3. ایجاد کانال جدید
app.post("/api/chat/channels", authMiddleware, async (req, res) => {
  try {
    const { name, description, type, members } = req.body;
    const userId = req.user.id;
    if (!name || name.length < 3) {
      return res.status(400).json({ error: "نام کانال حداقل ۳ کاراکتر باید باشد" });
    }
    const existing = await pool.query(
      `SELECT id FROM chat_channels WHERE name = $1 AND is_direct = false`,
      [name]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "کانالی با این نام قبلاً ایجاد شده است" });
    }
    const result = await pool.query(
      `INSERT INTO chat_channels (name, description, channel_type, created_by, is_direct)
       VALUES ($1, $2, $3, $4, false) RETURNING *`,
      [name, description || null, type || "public", userId]
    );
    const channel = result.rows[0];
    await pool.query(
      `INSERT INTO chat_channel_members (channel_id, user_id, role)
       VALUES ($1, $2, 'admin')`,
      [channel.id, userId]
    );
    if (members && members.length > 0) {
      for (const memberId of members) {
        await pool.query(
          `INSERT INTO chat_channel_members (channel_id, user_id, role)
           VALUES ($1, $2, 'member') ON CONFLICT (channel_id, user_id) DO NOTHING`,
          [channel.id, memberId]
        );
      }
    }
    io.emit("chat_channel_created", { channel, createdBy: userId });
    res.status(201).json({ channel });
  } catch (error) {
    console.error("POST /api/chat/channels error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 4. دریافت پیام‌های یک کانال
app.get("/api/chat/messages/:channelId", authMiddleware, async (req, res) => {
  try {
    const { channelId } = req.params;
    const userId = req.user.id;
    const { limit = 50, offset = 0, since } = req.query;

    const memberCheck = await pool.query(
      `SELECT 1 FROM chat_channel_members WHERE channel_id = $1 AND user_id = $2`,
      [channelId, userId]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: "شما به این کانال دسترسی ندارید" });
    }

    const queryParams = [channelId];
    let sinceClause = "";
    if (since) {
      queryParams.push(since);
      sinceClause = ` AND cm.created_at > $${queryParams.length}`;
    }
    queryParams.push(parseInt(limit), parseInt(offset));

    const result = await pool.query(
      `SELECT 
        cm.id, cm.channel_id, cm.sender_id, cm.parent_message_id, cm.content,
        cm.message_type, cm.storage_location, cm.storage_key, cm.attachments,
        cm.is_edited, cm.is_deleted, cm.is_pinned, cm.reply_count,
        cm.created_at, cm.updated_at,
        u.email, u.full_name, u.role, p.avatar_url
      FROM chat_messages cm
      LEFT JOIN users u ON cm.sender_id = u.id
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE cm.channel_id = $1 AND cm.is_deleted = false${sinceClause}
      ORDER BY cm.created_at DESC
      LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}`,
      queryParams
    );

    const messageIds = result.rows.map(row => row.id);
    let reactionsMap = {};
    if (messageIds.length > 0) {
      const reactionsResult = await pool.query(
        `SELECT message_id, user_id, emoji, created_at
         FROM chat_reactions
         WHERE message_id = ANY($1::uuid[])`,
        [messageIds]
      );
      reactionsMap = reactionsResult.rows.reduce((acc, r) => {
        if (!acc[r.message_id]) acc[r.message_id] = [];
        acc[r.message_id].push({
          user_id: r.user_id,
          emoji: r.emoji,
          created_at: r.created_at,
        });
        return acc;
      }, {});
    }

    const messages = result.rows.map((row) => ({
      ...row,
      sender: row.sender_id ? {
        id: row.sender_id,
        username: row.email || row.full_name || "کاربر",
        email: row.email || "",
        full_name: row.full_name || "کاربر",
        role: row.role || "agent",
        avatar_url: row.avatar_url || null,
      } : null,
      attachments: row.attachments || [],
      reactions: reactionsMap[row.id] || [],
    }));

    // attach poll data for poll messages (از chat_polls)
    const pollMessages = messages.filter(m => m.message_type === 'poll');
    if (pollMessages.length > 0) {
      const pollPayloads = await Promise.all(
        pollMessages.map(m => buildChatPollPayloadFromMessage(m.id, req.user.id))
      );
      pollPayloads.forEach((payload, i) => {
        if (payload) pollMessages[i].poll = payload;
      });
    }
    res.json({ messages });
  } catch (error) {
    console.error("GET /api/chat/messages/:channelId error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 5. ارسال پیام جدید
app.post("/api/chat/messages", authMiddleware, async (req, res) => {
  try {
    const { channel_id, content, parent_message_id, attachments } = req.body;
    const userId = req.user.id;
    const hasText = content && content.trim();
    const hasAttachments = Array.isArray(attachments) && attachments.length > 0;
    if (!hasText && !hasAttachments) {
      return res.status(400).json({ error: "متن پیام یا پیوست الزامی است" });
    }
    const memberCheck = await pool.query(
      `SELECT 1 FROM chat_channel_members WHERE channel_id = $1 AND user_id = $2`,
      [channel_id, userId]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: "شما به این کانال دسترسی ندارید" });
    }
    const result = await pool.query(
      `INSERT INTO chat_messages (channel_id, sender_id, content, parent_message_id, attachments)
       VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING *`,
      [
        channel_id,
        userId,
        hasText ? content.trim() : "",
        parent_message_id || null,
        JSON.stringify(hasAttachments ? attachments : []),
      ]
    );
    const message = result.rows[0];
    let parentReplyCount = null;
    if (parent_message_id) {
      const updatedParent = await pool.query(
        `UPDATE chat_messages SET reply_count = reply_count + 1 WHERE id = $1 RETURNING reply_count`,
        [parent_message_id]
      );
      parentReplyCount = updatedParent.rows[0]?.reply_count ?? null;
    }
    const userResult = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.role, p.avatar_url
       FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = $1`,
      [userId]
    );
    const sender = userResult.rows[0];
    const messageWithSender = {
      ...message,
      attachments: message.attachments || [],
      sender: sender ? {
        id: sender.id,
        username: sender.email || sender.full_name || "کاربر",
        email: sender.email || "",
        full_name: sender.full_name || "کاربر",
        role: sender.role || "agent",
        avatar_url: sender.avatar_url || null,
      } : null,
    };
    io.to(`channel_${channel_id}`).emit("new_chat_message", {
      ...messageWithSender,
      parent_reply_count: parentReplyCount,
    });
    res.status(201).json({ message: messageWithSender, parent_reply_count: parentReplyCount });
  } catch (error) {
    console.error("POST /api/chat/messages error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 6. دریافت ترد
app.get("/api/chat/thread/:messageId", authMiddleware, async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user.id;
    const parentResult = await pool.query(
      `SELECT cm.*, u.email, u.full_name, u.role, p.avatar_url
       FROM chat_messages cm
       LEFT JOIN users u ON cm.sender_id = u.id
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE cm.id = $1`,
      [messageId]
    );
    if (parentResult.rows.length === 0) {
      return res.status(404).json({ error: "پیام پیدا نشد" });
    }
    const parentRow = parentResult.rows[0];
    const parentMessage = {
      ...parentRow,
      attachments: parentRow.attachments || [],
      sender: parentRow.sender_id ? {
        id: parentRow.sender_id,
        username: parentRow.email || parentRow.full_name || "کاربر",
        email: parentRow.email || "",
        full_name: parentRow.full_name || "کاربر",
        role: parentRow.role || "agent",
        avatar_url: parentRow.avatar_url || null,
      } : null,
    };
    const memberCheck = await pool.query(
      `SELECT 1 FROM chat_channel_members WHERE channel_id = $1 AND user_id = $2`,
      [parentMessage.channel_id, userId]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: "شما به این کانال دسترسی ندارید" });
    }
    const repliesResult = await pool.query(
      `SELECT 
        cm.*, u.email, u.full_name, u.role, p.avatar_url
      FROM chat_messages cm
      LEFT JOIN users u ON cm.sender_id = u.id
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE cm.parent_message_id = $1 AND cm.is_deleted = false
      ORDER BY cm.created_at ASC`,
      [messageId]
    );
    const replyIds = repliesResult.rows.map(r => r.id);
    let replyReactionsMap = {};
    if (replyIds.length > 0) {
      const replyReactionsResult = await pool.query(
        `SELECT message_id, user_id, emoji, created_at
         FROM chat_reactions
         WHERE message_id = ANY($1::uuid[])`,
        [replyIds]
      );
      replyReactionsMap = replyReactionsResult.rows.reduce((acc, r) => {
        if (!acc[r.message_id]) acc[r.message_id] = [];
        acc[r.message_id].push({ user_id: r.user_id, emoji: r.emoji, created_at: r.created_at });
        return acc;
      }, {});
    }
    const replies = repliesResult.rows.map((row) => ({
      ...row,
      attachments: row.attachments || [],
      reactions: replyReactionsMap[row.id] || [],
      sender: row.sender_id ? {
        id: row.sender_id,
        username: row.email || row.full_name || "کاربر",
        email: row.email || "",
        full_name: row.full_name || "کاربر",
        role: row.role || "agent",
        avatar_url: row.avatar_url || null,
      } : null,
    }));
    res.json({ parentMessage, replies });
  } catch (error) {
    console.error("GET /api/chat/thread/:messageId error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 7. جستجو در پیام‌ها
app.get("/api/chat/search", authMiddleware, async (req, res) => {
  try {
    const { q, channelId } = req.query;
    const userId = req.user.id;
    if (!q || q.length < 2) {
      return res.status(400).json({ error: "حداقل ۲ کاراکتر برای جستجو وارد کنید" });
    }
    let query = `
      SELECT 
        cm.id, cm.channel_id, cm.sender_id, cm.content, cm.created_at,
        cc.name as channel_name,
        u.email as username, u.full_name, u.role, p.avatar_url
      FROM chat_messages cm
      INNER JOIN chat_channels cc ON cm.channel_id = cc.id
      LEFT JOIN users u ON cm.sender_id = u.id
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE cm.content ILIKE $1 AND cm.is_deleted = false
        AND cm.channel_id IN (SELECT channel_id FROM chat_channel_members WHERE user_id = $2)
    `;
    const params = [`%${q}%`, userId];
    if (channelId) {
      query += ` AND cm.channel_id = $3`;
      params.push(channelId);
    }
    query += ` ORDER BY cm.created_at DESC LIMIT 50`;
    const result = await pool.query(query, params);
    const messages = result.rows.map((row) => ({
      ...row,
      sender: row.sender_id ? {
        id: row.sender_id,
        username: row.email || row.full_name || "کاربر",
        email: row.email || "",
        full_name: row.full_name || "کاربر",
        role: row.role || "agent",
        avatar_url: row.avatar_url || null,
      } : null,
    }));
    res.json({ messages });
  } catch (error) {
    console.error("GET /api/chat/search error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 8. آپلود فایل
app.post("/api/chat/upload", authMiddleware, (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      console.error("Upload error:", err);
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ error: "حجم فایل بیشتر از حد مجاز (۵۰ مگابایت) است" });
      }
      return res.status(400).json({ error: err.message || "خطا در آپلود فایل" });
    }
    if (!req.file) {
      return res.status(400).json({ error: "فایلی ارسال نشده" });
    }
    const fileUrl = `/uploads/${req.file.filename}`;
    res.json({ url: fileUrl, name: req.file.originalname, size: req.file.size, type: req.file.mimetype });
  });
});

// 9. دریافت اعضای کانال
app.get("/api/chat/channels/:channelId/members", authMiddleware, async (req, res) => {
  try {
    const { channelId } = req.params;
    const result = await pool.query(
      `SELECT cm.user_id, u.full_name, u.email, u.role, cm.role AS member_role
       FROM chat_channel_members cm
       JOIN users u ON cm.user_id = u.id
       WHERE cm.channel_id = $1`,
      [channelId]
    );
    const members = result.rows.map((row) => ({
      id: row.user_id,
      user_id: row.user_id,
      username: row.email.split("@")[0],
      full_name: row.full_name || row.email,
      role: row.member_role,
      is_admin: row.member_role === "admin",
    }));
    res.json({ members });
  } catch (error) {
    console.error("Error getting members:", error);
    res.status(500).json({ error: "خطا در دریافت اعضا" });
  }
});

// 10. افزودن عضو
app.post("/api/chat/channels/:channelId/members", authMiddleware, async (req, res) => {
  try {
    const { channelId } = req.params;
    const { email } = req.body;
    const userRes = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: "کاربری با این ایمیل یافت نشد" });
    }
    const userId = userRes.rows[0].id;
    const exist = await pool.query(
      "SELECT 1 FROM chat_channel_members WHERE channel_id = $1 AND user_id = $2",
      [channelId, userId]
    );
    if (exist.rows.length > 0) {
      return res.status(400).json({ error: "کاربر قبلاً عضو این کانال است" });
    }
    await pool.query(
      "INSERT INTO chat_channel_members (channel_id, user_id, role) VALUES ($1, $2, 'member')",
      [channelId, userId]
    );
    const memberSocketId = onlineUsers.get(String(userId)) || onlineUsers.get(userId);
    if (memberSocketId) {
      const memberSocket = io.sockets.sockets.get(
        typeof memberSocketId === 'object' ? memberSocketId.socketId : memberSocketId
      );
      if (memberSocket) {
        memberSocket.join(`channel_${channelId}`);
        console.log(`🔔 User ${userId} live-joined channel_${channelId}`);
      }
    }
    res.json({ success: true });
  } catch (error) {
    console.error("Error adding member:", error);
    res.status(500).json({ error: "خطا در افزودن عضو" });
  }
});

// 11. حذف عضو
app.delete("/api/chat/channels/:channelId/members/:userId", authMiddleware, async (req, res) => {
  try {
    const { channelId, userId } = req.params;
    const adminCheck = await pool.query(
      "SELECT role FROM chat_channel_members WHERE channel_id = $1 AND user_id = $2",
      [channelId, req.user.id]
    );
    if (adminCheck.rows.length === 0 || adminCheck.rows[0].role !== "admin") {
      return res.status(403).json({ error: "شما اجازه حذف عضو را ندارید" });
    }
    await pool.query("DELETE FROM chat_channel_members WHERE channel_id = $1 AND user_id = $2", [
      channelId,
      userId,
    ]);
    res.json({ success: true });
  } catch (error) {
    console.error("Error removing member:", error);
    res.status(500).json({ error: "خطا در حذف عضو" });
  }
});

// 12. ویرایش کانال
app.patch("/api/chat/channels/:channelId", authMiddleware, async (req, res) => {
  try {
    const { channelId } = req.params;
    const { name } = req.body;
    if (!name || name.trim().length < 3) {
      return res.status(400).json({ error: "نام کانال حداقل ۳ کاراکتر باید باشد" });
    }
    await pool.query("UPDATE chat_channels SET name = $1 WHERE id = $2", [name.trim(), channelId]);
    res.json({ success: true });
  } catch (error) {
    console.error("Error updating channel:", error);
    res.status(500).json({ error: "خطا در ویرایش کانال" });
  }
});

// 13. آپلود عکس کانال
app.post(
  "/api/chat/channels/:channelId/avatar",
  authMiddleware,
  upload.single("avatar"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "فایلی ارسال نشده" });
      }
      const { channelId } = req.params;
      const avatarUrl = `/uploads/${req.file.filename}`;
      const columnCheck = await pool.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name='chat_channels' AND column_name='avatar_url'
      `);
      if (columnCheck.rows.length === 0) {
        await pool.query(`ALTER TABLE chat_channels ADD COLUMN avatar_url TEXT`);
      }
      await pool.query("UPDATE chat_channels SET avatar_url = $1 WHERE id = $2", [
        avatarUrl,
        channelId,
      ]);
      res.json({ url: avatarUrl });
    } catch (error) {
      console.error("Error uploading avatar:", error);
      res.status(500).json({ error: "خطا در آپلود عکس" });
    }
  }
);

// 14. حذف کانال
app.delete("/api/chat/channels/:channelId", authMiddleware, async (req, res) => {
  try {
    const { channelId } = req.params;
    await pool.query("DELETE FROM chat_channels WHERE id = $1", [channelId]);
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting channel:", error);
    res.status(500).json({ error: "خطا در حذف کانال" });
  }
});

// 15. دریافت پیام پین شده
app.get("/api/chat/channels/:channelId/pinned", authMiddleware, async (req, res) => {
  try {
    const { channelId } = req.params;
    const result = await pool.query(
      `SELECT m.id, m.content, m.created_at, u.full_name as sender_name
       FROM chat_messages m
       JOIN users u ON m.sender_id = u.id
       WHERE m.channel_id = $1 AND m.is_pinned = true
       ORDER BY m.created_at DESC LIMIT 1`,
      [channelId]
    );
    const pinned = result.rows[0] || null;
    res.json({
      pinned_message: pinned ? {
        id: pinned.id,
        content: pinned.content,
        sender_name: pinned.sender_name,
        pinned_at: pinned.created_at,
      } : null,
    });
  } catch (error) {
    console.error("Error getting pinned message:", error);
    res.status(500).json({ error: "خطا در دریافت پیام پین شده" });
  }
});

// 16. پین کردن پیام
app.post("/api/chat/channels/:channelId/pin", authMiddleware, async (req, res) => {
  try {
    const { channelId } = req.params;
    const { message_id } = req.body;
    if (!message_id) {
      return res.status(400).json({ error: "شناسه پیام الزامی است" });
    }
    const messageCheck = await pool.query(
      `SELECT id FROM chat_messages WHERE id = $1 AND channel_id = $2 AND is_deleted = false`,
      [message_id, channelId]
    );
    if (messageCheck.rows.length === 0) {
      return res.status(404).json({ error: "پیام در این کانال پیدا نشد" });
    }
    await pool.query("UPDATE chat_messages SET is_pinned = false WHERE channel_id = $1", [channelId]);
    await pool.query("UPDATE chat_messages SET is_pinned = true WHERE id = $1", [message_id]);
    io.to(`channel_${channelId}`).emit("chat_message_pinned", { channelId, messageId: message_id });
    res.json({ success: true });
  } catch (error) {
    console.error("Error pinning message:", error);
    res.status(500).json({ error: "خطا در پین کردن پیام" });
  }
});

// 16b. برداشتن پین
app.post("/api/chat/channels/:channelId/unpin", authMiddleware, async (req, res) => {
  try {
    const { channelId } = req.params;
    await pool.query("UPDATE chat_messages SET is_pinned = false WHERE channel_id = $1", [channelId]);
    io.to(`channel_${channelId}`).emit("chat_message_unpinned", { channelId });
    res.json({ success: true });
  } catch (error) {
    console.error("Error unpinning message:", error);
    res.status(500).json({ error: "خطا در برداشتن پین" });
  }
});

// 17. اضافه کردن واکنش (API)
app.post("/api/chat/reactions/:messageId", authMiddleware, async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;
    const userId = req.user.id;
    if (!emoji) {
      return res.status(400).json({ error: "ایموجی الزامی است" });
    }
    const messageCheck = await pool.query(
      `SELECT channel_id FROM chat_messages WHERE id = $1 AND is_deleted = false`,
      [messageId]
    );
    if (messageCheck.rows.length === 0) {
      return res.status(404).json({ error: "پیام پیدا نشد" });
    }
    await pool.query(
      `INSERT INTO chat_reactions (message_id, user_id, emoji)
       VALUES ($1, $2, $3) ON CONFLICT (message_id, user_id, emoji) DO NOTHING`,
      [messageId, userId, emoji]
    );
    const channelId = messageCheck.rows[0].channel_id;
    io.to(`channel_${channelId}`).emit("chat_reaction_added", { messageId, userId, emoji });
    res.json({ success: true });
  } catch (error) {
    console.error("POST /api/chat/reactions/:messageId error:", error);
    res.status(500).json({ error: "خطا در اضافه کردن واکنش" });
  }
});

// 18. حذف واکنش (API)
app.delete("/api/chat/reactions/:messageId", authMiddleware, async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;
    const userId = req.user.id;
    if (!emoji) {
      return res.status(400).json({ error: "ایموجی الزامی است" });
    }
    await pool.query(
      `DELETE FROM chat_reactions 
       WHERE message_id = $1 AND user_id = $2 AND emoji = $3`,
      [messageId, userId, emoji]
    );
    const channelResult = await pool.query(
      `SELECT channel_id FROM chat_messages WHERE id = $1`,
      [messageId]
    );
    if (channelResult.rows.length > 0) {
      const channelId = channelResult.rows[0].channel_id;
      io.to(`channel_${channelId}`).emit("chat_reaction_removed", { messageId, userId, emoji });
    }
    res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/chat/reactions/:messageId error:", error);
    res.status(500).json({ error: "خطا در حذف واکنش" });
  }
});

// 19. ویرایش پیام
app.patch("/api/chat/messages/:messageId", authMiddleware, async (req, res) => {
  try {
    const { messageId } = req.params;
    const { content } = req.body;
    const userId = req.user.id;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: "متن پیام الزامی است" });
    }
    const messageResult = await pool.query(
      `SELECT channel_id, sender_id FROM chat_messages WHERE id = $1 AND is_deleted = false`,
      [messageId]
    );
    if (messageResult.rows.length === 0) {
      return res.status(404).json({ error: "پیام پیدا نشد" });
    }
    const { channel_id: channelId, sender_id: senderId } = messageResult.rows[0];
    let canEdit = senderId === userId;
    if (!canEdit) {
      const adminCheck = await pool.query(
        `SELECT role FROM chat_channel_members WHERE channel_id = $1 AND user_id = $2`,
        [channelId, userId]
      );
      canEdit = adminCheck.rows.length > 0 && adminCheck.rows[0].role === "admin";
    }
    if (!canEdit) {
      return res.status(403).json({ error: "شما اجازه ویرایش این پیام را ندارید" });
    }
    const result = await pool.query(
      `UPDATE chat_messages
       SET content = $1, is_edited = true, updated_at = NOW()
       WHERE id = $2
       RETURNING id, channel_id, content, is_edited, updated_at`,
      [content.trim(), messageId]
    );
    const updated = result.rows[0];
    io.to(`channel_${channelId}`).emit("chat_message_edited", {
      messageId: updated.id,
      channelId: updated.channel_id,
      content: updated.content,
      is_edited: updated.is_edited,
      updated_at: updated.updated_at,
    });
    res.json({ message: updated });
  } catch (error) {
    console.error("PATCH /api/chat/messages/:messageId error:", error);
    res.status(500).json({ error: "خطا در ویرایش پیام" });
  }
});

// 20. حذف پیام (soft delete)
app.delete("/api/chat/messages/:messageId", authMiddleware, async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user.id;
    const messageResult = await pool.query(
      `SELECT channel_id, sender_id, parent_message_id FROM chat_messages WHERE id = $1 AND is_deleted = false`,
      [messageId]
    );
    if (messageResult.rows.length === 0) {
      return res.status(404).json({ error: "پیام پیدا نشد" });
    }
    const { channel_id: channelId, sender_id: senderId, parent_message_id: parentMessageId } = messageResult.rows[0];
    let canDelete = senderId === userId;
    if (!canDelete) {
      const adminCheck = await pool.query(
        `SELECT role FROM chat_channel_members WHERE channel_id = $1 AND user_id = $2`,
        [channelId, userId]
      );
      canDelete = adminCheck.rows.length > 0 && adminCheck.rows[0].role === "admin";
    }
    if (!canDelete) {
      return res.status(403).json({ error: "شما اجازه حذف این پیام را ندارید" });
    }
    await pool.query(
      `UPDATE chat_messages SET is_deleted = true, is_pinned = false WHERE id = $1`,
      [messageId]
    );
    let parentReplyCount = null;
    if (parentMessageId) {
      const updatedParent = await pool.query(
        `UPDATE chat_messages SET reply_count = GREATEST(reply_count - 1, 0) WHERE id = $1 RETURNING reply_count`,
        [parentMessageId]
      );
      parentReplyCount = updatedParent.rows[0]?.reply_count ?? null;
    }
    io.to(`channel_${channelId}`).emit("chat_message_deleted", {
      messageId,
      channelId,
      parentMessageId: parentMessageId || null,
      parentReplyCount,
    });
    res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/chat/messages/:messageId error:", error);
    res.status(500).json({ error: "خطا در حذف پیام" });
  }
});

// ============================================
// 📊 API های تحلیل
// ============================================
app.get("/api/phases/analysis", authMiddleware, async (req, res) => {
  try {
    const totalFeedbacks = await pool.query(`SELECT COUNT(*) as count FROM feedbacks`);
    const phaseStatus = await pool.query(`SELECT status, COUNT(*) as count FROM phases GROUP BY status`);
    const todayFeedbacks = await pool.query(`SELECT COUNT(*) as count FROM feedbacks WHERE created_at::date = NOW()::date`);
    const activeUsers = await pool.query(`SELECT COUNT(DISTINCT created_by) as count FROM feedbacks WHERE created_at::date = NOW()::date`);
    res.json({
      total_feedbacks: parseInt(totalFeedbacks.rows[0]?.count || '0'),
      phase_status: phaseStatus.rows,
      today_feedbacks: parseInt(todayFeedbacks.rows[0]?.count || '0'),
      active_users: parseInt(activeUsers.rows[0]?.count || '0'),
    });
  } catch (error) {
    console.error("GET /api/phases/analysis error:", error);
    res.status(500).json({ error: "خطا در دریافت تحلیل فاز" });
  }
});

app.post("/api/analyze", authMiddleware, async (req, res) => {
  try {
    const { data } = req.body;
    if (!data) {
      return res.status(400).json({ error: "داده‌ای برای تحلیل ارسال نشده" });
    }
    const analysis = `
📊 **تحلیل خودکار داده‌ها**

تعداد کل رکوردها: ${data.length || 0}

${data.length > 0 ? `
🔹 **نتیجه‌گیری کلی:**
- داده‌ها نشان می‌دهند که وضعیت فعلی پایدار است.
- بیشترین فراوانی مربوط به دسته "${data[0]?.category || 'نامشخص'}" است.
- نیاز به بررسی بیشتر در بخش "${data[0]?.issue || 'نامشخص'}" وجود دارد.

📈 **پیشنهادات:**
1. تمرکز روی رفع مشکلات پرتکرار
2. بهبود مستندات برای تیم پشتیبانی
3. پیگیری وضعیت فازهای فعال
` : `
🔹 **نتیجه‌گیری:**
هیچ داده‌ای برای تحلیل وجود ندارد. لطفاً ابتدا داده‌های کافی جمع‌آوری کنید.
`}
    `;
    res.json({ success: true, result: analysis.trim() });
  } catch (error) {
    console.error("POST /api/analyze error:", error);
    res.status(500).json({ success: false, error: "خطا در تحلیل داده‌ها", result: "خطا در ارتباط با سرویس تحلیل. لطفاً بعداً تلاش کنید." });
  }
});

// ============================================
// 📸 API های پروفایل
// ============================================
app.get("/api/profile", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(
      `SELECT id, user_id, full_name, email, avatar_url, bio, status_text, created_at, updated_at
       FROM profiles WHERE user_id = $1`,
      [userId]
    );
    if (result.rows.length === 0) {
      // 🔧 همینجا هم همون باگ بود: req.user.full_name همیشه undefined بود
      const userRow = await pool.query(`SELECT full_name FROM users WHERE id = $1`, [userId]);
      const newProfile = await pool.query(
        `INSERT INTO profiles (id, user_id, full_name, email, created_at)
         VALUES ($1, $2, $3, $4, NOW())
         RETURNING id, user_id, full_name, email, avatar_url, bio, status_text, created_at, updated_at`,
        [randomUUID(), userId, userRow.rows[0]?.full_name || req.user.email, req.user.email]
      );
      return res.json(newProfile.rows[0]);
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error("GET /api/profile error:", error);
    res.status(500).json({ error: "خطا در دریافت پروفایل" });
  }
});

const profileUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(__dirname, "uploads/profiles");
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const unique = `profile-${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
      cb(null, unique);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("فقط تصاویر مجاز هستند"), false);
    }
  },
});

app.post("/api/profile/avatar", authMiddleware, profileUpload.single("avatar"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "فایلی ارسال نشده" });
    }
    const userId = req.user.id;
    const avatarUrl = `/uploads/profiles/${req.file.filename}`;
    await pool.query(`UPDATE profiles SET avatar_url = $1, updated_at = NOW() WHERE user_id = $2`, [avatarUrl, userId]);
    res.json({ avatar_url: avatarUrl });
  } catch (error) {
    console.error("POST /api/profile/avatar error:", error);
    res.status(500).json({ error: "خطا در آپلود عکس" });
  }
});

app.put("/api/profile", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { full_name, bio, status_text } = req.body;
    const result = await pool.query(
      `UPDATE profiles 
       SET full_name = COALESCE($1, full_name),
           bio = COALESCE($2, bio),
           status_text = COALESCE($3, status_text),
           updated_at = NOW()
       WHERE user_id = $4
       RETURNING id, user_id, full_name, email, avatar_url, bio, status_text, created_at, updated_at`,
      [full_name, bio, status_text, userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "پروفایل یافت نشد" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error("PUT /api/profile error:", error);
    res.status(500).json({ error: "خطا در ویرایش پروفایل" });
  }
});

app.post("/api/profile/status", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { status_text } = req.body;
    await pool.query(`UPDATE profiles SET status_text = $1, updated_at = NOW() WHERE user_id = $2`, [status_text, userId]);
    res.json({ success: true });
  } catch (error) {
    console.error("POST /api/profile/status error:", error);
    res.status(500).json({ error: "خطا در به‌روزرسانی وضعیت" });
  }
});

app.delete("/api/profile/avatar", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const profile = await pool.query(`SELECT avatar_url FROM profiles WHERE user_id = $1`, [userId]);
    if (profile.rows.length > 0 && profile.rows[0].avatar_url) {
      const filePath = path.join(__dirname, profile.rows[0].avatar_url);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    await pool.query(`UPDATE profiles SET avatar_url = NULL, updated_at = NOW() WHERE user_id = $1`, [userId]);
    res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/profile/avatar error:", error);
    res.status(500).json({ error: "خطا در حذف عکس" });
  }
});

// ============================================
// 📢 NOTIFICATIONS API
// ============================================
app.get("/api/notifications", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(
      `SELECT 
        n.id, n.phase_id, n.title, n.message, n.created_at,
        p.title as phase_title,
        NOT (n.read_by @> $1::jsonb) as is_read
      FROM notifications n
      JOIN phases p ON p.id = n.phase_id
      ORDER BY n.created_at DESC
      LIMIT 50`,
      [JSON.stringify([userId])]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("GET /api/notifications error:", err);
    res.status(500).json({ error: "خطا در دریافت نوتیفیکیشن‌ها" });
  }
});

app.get("/api/notifications/unread", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(
      `SELECT 
        n.id, n.phase_id, n.title, n.message, n.created_at,
        p.title as phase_title
      FROM notifications n
      JOIN phases p ON p.id = n.phase_id
      WHERE NOT (n.read_by @> $1::jsonb)
      ORDER BY n.created_at DESC
      LIMIT 20`,
      [JSON.stringify([userId])]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("GET /api/notifications/unread error:", err);
    res.status(500).json({ error: "خطا در دریافت نوتیفیکیشن‌ها" });
  }
});

app.post("/api/notifications/:id/read", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    await pool.query(
      `UPDATE notifications 
       SET read_by = read_by || $1::jsonb
       WHERE id = $2`,
      [JSON.stringify([userId]), id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error("POST /api/notifications/:id/read error:", err);
    res.status(500).json({ error: "خطا در ثبت خوانده شده" });
  }
});

app.post("/api/notifications", authMiddleware, async (req, res) => {
  try {
    const { phaseId, title, message } = req.body;
    if (req.user.role !== "shiftlead") {
      return res.status(403).json({ error: "فقط سرشیفت‌ها می‌توانند نوتیفیکیشن ایجاد کنند" });
    }
    const result = await pool.query(
      `INSERT INTO notifications (phase_id, title, message, created_at, read_by)
       VALUES ($1, $2, $3, NOW(), $4) RETURNING *`,
      [phaseId, title, message, JSON.stringify([])]
    );
    const newNotification = {
      id: result.rows[0].id,
      phaseId: phaseId,
      title: title,
      message: message,
      timestamp: new Date().toISOString(),
    };
    broadcastNotification(newNotification);
    res.status(201).json({ success: true, notification: newNotification });
  } catch (err) {
    console.error("POST /api/notifications error:", err);
    res.status(500).json({ error: "خطا در ایجاد نوتیفیکیشن" });
  }
});

// ============================================
// 🔐 AUTH
// ============================================
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await pool.query("SELECT * FROM users WHERE email = $1 LIMIT 1", [email]);
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: "ایمیل یا رمز عبور اشتباه است" });
    }
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: "ایمیل یا رمز عبور اشتباه است" });
    }
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role || "agent" },
      JWT_SECRET,
      { expiresIn: "7d" }
    );
    try {
      await pool.query(`UPDATE user_sessions SET is_active = FALSE WHERE user_id = $1`, [user.id]);
      const sessionId = randomUUID();
      await pool.query(
        `INSERT INTO user_sessions (id, user_id, session_token, login_time, last_activity, is_active)
         VALUES ($1, $2, $3, NOW(), NOW(), TRUE)`,
        [sessionId, user.id, sessionId]
      );
    } catch (err) {
      console.error("Session creation error:", err);
    }
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name || null,
        role: user.role || "agent",
        created_at: user.created_at,
      },
    });
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    res.status(500).json({ error: "خطا در ورود" });
  }
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password, fullName } = req.body;
    const exists = await pool.query("SELECT id FROM users WHERE email = $1 LIMIT 1", [email]);
    if (exists.rows.length > 0) {
      return res.status(400).json({ error: "این ایمیل قبلاً ثبت شده است" });
    }
    const password_hash = await bcrypt.hash(password, 10);
    const id = randomUUID();
    const result = await pool.query(
      `INSERT INTO users (id, email, password_hash, full_name, role, created_at)
       VALUES ($1, $2, $3, $4, 'agent', NOW())
       RETURNING id, email, full_name, role, created_at`,
      [id, email, password_hash, fullName]
    );
    const user = result.rows[0];
    await pool.query(
      `INSERT INTO profiles (id, user_id, full_name, email)
       VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING`,
      [user.id, user.id, user.full_name || null, user.email]
    );
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "7d" }
    );
    try {
      const sessionId = randomUUID();
      await pool.query(
        `INSERT INTO user_sessions (id, user_id, session_token, login_time, last_activity, is_active)
         VALUES ($1, $2, $3, NOW(), NOW(), TRUE)`,
        [sessionId, user.id, sessionId]
      );
    } catch (err) {
      console.error("Session creation error:", err);
    }
    res.status(201).json({ token, user });
  } catch (err) {
    console.error("POST /api/auth/register error:", err);
    res.status(500).json({ error: err.message || "خطا در ثبت‌نام" });
  }
});

app.get("/api/auth/me", authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, email, full_name, role, created_at FROM users WHERE id = $1 LIMIT 1",
      [req.user.id]
    );
    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ error: "کاربر پیدا نشد" });
    }
    res.json(user);
  } catch (err) {
    console.error("GET /api/auth/me error:", err);
    res.status(500).json({ error: "خطا در دریافت اطلاعات کاربر" });
  }
});

// ============================================
// 📊 POLL ROUTES (عمومی) — برای جدول polls
// ============================================

// Helper: ساخت payload برای نظرسنجی عمومی (جدول polls)
async function buildPublicPollPayload(pollId, requestingUserId) {
  const pollRes = await pool.query(
    `SELECT p.*, u.email as creator_email 
     FROM polls p
     LEFT JOIN users u ON p.created_by = u.id
     WHERE p.id = $1`,
    [pollId]
  );
  if (pollRes.rows.length === 0) return null;
  const poll = pollRes.rows[0];

  const responsesRes = await pool.query(
    `SELECT * FROM poll_responses WHERE poll_id = $1`,
    [pollId]
  );
  const responses = responsesRes.rows;

  let options = [];
  try {
    options = typeof poll.options === 'string' ? JSON.parse(poll.options) : poll.options || [];
  } catch(e) {
    options = [];
  }

  const optionCounts = {};
  responses.forEach(r => {
    if (r.option_id) {
      optionCounts[r.option_id] = (optionCounts[r.option_id] || 0) + 1;
    }
  });

  const optionsWithVotes = options.map(opt => ({
    ...opt,
    vote_count: optionCounts[opt.id] || 0
  }));

  const myVotes = responses
    .filter(r => r.user_id === requestingUserId)
    .map(r => r.option_id)
    .filter(id => id !== null && id !== undefined);

  return {
    id: poll.id,
    question: poll.question,
    type: poll.type,
    options: optionsWithVotes,
    responses: responses.map(r => ({
      id: r.id,
      userId: r.user_id,
      userName: r.user_name,
      optionId: r.option_id,
      answerText: r.answer_text,
      fileUrl: r.file_url,
      fileName: r.file_name,
      comment: r.comment,
      createdAt: r.created_at,
    })),
    my_votes: myVotes,
    total_votes: responses.length,
    createdBy: poll.created_by,
    createdAt: poll.created_at,
    isActive: poll.is_active,
    allowMultipleVotes: poll.allow_multiple_votes,
  };
}

// دریافت نظرسنجی فعال (عمومی)
app.get("/api/polls/active", authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM polls 
       WHERE is_active = true 
       ORDER BY created_at DESC 
       LIMIT 1`
    );
    if (result.rows.length === 0) {
      return res.json(null);
    }
    const payload = await buildPublicPollPayload(result.rows[0].id, req.user.id);
    res.json(payload);
  } catch (error) {
    console.error("GET /api/polls/active error:", error);
    res.status(500).json({ error: "خطا در دریافت نظرسنجی فعال" });
  }
});

// تاریخچه نظرسنجی‌های عمومی
app.get("/api/polls/history", authMiddleware, async (req, res) => {
  try {
    const { limit = 10, offset = 0, search, startDate, endDate } = req.query;
    const values = [];
    let query = `
      SELECT p.*, u.email as creator_email,
             (SELECT COUNT(*) FROM poll_responses WHERE poll_id = p.id) as total_votes
      FROM polls p
      LEFT JOIN users u ON p.created_by = u.id
      WHERE p.is_active = false
    `;
    if (search) {
      values.push(`%${search}%`);
      query += ` AND p.question ILIKE $${values.length}`;
    }
    if (startDate) {
      values.push(startDate);
      query += ` AND p.created_at >= $${values.length}`;
    }
    if (endDate) {
      values.push(endDate);
      query += ` AND p.created_at <= $${values.length}`;
    }
    query += ` ORDER BY p.created_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`;
    values.push(parseInt(limit), parseInt(offset));

    const result = await pool.query(query, values);

    let countQuery = `
      SELECT COUNT(*) as total
      FROM polls p
      WHERE p.is_active = false
    `;
    const countParams = [];
    if (search) {
      countParams.push(`%${search}%`);
      countQuery += ` AND p.question ILIKE $${countParams.length}`;
    }
    if (startDate) {
      countParams.push(startDate);
      countQuery += ` AND p.created_at >= $${countParams.length}`;
    }
    if (endDate) {
      countParams.push(endDate);
      countQuery += ` AND p.created_at <= $${countParams.length}`;
    }
    const countRes = await pool.query(countQuery, countParams);
    const total = parseInt(countRes.rows[0].total);
    const hasMore = offset + result.rows.length < total;

    // برای هر poll، اطلاعات کامل رو با buildPublicPollPayload بگیر
    const pollsWithDetails = await Promise.all(
      result.rows.map(row => buildPublicPollPayload(row.id, req.user.id))
    );

    res.json({
      polls: pollsWithDetails,
      total,
      hasMore,
    });
  } catch (error) {
    console.error("GET /api/polls/history error:", error);
    res.status(500).json({ error: "خطا در دریافت تاریخچه نظرسنجی‌ها" });
  }
});

// ایجاد نظرسنجی عمومی
app.post("/api/polls", authMiddleware, async (req, res) => {
  try {
    const { question, type, options, allowMultipleVotes } = req.body;
    const userId = req.user.id;

    if (!question || question.trim() === "") {
      return res.status(400).json({ error: "سوال نظرسنجی الزامی است" });
    }
    if (type === "multiple" && (!options || options.length < 2)) {
      return res.status(400).json({ error: "حداقل ۲ گزینه برای نظرسنجی چندگزینه‌ای لازم است" });
    }

    let optionsJson = [];
    if (type === "multiple") {
      optionsJson = options.map((opt, idx) => {
        const text = typeof opt === 'string' ? opt : opt.text;
        return { id: String(idx), text: text.trim() };
      });
    } else if (type === "yesno") {
      optionsJson = [
        { id: "yes", text: "✅ بله" },
        { id: "no", text: "❌ خیر" }
      ];
    }

    const result = await pool.query(
      `INSERT INTO polls 
        (question, type, options, created_by, created_at, is_active, allow_multiple_votes)
       VALUES ($1, $2, $3, $4, NOW(), true, $5)
       RETURNING id`,
      [question.trim(), type, JSON.stringify(optionsJson), userId, allowMultipleVotes === true]
    );
    const pollId = result.rows[0].id;

    const payload = await buildPublicPollPayload(pollId, userId);
    res.status(201).json({ success: true, poll: payload });
  } catch (error) {
    console.error("❌ POST /api/polls error:", error);
    res.status(500).json({ 
      error: "خطا در ایجاد نظرسنجی",
      details: error.message,
    });
  }
});

// ثبت رای در نظرسنجی عمومی
app.post("/api/polls/:pollId/respond", authMiddleware, async (req, res) => {
  try {
    const { pollId } = req.params;
    const { optionId, answerText, fileUrl, fileName, comment } = req.body;
    const userId = req.user.id;

    const pollRes = await pool.query(
      `SELECT * FROM polls WHERE id = $1 AND is_active = true`,
      [pollId]
    );
    if (pollRes.rows.length === 0) {
      return res.status(404).json({ error: "نظرسنجی فعالی یافت نشد" });
    }
    const poll = pollRes.rows[0];

    if (!poll.allow_multiple_votes) {
      const existingVote = await pool.query(
        `SELECT id FROM poll_responses WHERE poll_id = $1 AND user_id = $2`,
        [pollId, userId]
      );
      if (existingVote.rows.length > 0) {
        return res.status(400).json({ error: "شما قبلاً در این نظرسنجی شرکت کرده‌اید" });
      }
    }

    const userRes = await pool.query(
      `SELECT email FROM users WHERE id = $1`,
      [userId]
    );
    const userName = userRes.rows[0]?.email || userId;

    await pool.query(
      `INSERT INTO poll_responses 
        (poll_id, user_id, user_name, option_id, answer_text, file_url, file_name, comment, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
      [pollId, userId, userName, optionId || null, answerText || null, fileUrl || null, fileName || null, comment || null]
    );

    const payload = await buildPublicPollPayload(pollId, userId);
    res.json({ success: true, poll: payload });
  } catch (error) {
    console.error("POST /api/polls/:pollId/respond error:", error);
    res.status(500).json({ error: "خطا در ثبت رأی", details: error.message });
  }
});

// بستن نظرسنجی عمومی
app.post("/api/polls/:pollId/close", authMiddleware, async (req, res) => {
  try {
    const { pollId } = req.params;
    const userId = req.user.id;

    const pollRes = await pool.query(
      `SELECT created_by FROM polls WHERE id = $1`,
      [pollId]
    );
    if (pollRes.rows.length === 0) {
      return res.status(404).json({ error: "نظرسنجی یافت نشد" });
    }
    if (pollRes.rows[0].created_by !== userId && req.user.role !== "admin" && req.user.role !== "supervisor") {
      return res.status(403).json({ error: "شما اجازه بستن این نظرسنجی را ندارید" });
    }

    await pool.query(`UPDATE polls SET is_active = false WHERE id = $1`, [pollId]);
    res.json({ success: true });
  } catch (error) {
    console.error("POST /api/polls/:pollId/close error:", error);
    res.status(500).json({ error: "خطا در بستن نظرسنجی", details: error.message });
  }
});

// ============================================
// 📊 CHAT POLL ROUTES (برای نظرسنجی داخل چت)
// ============================================

// Helper: ساخت payload برای نظرسنجی چت (جدول chat_polls)
async function buildChatPollPayload(pollId, requestingUserId) {
  const pollRes = await pool.query(
    `SELECT p.*, u.full_name as creator_name 
     FROM chat_polls p
     LEFT JOIN users u ON p.created_by = u.id
     WHERE p.id = $1`,
    [pollId]
  );
  if (pollRes.rows.length === 0) return null;
  const poll = pollRes.rows[0];

  const optionsRes = await pool.query(
    `SELECT o.id, o.text, o.position,
            COUNT(v.id)::int as vote_count
     FROM chat_poll_options o
     LEFT JOIN chat_poll_votes v ON v.option_id = o.id
     WHERE o.poll_id = $1
     GROUP BY o.id, o.text, o.position
     ORDER BY o.position`,
    [pollId]
  );

  const myVotesRes = await pool.query(
    `SELECT option_id FROM chat_poll_votes WHERE poll_id = $1 AND user_id = $2`,
    [pollId, requestingUserId]
  );
  const myVotes = myVotesRes.rows.map(r => r.option_id);

  const totalVotes = optionsRes.rows.reduce((s, o) => s + o.vote_count, 0);

  return {
    ...poll,
    options: optionsRes.rows,
    my_votes: myVotes,
    total_votes: totalVotes,
  };
}

// Helper: دریافت poll از روی message_id
async function buildChatPollPayloadFromMessage(messageId, requestingUserId) {
  const pollFromMsg = await pool.query(
    `SELECT id FROM chat_polls WHERE message_id = $1`,
    [messageId]
  );
  if (pollFromMsg.rows.length === 0) return null;
  return buildChatPollPayload(pollFromMsg.rows[0].id, requestingUserId);
}

// ============================================
// 🆕 مسیرهای نظرسنجی چت (اضافه شد)
// ============================================

// 1️⃣ ساخت نظرسنجی جدید در یک کانال چت
app.post("/api/chat/channels/:channelId/polls", authMiddleware, async (req, res) => {
  try {
    const { channelId } = req.params;
    const { question, options, is_multiple_choice, is_anonymous } = req.body;
    const userId = req.user.id;

    if (!question || !options || options.length < 2) {
      return res.status(400).json({ error: "سوال و حداقل دو گزینه الزامی است" });
    }

    // بررسی عضویت کاربر در کانال
    const member = await pool.query(
      `SELECT 1 FROM chat_channel_members WHERE channel_id = $1 AND user_id = $2`,
      [channelId, userId]
    );
    if (member.rows.length === 0) {
      return res.status(403).json({ error: "شما عضو این کانال نیستید" });
    }

    // ایجاد نظرسنجی
    const pollResult = await pool.query(
      `INSERT INTO chat_polls (channel_id, question, is_multiple_choice, is_anonymous, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [channelId, question, !!is_multiple_choice, !!is_anonymous, userId]
    );
    const pollId = pollResult.rows[0].id;

    // اضافه کردن گزینه‌ها
    for (let i = 0; i < options.length; i++) {
      await pool.query(
        `INSERT INTO chat_poll_options (poll_id, text, position) VALUES ($1, $2, $3)`,
        [pollId, options[i].trim(), i + 1]
      );
    }

    // ایجاد یک پیام از نوع poll در همان کانال
    const msgResult = await pool.query(
      `INSERT INTO chat_messages (channel_id, sender_id, content, message_type)
       VALUES ($1, $2, $3, 'poll') RETURNING id`,
      [channelId, userId, `📊 نظرسنجی: ${question}`]
    );
    const messageId = msgResult.rows[0].id;

    // ارتباط پیام با نظرسنجی
    await pool.query(`UPDATE chat_polls SET message_id = $1 WHERE id = $2`, [messageId, pollId]);

    // گرفتن payload کامل
    const payload = await buildChatPollPayload(pollId, userId);
    if (!payload) throw new Error("خطا در دریافت اطلاعات نظرسنجی");

    // ارسال از طریق socket به همه‌ی اعضای کانال
    io.to(`channel_${channelId}`).emit("chat_poll_created", {
      channelId,
      poll: payload,
      messageId,
    });

    res.status(201).json({ poll: payload, messageId });
  } catch (error) {
    console.error("❌ POST /api/chat/channels/:channelId/polls error:", error);
    res.status(500).json({ error: "خطا در ساخت نظرسنجی", details: error.message });
  }
});

// 2️⃣ رای دادن به نظرسنجی چت
app.post("/api/chat/polls/:pollId/vote", authMiddleware, async (req, res) => {
  try {
    const { pollId } = req.params;
    const { option_ids } = req.body;
    const userId = req.user.id;

    if (!option_ids || !Array.isArray(option_ids) || option_ids.length === 0) {
      return res.status(400).json({ error: "حداقل یک گزینه انتخاب کنید" });
    }

    const poll = await pool.query(
      `SELECT * FROM chat_polls WHERE id = $1`,
      [pollId]
    );
    if (poll.rows.length === 0) return res.status(404).json({ error: "نظرسنجی یافت نشد" });
    if (poll.rows[0].is_closed) return res.status(400).json({ error: "نظرسنجی بسته شده است" });

    const pollData = poll.rows[0];

    // بررسی گزینه‌ها
    const optionsRes = await pool.query(
      `SELECT id FROM chat_poll_options WHERE poll_id = $1 AND id = ANY($2::uuid[])`,
      [pollId, option_ids]
    );
    if (optionsRes.rows.length !== option_ids.length) {
      return res.status(400).json({ error: "یک یا چند گزینه نامعتبر است" });
    }

    // اگر چند انتخابی نیست و بیش از یک گزینه انتخاب شده
    if (!pollData.is_multiple_choice && option_ids.length > 1) {
      return res.status(400).json({ error: "این نظرسنجی تک‌انتخابی است" });
    }

    // حذف رای‌های قبلی کاربر (در صورت وجود)
    await pool.query(`DELETE FROM chat_poll_votes WHERE poll_id = $1 AND user_id = $2`, [pollId, userId]);

    // ثبت رای‌های جدید
    for (const optId of option_ids) {
      await pool.query(
        `INSERT INTO chat_poll_votes (poll_id, option_id, user_id) VALUES ($1, $2, $3)`,
        [pollId, optId, userId]
      );
    }

    // دریافت اطلاعات به‌روز
    const updatedPayload = await buildChatPollPayload(pollId, userId);
    if (!updatedPayload) throw new Error("خطا در دریافت اطلاعات به‌روز");

    // ارسال به‌روزرسانی از طریق socket
    io.to(`channel_${pollData.channel_id}`).emit("chat_poll_updated", {
      channelId: pollData.channel_id,
      poll: updatedPayload,
    });

    res.json({ poll: updatedPayload });
  } catch (error) {
    console.error("❌ POST /api/chat/polls/:pollId/vote error:", error);
    res.status(500).json({ error: "خطا در ثبت رای", details: error.message });
  }
});

// 3️⃣ پس گرفتن رای
app.delete("/api/chat/polls/:pollId/vote", authMiddleware, async (req, res) => {
  try {
    const { pollId } = req.params;
    const userId = req.user.id;

    const poll = await pool.query(`SELECT channel_id, is_closed FROM chat_polls WHERE id = $1`, [pollId]);
    if (poll.rows.length === 0) return res.status(404).json({ error: "نظرسنجی یافت نشد" });
    if (poll.rows[0].is_closed) return res.status(400).json({ error: "نظرسنجی بسته شده است" });

    await pool.query(`DELETE FROM chat_poll_votes WHERE poll_id = $1 AND user_id = $2`, [pollId, userId]);

    const updatedPayload = await buildChatPollPayload(pollId, userId);
    if (updatedPayload) {
      io.to(`channel_${poll.rows[0].channel_id}`).emit("chat_poll_updated", {
        channelId: poll.rows[0].channel_id,
        poll: updatedPayload,
      });
    }

    res.json({ success: true, poll: updatedPayload });
  } catch (error) {
    console.error("❌ DELETE /api/chat/polls/:pollId/vote error:", error);
    res.status(500).json({ error: "خطا در پس گرفتن رای", details: error.message });
  }
});

// 4️⃣ بستن نظرسنجی (فقط ادمین)
app.patch("/api/chat/polls/:pollId/close", authMiddleware, async (req, res) => {
  try {
    const { pollId } = req.params;
    const userId = req.user.id;

    const poll = await pool.query(
      `SELECT cp.channel_id, cp.is_closed, ccm.role
       FROM chat_polls cp
       JOIN chat_channel_members ccm ON ccm.channel_id = cp.channel_id AND ccm.user_id = $1
       WHERE cp.id = $2`,
      [userId, pollId]
    );

    if (poll.rows.length === 0) return res.status(404).json({ error: "نظرسنجی یا دسترسی یافت نشد" });
    if (poll.rows[0].role !== "admin") {
      return res.status(403).json({ error: "فقط ادمین کانال می‌تواند نظرسنجی را ببندد" });
    }
    if (poll.rows[0].is_closed) return res.status(400).json({ error: "نظرسنجی قبلاً بسته شده است" });

    await pool.query(`UPDATE chat_polls SET is_closed = true WHERE id = $1`, [pollId]);

    const updatedPayload = await buildChatPollPayload(pollId, userId);
    if (updatedPayload) {
      io.to(`channel_${poll.rows[0].channel_id}`).emit("chat_poll_updated", {
        channelId: poll.rows[0].channel_id,
        poll: updatedPayload,
      });
    }

    res.json({ success: true, poll: updatedPayload });
  } catch (error) {
    console.error("❌ PATCH /api/chat/polls/:pollId/close error:", error);
    res.status(500).json({ error: "خطا در بستن نظرسنجی", details: error.message });
  }
});

// ============================================
// 🚀 START SERVER
// ============================================
const PORT = process.env.PORT || 3001;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ Server running on http://0.0.0.0:${PORT}`);
  console.log(`✅ Access from network: http://84.241.51.65:${PORT}`);
  console.log(`✅ WebSocket (Socket.IO) is ready`);
  console.log(`📊 Public poll endpoints: /api/polls/active, /api/polls/history, POST /api/polls, etc.`);
  console.log(`💬 Chat poll endpoints are integrated with chat messages.`);
});

process.on("uncaughtException", (err) => {
  console.error("💥 Uncaught Exception:", err);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("💥 Unhandled Rejection at:", promise, "reason:", reason);
});