import initSqlJs, { Database as SqlJsDatabase } from 'sql.js'
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { randomUUID } from 'crypto'
import bcrypt from 'bcryptjs'

let sqlDb: SqlJsDatabase | null = null
let dbPath = ''
let persistTimer: ReturnType<typeof setTimeout> | null = null

function persistNow(): void {
  if (!sqlDb || !dbPath) return
  const data = sqlDb.export()
  writeFileSync(dbPath, Buffer.from(data))
}

function schedulePersist(): void {
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    persistTimer = null
    persistNow()
  }, 120)
}

function wasmPath(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'sql-wasm.wasm')
  }
  return join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')
}

class Stmt {
  constructor(private sql: string) {}

  run(...params: unknown[]): { lastInsertRowid: number; changes: number } {
    if (!sqlDb) throw new Error('Database not initialized')
    if (params.length === 0) sqlDb.run(this.sql)
    else sqlDb.run(this.sql, params as (string | number | Uint8Array | null)[])
    schedulePersist()
    const st = sqlDb.prepare('SELECT last_insert_rowid() AS id, changes() AS ch')
    st.step()
    const o = st.getAsObject() as { id: number; ch: number }
    st.free()
    return { lastInsertRowid: Number(o.id), changes: Number(o.ch ?? 0) }
  }

  get(...params: unknown[]): Record<string, unknown> | undefined {
    if (!sqlDb) throw new Error('Database not initialized')
    const st = sqlDb.prepare(this.sql)
    if (params.length) st.bind(params as (string | number | Uint8Array | null)[])
    if (!st.step()) {
      st.free()
      return undefined
    }
    const row = st.getAsObject() as Record<string, unknown>
    st.free()
    return row
  }

  all(...params: unknown[]): Record<string, unknown>[] {
    if (!sqlDb) throw new Error('Database not initialized')
    const st = sqlDb.prepare(this.sql)
    if (params.length) st.bind(params as (string | number | Uint8Array | null)[])
    const rows: Record<string, unknown>[] = []
    while (st.step()) {
      rows.push(st.getAsObject() as Record<string, unknown>)
    }
    st.free()
    return rows
  }
}

class CompatDb {
  prepare(sql: string) {
    return new Stmt(sql)
  }

  exec(sql: string): void {
    if (!sqlDb) throw new Error('Database not initialized')
    sqlDb.exec(sql)
    schedulePersist()
  }

  transaction<T>(fn: () => T): () => T {
    return () => {
      if (!sqlDb) throw new Error('Database not initialized')
      sqlDb.run('BEGIN TRANSACTION')
      try {
        const r = fn()
        sqlDb.run('COMMIT')
        persistNow()
        return r
      } catch (e) {
        try {
          sqlDb.run('ROLLBACK')
        } catch {
          /* ignore */
        }
        throw e
      }
    }
  }
}

const compat = new CompatDb()

export function getDb(): CompatDb {
  if (!sqlDb) throw new Error('Database not initialized')
  return compat
}

export function closeDatabase(): void {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  try {
    persistNow()
  } catch {
    /* ignore */
  }
  try {
    sqlDb?.close()
  } catch {
    /* ignore */
  }
  sqlDb = null
}

