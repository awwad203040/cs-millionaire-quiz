const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { startServer, stopServer, updateGameState, getLocalIpAddress, getServerInfo, restartOnlineTunnel } = require('./server.cjs');

let mainWindow = null;
let serverInfo = null;

function initQuizServer() {
  if (!serverInfo) {
    serverInfo = startServer(3000, {
      onTeamAnswer: (teamId, choice, playerName, playerId) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('team-answer', { teamId, choice, playerName, playerId });
        }
      },
      onAudienceVote: (votes) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('audience-vote', votes);
        }
      },
      onOnlineUrl: (url) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('online-url-ready', url);
        }
      },
      onPlayersUpdated: (players) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('players-updated', players);
        }
      },
    });
  }
  return getServerInfo();
}

// Resolve PDF source path reliably in all environments (dev, unpacked, packaged installer)
function getPdfSourcePath() {
  const possiblePaths = [
    // 1. Extra resources in packaged app
    path.join(process.resourcesPath, 'questions_bank.pdf'),
    path.join(process.resourcesPath, 'app.asar.unpacked', 'public', 'questions_bank.pdf'),
    path.join(process.resourcesPath, 'app.asar.unpacked', 'dist', 'questions_bank.pdf'),
    // 2. Next to executable
    path.join(path.dirname(app.getPath('exe')), 'questions_bank.pdf'),
    path.join(path.dirname(app.getPath('exe')), 'بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf'),
    // 3. Desktop deployed folder
    'C:\\Users\\mou1\\Desktop\\برنامج تحدي العباقرة في الحاسب\\بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf',
    'C:\\Users\\mou1\\Desktop\\بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf',
    // 4. Development & build directories
    path.join(__dirname, '..', 'public', 'questions_bank.pdf'),
    path.join(__dirname, '..', 'dist', 'questions_bank.pdf'),
    path.join(__dirname, '..', 'بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf'),
  ];

  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      return p;
    }
  }
  return null;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 850,
    minWidth: 1024,
    minHeight: 650,
    icon: path.join(__dirname, '..', 'public', 'logo.ico'),
    backgroundColor: '#030712',
    autoHideMenuBar: true,
    show: false, // Show once ready to avoid white flash
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  // Remove default top menu for clean classroom display
  Menu.setApplicationMenu(null);

  // Load the built dist/index.html
  const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
  mainWindow.loadFile(indexPath).catch(err => {
    console.error('Failed to load local HTML file, trying localhost if in dev mode', err);
    mainWindow.loadURL('http://localhost:5173');
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
    try {
      const info = getServerInfo();
      if (info && info.onlineUrl && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('online-url-ready', info.onlineUrl);
      }
    } catch (e) {}
  });

  // Safe handler for any standard browser downloads
  mainWindow.webContents.session.on('will-download', (event, item, webContents) => {
    const filename = item.getFilename() || 'بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf';
    item.on('updated', (evt, state) => {
      if (state === 'interrupted') {
        console.log('Download was interrupted');
      }
    });
    item.once('done', (evt, state) => {
      if (state === 'completed') {
        console.log('Download finished successfully');
      }
    });
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function getActiveCustomPdfPath() {
  const customPath = path.join(app.getPath('userData'), 'active_bank.pdf');
  if (fs.existsSync(customPath)) {
    return customPath;
  }
  return null;
}

function getActiveBankMeta() {
  const metaPath = path.join(app.getPath('userData'), 'active_bank_meta.json');
  if (fs.existsSync(metaPath)) {
    try {
      return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch (e) {}
  }
  return null;
}

function saveActiveBankMeta(meta) {
  const metaPath = path.join(app.getPath('userData'), 'active_bank_meta.json');
  const customPdf = path.join(app.getPath('userData'), 'active_bank.pdf');
  try {
    if (!meta || meta.resetToDefault) {
      if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
      if (fs.existsSync(customPdf)) fs.unlinkSync(customPdf);
    } else {
      fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
    }
  } catch (e) {
    console.error('Error saving bank meta:', e);
  }
}

function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function createQuestionsBankHtml(questions, subjectName) {
  const letters = ['أ', 'ب', 'ج', 'د'];
  const questionsHtml = (questions || []).map((q, idx) => {
    const opts = (q.options || []).map((opt, oIdx) => {
      const isCorrect = oIdx === q.correctAnswerIndex;
      return `
        <div style="display:flex;align-items:center;margin-bottom:6px;padding:6px 12px;border-radius:6px;background:${isCorrect ? '#e8f5e9' : '#f8f9fa'};border:1px solid ${isCorrect ? '#81c784' : '#e2e8f0'};font-weight:${isCorrect ? 'bold' : 'normal'};">
          <span style="display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:50%;margin-left:10px;background:${isCorrect ? '#2e7d32' : '#64748b'};color:#fff;font-size:12px;flex-shrink:0;">${letters[oIdx] || (oIdx + 1)}</span>
          <span style="flex:1;color:${isCorrect ? '#1b5e20' : '#1e293b'};font-size:13px;">${escapeHtml(opt)}</span>
          ${isCorrect ? '<span style="color:#2e7d32;font-size:12px;font-weight:bold;margin-right:8px;">✓ (الإجابة الصحيحة)</span>' : ''}
        </div>
      `;
    }).join('');

    return `
      <div style="page-break-inside:avoid;margin-bottom:14px;padding:12px 16px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;border-bottom:1px solid #f1f5f9;padding-bottom:6px;">
          <span style="font-size:14px;font-weight:bold;color:#1e40af;">السؤال رقم (${idx + 1})</span>
          <div>
            <span style="background:#e0f2fe;color:#0369a1;font-size:11px;padding:2px 8px;border-radius:12px;margin-left:4px;">${escapeHtml(q.category || '')}</span>
            <span style="background:#fef3c7;color:#b45309;font-size:11px;padding:2px 8px;border-radius:12px;">${q.points || 100} نقطة</span>
          </div>
        </div>
        <div style="font-size:14px;font-weight:bold;color:#0f172a;margin-bottom:10px;line-height:1.6;">${escapeHtml(q.question)}</div>
        <div style="margin-right:6px;">${opts}</div>
        ${q.explanation ? `<div style="margin-top:8px;font-size:12px;color:#475569;background:#f8fafc;padding:6px 10px;border-radius:4px;border-right:3px solid #f59e0b;">💡 <strong>توضيح:</strong> ${escapeHtml(q.explanation)}</div>` : ''}
      </div>
    `;
  }).join('');

  return `
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
    <head>
      <meta charset="UTF-8">
      <title>بنك أسئلة ${escapeHtml(subjectName)}</title>
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 20px 25px; color: #1e293b; background: #fff; direction: rtl; }
        .header { text-align: center; border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 20px; }
        .title { font-size: 22px; font-weight: bold; color: #1e40af; margin-bottom: 6px; }
        .subtitle { font-size: 13px; color: #64748b; }
        @media print {
          body { margin: 10mm; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="title">بنك أسئلة ${escapeHtml(subjectName)}</div>
        <div class="subtitle">المسابقة التفاعلية وتحدي العباقرة • إجمالي الأسئلة: (${(questions || []).length} سؤالاً) مع الإجابات النموذجية المعتمدة</div>
      </div>
      <div>${questionsHtml}</div>
    </body>
    </html>
  `;
}

async function generateQuestionsPdfBuffer(questions, subjectName) {
  const printWin = new BrowserWindow({
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const html = createQuestionsBankHtml(questions, subjectName);
  // Load via a temp file: a data: URL truncates large banks (100+ questions).
  const tempHtmlPath = path.join(app.getPath('temp'), `bank_print_${Date.now()}.html`);
  fs.writeFileSync(tempHtmlPath, html, 'utf8');
  try {
    await printWin.loadFile(tempHtmlPath);
  } finally {
    try { fs.unlinkSync(tempHtmlPath); } catch (e) {}
  }

  const pdfBuffer = await printWin.webContents.printToPDF({
    printBackground: true,
    pageSize: 'A4',
    margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
  });

  printWin.close();
  return pdfBuffer;
}

// IPC Handlers for reliable native PDF download and viewing
ipcMain.handle('download-pdf', async (event, options = {}) => {
  const subject = (options?.subjectName || 'المسابقة').trim();
  const questions = options?.questions;
  const qCount = questions?.length || 0;
  const activeCustom = getActiveCustomPdfPath();

  // If questions are provided, check if it's the 190 CS bank
  const isDefault190 = (!activeCustom && (!questions || qCount === 190));

  // Always generate from the CURRENT questions when provided, so deleted or
  // replaced questions never leak from a previously uploaded bank PDF.
  let sourcePath = null;
  if (!(questions && questions.length > 0) && isDefault190) {
    sourcePath = getPdfSourcePath();
  }

  const sanitizedSub = subject.replace(/[\/\\?%*:|"<>]/g, '_');
  const countLabel = qCount > 0 ? qCount : 190;
  const defaultFileName = `بنك_أسئلة_${sanitizedSub}_(${countLabel}_سؤالاً).pdf`;

  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: `حفظ بنك أسئلة ${subject} (${countLabel} سؤالاً) بصيغة PDF`,
    defaultPath: path.join(app.getPath('downloads'), defaultFileName),
    filters: [
      { name: 'ملفات PDF (*.pdf)', extensions: ['pdf'] },
      { name: 'جميع الملفات (*.*)', extensions: ['*'] }
    ]
  });

  if (canceled || !filePath) {
    return { success: false, canceled: true };
  }

  try {
    if (sourcePath && fs.existsSync(sourcePath)) {
      fs.copyFileSync(sourcePath, filePath);
      return { success: true, filePath };
    } else if (questions && questions.length > 0) {
      // Generate dynamically
      const pdfBuf = await generateQuestionsPdfBuffer(questions, subject);
      fs.writeFileSync(filePath, pdfBuf);
      return { success: true, filePath };
    } else {
      const fallback = getPdfSourcePath();
      if (fallback && fs.existsSync(fallback)) {
        fs.copyFileSync(fallback, filePath);
        return { success: true, filePath };
      }
      return { success: false, message: 'تعذر العثور على ملف PDF.' };
    }
  } catch (err) {
    console.error('Failed to save PDF to user selected path:', err);
    return { success: false, message: err.message };
  }
});

ipcMain.handle('open-pdf', async (event, customPath, options = {}) => {
  if (customPath && fs.existsSync(customPath)) {
    await shell.openPath(customPath);
    return { success: true, filePath: customPath };
  }

  const questions = options?.questions;
  const qCount = questions?.length || 0;
  const activeCustom = getActiveCustomPdfPath();
  const isDefault190 = (!activeCustom && (!questions || qCount === 190));

  if (isDefault190 && !(questions && questions.length > 0)) {
    const defPath = getPdfSourcePath();
    if (defPath && fs.existsSync(defPath)) {
      await shell.openPath(defPath);
      return { success: true, filePath: defPath };
    }
  }

  // Fallback: If questions are provided, generate a temp PDF and open it
  if (questions && questions.length > 0) {
    try {
      const subject = (options?.subjectName || 'المسابقة').trim();
      const tempPath = path.join(app.getPath('temp'), `bank_${Date.now()}.pdf`);
      const pdfBuf = await generateQuestionsPdfBuffer(questions, subject);
      fs.writeFileSync(tempPath, pdfBuf);
      await shell.openPath(tempPath);
      return { success: true, filePath: tempPath };
    } catch (e) {
      console.error('Failed to generate temp PDF for viewing:', e);
    }
  }

  const finalFallback = getPdfSourcePath();
  if (finalFallback && fs.existsSync(finalFallback)) {
    await shell.openPath(finalFallback);
    return { success: true, filePath: finalFallback };
  }

  return { success: false, message: 'ملف PDF غير موجود.' };
});

ipcMain.handle('set-active-bank-pdf', async (event, data = {}) => {
  try {
    if (data.resetToDefault) {
      saveActiveBankMeta(null);
      return { success: true, isDefault: true };
    }

    if (data.pdfPath && fs.existsSync(data.pdfPath)) {
      const customPdf = path.join(app.getPath('userData'), 'active_bank.pdf');
      if (data.pdfPath !== customPdf) {
        fs.copyFileSync(data.pdfPath, customPdf);
      }
    }

    saveActiveBankMeta({
      subjectName: data.subjectName || 'المسابقة',
      count: data.count || 0,
      updatedAt: Date.now(),
    });

    return { success: true };
  } catch (err) {
    console.error('Error in set-active-bank-pdf:', err);
    return { success: false, message: err.message };
  }
});

ipcMain.handle('show-item-in-folder', async (event, filePath) => {
  if (filePath && fs.existsSync(filePath)) {
    shell.showItemInFolder(filePath);
    return { success: true };
  }
  return { success: false };
});

// PDF Upload & Text Extraction Handlers
ipcMain.handle('select-and-read-pdf', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: 'اختر ملف PDF للأسئلة',
    filters: [
      { name: 'ملفات PDF والأسئلة (*.pdf, *.txt, *.json)', extensions: ['pdf', 'txt', 'json'] },
      { name: 'جميع الملفات (*.*)', extensions: ['*'] }
    ],
    properties: ['openFile']
  });
  if (canceled || !filePaths || filePaths.length === 0) {
    return { canceled: true };
  }
  const filePath = filePaths[0];
  const ext = path.extname(filePath).toLowerCase();
  try {
    if (ext === '.pdf') {
      const { extractPdfTextWithHighlights } = require('./pdfHighlightExtractor.cjs');
      const dataBuffer = fs.readFileSync(filePath);
      const res = await extractPdfTextWithHighlights(dataBuffer);
      return {
        success: true,
        filePath,
        fileName: path.basename(filePath),
        fileSize: fs.statSync(filePath).size,
        text: res.text || '',
        pagesCount: res.pagesCount || 1,
      };
    } else {
      const text = fs.readFileSync(filePath, 'utf8');
      return {
        success: true,
        filePath,
        fileName: path.basename(filePath),
        fileSize: fs.statSync(filePath).size,
        text,
        pagesCount: 1,
      };
    }
  } catch (err) {
    console.error('Failed to read and parse file:', err);
    return { success: false, message: err.message };
  }
});

ipcMain.handle('parse-pdf-buffer', async (event, arrayBuffer) => {
  try {
    const { extractPdfTextWithHighlights } = require('./pdfHighlightExtractor.cjs');
    const res = await extractPdfTextWithHighlights(arrayBuffer);
    return {
      success: true,
      text: res.text || '',
      pagesCount: res.pagesCount || 1,
    };
  } catch (err) {
    console.error('Failed to parse PDF buffer:', err);
    return { success: false, message: err.message };
  }
});

// AI Book-to-Quiz Extraction & Generation IPC
ipcMain.handle('select-book-pdf', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: 'اختر ملف الكتاب أو المذكرة (PDF أو TXT)',
    filters: [
      { name: 'ملفات الكتب والمستندات (*.pdf, *.txt)', extensions: ['pdf', 'txt'] },
      { name: 'جميع الملفات (*.*)', extensions: ['*'] }
    ],
    properties: ['openFile']
  });
  if (canceled || !filePaths || filePaths.length === 0) {
    return { canceled: true };
  }
  const filePath = filePaths[0];
  const ext = path.extname(filePath).toLowerCase();
  try {
    if (ext === '.pdf') {
      const { extractPdfPagesInfo } = require('./pdfHighlightExtractor.cjs');
      const dataBuffer = fs.readFileSync(filePath);
      const info = await extractPdfPagesInfo(dataBuffer);
      return {
        success: true,
        filePath,
        fileName: path.basename(filePath),
        fileSize: fs.statSync(filePath).size,
        totalPages: info.totalPages,
        pages: info.pages,
        isLikelyScanned: info.isLikelyScanned,
      };
    } else {
      const text = fs.readFileSync(filePath, 'utf8');
      return {
        success: true,
        filePath,
        fileName: path.basename(filePath),
        fileSize: fs.statSync(filePath).size,
        totalPages: 1,
        pages: [{ pageNumber: 1, text }],
        isLikelyScanned: false,
      };
    }
  } catch (err) {
    console.error('Failed to inspect book file:', err);
    return { success: false, message: err.message };
  }
});

