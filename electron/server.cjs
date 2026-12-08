const http = require('http');
const https = require('https');
const dns = require('dns');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { WebSocketServer } = require('ws');

let server = null;
let wss = null;
let currentPort = 3000;
let tunnel = null;
let onlineUrl = null;
let tunnelStatus = 'idle'; // 'idle' | 'connecting' | 'verifying' | 'ready' | 'error'
let tunnelAttemptId = 0;
let tunnelRetryTimer = null;
let isServerStopping = false;

let gameState = {
  currentQuestion: null,
  activeTeamId: 'teamA',
  teamAName: 'فريق العباقرة',
  teamBName: 'فريق المبدعين',
  subjectName: 'الحاسب الآلي',
  isPollActive: false,
  isAnswerSubmitted: false,
};

let audienceVotes = { 0: 0, 1: 0, 2: 0, 3: 0 };
let registeredPlayers = []; // [{ id, name, teamId, score, streak, joinedAt }]
let onTeamAnswerCallback = null;
let onAudienceVoteCallback = null;
let onOnlineUrlCallback = null;
let onPlayersUpdatedCallback = null;

// Score network interfaces so Wi-Fi / Hotspot / Ethernet are prioritized over virtual adapters
function scoreInterface(name, address) {
  const lower = (name || '').toLowerCase();
  const isVirtual =
    lower.includes('vethernet') ||
    lower.includes('virtual') ||
    lower.includes('vmware') ||
    lower.includes('vbox') ||
    lower.includes('wsl') ||
    lower.includes('hyper-v') ||
    lower.includes('docker') ||
    lower.includes('bluetooth') ||
    lower.includes('loopback');

  if (isVirtual) return -100;

  let score = 0;
  // Prefer Wi-Fi or Windows Mobile Hotspot (192.168.137.1) for phone connections
  if (lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('wlan') || lower.includes('wireless') || name.includes('لاسلكي')) {
    score += 40;
  }
  if (address === '192.168.137.1' || lower.includes('local area connection*') || name.includes('الاتصال المحلي*')) {
    score += 35;
  }
  if (lower.includes('ethernet') || lower.includes('eth')) {
    score += 20;
  }
  if (address.startsWith('192.168.') || address.startsWith('10.') || /^172\.(1[6-9]|2\d|3[01])\./.test(address)) {
    score += 10;
  }
  return score;
}