export async function initDatabase(): Promise<void> {
  const dir = app.getPath('userData')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const backupDir = join(dir, 'backups')
  if (!existsSync(backupDir)) mkdirSync(backupDir, { recursive: true })

  dbPath = join(dir, 'invoice_app.db')

  const SQL = await initSqlJs({
    locateFile: () => wasmPath()
  })

  if (existsSync(dbPath)) {
    const filebuffer = readFileSync(dbPath)
    sqlDb = new SQL.Database(filebuffer)
  } else {
    sqlDb = new SQL.Database()
  }

  compat.exec(`PRAGMA foreign_keys = ON`)

  compat.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin','user')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS company_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      company_name TEXT NOT NULL DEFAULT '',
      company_arabic TEXT NOT NULL DEFAULT '',
      address_line1 TEXT NOT NULL DEFAULT '',
      address_line2 TEXT NOT NULL DEFAULT '',
      address_line3 TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      trn TEXT NOT NULL DEFAULT '',
      company_logo TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS persons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      trn TEXT NOT NULL DEFAULT '',
      total_given REAL NOT NULL DEFAULT 0,
      total_received REAL NOT NULL DEFAULT 0,
      balance REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      person_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
      transaction_kind TEXT NOT NULL CHECK(transaction_kind IN ('revenue','expense','person_given','person_received')),
      amount REAL NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      invoice_id INTEGER,
      day INTEGER NOT NULL,
      month INTEGER NOT NULL,
      year INTEGER NOT NULL,
      date_iso TEXT NOT NULL,
      time_str TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      invoice_month TEXT NOT NULL DEFAULT '',
      invoice_date TEXT NOT NULL,
      client_id INTEGER REFERENCES persons(id) ON DELETE SET NULL,
      theme_id TEXT NOT NULL DEFAULT 'classic',
      company_name_snapshot TEXT NOT NULL DEFAULT '',
      company_address TEXT NOT NULL DEFAULT '',
      company_phone TEXT NOT NULL DEFAULT '',
      company_trn TEXT NOT NULL DEFAULT '',
      company_arabic_snapshot TEXT NOT NULL DEFAULT '',
      company_logo_snapshot TEXT NOT NULL DEFAULT '',
      client_name_snapshot TEXT NOT NULL DEFAULT '',
      client_address TEXT NOT NULL DEFAULT '',
      client_phone TEXT NOT NULL DEFAULT '',
      client_trn TEXT NOT NULL DEFAULT '',
      subtotal REAL NOT NULL DEFAULT 0,
      vat_total REAL NOT NULL DEFAULT 0,
      grand_total REAL NOT NULL DEFAULT 0,
      deduction_amount REAL NOT NULL DEFAULT 0,
      deduction_count REAL NOT NULL DEFAULT 0,
      deduction_label TEXT NOT NULL DEFAULT 'Absent Deduction',
      amount_in_words TEXT NOT NULL DEFAULT '',
      day INTEGER NOT NULL,
      month INTEGER NOT NULL,
      year INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      line_order INTEGER NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      hours REAL NOT NULL DEFAULT 0,
      unit_price REAL NOT NULL DEFAULT 0,
      vat_pct REAL NOT NULL DEFAULT 5,
      taxable REAL NOT NULL DEFAULT 0,
      vat_amount REAL NOT NULL DEFAULT 0,
      net_amount REAL NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_person ON transactions(person_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(year, month, day);
    CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_client ON invoices(client_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_number ON invoices(invoice_number);
  `)

  migrateSchema()

  ensureCompanyRow()
  ensureDefaultAdmin()
  persistNow()
}

function migrateSchema(): void {
  const db = getDb()
  const cp = db.prepare('PRAGMA table_info(company_profile)').all() as { name: string }[]
  if (!cp.some((c) => c.name === 'company_arabic')) {
    db.exec(`ALTER TABLE company_profile ADD COLUMN company_arabic TEXT NOT NULL DEFAULT ''`)
  }
  const inv = db.prepare('PRAGMA table_info(invoices)').all() as { name: string }[]
  if (!inv.some((c) => c.name === 'company_arabic_snapshot')) {
    db.exec(`ALTER TABLE invoices ADD COLUMN company_arabic_snapshot TEXT NOT NULL DEFAULT ''`)
  }
  if (!cp.some((c) => c.name === 'company_logo')) {
    db.exec(`ALTER TABLE company_profile ADD COLUMN company_logo TEXT NOT NULL DEFAULT ''`)
  }
  if (!inv.some((c) => c.name === 'company_logo_snapshot')) {
    db.exec(`ALTER TABLE invoices ADD COLUMN company_logo_snapshot TEXT NOT NULL DEFAULT ''`)
  }
  if (!inv.some((c) => c.name === 'deduction_amount')) {
    db.exec(`ALTER TABLE invoices ADD COLUMN deduction_amount REAL NOT NULL DEFAULT 0`)
  }
  if (!inv.some((c) => c.name === 'deduction_label')) {
    db.exec(`ALTER TABLE invoices ADD COLUMN deduction_label TEXT NOT NULL DEFAULT 'Absent Deduction'`)
  }
  if (!inv.some((c) => c.name === 'deduction_count')) {
    db.exec(`ALTER TABLE invoices ADD COLUMN deduction_count REAL NOT NULL DEFAULT 0`)
  }
}

function ensureCompanyRow(): void {
  const row = getDb().prepare('SELECT id FROM company_profile WHERE id = 1').get()
  if (!row) {
    getDb()
      .prepare(
        `INSERT INTO company_profile (id, company_name, company_arabic, address_line1, address_line2, address_line3, phone, trn) VALUES (1, '', '', '', '', '', '', '')`
      )
      .run()
  }
}

function ensureDefaultAdmin(): void {
  const cnt = getDb().prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }
  if (cnt.c === 0) {
    const hash = bcrypt.hashSync('admin123', 10)
    getDb().prepare(`INSERT INTO users (username, password_hash, role) VALUES ('admin', ?, 'admin')`).run(hash)
  }
}

const sessions = new Map<string, { userId: number; role: string }>()

export function createSession(userId: number, role: string): string {
  const token = randomUUID()
  sessions.set(token, { userId, role })
  return token
}

export function validateSession(token: string | undefined): { userId: number; role: string } | null {
  if (!token) return null
  return sessions.get(token) ?? null
}

export function destroySession(token: string): void {
  sessions.delete(token)
}

/** Clear every login session (in-memory). Call when the app quits so the next run requires sign-in. */
export function destroyAllSessions(): void {
  sessions.clear()
}

export function requireRole(role: string, session: { role: string } | null): boolean {
  if (!session) return false
  if (session.role === 'admin') return true
  return session.role === role
}

export function isAdmin(session: { role: string } | null): boolean {
  return session?.role === 'admin'
}
