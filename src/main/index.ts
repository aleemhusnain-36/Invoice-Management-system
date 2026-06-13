import { app, BrowserWindow, ipcMain, nativeImage, shell } from 'electron'
import { join } from 'path'
import fs from 'fs'
import { initDatabase, closeDatabase, destroyAllSessions } from './database'
import { registerIpcHandlers } from './ipc-handlers'
import { startBackupScheduler } from './backup'

let mainWindow: BrowserWindow | null = null

function getWindowIconPath(): string {
  const iconFile = process.platform === 'win32' ? 'icon.ico' : 'icon.png'
  
  // Try resources path first (extraResources)
  let iconPath = join(process.resourcesPath, 'assets', iconFile)
  if (fs.existsSync(iconPath)) return iconPath

  // Fallback to app path (ASAR)
  iconPath = join(__dirname, '../../', iconFile)
  if (iconPath.includes('app.asar')) {
    iconPath = iconPath.replace('app.asar', 'app.asar.unpacked')
  }
  return iconPath
}

// Must be set before app is ready so taskbar/shortcut mapping is correct on Windows.
// Changed to v15 for a fresh start with the Corporate High-End logo.
if (process.platform === 'win32') {
  app.setAppUserModelId('com.umer.invoice.manager.v15')
}

function createWindow(): void {
  const iconPath = getWindowIconPath()
  const appIcon = nativeImage.createFromPath(iconPath)
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    icon: appIcon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.show()
      // Force icon refresh on Windows taskbar after show
      if (process.platform === 'win32') {
        const iconPath = getWindowIconPath()
        mainWindow.setIcon(nativeImage.createFromPath(iconPath))
      }
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    mainWindow?.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow?.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  await initDatabase()
  registerIpcHandlers()
  startBackupScheduler()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  destroyAllSessions()
  closeDatabase()
})

ipcMain.handle('shell:openPath', async (_e, path: string) => {
  await shell.openPath(path)
})

ipcMain.handle('shell:showItemInFolder', (_e, filePath: string) => {
  shell.showItemInFolder(filePath)
})

ipcMain.handle('shell:openDirectory', async (_e, dirPath: string) => {
  await shell.openPath(dirPath)
})
