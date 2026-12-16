const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

// Boot embedded HTTP proxy & market server if not already listening on PORT
const PORT = Number(process.env.PORT || 3000);
process.env.PORT = String(PORT);

let mainWindow = null;

function isSafeHttpUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ''));
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 980,
    minHeight: 620,
    title: 'ChartPhisher Pro Terminal',
    backgroundColor: '#000000',
    icon: path.join(__dirname, '..', 'chartphisher_logo_icon.PNG'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  const localOrigin = `http://127.0.0.1:${PORT}`;
  mainWindow.loadURL(`${localOrigin}/`);
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeHttpUrl(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(localOrigin)) return;
    event.preventDefault();
    if (isSafeHttpUrl(url)) shell.openExternal(url);
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  try {
    const http = require('http');
    const req = http.get(`http://127.0.0.1:${PORT}/manifest.webmanifest`, (res) => {
      res.resume();
      createWindow();
    });
    req.on('error', () => {
      // Start local server inline inside Desktop runtime if not already running
      const serverMod = require(path.join(__dirname, '..', 'server.js'));
      if (serverMod && typeof serverMod.startServer === 'function') {
        serverMod.startServer();
      }
      setTimeout(createWindow, 800);
    });
  } catch {
    createWindow();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (!mainWindow) createWindow();
});

