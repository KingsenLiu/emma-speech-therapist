const express = require('express');
const session = require('express-session');
const path = require('path');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;

// 数据库初始化
const db = new Database('emma_booking.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time TEXT NOT NULL,
    duration INTEGER DEFAULT 60,
    notes TEXT,
    status TEXT DEFAULT 'confirmed',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);
  CREATE INDEX IF NOT EXISTS idx_appointments_user ON appointments(user_id);
`);

// 中间件
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: process.env.SESSION_SECRET || 'emma-booking-secret-2025',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 7 * 24 * 60 * 60 * 1000 }
}));

// 认证中间件
const requireAuth = (req, res, next) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '请先登录' });
  }
  next();
};

// ============ 页面路由 ============
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'register.html'));
});

app.get('/book', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'book.html'));
});

app.get('/my-appointments', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'my-appointments.html'));
});

// ============ API 路由 ============

// 用户注册
app.post('/api/register', (req, res) => {
  try {
    const { name, phone, email, password } = req.body;
    if (!name || !phone || !email || !password) {
      return res.status(400).json({ error: '请填写所有必填项' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: '密码至少6位' });
    }
    const hashedPassword = bcrypt.hashSync(password, 10);
    const stmt = db.prepare('INSERT INTO users (name, phone, email, password) VALUES (?, ?, ?, ?)');
    stmt.run(name, phone, email, hashedPassword);
    res.json({ success: true, message: '注册成功' });
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(400).json({ error: '该手机号或邮箱已注册' });
    }
    res.status(500).json({ error: '注册失败' });
  }
});

// 用户登录
app.post('/api/login', (req, res) => {
  const { phone, password } = req.body;
  if (!phone || !password) {
    return res.status(400).json({ error: '请填写手机号和密码' });
  }
  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: '手机号或密码错误' });
  }
  req.session.userId = user.id;
  req.session.userName = user.name;
  res.json({ success: true, user: { id: user.id, name: user.name, phone: user.phone } });
});

// 登出
app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// 获取当前用户
app.get('/api/me', (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '未登录' });
  }
  const user = db.prepare('SELECT id, name, phone, email FROM users WHERE id = ?').get(req.session.userId);
  res.json(user);
});

// 获取可预约时间段
// Emma 工作时间：周一至周六 9:00-18:00，每60分钟一个时段
app.get('/api/available-slots', (req, res) => {
  const { date } = req.query;
  if (!date) {
    return res.status(400).json({ error: '请选择日期' });
  }
  const slots = [];
  const startHour = 9, endHour = 18;
  const dayOfWeek = new Date(date).getDay(); // 0=周日, 1=周一...
  if (dayOfWeek === 0) {
    return res.json({ slots: [] }); // 周日休息
  }
  for (let h = startHour; h < endHour; h++) {
    slots.push(`${String(h).padStart(2, '0')}:00`);
  }
  const booked = db.prepare(
    'SELECT appointment_time FROM appointments WHERE appointment_date = ? AND status = ?'
  ).all(date, 'confirmed');
  const bookedTimes = new Set(booked.map(r => r.appointment_time));
  const available = slots.filter(t => !bookedTimes.has(t));
  res.json({ slots: available });
});

// 创建预约
app.post('/api/appointments', requireAuth, (req, res) => {
  try {
    const { date, time, notes } = req.body;
    if (!date || !time) {
      return res.status(400).json({ error: '请选择日期和时间' });
    }
    const booked = db.prepare(
      'SELECT id FROM appointments WHERE appointment_date = ? AND appointment_time = ? AND status = ?'
    ).get(date, time, 'confirmed');
    if (booked) {
      return res.status(400).json({ error: '该时段已被预约' });
    }
    const stmt = db.prepare(
      'INSERT INTO appointments (user_id, appointment_date, appointment_time, notes) VALUES (?, ?, ?, ?)'
    );
    stmt.run(req.session.userId, date, time, notes || '');
    res.json({ success: true, message: '预约成功' });
  } catch (err) {
    res.status(500).json({ error: '预约失败' });
  }
});

// 获取我的预约
app.get('/api/my-appointments', requireAuth, (req, res) => {
  const appointments = db.prepare(`
    SELECT id, appointment_date, appointment_time, duration, notes, status, created_at
    FROM appointments WHERE user_id = ? ORDER BY appointment_date DESC, appointment_time DESC
  `).all(req.session.userId);
  res.json(appointments);
});

// 取消预约
app.delete('/api/appointments/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const result = db.prepare('DELETE FROM appointments WHERE id = ? AND user_id = ?').run(id, req.session.userId);
  if (result.changes === 0) {
    return res.status(404).json({ error: '预约不存在或已被取消' });
  }
  res.json({ success: true });
});

// 启动服务
app.listen(PORT, () => {
  console.log(`Emma 预约系统已启动: http://localhost:${PORT}`);
});