ipcMain.handle('inspect-book-pdf-buffer', async (event, arrayBuffer) => {
  try {
    const { extractPdfPagesInfo } = require('./pdfHighlightExtractor.cjs');
    const info = await extractPdfPagesInfo(arrayBuffer);
    return {
      success: true,
      totalPages: info.totalPages,
      pages: info.pages,
      isLikelyScanned: info.isLikelyScanned,
    };
  } catch (err) {
    console.error('Failed to inspect book PDF buffer:', err);
    return { success: false, message: err.message };
  }
});

ipcMain.handle('check-ollama-status', async (event, ollamaUrl) => {
  const { checkOllamaStatus } = require('./aiQuizService.cjs');
  return checkOllamaStatus(ollamaUrl);
});

ipcMain.handle('test-gemini-key', async (event, { apiKey, model }) => {
  const { testGeminiConnection } = require('./aiQuizService.cjs');
  return testGeminiConnection(apiKey, model);
});

ipcMain.handle('generate-ai-questions', async (event, req) => {
  try {
    const { generateAiQuestions } = require('./aiQuizService.cjs');
    const questions = await generateAiQuestions(req, (progress) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('ai-progress', progress);
      }
    });
    return { success: true, questions };
  } catch (err) {
    console.error('AI generation failed:', err);
    return { success: false, message: err?.message || 'فشل توليد الأسئلة بالذكاء الاصطناعي.' };
  }
});

ipcMain.handle('save-questions-json', async (event, { questions, defaultName }) => {
  try {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'حفظ ملف الأسئلة المولّدة (JSON)',
      defaultPath: defaultName || `ai_questions_${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'ملفات JSON (*.json)', extensions: ['json'] }],
    });
    if (canceled || !filePath) {
      return { success: false, canceled: true };
    }
    fs.writeFileSync(filePath, JSON.stringify(questions, null, 2), 'utf8');
    return { success: true, filePath };
  } catch (err) {
    return { success: false, message: err?.message || 'تعذر حفظ الملف.' };
  }
});

// Interactive WebSocket / HTTP Server IPC
ipcMain.handle('get-server-info', async () => {
  return initQuizServer();
});

ipcMain.handle('start-server', async () => {
  return initQuizServer();
});

ipcMain.handle('update-game-state', async (event, state) => {
  updateGameState(state);
  return { success: true };
});

ipcMain.handle('restart-tunnel', async () => {
  return restartOnlineTunnel();
});

app.whenReady().then(() => {
  initQuizServer();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  stopServer();
});

app.on('will-quit', () => {
  stopServer();
});

app.on('window-all-closed', () => {
  stopServer();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