// Get all valid local IPv4 candidates sorted by priority
function getLocalIpCandidates(port = currentPort) {
  const interfaces = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal && iface.address !== '127.0.0.1' && !iface.address.startsWith('169.254.')) {
        const score = scoreInterface(name, iface.address);
        if (score >= 0) {
          candidates.push({
            name,
            ip: iface.address,
            url: `http://${iface.address}:${port}`,
            score,
          });
        }
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

// Get primary local IPv4 address with priority for Wi-Fi, Hotspot, and physical Ethernet
function getLocalIpAddress() {
  const candidates = getLocalIpCandidates(currentPort);
  if (candidates.length > 0) {
    return candidates[0].ip;
  }
  return '127.0.0.1';
}

// Locate cloudflared binary across dev, packaged resources, or desktop folders
function getCloudflaredBinPath() {
  const possiblePaths = [
    // 1. Packaged extra resources
    path.join(process.resourcesPath || '', 'cloudflared.exe'),
    // 2. Next to executable
    path.join(path.dirname(process.execPath || ''), 'cloudflared.exe'),
    // 3. Node modules in project
    path.join(__dirname, '..', 'node_modules', 'cloudflared', 'bin', 'cloudflared.exe'),
    path.join(__dirname, 'node_modules', 'cloudflared', 'bin', 'cloudflared.exe'),
    // 4. Desktop deployed resources
    'C:\\Users\\mou1\\Desktop\\برنامج تحدي العباقرة في الحاسب\\resources\\cloudflared.exe',
    'C:\\Users\\mou1\\Desktop\\برنامج تحدي العباقرة في الحاسب\\cloudflared.exe',
  ];
  for (const p of possiblePaths) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

// Generate the authentic mobile responsive HTML client with Participant Registration
function getClientHTML() {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>تحدي العباقرة - السباق التفاعلي المباشر</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; -webkit-tap-highlight-color: transparent; }
    body { background: #0c1022; color: #f8fafc; min-height: 100vh; display: flex; flex-direction: column; overflow-x: hidden; }
    
    /* Top Header */
    .header { background: #131a36; padding: 10px 14px; border-bottom: 2px solid #f59e0b; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 12px rgba(0,0,0,0.4); }
    .header-title { display: flex; align-items: center; gap: 6px; }
    .header-title h1 { font-size: 15px; color: #fbbf24; font-weight: 900; }
    .badge-interactive { background: #e21b3c; color: white; font-size: 10px; font-weight: 900; padding: 2px 6px; border-radius: 4px; letter-spacing: 0.5px; }
    .status-badge { font-size: 10px; padding: 4px 8px; border-radius: 9999px; font-weight: bold; }
    .online { background: #059669; color: white; }
    .offline { background: #dc2626; color: white; }

    /* Player Profile Bar */
    .player-banner { background: #0f172a; padding: 7px 12px; display: flex; justify-content: space-between; align-items: center; font-size: 12px; border-bottom: 1px solid #1e293b; }
    .badge-team { padding: 2px 8px; border-radius: 9999px; font-size: 10px; font-weight: 800; }
    .badge-team-a { background: rgba(2, 132, 199, 0.3); color: #38bdf8; border: 1px solid #0284c7; }
    .badge-team-b { background: rgba(219, 39, 119, 0.3); color: #f472b6; border: 1px solid #db2777; }
    .badge-team-aud { background: rgba(217, 119, 6, 0.3); color: #fbbf24; border: 1px solid #d97706; }
    .btn-edit-profile { background: #1e293b; border: 1px solid #334155; color: #cbd5e1; padding: 3px 8px; border-radius: 8px; font-size: 11px; font-weight: bold; cursor: pointer; }

    /* Scoreboard Bar */
    .scoreboard { background: #1a2245; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; font-size: 12px; border-bottom: 1px solid #283363; }
    .team-chip { padding: 4px 10px; border-radius: 9999px; font-weight: 800; display: flex; align-items: center; gap: 4px; }
    .chip-a { background: rgba(2, 132, 199, 0.25); color: #38bdf8; border: 1px solid #0284c7; }
    .chip-b { background: rgba(219, 39, 119, 0.25); color: #f472b6; border: 1px solid #db2777; }
    
    /* Content Layout */
    .content { flex: 1; padding: 12px; display: flex; flex-direction: column; justify-content: space-between; }
    
    .status-alert { padding: 10px 14px; border-radius: 14px; font-weight: 800; text-align: center; margin-bottom: 10px; font-size: 13px; box-shadow: 0 4px 10px rgba(0,0,0,0.3); }
    .alert-turn { background: linear-gradient(135deg, #0284c7, #0369a1); color: white; border: 1px solid #38bdf8; animation: pulseGlow 1.5s infinite; }
    .alert-wait { background: #1e293b; color: #cbd5e1; border: 1px solid #334155; }
    .alert-vote { background: linear-gradient(135deg, #d97706, #b45309); color: white; border: 1px solid #fbbf24; }

    /* Question Banner */
    .q-banner { background: #182042; border: 1px solid #2c3970; border-radius: 14px; padding: 12px; margin-bottom: 12px; text-align: center; }
    .q-cat { color: #fbbf24; font-size: 11px; font-weight: 800; margin-bottom: 4px; }
    .q-text { font-size: 14px; font-weight: 800; line-height: 1.4; color: #ffffff; }

    /* 4 Giant Interactive Answer Buttons */
    .options-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; flex: 1; min-height: 300px; }
    .interactive-tile, .kahoot-tile {
      position: relative;
      border-radius: 18px;
      border: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: white;
      box-shadow: 0 8px 18px rgba(0,0,0,0.35);
      transition: transform 0.1s, filter 0.15s;
      padding: 16px 8px;
      user-select: none;
    }
    .interactive-tile:active, .kahoot-tile:active { transform: scale(0.96); filter: brightness(1.15); }
    
    /* 4 Authentic Colors & Gradients */
    .tile-red { background: linear-gradient(135deg, #e21b3c, #c01431); border-bottom: 4px solid #8e0b21; }
    .tile-blue { background: linear-gradient(135deg, #1368ce, #0d4fa1); border-bottom: 4px solid #093772; }
    .tile-yellow { background: linear-gradient(135deg, #ffa602, #d98200); border-bottom: 4px solid #a35f00; }
    .tile-green { background: linear-gradient(135deg, #26890c, #1a6607); border-bottom: 4px solid #114504; }

    .tile-shape-icon { font-size: 38px; line-height: 1; margin-bottom: 4px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.4)); }
    .tile-label { font-size: 16px; font-weight: 900; opacity: 0.95; }
    .tile-subtext { font-size: 12px; font-weight: 800; margin-top: 4px; text-align: center; max-width: 90%; line-height: 1.2; }

    /* Submitted Overlay state */
    .submitted-card {
      background: #182042;
      border: 2px solid #22c55e;
      border-radius: 20px;
      padding: 24px 16px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      flex: 1;
      margin-top: 10px;
      animation: popIn 0.3s ease;
      transition: all 0.3s ease;
    }
    .submitted-card.correct {
      background: linear-gradient(180deg, #064e3b 0%, #022c22 100%);
      border-color: #10b981;
      box-shadow: 0 0 24px rgba(16, 185, 129, 0.45);
    }
    .submitted-card.incorrect {
      background: linear-gradient(180deg, #4c0519 0%, #1f0208 100%);
      border-color: #f43f5e;
      box-shadow: 0 0 24px rgba(244, 63, 94, 0.45);
    }
    .submitted-card.pending {
      background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%);
      border-color: #38bdf8;
      box-shadow: 0 0 20px rgba(56, 189, 248, 0.3);
    }

    .disabled-grid { opacity: 0.45; pointer-events: none; filter: grayscale(30%); }

    /* Registration Modal / Overlay */
    .reg-overlay {
      position: fixed;
      inset: 0;
      background: rgba(10, 15, 30, 0.92);
      backdrop-filter: blur(6px);
      z-index: 999;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .reg-card {
      background: linear-gradient(180deg, #18224b 0%, #0d1430 100%);
      border: 2px solid #f59e0b;
      border-radius: 24px;
      width: 100%;
      max-width: 380px;
      padding: 22px 18px;
      text-align: center;
      box-shadow: 0 16px 36px rgba(0,0,0,0.6);
      animation: popIn 0.25s ease-out;
    }
    .reg-input {
      width: 100%;
      padding: 12px 14px;
      border-radius: 12px;
      background: #090e24;
      border: 2px solid #334155;
      color: #f8fafc;
      font-size: 14px;
      font-weight: 800;
      outline: none;
      transition: border-color 0.2s;
    }
    .reg-input:focus { border-color: #fbbf24; }
    
    .team-select-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-top: 6px;
    }
    .team-pick-btn {
      padding: 10px;
      border-radius: 12px;
      border: 2px solid #2a3666;
      background: #0d132e;
      color: #94a3b8;
      font-weight: 800;
      font-size: 11px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      transition: all 0.2s;
    }
    .team-pick-btn.active-teamA {
      background: #0284c7;
      color: white;
      border-color: #38bdf8;
      box-shadow: 0 0 12px rgba(2, 132, 199, 0.5);
    }
    .team-pick-btn.active-teamB {
      background: #db2777;
      color: white;
      border-color: #f472b6;
      box-shadow: 0 0 12px rgba(219, 39, 119, 0.5);
    }
    .team-pick-btn.active-audience {
      background: #d97706;
      color: white;
      border-color: #fbbf24;
      box-shadow: 0 0 12px rgba(217, 119, 6, 0.5);
      grid-column: span 2;
    }

    .reg-submit-btn {
      width: 100%;
      padding: 13px;
      border-radius: 14px;
      border: none;
      background: linear-gradient(135deg, #f59e0b, #d97706);
      color: #090e24;
      font-size: 15px;
      font-weight: 900;
      cursor: pointer;
      box-shadow: 0 6px 16px rgba(245, 158, 11, 0.4);
      transition: transform 0.1s;
    }
    .reg-submit-btn:active { transform: scale(0.97); }

    @keyframes pulseGlow {
      0%, 100% { box-shadow: 0 0 10px rgba(2, 132, 199, 0.4); }
      50% { box-shadow: 0 0 20px rgba(56, 189, 248, 0.8); }
    }
    @keyframes popIn {
      0% { transform: scale(0.9); opacity: 0; }
      100% { transform: scale(1); opacity: 1; }
    }
  </style>
</head>
<body>

  <!-- Top Header -->
  <div class="header">
    <div class="header-title">
      <span class="badge-interactive">سباق تفاعلي مباشر</span>
      <h1 id="appTitle">تحدي العباقرة</h1>
    </div>
    <div id="connStatus" class="status-badge offline">جاري الاتصال...</div>
  </div>

  <!-- Player Profile Bar -->
  <div class="player-banner">
    <div style="display:flex; align-items:center; gap:8px;">
      <span style="font-size: 13px;">👤</span>
      <span style="font-weight: 800; font-size: 12px;" id="dispPlayerName">زائر</span>
      <span id="dispPlayerTeamBadge" class="badge-team badge-team-aud">الجمهور</span>
    </div>
    <button class="btn-edit-profile" onclick="openRegModal()">تعديل الاسم/الفريق ✏️</button>
  </div>

  <!-- Realtime Scoreboard -->
  <div class="scoreboard">
    <div class="team-chip chip-a">
      <span>🔵</span>
      <span id="scoreTeamA">فريق أ: 0</span>
    </div>
    <div class="team-chip chip-b">
      <span>🟣</span>
      <span id="scoreTeamB">فريق ب: 0</span>
    </div>
  </div>

  <!-- Main Game Content -->
  <div class="content" id="mainContent">
    <div id="turnNotice" class="status-alert alert-wait">في انتظار بدء السؤال من شاشة العرض... ⏳</div>

    <!-- Optional Question text display -->
    <div class="q-banner" id="qBanner" style="display:none;">
      <div class="q-cat" id="qCategory">المجال</div>
      <div class="q-text" id="qText">السؤال...</div>
    </div>

    <!-- 4 Shapes Tiles -->
    <div class="options-grid" id="optionsGrid">
      
      <!-- Red Triangle (أ) -->
      <button class="interactive-tile tile-red" onclick="sendChoice(0)">
        <span class="tile-shape-icon">▲</span>
        <span class="tile-label">أ</span>
        <span class="tile-subtext" id="textA"></span>
      </button>

      <!-- Blue Diamond (ب) -->
      <button class="interactive-tile tile-blue" onclick="sendChoice(1)">
        <span class="tile-shape-icon">◆</span>
        <span class="tile-label">ب</span>
        <span class="tile-subtext" id="textB"></span>
      </button>

      <!-- Yellow Circle (ج) -->
      <button class="interactive-tile tile-yellow" onclick="sendChoice(2)">
        <span class="tile-shape-icon">●</span>
        <span class="tile-label">ج</span>
        <span class="tile-subtext" id="textC"></span>
      </button>

      <!-- Green Square (د) -->
      <button class="interactive-tile tile-green" onclick="sendChoice(3)">
        <span class="tile-shape-icon">■</span>
        <span class="tile-label">د</span>
        <span class="tile-subtext" id="textD"></span>
      </button>

    </div>

    <!-- Feedback card after submitting -->
    <div id="submittedCard" class="submitted-card" style="display:none;">
      <div id="subIcon" style="font-size: 52px; line-height: 1; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.4));">⚡</div>
      <h2 id="subTitle" style="font-size: 22px; font-weight: 900; margin: 2px 0;">تم إرسال إجابتك بنجاح!</h2>
      <p id="subDesc" style="font-size: 13px; font-weight: 700; color: #cbd5e1; margin: 0; max-width: 90%;">شاهد شاشة العرض لمعرفة النتيجة وسرعتك!</p>
      
      <div id="subChoiceBadge" style="margin-top: 6px; padding: 6px 14px; border-radius: 999px; background: rgba(0,0,0,0.35); border: 1px solid rgba(255,255,255,0.15); font-size: 13px; font-weight: 800; color: #f1f5f9;">
        إجابتك: <span id="subChoiceLetter">-</span>
      </div>

      <div id="subCorrectAnswerBox" style="display:none; margin-top: 6px; font-size: 12px; font-weight: 700; color: #34d399; background: rgba(6,78,59,0.5); padding: 6px 12px; border-radius: 10px; border: 1px solid #10b981;">
        الإجابة الصحيحة كانت: <span id="subCorrectText"></span>
      </div>
    </div>

  </div>

  <!-- Registration Overlay / Modal -->
  <div id="regModal" class="reg-overlay" style="display:none;">
    <div class="reg-card">
      <div style="font-size: 38px; margin-bottom: 4px;">🎓</div>
      <h2 style="font-size: 18px; font-weight: 900; color: #fbbf24; margin-bottom: 6px;">انضم لتحدي العباقرة</h2>
      <p style="font-size: 12px; color: #94a3b8; margin-bottom: 16px;">سجّل اسمك الكريم واختر فريقك لبدء التفاعل المباشر</p>
      
      <div style="text-align: right; width: 100%; margin-bottom: 12px;">
        <label style="font-size: 11px; font-weight: 800; color: #cbd5e1; display: block; margin-bottom: 6px;">اسمك أو اللقب:</label>
        <input type="text" id="regNameInput" placeholder="أدخل اسمك هنا..." maxlength="25" class="reg-input" />
      </div>

      <div style="text-align: right; width: 100%; margin-bottom: 18px;">
        <label style="font-size: 11px; font-weight: 800; color: #cbd5e1; display: block; margin-bottom: 6px;">اختر فريقك:</label>
        <div class="team-select-grid">
          <button type="button" class="team-pick-btn" id="pickTeamA" onclick="selectRegTeam('teamA')">
            <span style="font-size: 18px;">🔵</span>
            <span id="regTeamAName">فريق العباقرة</span>
          </button>
          <button type="button" class="team-pick-btn" id="pickTeamB" onclick="selectRegTeam('teamB')">
            <span style="font-size: 18px;">🟣</span>
            <span id="regTeamBName">فريق المبدعين</span>
          </button>
          <button type="button" class="team-pick-btn" id="pickAudience" onclick="selectRegTeam('audience')">
            <span style="font-size: 18px;">🟡</span>
            <span>الجمهور (تصويت حر)</span>
          </button>
        </div>
      </div>

      <button type="button" class="reg-submit-btn" onclick="submitRegistration()">
        <span>انضم للتحدي الآن 🚀</span>
      </button>
    </div>
  </div>

  <script>
    let myPlayerId = localStorage.getItem('cs_player_id');
    if (!myPlayerId) {
      myPlayerId = 'p_' + Math.random().toString(36).substring(2, 9);
      localStorage.setItem('cs_player_id', myPlayerId);
    }

    let myPlayerName = localStorage.getItem('cs_player_name') || '';
    let myRole = localStorage.getItem('cs_quiz_role') || 'teamA';
    let selectedRegTeam = myRole;

    let ws;
    let currentGameState = null;
    let hasAnsweredCurrentQuestion = false;
    let lastUserChoice = null;
    let lastUserIsCorrect = null;

    function playDeviceSound(isCorrect) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          ctx.resume();
        }
        const now = ctx.currentTime;
        if (isCorrect) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(587.33, now);
          osc.frequency.setValueAtTime(880, now + 0.1);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.35);
        } else {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(220, now);
          osc.frequency.exponentialRampToValueAtTime(110, now + 0.25);
          gain.gain.setValueAtTime(0.18, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.25);
        }
      } catch (e) {}
    }

    function openRegModal() {
      document.getElementById('regNameInput').value = myPlayerName;
      selectedRegTeam = myRole || 'teamA';
      updateRegModalTeamUI();
      document.getElementById('regModal').style.display = 'flex';
      setTimeout(() => document.getElementById('regNameInput').focus(), 150);
    }

    function selectRegTeam(teamId) {
      selectedRegTeam = teamId;
      updateRegModalTeamUI();
    }

    function updateRegModalTeamUI() {
      document.getElementById('pickTeamA').className = 'team-pick-btn ' + (selectedRegTeam === 'teamA' ? 'active-teamA' : '');
      document.getElementById('pickTeamB').className = 'team-pick-btn ' + (selectedRegTeam === 'teamB' ? 'active-teamB' : '');
      document.getElementById('pickAudience').className = 'team-pick-btn ' + (selectedRegTeam === 'audience' ? 'active-audience' : '');
    }

    function submitRegistration() {
      const input = document.getElementById('regNameInput').value.trim();
      if (!input) {
        alert('الرجاء إدخال اسمك أولاً للانضمام للتحدي');
        return;
      }

      myPlayerName = input;
      myRole = selectedRegTeam;
      localStorage.setItem('cs_player_name', myPlayerName);
      localStorage.setItem('cs_quiz_role', myRole);

      document.getElementById('regModal').style.display = 'none';
      updatePlayerBannerUI();

      // Emit to server
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'PLAYER_REGISTER',
          id: myPlayerId,
          name: myPlayerName,
          teamId: myRole
        }));
      }

      renderGameScreen();
    }

    function updatePlayerBannerUI() {
      const dispName = document.getElementById('dispPlayerName');
      const dispBadge = document.getElementById('dispPlayerTeamBadge');

      dispName.innerText = myPlayerName || 'ضيف';

      const teamAName = currentGameState?.teamAName || 'فريق أ';
      const teamBName = currentGameState?.teamBName || 'فريق ب';

      if (myRole === 'teamA') {
        dispBadge.innerText = teamAName;
        dispBadge.className = 'badge-team badge-team-a';
      } else if (myRole === 'teamB') {
        dispBadge.innerText = teamBName;
        dispBadge.className = 'badge-team badge-team-b';
      } else {
        dispBadge.innerText = 'الجمهور';
        dispBadge.className = 'badge-team badge-team-aud';
      }
    }

    let wsReconnectTimer = null;
    let wsHeartbeatTimer = null;

    function scheduleReconnect() {
      if (wsReconnectTimer) return;
      wsReconnectTimer = setTimeout(() => {
        wsReconnectTimer = null;
        connect();
      }, 2000);
    }

    function connect() {
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        return;
      }
      const loc = window.location;
      const wsUrl = (loc.protocol === 'https:' ? 'wss://' : 'ws://') + loc.host;
      try {
        ws = new WebSocket(wsUrl);
      } catch (e) {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (wsReconnectTimer) {
          clearTimeout(wsReconnectTimer);
          wsReconnectTimer = null;
        }
        document.getElementById('connStatus').className = 'status-badge online';
        document.getElementById('connStatus').innerText = 'متصل 🟢';

        if (myPlayerName) {
          ws.send(JSON.stringify({
            type: 'PLAYER_REGISTER',
            id: myPlayerId,
            name: myPlayerName,
            teamId: myRole
          }));
        }

        if (wsHeartbeatTimer) clearInterval(wsHeartbeatTimer);
        wsHeartbeatTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            try { ws.send(JSON.stringify({ type: 'PING' })); } catch (e) {}
          }
        }, 25000);
      };

      ws.onerror = () => {
        try { ws.close(); } catch (e) {}
      };

      ws.onclose = () => {
        if (wsHeartbeatTimer) {
          clearInterval(wsHeartbeatTimer);
          wsHeartbeatTimer = null;
        }
        document.getElementById('connStatus').className = 'status-badge offline';
        document.getElementById('connStatus').innerText = 'جاري إعادة الاتصال 🔴';
        scheduleReconnect();
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'SYNC' || msg.type === 'NEW_QUESTION') {
            const isNewQ = !currentGameState ||
                           currentGameState.currentQuestion?.id !== msg.state?.currentQuestion?.id ||
                           currentGameState.questionNumber !== msg.state?.questionNumber ||
                           (!msg.state?.isAnswerSubmitted && currentGameState.isAnswerSubmitted);
            if (isNewQ || (msg.state && !msg.state.isAnswerSubmitted && currentGameState && currentGameState.questionNumber !== msg.state.questionNumber)) {
              hasAnsweredCurrentQuestion = false;
              lastUserChoice = null;
              lastUserIsCorrect = null;
            }
            if (msg.type === 'NEW_QUESTION' || (msg.state && !msg.state.isAnswerSubmitted && currentGameState && currentGameState.isAnswerSubmitted)) {
              hasAnsweredCurrentQuestion = false;
              lastUserChoice = null;
              lastUserIsCorrect = null;
            }
            currentGameState = msg.state;
            renderGameScreen();
          }
        } catch (e) {
          console.error(e);
        }
      };
    }

    function renderGameScreen() {
      if (!currentGameState) return;

      const teamAName = currentGameState.teamAName || 'فريق أ';
      const teamBName = currentGameState.teamBName || 'فريق ب';
      const scoreA = currentGameState.teamAScore ?? 0;
      const scoreB = currentGameState.teamBScore ?? 0;

      document.getElementById('regTeamAName').innerText = teamAName;
      document.getElementById('regTeamBName').innerText = teamBName;
      document.getElementById('scoreTeamA').innerText = teamAName + ': ' + scoreA;
      document.getElementById('scoreTeamB').innerText = teamBName + ': ' + scoreB;

      updatePlayerBannerUI();

      const q = currentGameState.currentQuestion;
      const grid = document.getElementById('optionsGrid');
      const turnNotice = document.getElementById('turnNotice');
      const qBanner = document.getElementById('qBanner');
      const subCard = document.getElementById('submittedCard');

      if (!q) {
        turnNotice.className = 'status-alert alert-wait';
        turnNotice.innerText = 'في انتظار بدء السؤال القادم من شاشة العرض... ⏳';
        qBanner.style.display = 'none';
        grid.style.display = 'grid';
        grid.classList.add('disabled-grid');
        subCard.style.display = 'none';
        return;
      }

      // Show question details if enabled in settings
      const showDetails = currentGameState.showOptionsOnDevices !== false;
      if (showDetails) {
        qBanner.style.display = 'block';
        document.getElementById('qCategory').innerText = q.category || 'سؤال تفاعلي';
        document.getElementById('qText').innerText = q.question || '';
        
        if (q.options && q.options.length >= 4) {
          document.getElementById('textA').innerText = q.options[0] || '';
          document.getElementById('textB').innerText = q.options[1] || '';
          document.getElementById('textC').innerText = q.options[2] || '';
          document.getElementById('textD').innerText = q.options[3] || '';
        }
      } else {
        qBanner.style.display = 'none';
        document.getElementById('textA').innerText = '';
        document.getElementById('textB').innerText = '';
        document.getElementById('textC').innerText = '';
        document.getElementById('textD').innerText = '';
      }

      if (hasAnsweredCurrentQuestion) {
        grid.style.display = 'none';
        subCard.style.display = 'flex';

        const choiceLetters = ['أ', 'ب', 'ج', 'د'];
        const chosenLetter = lastUserChoice !== null ? choiceLetters[lastUserChoice] : '';
        document.getElementById('subChoiceLetter').innerText = chosenLetter;

        const correctIdx = currentGameState?.currentQuestion?.correctAnswerIndex;
        if (lastUserChoice !== null && correctIdx !== undefined && correctIdx !== null) {
          lastUserIsCorrect = (lastUserChoice === correctIdx);
        }

        if (lastUserIsCorrect === true) {
          subCard.className = 'submitted-card correct';
          document.getElementById('subIcon').innerText = '✅';
          document.getElementById('subTitle').innerText = 'إجابة صحيحة! 🎉';
          document.getElementById('subTitle').style.color = '#34d399';
          document.getElementById('subDesc').innerText = 'أحسنت! إجابتك صحيحة وتم كسب النقاط لفريقك ⚡';
          turnNotice.className = 'status-alert alert-vote';
          turnNotice.innerText = '✅ إجابة صحيحة! أحسنت صنعاً ⚡';
        } else if (lastUserIsCorrect === false) {
          subCard.className = 'submitted-card incorrect';
          document.getElementById('subIcon').innerText = '❌';
          document.getElementById('subTitle').innerText = 'إجابة خاطئة! ❌';
          document.getElementById('subTitle').style.color = '#fb7185';
          document.getElementById('subDesc').innerText = 'حظاً أوفر في السؤال القادم! 💪';
          turnNotice.className = 'status-alert alert-wait';
          turnNotice.innerText = '❌ إجابة خاطئة! ركز في السؤال القادم';
        } else {
          subCard.className = 'submitted-card pending';
          document.getElementById('subIcon').innerText = '⚡';
          document.getElementById('subTitle').innerText = 'تم إرسال إجابتك بنجاح!';
          document.getElementById('subTitle').style.color = '#38bdf8';
          document.getElementById('subDesc').innerText = 'شاهد شاشة العرض الرئيسية لمعرفة النتيجة وسرعتك!';
          turnNotice.className = 'status-alert alert-wait';
          turnNotice.innerText = 'تم إرسال إجابتك بنجاح! راقب شاشة العرض ⏳';
        }

        // When answer is submitted on main screen, if user answered wrong, show the correct option text
        if (currentGameState.isAnswerSubmitted && lastUserIsCorrect === false && currentGameState.currentQuestion?.options && correctIdx !== undefined && correctIdx !== null) {
          const correctText = currentGameState.currentQuestion.options[correctIdx];
          if (correctText) {
            document.getElementById('subCorrectAnswerBox').style.display = 'block';
            document.getElementById('subCorrectText').innerText = choiceLetters[correctIdx] + ' - ' + correctText;
          }
        } else {
          document.getElementById('subCorrectAnswerBox').style.display = 'none';
        }

        return;
      }

      grid.style.display = 'grid';
      subCard.style.display = 'none';

      const isInteractiveMode = currentGameState.gameMode !== 'classic';

      if (isInteractiveMode) {
        // Interactive Race Mode: Open for ALL registered contestants simultaneously
        if (!currentGameState.isAnswerSubmitted) {
          turnNotice.className = 'status-alert alert-turn';
          turnNotice.innerText = 'السؤال متاح لجميع المتسابقين الآن! اضغط على الإجابة بأسرع وقت لكسب نقاط أعلى لفريقك ⚡';
          grid.classList.remove('disabled-grid');
        } else {
          turnNotice.className = 'status-alert alert-wait';
          turnNotice.innerText = 'انتهى وقت الإجابة لهذا السؤال.. راقب شاشة العرض ⏳';
          grid.classList.add('disabled-grid');
        }
      } else {
        // Classic Millionaire Mode: Open for answers on all questions without locking
        const isMyTurn = currentGameState.activeTeamId === myRole;
        const activeTeamName = currentGameState.activeTeamId === 'teamA' ? teamAName : teamBName;

        if (myRole === 'audience' && currentGameState.isPollActive) {
          turnNotice.className = 'status-alert alert-vote';
          turnNotice.innerText = 'تصويت الجمهور مفتوح الآن! اختر إجابتك 📊';
          grid.classList.remove('disabled-grid');
        } else if (!currentGameState.isAnswerSubmitted) {
          turnNotice.className = 'status-alert alert-turn';
          if (isMyTurn) {
            turnNotice.innerText = '🟢 دور فريقك (' + activeTeamName + ')! اضغط على الإجابة ⚡';
          } else {
            turnNotice.innerText = '🔵 السؤال الحالي لـ (' + activeTeamName + ') - أجب الآن من جوالك ⚡';
          }
          grid.classList.remove('disabled-grid');
        } else {
          turnNotice.className = 'status-alert alert-wait';
          turnNotice.innerText = 'انتهى وقت الإجابة لهذا السؤال.. راقب شاشة العرض ⏳';
          grid.classList.add('disabled-grid');
        }
      }
    }

    function sendChoice(idx) {
      if (hasAnsweredCurrentQuestion) return;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;

      hasAnsweredCurrentQuestion = true;
      lastUserChoice = idx;

      const isInteractiveMode = currentGameState && currentGameState.gameMode !== 'classic';
      const correctIdx = currentGameState?.currentQuestion?.correctAnswerIndex;

      if (correctIdx !== undefined && correctIdx !== null) {
        lastUserIsCorrect = (idx === correctIdx);
        playDeviceSound(lastUserIsCorrect);
        if (navigator.vibrate) {
          try {
            if (lastUserIsCorrect) navigator.vibrate([70, 40, 90]);
            else navigator.vibrate(180);
          } catch(e) {}
        }
      } else {
        lastUserIsCorrect = null;
        if (navigator.vibrate) {
          try { navigator.vibrate(50); } catch(e) {}
        }
      }

      if (!isInteractiveMode && myRole === 'audience' && currentGameState && currentGameState.isPollActive) {
        ws.send(JSON.stringify({ type: 'AUDIENCE_VOTE', choice: idx, playerId: myPlayerId, playerName: myPlayerName }));
      } else {
        ws.send(JSON.stringify({ type: 'PLAYER_ANSWER', teamId: myRole, choice: idx, playerId: myPlayerId, playerName: myPlayerName }));
      }
      renderGameScreen();
    }

    // Auto prompt registration if not registered
    if (!myPlayerName) {
      setTimeout(openRegModal, 300);
    } else {
      updatePlayerBannerUI();
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && (!ws || ws.readyState === WebSocket.CLOSED)) {
        connect();
      }
    });

    connect();
  </script>
</body>
</html>`;
}

function stopTunnelProcess() {
  tunnelAttemptId++;
  if (tunnelRetryTimer) {
    clearTimeout(tunnelRetryTimer);
    tunnelRetryTimer = null;
  }
  if (tunnel) {
    const oldTunnel = tunnel;
    tunnel = null;
    try {
      oldTunnel.stop();
    } catch (e) {}
    try {
      if (oldTunnel.process && !oldTunnel.process.killed) {
        oldTunnel.process.kill('SIGKILL');
      }
    } catch (e) {}
  }
  onlineUrl = null;
}

function scheduleTunnelRetry(localPort, delayMs = 5000) {
  if (isServerStopping) return;
  if (tunnelRetryTimer) {
    clearTimeout(tunnelRetryTimer);
  }
  tunnelRetryTimer = setTimeout(() => {
    tunnelRetryTimer = null;
    if (!isServerStopping) {
      startOnlineTunnel(localPort);
    }
  }, delayMs);
}

function checkPublicDns(hostname) {
  return new Promise((resolve) => {
    try {
      const resolver = new dns.Resolver();
      resolver.setServers(['8.8.8.8', '1.1.1.1']);
      const timer = setTimeout(() => resolve(false), 2000);
      resolver.resolve4(hostname, (err, addrs) => {
        clearTimeout(timer);
        resolve(!err && Array.isArray(addrs) && addrs.length > 0);
      });
    } catch (e) {
      resolve(false);
    }
  });
}

function checkSystemDns(hostname) {
  return new Promise((resolve) => {
    try {
      const timer = setTimeout(() => resolve(false), 2000);
      dns.resolve4(hostname, (err, addrs) => {
        clearTimeout(timer);
        resolve(!err && Array.isArray(addrs) && addrs.length > 0);
      });
    } catch (e) {
      resolve(false);
    }
  });
}

function checkHttpsPing(targetUrl) {
  return new Promise((resolve) => {
    try {
      const req = https.get(`${targetUrl}/ping`, (res) => {
        let body = '';
        res.on('data', (c) => { body += c; });
        res.on('end', () => {
          resolve(res.statusCode === 200 && body.trim() === 'OK');
        });
      });
      req.on('error', () => resolve(false));
      req.setTimeout(2500, () => {
        req.destroy();
        resolve(false);
      });
    } catch (e) {
      resolve(false);
    }
  });
}

async function verifyAndPublishTunnelUrl(candidateUrl, attemptId, localPort) {
  let hostname = '';
  try {
    hostname = new URL(candidateUrl).hostname;
  } catch (e) {
    return;
  }

  tunnelStatus = 'verifying';
  let sysHttpsSuccessCount = 0;

  // Poll up to ~45 seconds until global DNS propagates and HTTPS /ping responds 200 OK
  for (let i = 1; i <= 36; i++) {
    await new Promise((r) => setTimeout(r, 1250));
    if (isServerStopping || attemptId !== tunnelAttemptId) return;

    const [pubDnsOk, sysDnsOk, httpsOk] = await Promise.all([
      checkPublicDns(hostname),
      checkSystemDns(hostname),
      checkHttpsPing(candidateUrl),
    ]);

    if (isServerStopping || attemptId !== tunnelAttemptId) return;

    if (sysDnsOk && httpsOk) {
      sysHttpsSuccessCount++;
    } else {
      sysHttpsSuccessCount = 0;
    }

    // Publish only when HTTPS ping succeeds AND public DNS propagated (or system DNS+HTTPS succeeded stably if UDP 53 is firewalled)
    if ((pubDnsOk && httpsOk) || (i >= 4 && sysHttpsSuccessCount >= 2)) {
      console.log(`Online Cloudflare tunnel verified & ready (attempt #${i}):`, candidateUrl);
      onlineUrl = candidateUrl;
      tunnelStatus = 'ready';
      if (onOnlineUrlCallback) {
        try { onOnlineUrlCallback(candidateUrl); } catch (e) {}
      }
      broadcast({ type: 'TUNNEL_READY', url: candidateUrl });
      return;
    }
  }

  // If verification never succeeded, restart the tunnel cleanly so user never gets a broken QR code
  if (!isServerStopping && attemptId === tunnelAttemptId) {
    console.warn('Cloudflare tunnel URL failed verification; restarting tunnel...');
    onlineUrl = null;
    tunnelStatus = 'error';
    if (onOnlineUrlCallback) {
      try { onOnlineUrlCallback(null); } catch (e) {}
    }
    scheduleTunnelRetry(localPort, 3000);
  }
}

function startOnlineTunnel(localPort) {
  try {
    const binPath = getCloudflaredBinPath();
    if (!binPath) {
      console.warn('cloudflared binary not found; running on local network only.');
      tunnelStatus = 'error';
      return;
    }

    stopTunnelProcess();
    const myAttemptId = tunnelAttemptId;
    tunnelStatus = 'connecting';

    // Spawn cloudflared.exe directly (avoids missing npm wrapper inside ASAR) over HTTP/2 TCP/443
    const proc = spawn(
      binPath,
      ['tunnel', '--url', `http://127.0.0.1:${localPort}`, '--protocol', 'http2', '--no-autoupdate'],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }
    );

    tunnel = {
      process: proc,
      stop: () => {
        try {
          if (!proc.killed) proc.kill('SIGKILL');
        } catch (e) {}
      },
    };

    let urlFound = false;
    const handleChunk = (chunk) => {
      if (urlFound || isServerStopping || myAttemptId !== tunnelAttemptId) return;
      const text = chunk ? chunk.toString('utf8') : '';
      const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
      if (match && match[0]) {
        urlFound = true;
        const u = match[0];
        console.log('Cloudflare tunnel URL generated (verifying DNS/HTTPS before showing QR):', u);
        verifyAndPublishTunnelUrl(u, myAttemptId, localPort);
      }
    };

    if (proc.stdout) proc.stdout.on('data', handleChunk);
    if (proc.stderr) proc.stderr.on('data', handleChunk);

    proc.on('error', (err) => {
      if (myAttemptId !== tunnelAttemptId) return;
      console.error('Cloudflare tunnel error:', err);
      onlineUrl = null;
      tunnelStatus = 'error';
      if (onOnlineUrlCallback) {
        try { onOnlineUrlCallback(null); } catch (e) {}
      }
    });

    proc.on('exit', (code, signal) => {
      if (myAttemptId !== tunnelAttemptId) return;
      console.warn(`Cloudflare tunnel process exited (code: ${code}, signal: ${signal}).`);
      onlineUrl = null;
      tunnelStatus = 'error';
      if (onOnlineUrlCallback) {
        try { onOnlineUrlCallback(null); } catch (e) {}
      }
      if (!isServerStopping) {
        scheduleTunnelRetry(localPort, 6000);
      }
    });
  } catch (err) {
    console.error('Failed to initialize online tunnel:', err);
    tunnelStatus = 'error';
  }
}

function restartOnlineTunnel() {
  onlineUrl = null;
  tunnelStatus = 'connecting';
  if (onOnlineUrlCallback) {
    try { onOnlineUrlCallback(null); } catch (e) {}
  }
  startOnlineTunnel(currentPort);
  return getServerInfo();
}

function getServerInfo() {
  const localUrls = getLocalIpCandidates(currentPort);
  const primaryIp = localUrls.length > 0 ? localUrls[0].ip : getLocalIpAddress();
  const localUrl = `http://${primaryIp}:${currentPort}`;
  return {
    ip: primaryIp,
    port: currentPort,
    localUrl,
    localUrls,
    onlineUrl,
    tunnelStatus,
    url: onlineUrl || localUrl,
    isOnline: !!onlineUrl,
  };
}

function startServer(port = 3000, callbacks = {}) {
  isServerStopping = false;
  currentPort = port;
  onTeamAnswerCallback = callbacks.onTeamAnswer;
  onAudienceVoteCallback = callbacks.onAudienceVote;
  onOnlineUrlCallback = callbacks.onOnlineUrl;
  onPlayersUpdatedCallback = callbacks.onPlayersUpdated;

  if (onlineUrl && onOnlineUrlCallback) {
    try { onOnlineUrlCallback(onlineUrl); } catch (e) {}
  }

  if (server) {
    try { server.close(); } catch (e) {}
    server = null;
  }

  server = http.createServer((req, res) => {
    // Add CORS headers for webview and mobile cross-origin requests
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    if (req.method === 'HEAD') {
      const html = getClientHTML();
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': Buffer.byteLength(html, 'utf8'),
      });
      return res.end();
    }

    if (req.url === '/ping' || req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      return res.end('OK');
    }

    const html = getClientHTML();
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': Buffer.byteLength(html, 'utf8'),
    });
    res.end(html);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`Port ${port} in use, attempting fallback to port ${port + 1}...`);
      if (server) {
        try { server.close(); } catch (e) {}
        server = null;
      }
      if (port < 3025) {
        startServer(port + 1, callbacks);
      } else {
        console.error('Could not find an available port between 3000 and 3025.');
      }
    } else {
      console.error('Server error:', err);
    }
  });

  server.listen(port, '0.0.0.0', () => {
    currentPort = port;
    console.log(`Interactive Quiz Server running at http://${getLocalIpAddress()}:${port}`);

    if (wss) {
      try { wss.close(); } catch (e) {}
      wss = null;
    }

    try {
      wss = new WebSocketServer({ server });
      wss.on('error', (err) => {
        console.warn('WebSocketServer warning:', err.message);
      });

      wss.on('connection', (ws) => {
        // Send initial game state and current registered players
        ws.send(JSON.stringify({ type: 'SYNC', state: gameState }));
        ws.send(JSON.stringify({ type: 'PLAYERS_SYNC', players: registeredPlayers }));

        ws.on('message', (message) => {
          try {
            const data = JSON.parse(message);
            if (data.type === 'PING') {
              return;
            }
            if (data.type === 'PLAYER_REGISTER') {
              const existingIndex = registeredPlayers.findIndex(p => p.id === data.id);
              const playerObj = {
                id: data.id || ('p_' + Date.now()),
                name: (data.name || 'متسابق').trim().substring(0, 25),
                teamId: data.teamId || 'audience',
                joinedAt: Date.now(),
              };
              if (existingIndex >= 0) {
                registeredPlayers[existingIndex] = playerObj;
              } else {
                registeredPlayers.push(playerObj);
              }
              broadcast({ type: 'PLAYERS_SYNC', players: registeredPlayers });
              if (onPlayersUpdatedCallback) {
                onPlayersUpdatedCallback(registeredPlayers);
              }
            } else if (data.type === 'PLAYER_ANSWER' || data.type === 'TEAM_ANSWER') {
              if (onTeamAnswerCallback) {
                onTeamAnswerCallback(data.teamId, data.choice, data.playerName, data.playerId);
              }
            } else if (data.type === 'AUDIENCE_VOTE') {
              if (gameState.isPollActive) {
                audienceVotes[data.choice] = (audienceVotes[data.choice] || 0) + 1;
                if (onAudienceVoteCallback) {
                  onAudienceVoteCallback(audienceVotes);
                }
              }
            }
          } catch (err) {
            console.error('WebSocket message error:', err);
          }
        });
      });
    } catch (wsErr) {
      console.error('Failed to initialize WebSocketServer:', wsErr);
    }

    startOnlineTunnel(port);
  });

  return getServerInfo();
}

function updateGameState(partialState) {
  gameState = { ...gameState, ...partialState };
  if (partialState.isPollActive === false) {
    audienceVotes = { 0: 0, 1: 0, 2: 0, 3: 0 };
  }
  broadcast({
    type: partialState.currentQuestion ? 'NEW_QUESTION' : 'SYNC',
    state: gameState,
  });
}

function broadcast(msgObj) {
  if (!wss) return;
  const str = JSON.stringify(msgObj);
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(str);
    }
  }
}

function stopServer() {
  isServerStopping = true;
  stopTunnelProcess();
  if (wss) {
    wss.close();
    wss = null;
  }
  if (server) {
    server.close();
    server = null;
  }
  registeredPlayers = [];
}

process.on('exit', () => stopServer());
process.on('SIGINT', () => { stopServer(); process.exit(); });

module.exports = {
  startServer,
  stopServer,
  updateGameState,
  getLocalIpAddress,
  getServerInfo,
  restartOnlineTunnel,
};
