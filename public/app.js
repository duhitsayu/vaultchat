/* ═══════════════════════════════════════════════════════
   VaultChat — Client Application
   ═══════════════════════════════════════════════════════ */

(() => {
  'use strict';

  // ── Elements ────────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const landingView   = $('#landing-view');
  const chatView      = $('#chat-view');
  const sidebar       = $('#sidebar');

  // Landing
  const usernameInput  = $('#username-input');
  const roomNameInput  = $('#room-name-input');
  const roomIdInput    = $('#room-id-input');
  const roomCodeInput  = $('#room-code-input');
  const btnCreate      = $('#btn-create');
  const btnJoin        = $('#btn-join');
  const tabCreate      = $('#tab-create');
  const tabJoin        = $('#tab-join');
  const panelCreate    = $('#panel-create');
  const panelJoin      = $('#panel-join');
  const errorMsg       = $('#error-msg');

  // Chat
  const roomNameDisplay   = $('#room-name-display');
  const roomIdDisplay     = $('#room-id-display');
  const roomCodeDisplay   = $('#room-code-display');
  const topbarRoomName    = $('#topbar-room-name');
  const topbarUserCount   = $('#topbar-user-count');
  const userCount         = $('#user-count');
  const userListEl        = $('#user-list');
  const messagesList      = $('#messages-list');
  const messagesContainer = $('#messages-container');
  const typingIndicator   = $('#typing-indicator');
  const messageInput      = $('#message-input');
  const btnSend           = $('#btn-send');
  const btnAttach         = $('#btn-attach');
  const fileInput         = $('#file-input');
  const btnLeave          = $('#btn-leave');
  const btnCopyCode       = $('#btn-copy-code');
  const btnToggleSidebar  = $('#btn-toggle-sidebar');
  const btnOpenSidebar    = $('#btn-open-sidebar');
  const uploadOverlay     = $('#upload-overlay');
  const uploadProgressFill = $('#upload-progress-fill');
  const toastContainer    = $('#toast-container');

  // ── State ───────────────────────────────────────────
  let socket = null;
  let currentRoom = null;
  let myUsername = '';
  let typingTimeout = null;

  // Avatar colors
  const avatarColors = [
    '#7c3aed', '#6d28d9', '#4f46e5', '#2563eb',
    '#0891b2', '#059669', '#d97706', '#dc2626',
    '#db2777', '#9333ea', '#4338ca', '#0d9488'
  ];

  function getAvatarColor(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return avatarColors[Math.abs(hash) % avatarColors.length];
  }

  // ── Tab Switching ───────────────────────────────────
  tabCreate.addEventListener('click', () => switchTab('create'));
  tabJoin.addEventListener('click', () => switchTab('join'));

  function switchTab(tab) {
    tabCreate.classList.toggle('active', tab === 'create');
    tabJoin.classList.toggle('active', tab === 'join');
    panelCreate.classList.toggle('active', tab === 'create');
    panelJoin.classList.toggle('active', tab === 'join');
    errorMsg.textContent = '';
  }

  // ── Socket Connection ───────────────────────────────
  function connectSocket() {
    socket = io();

    socket.on('connect', () => {
      console.log('✦ Connected to VaultChat');
    });

    socket.on('new-message', (message) => {
      renderMessage(message);
      scrollToBottom();
    });

    socket.on('user-joined', ({ username, users, message }) => {
      updateUserList(users);
      if (message) {
        renderMessage(message);
        scrollToBottom();
      }
      if (username !== myUsername) {
        showToast(`${username} joined the room`, 'info');
      }
    });

    socket.on('user-left', ({ username, users, message }) => {
      updateUserList(users);
      if (message) {
        renderMessage(message);
        scrollToBottom();
      }
      showToast(`${username} left the room`, 'info');
    });

    socket.on('user-typing', ({ username, isTyping }) => {
      if (isTyping) {
        typingIndicator.textContent = `${username} is typing…`;
      } else {
        typingIndicator.textContent = '';
      }
    });

    socket.on('disconnect', () => {
      showToast('Disconnected from server', 'error');
    });

    socket.on('connect_error', () => {
      showToast('Connection error', 'error');
    });
  }

  // ── Create Room ─────────────────────────────────────
  btnCreate.addEventListener('click', () => {
    const username = usernameInput.value.trim();
    if (!username) return showError('Please enter your name');

    connectSocket();
    myUsername = username;

    socket.emit('create-room', {
      username,
      roomName: roomNameInput.value.trim()
    }, (res) => {
      if (res.success) {
        currentRoom = res;
        enterChat(res);
        showToast('Room created! Share the code with friends.', 'success');
      } else {
        showError(res.error);
      }
    });
  });

  // ── Join Room ───────────────────────────────────────
  btnJoin.addEventListener('click', () => {
    const username = usernameInput.value.trim();
    const roomId = roomIdInput.value.trim();
    const code = roomCodeInput.value.trim();

    if (!username) return showError('Please enter your name');
    if (!roomId) return showError('Please enter the Room ID');
    if (!code) return showError('Please enter the secret code');

    connectSocket();
    myUsername = username;

    socket.emit('join-room', { roomId, code, username }, (res) => {
      if (res.success) {
        currentRoom = res;
        enterChat(res);
        showToast(`Joined ${res.roomName}!`, 'success');
      } else {
        showError(res.error);
        socket.disconnect();
      }
    });
  });

  // ── Enter Chat View ─────────────────────────────────
  function enterChat(room) {
    landingView.classList.remove('active');
    chatView.classList.add('active');

    roomNameDisplay.textContent = room.roomName;
    topbarRoomName.textContent = room.roomName;
    roomIdDisplay.textContent = `ID: ${room.roomId}`;
    roomCodeDisplay.textContent = room.code;

    updateUserList(room.users);
    messagesList.innerHTML = '';

    // Render existing messages
    if (room.messages && room.messages.length) {
      room.messages.forEach(msg => renderMessage(msg));
      scrollToBottom(false);
    }

    messageInput.focus();
  }

  // ── Leave Room ──────────────────────────────────────
  btnLeave.addEventListener('click', () => {
    if (socket) socket.disconnect();
    chatView.classList.remove('active');
    landingView.classList.add('active');
    currentRoom = null;
    myUsername = '';
    messagesList.innerHTML = '';
    errorMsg.textContent = '';
    sidebar.classList.remove('open');
  });

  // ── Sidebar Toggle ─────────────────────────────────
  btnToggleSidebar.addEventListener('click', () => {
    sidebar.classList.remove('open');
  });
  btnOpenSidebar.addEventListener('click', () => {
    sidebar.classList.add('open');
  });
  // Close sidebar on outside click (mobile)
  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 768 &&
        sidebar.classList.contains('open') &&
        !sidebar.contains(e.target) &&
        e.target !== btnOpenSidebar) {
      sidebar.classList.remove('open');
    }
  });

  // ── Copy Code ──────────────────────────────────────
  btnCopyCode.addEventListener('click', () => {
    if (!currentRoom) return;
    const text = `Room ID: ${currentRoom.roomId}\nCode: ${currentRoom.code}`;
    navigator.clipboard.writeText(text).then(() => {
      showToast('Room details copied!', 'success');
    });
  });

  // ── Send Message ────────────────────────────────────
  btnSend.addEventListener('click', sendMessage);
  messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  // Typing indicator
  messageInput.addEventListener('input', () => {
    if (!socket) return;
    socket.emit('typing', true);
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      socket.emit('typing', false);
    }, 1500);
  });

  function sendMessage() {
    const content = messageInput.value.trim();
    if (!content || !socket) return;

    socket.emit('send-message', { content });
    messageInput.value = '';
    socket.emit('typing', false);
  }

  // ── File Upload ─────────────────────────────────────
  btnAttach.addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;

    // Show upload overlay
    uploadOverlay.classList.add('active');
    uploadProgressFill.style.width = '0%';

    try {
      const formData = new FormData();
      formData.append('file', file);

      // Upload with progress
      const xhr = new XMLHttpRequest();
      const result = await new Promise((resolve, reject) => {
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) {
            const pct = Math.round((e.loaded / e.total) * 100);
            uploadProgressFill.style.width = `${pct}%`;
          }
        });
        xhr.addEventListener('load', () => {
          if (xhr.status === 200) {
            resolve(JSON.parse(xhr.responseText));
          } else {
            reject(new Error('Upload failed'));
          }
        });
        xhr.addEventListener('error', () => reject(new Error('Upload failed')));
        xhr.open('POST', '/api/upload');
        xhr.send(formData);
      });

      // Send message with media info
      socket.emit('send-message', {
        content: '',
        media: result
      });

      showToast('File sent!', 'success');
    } catch (err) {
      showToast('Upload failed. File may be too large.', 'error');
    } finally {
      uploadOverlay.classList.remove('active');
      fileInput.value = '';
    }
  });

  // ── Render Message ──────────────────────────────────
  function renderMessage(msg) {
    const el = document.createElement('div');

    if (msg.type === 'system') {
      el.className = 'msg msg-system';
      el.textContent = msg.content;
      messagesList.appendChild(el);
      return;
    }

    const isSelf = msg.sender === myUsername;
    el.className = `msg ${isSelf ? 'msg-self' : 'msg-other'}`;

    const time = new Date(msg.timestamp).toLocaleTimeString([], {
      hour: '2-digit', minute: '2-digit'
    });

    let mediaHTML = '';
    if (msg.media) {
      mediaHTML = renderMediaHTML(msg.media);
    }

    el.innerHTML = `
      <div class="msg-header">
        <span class="msg-sender">${escapeHtml(msg.sender)}</span>
        <span class="msg-time">${time}</span>
      </div>
      <div class="msg-bubble">
        ${mediaHTML}
        ${msg.content ? `<div>${escapeHtml(msg.content)}</div>` : ''}
      </div>
    `;

    messagesList.appendChild(el);

    // Lightbox for images
    const img = el.querySelector('.msg-media img');
    if (img) {
      img.addEventListener('click', () => openLightbox(img.src));
    }
  }

  function renderMediaHTML(media) {
    if (media.type === 'image') {
      return `<div class="msg-media"><img src="${media.url}" alt="${escapeHtml(media.originalName)}" loading="lazy" /></div>`;
    }
    if (media.type === 'video') {
      return `<div class="msg-media"><video src="${media.url}" controls preload="metadata"></video></div>`;
    }
    if (media.type === 'audio') {
      return `<div class="msg-media"><audio src="${media.url}" controls preload="metadata"></audio></div>`;
    }
    // Generic file
    return `
      <a href="${media.url}" target="_blank" download class="msg-media-file">
        <div class="msg-media-file-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
          </svg>
        </div>
        <div class="msg-media-file-info">
          <div class="msg-media-file-name">${escapeHtml(media.originalName)}</div>
          <div class="msg-media-file-size">${formatBytes(media.size)}</div>
        </div>
      </a>`;
  }

  // ── Update User List ────────────────────────────────
  function updateUserList(users) {
    userCount.textContent = users.length;
    topbarUserCount.textContent = `${users.length} online`;

    userListEl.innerHTML = users.map(name => {
      const color = getAvatarColor(name);
      const initial = name.charAt(0).toUpperCase();
      const suffix = name === myUsername ? ' (you)' : '';
      return `
        <li>
          <div class="user-avatar" style="background: ${color}">${initial}</div>
          <span>${escapeHtml(name)}${suffix}</span>
          <div class="online-dot"></div>
        </li>`;
    }).join('');
  }

  // ── Lightbox ────────────────────────────────────────
  function openLightbox(src) {
    const lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.innerHTML = `<img src="${src}" />`;
    lb.addEventListener('click', () => lb.remove());
    document.body.appendChild(lb);
  }

  // ── Scroll to Bottom ────────────────────────────────
  function scrollToBottom(smooth = true) {
    requestAnimationFrame(() => {
      messagesContainer.scrollTo({
        top: messagesContainer.scrollHeight,
        behavior: smooth ? 'smooth' : 'instant'
      });
    });
  }

  // ── Toasts ──────────────────────────────────────────
  function showToast(text, type = 'info') {
    const t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.textContent = text;
    toastContainer.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  }

  // ── Show Error ──────────────────────────────────────
  function showError(msg) {
    errorMsg.textContent = msg;
    setTimeout(() => { errorMsg.textContent = ''; }, 4000);
  }

  // ── Helpers ─────────────────────────────────────────
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  }

})();
