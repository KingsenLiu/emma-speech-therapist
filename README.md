# Emma 言语治疗师预约系统

Emma 的个人简介与在线预约系统，支持用户注册、登录、选择时段预约。

## 功能

- **个人简介**：Emma 的教育背景、工作经历、联系方式
- **用户注册/登录**：手机号 + 密码
- **在线预约**：选择日期和时段，预约 Emma 的诊疗时间
- **我的预约**：查看预约记录，取消未开始的预约

## 本地运行

```bash
cd emma-speech-therapist
npm install
npm start
```

浏览器访问：http://localhost:3000

## 部署到公网（生成可分享链接）

### 方式一：Railway（推荐，免费）

1. 注册 [Railway](https://railway.app)
2. 新建项目 → Deploy from GitHub（或上传代码）
3. 添加环境变量：`SESSION_SECRET`（随机字符串）
4. 部署后获得公网链接，如 `https://xxx.railway.app`

### 方式二：Render（免费）

1. 注册 [Render](https://render.com)
2. New → Web Service，连接 GitHub 仓库
3. Build Command: `npm install`
4. Start Command: `npm start`
5. 添加环境变量 `SESSION_SECRET`
6. 部署后获得链接，如 `https://xxx.onrender.com`

### 方式三：本地 + ngrok（快速测试）

```bash
npm start
# 另开终端
ngrok http 3000
```

ngrok 会生成临时公网链接，可分享给他人访问。

## 技术栈

- Node.js + Express
- SQLite（better-sqlite3）
- bcryptjs（密码加密）
- express-session（会话）

## 文件结构

```
emma-speech-therapist/
├── server.js          # 后端服务
├── package.json
├── emma_booking.db    # 数据库（运行后自动创建）
└── public/
    ├── index.html     # 首页/简介
    ├── login.html     # 登录
    ├── register.html  # 注册
    ├── book.html      # 预约
    ├── my-appointments.html
    ├── css/style.css
    └── js/app.js
```
