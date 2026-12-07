const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  downloadPdf: (options) => ipcRenderer.invoke('download-pdf', options),
  openPdf: (customPath, options) => ipcRenderer.invoke('open-pdf', customPath, options),
  setActiveBankPdf: (data) => ipcRenderer.invoke('set-active-bank-pdf', data),
  showItemInFolder: (filePath) => ipcRenderer.invoke('show-item-in-folder', filePath),

  // PDF Upload & Extraction
  selectAndReadPdf: () => ipcRenderer.invoke('select-and-read-pdf'),
  parsePdfBuffer: (buffer) => ipcRenderer.invoke('parse-pdf-buffer', buffer),

  // AI Book-to-Quiz Generation
  selectBookPdf: () => ipcRenderer.invoke('select-book-pdf'),
  inspectBookPdfBuffer: (buffer) => ipcRenderer.invoke('inspect-book-pdf-buffer', buffer),
  checkOllamaStatus: (ollamaUrl) => ipcRenderer.invoke('check-ollama-status', ollamaUrl),
  testGeminiKey: (payload) => ipcRenderer.invoke('test-gemini-key', payload),
  generateAiQuestions: (req) => ipcRenderer.invoke('generate-ai-questions', req),
  saveQuestionsJson: (payload) => ipcRenderer.invoke('save-questions-json', payload),
  onAiProgress: (callback) => {
    const handler = (event, progress) => callback(progress);
    ipcRenderer.on('ai-progress', handler);
    return () => ipcRenderer.removeListener('ai-progress', handler);
  },

  // Interactive Server & QR
  getServerInfo: () => ipcRenderer.invoke('get-server-info'),
  startServer: () => ipcRenderer.invoke('start-server'),
  restartTunnel: () => ipcRenderer.invoke('restart-tunnel'),
  updateGameState: (state) => ipcRenderer.invoke('update-game-state', state),
  onTeamAnswer: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('team-answer', handler);
    return () => ipcRenderer.removeListener('team-answer', handler);
  },
  onAudienceVote: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('audience-vote', handler);
    return () => ipcRenderer.removeListener('audience-vote', handler);
  },
  onOnlineUrlReady: (callback) => {
    const handler = (event, url) => callback(url);
    ipcRenderer.on('online-url-ready', handler);
    return () => ipcRenderer.removeListener('online-url-ready', handler);
  },
  onPlayersUpdated: (callback) => {
    const handler = (event, players) => callback(players);
    ipcRenderer.on('players-updated', handler);
    return () => ipcRenderer.removeListener('players-updated', handler);
  },
});
