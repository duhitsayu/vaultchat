# 🔒 VaultChat

> Private rooms. Secret codes. Real-time chat with media sharing.

A cloud-ready real-time chat application with private rooms, secret access codes, and media sharing (images, videos, audio, files).

---

## ✨ Features

- **Private Rooms** — Create rooms with auto-generated secret codes
- **Real-time Messaging** — Instant message delivery via WebSockets
- **Media Sharing** — Send images, videos, audio, and files (up to 50 MB)
- **Typing Indicators** — See when someone is typing
- **Image Lightbox** — Click images to view full-size
- **Responsive Design** — Works on desktop & mobile
- **Cloud-Ready** — Dockerfile included, deploy anywhere

---

## 🚀 Quick Start

### Local Development

```bash
# Install dependencies
npm install

# Start the server
npm start

# Or with auto-reload
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Docker

```bash
# Build and run
docker compose up --build -d

# Or without compose
docker build -t vaultchat .
docker run -p 3000:3000 vaultchat
```

---

## 🌐 Deploy to Cloud

### Railway / Render / Fly.io

1. Push this repo to GitHub
2. Connect to Railway/Render/Fly.io
3. It will auto-detect the Dockerfile
4. Set `PORT=3000` env variable if needed
5. Deploy!

### Any VPS (DigitalOcean, AWS, etc.)

```bash
git clone <your-repo>
cd vaultchat
docker compose up -d
```

---

## 🏗 Architecture

```
vaultchat/
├── server.js          # Express + Socket.IO backend
├── public/
│   ├── index.html     # Single-page UI
│   ├── style.css      # Dark glassmorphism theme
│   └── app.js         # Client-side logic
├── uploads/           # Uploaded media files
├── Dockerfile         # Container config
├── docker-compose.yml # Compose config
└── package.json
```

**Stack:** Node.js · Express · Socket.IO · Multer · Vanilla JS

---

## 🔐 How It Works

1. **Create a Room** — Enter your name, click "Create Room"
2. **Share the Code** — Send the Room ID + Secret Code to friends
3. **Join** — Friends enter the Room ID + Code to join
4. **Chat** — Send messages and media in real-time
5. **Leave** — Click "Leave Room" when done

> Messages are stored in-memory. They persist as long as the server is running.

---

## License

MIT
