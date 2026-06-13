import { app } from 'electron'
import { join } from 'path'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { getDb, closeDatabase, initDatabase } from './database'

const LAST_BACKUP_FILE = 'last_auto_backup_day.txt'

export function getBackupDir(): string {
  const d = join(app.getPath('userData'), 'backups')
  if (!existsSync(d)) mkdirSync(d, { recursive: true })
  return d
}

export function performBackup(destPath: string): string {
  const src = join(app.getPath('userData'), 'invoice_app.db')
  if (!existsSync(src)) throw new Error('Database file not found')
  copyFileSync(src, destPath)
  return destPath
}

export function dailyBackupIfNeeded(force = false): string | null {
  const dir = getBackupDir()
  const day = new Date().toISOString().slice(0, 10)
  const marker = join(app.getPath('userData'), LAST_BACKUP_FILE)
  if (!force && existsSync(marker)) {
    const last = readFileSync(marker, 'utf8').trim()
    if (last === day) return null
  }
  const name = `auto-${day}.db`
  const dest = join(dir, name)
  const src = join(app.getPath('userData'), 'invoice_app.db')
  if (existsSync(src)) {
    copyFileSync(src, dest)
    writeFileSync(marker, day, 'utf8')
    return dest
  }
  return null
}

export function startBackupScheduler(): void {
  const tick = () => {
    try {
      dailyBackupIfNeeded(false)
    } catch {
      /* ignore */
    }
  }
  tick()
  setInterval(tick, 60 * 60 * 1000)
}

export async function restoreFromBackup(backupPath: string): Promise<void> {
  const dest = join(app.getPath('userData'), 'invoice_app.db')
  closeDatabase()
  copyFileSync(backupPath, dest)
  await initDatabase()
}
