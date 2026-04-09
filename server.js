const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

// ── App Setup ──────────────────────────────────────────────
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 50 * 1024 * 1024 // 50 MB
});

const PORT = process.env.PORT || 3000;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// ── Static Files ───────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadsDir));

// ── File Upload (Multer) ───────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = `${Date.now()}-${uuidv4().slice(0, 8)}${ext}`;
    cb(null, name);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 } // 50 MB
});

app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  const fileUrl = `/uploads/${req.file.filename}`;
  const fileType = getFileCategory(req.file.mimetype);
  res.json({
    url: fileUrl,
    originalName: req.file.originalname,
    size: req.file.size,
    type: fileType,
    mimetype: req.file.mimetype
  });
});

function getFileCategory(mimetype) {
  if (mimetype.startsWith('image/')) return 'image';
  if (mimetype.startsWith('video/')) return 'video';
  if (mimetype.startsWith('audio/')) return 'audio';
  return 'file';
}

// ── In-Memory Store ────────────────────────────────────────
// rooms: Map<roomId, { code, name, users: Map<socketId, username>, messages: [] }>
const rooms = new Map();

function generateCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// ── Socket.IO Events ──────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`✦ Connected: ${socket.id}`);

  // ── Create Room ──
  socket.on('create-room', ({ username, roomName }, callback) => {
    const roomId = uuidv4().slice(0, 8);
    const code = generateCode();
    const room = {
      id: roomId,
      code,
      name: roomName || `Room ${roomId}`,
      users: new Map(),
      messages: []
    };
    room.users.set(socket.id, username);
    rooms.set(roomId, room);

    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.data.username = username;

    const systemMsg = {
      id: uuidv4(),
      type: 'system',
      content: `${username} created the room`,
      timestamp: Date.now()
    };
    room.messages.push(systemMsg);

    callback({
      success: true,
      roomId,
      code,
      roomName: room.name,
      messages: room.messages,
      users: Array.from(room.users.values())
    });

    socket.to(roomId).emit('user-joined', { username, users: Array.from(room.users.values()), message: systemMsg });
    console.log(`✦ Room created: ${roomId} by ${username}`);
  });

  // ── Join Room ──
  socket.on('join-room', ({ roomId, code, username }, callback) => {
    const room = rooms.get(roomId);
    if (!room) {
      return callback({ success: false, error: 'Room not found. Check the Room ID.' });
    }
    if (room.code !== code.toUpperCase()) {
      return callback({ success: false, error: 'Invalid room code.' });
    }

    room.users.set(socket.id, username);
    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.data.username = username;

    const systemMsg = {
      id: uuidv4(),
      type: 'system',
      content: `${username} joined the room`,
      timestamp: Date.now()
    };
    room.messages.push(systemMsg);

    callback({
      success: true,
      roomId,
      code: room.code,
      roomName: room.name,
      messages: room.messages,
      users: Array.from(room.users.values())
    });

    socket.to(roomId).emit('user-joined', { username, users: Array.from(room.users.values()), message: systemMsg });
    console.log(`✦ ${username} joined room ${roomId}`);
  });

  // ── Send Message ──
  socket.on('send-message', ({ content, media }, callback) => {
    const roomId = socket.data.roomId;
    const username = socket.data.username;
    if (!roomId || !rooms.has(roomId)) return;

    const room = rooms.get(roomId);
    const message = {
      id: uuidv4(),
      type: media ? 'media' : 'text',
      sender: username,
      content: content || '',
      media: media || null,    // { url, originalName, size, type, mimetype }
      timestamp: Date.now()
    };
    room.messages.push(message);

    // Keep only last 500 messages
    if (room.messages.length > 500) {
      room.messages = room.messages.slice(-500);
    }

    io.to(roomId).emit('new-message', message);
    if (callback) callback({ success: true, messageId: message.id });
  });

  // ── Typing Indicator ──
  socket.on('typing', (isTyping) => {
    const roomId = socket.data.roomId;
    const username = socket.data.username;
    if (!roomId) return;
    socket.to(roomId).emit('user-typing', { username, isTyping });
  });

  // ── Disconnect ──
  socket.on('disconnect', () => {
    const roomId = socket.data.roomId;
    const username = socket.data.username;
    if (roomId && rooms.has(roomId)) {
      const room = rooms.get(roomId);
      room.users.delete(socket.id);

      const systemMsg = {
        id: uuidv4(),
        type: 'system',
        content: `${username} left the room`,
        timestamp: Date.now()
      };
      room.messages.push(systemMsg);
      io.to(roomId).emit('user-left', { username, users: Array.from(room.users.values()), message: systemMsg });

      // Remove room if empty
      if (room.users.size === 0) {
        rooms.delete(roomId);
        console.log(`✦ Room ${roomId} removed (empty)`);
      }
    }
    console.log(`✦ Disconnected: ${socket.id}`);
  });
});

// ── Start Server ───────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`\n  ╔══════════════════════════════════════╗`);
  console.log(`  ║   🔒 VaultChat running on port ${PORT}   ║`);
  console.log(`  ╚══════════════════════════════════════╝\n`);
});
