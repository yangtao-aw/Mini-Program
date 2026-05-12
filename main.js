const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mm;

let mainWindow;

const USER_DATA_PATH = path.join(app.getPath('userData'), 'music-player-data');
const PLAYLISTS_FILE = path.join(USER_DATA_PATH, 'playlists.json');
const CONFIG_FILE = path.join(USER_DATA_PATH, 'config.json');

function ensureUserData() {
  if (!fs.existsSync(USER_DATA_PATH)) {
    fs.mkdirSync(USER_DATA_PATH, { recursive: true });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    backgroundColor: '#0a0a0f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

app.whenReady().then(async () => {
  mm = await import('music-metadata');
  ensureUserData();
  createWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});

// 窗口控制
ipcMain.handle('window:minimize', () => mainWindow.minimize());
ipcMain.handle('window:maximize', () => {
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});
ipcMain.handle('window:close', () => mainWindow.close());

// 选择文件夹
ipcMain.handle('dialog:selectFolder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  if (result.canceled) return null;
  return result.filePaths[0];
});

// 歌单持久化
ipcMain.handle('playlists:load', () => {
  try {
    if (fs.existsSync(PLAYLISTS_FILE)) {
      return JSON.parse(fs.readFileSync(PLAYLISTS_FILE, 'utf-8'));
    }
  } catch (e) {
    console.error('Failed to load playlists:', e);
  }
  return [];
});

ipcMain.handle('playlists:save', (event, data) => {
  try {
    fs.writeFileSync(PLAYLISTS_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('Failed to save playlists:', e);
    return false;
  }
});

// 配置持久化
ipcMain.handle('config:load', () => {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
    }
  } catch (e) {
    console.error('Failed to load config:', e);
  }
  return { theme: 'dark' };
});

ipcMain.handle('config:save', (event, data) => {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('Failed to save config:', e);
    return false;
  }
});

// 解析音频 metadata
ipcMain.handle('file:parseMetadata', async (event, filePath) => {
  try {
    const metadata = await mm.parseFile(filePath, { duration: true, skipCovers: true });
    return {
      title: metadata.common.title,
      artist: metadata.common.artist,
      album: metadata.common.album,
      duration: metadata.format.duration || 0
    };
  } catch (e) {
    console.error('Metadata parse failed:', filePath, e.message);
    return {};
  }
});

// 提取封面图片
ipcMain.handle('file:getCover', async (event, filePath) => {
  try {
    const metadata = await mm.parseFile(filePath, { duration: false, skipCovers: false });
    const pic = metadata.common.picture && metadata.common.picture[0];
    if (pic) {
      const base64 = Buffer.from(pic.data).toString('base64');
      return `data:${pic.format};base64,${base64}`;
    }
  } catch (e) {
    // 静默忽略
  }
  return null;
});

// 读取歌词（外部 .lrc 文件优先，否则从 metadata 提取）
ipcMain.handle('file:readLrc', async (event, filePath) => {
  try {
    const lrcPath = filePath.replace(/\.[^.]+$/, '.lrc');
    if (fs.existsSync(lrcPath)) {
      return fs.readFileSync(lrcPath, 'utf-8');
    }
    const metadata = await mm.parseFile(filePath, { duration: false, skipCovers: true });
    if (metadata.common.lyrics && metadata.common.lyrics.length > 0) {
      return metadata.common.lyrics.join('\n');
    }
  } catch (e) {
    console.error('Failed to read lrc:', e);
  }
  return null;
});

// 递归扫描文件夹
ipcMain.handle('scanner:scanFolder', async (event, folderPath) => {
  const supportedExts = ['.mp3', '.flac', '.wav', '.ogg', '.m4a', '.aac', '.wma'];
  const results = [];

  function scan(dir) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scan(fullPath);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (supportedExts.includes(ext)) {
            results.push({
              path: fullPath,
              name: path.basename(entry.name, ext),
              ext: ext
            });
          }
        }
      }
    } catch (e) {
      console.error('Scan error:', e);
    }
  }

  scan(folderPath);
  return results;
});
