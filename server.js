'use strict';

require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const app = require('./src/app');
const { connectDB, sequelize } = require('./src/config/database');

const PORT = process.env.PORT || 3000;

// ─── HTTP Server ─────────────────────────────────────────────────────────────
const server = http.createServer(app);

// ─── Socket.IO Setup (Real-Time Notifications) ───────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || '*',
    methods: ['GET', 'POST'],
  },
});

// Authenticate Socket connections via JWT
io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  if (!token) return next(new Error('Authentication error: no token'));

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = decoded;
    next();
  } catch {
    next(new Error('Authentication error: invalid token'));
  }
});

io.on('connection', (socket) => {
  const userId = socket.user?.id;
  if (userId) {
    // Join a personal room so we can push notifications to a specific user
    socket.join(`user:${userId}`);
    console.log(`🔌 Socket connected: user ${userId}`);
  }

  socket.on('disconnect', () => {
    console.log(`🔌 Socket disconnected: user ${userId}`);
  });
});

// Make io available to controllers via app.set
app.set('io', io);

// ─── Bootstrap ───────────────────────────────────────────────────────────────
const start = async () => {
  await connectDB();

  // Sync all Sequelize models to the database
  // use { alter: true } in development to auto-migrate column changes
  await sequelize.sync({ alter: process.env.NODE_ENV === 'development' });
  console.log('✅ Database models synced.');

  server.listen(PORT, () => {
    console.log(`🚀 TaskFlow API running on http://localhost:${PORT}`);
    console.log(`📡 Socket.IO ready for real-time connections`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV}`);
  });
};

start().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
