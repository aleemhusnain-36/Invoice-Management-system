import initSqlJs from "sql.js";
import { app } from "electron";
import { join } from "path";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";

let sqlDb = null;
let dbPath = "";
let persistTimer = null;

function persistNow() {
  if (!sqlDb || !dbPath) return;
  const data = sqlDb.export();
  writeFileSync(dbPath, Buffer.from(data));
}

function schedulePersist() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    persistNow();
  }, 120);
}

function wasmPath() {
  if (app.isPackaged) {
    return join(process.resourcesPath, "sql-wasm.wasm");
  }
  return join(process.cwd(), "node_modules", "sql.js", "dist", "sql-wasm.wasm");
}

class Stmt {
  constructor(sql) {
    this.sql = sql;
  }

  run(...params) {
    if (!sqlDb) throw new Error("Database not initialized");
    if (params.length === 0) sqlDb.run(this.sql);
    else sqlDb.run(this.sql, params);
    schedulePersist();
    const st = sqlDb.prepare(
      "SELECT last_insert_rowid() AS id, changes() AS ch",
    );
    st.step();
    const o = st.getAsObject();
    st.free();
    return { lastInsertRowid: Number(o.id), changes: Number(o.ch ?? 0) };
  }

  get(...params) {
    if (!sqlDb) throw new Error("Database not initialized");
    const st = sqlDb.prepare(this.sql);
    if (params.length) st.bind(params);
    if (!st.step()) {
      st.free();
      return undefined;
    }
    const row = st.getAsObject();
    st.free();
    return row;
  }

  all(...params) {
    if (!sqlDb) throw new Error("Database not initialized");
    const st = sqlDb.prepare(this.sql);
    if (params.length) st.bind(params);
    const rows = [];
    while (st.step()) {
      rows.push(st.getAsObject());
    }
    st.free();
    return rows;
  }
}

class CompatDb {
  prepare(sql) {
    return new Stmt(sql);
  }

  exec(sql) {
    if (!sqlDb) throw new Error("Database not initialized");
    sqlDb.exec(sql);
    schedulePersist();
  }

  transaction(fn) {
    return () => {
      if (!sqlDb) throw new Error("Database not initialized");
      sqlDb.run("BEGIN TRANSACTION");
      try {
        const r = fn();
        sqlDb.run("COMMIT");
        persistNow();
        return r;
      } catch (e) {
        try {
          sqlDb.run("ROLLBACK");
        } catch {
          /* ignore */
        }
        throw e;
      }
    };
  }
}

const compat = new CompatDb();

export function getDb() {
  if (!sqlDb) throw new Error("Database not initialized");
  return compat;
}

export function closeDatabase() {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  try {
    persistNow();
  } catch {
    /* ignore */
  }
  try {
    sqlDb?.close();
  } catch {
    /* ignore */
  }
  sqlDb = null;
}

export async function initDatabase() {
  const dir = app.getPath("userData");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const backupDir = join(dir, "backups");
  if (!existsSync(backupDir)) mkdirSync(backupDir, { recursive: true });

  dbPath = join(dir, "invoice_app.db");

  const SQL = await initSqlJs({
    locateFile: () => wasmPath(),
  });

  if (existsSync(dbPath)) {
    const filebuffer = readFileSync(dbPath);
    sqlDb = new SQL.Database(filebuffer);
  } else {
    sqlDb = new SQL.Database();
  }

  compat.exec(`PRAGMA foreign_keys = ON`);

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

    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      father_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS employee_document_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
      source_file_names TEXT NOT NULL,
      combined_pdf_path TEXT NOT NULL,
      page_count INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_person ON transactions(person_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(year, month, day);
    CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_client ON invoices(client_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_number ON invoices(invoice_number);
  `);

  migrateSchema();

  ensureCompanyRow();
  ensureDefaultAdmin();
  persistNow();
}

function migrateSchema() {
  const db = getDb();
  const cp = db.prepare("PRAGMA table_info(company_profile)").all();
  if (!cp.some((c) => c.name === "company_arabic")) {
    db.exec(
      `ALTER TABLE company_profile ADD COLUMN company_arabic TEXT NOT NULL DEFAULT ''`,
    );
  }
  const inv = db.prepare("PRAGMA table_info(invoices)").all();
  if (!inv.some((c) => c.name === "company_arabic_snapshot")) {
    db.exec(
      `ALTER TABLE invoices ADD COLUMN company_arabic_snapshot TEXT NOT NULL DEFAULT ''`,
    );
  }
  if (!cp.some((c) => c.name === "company_logo")) {
    db.exec(
      `ALTER TABLE company_profile ADD COLUMN company_logo TEXT NOT NULL DEFAULT ''`,
    );
  }
  if (!inv.some((c) => c.name === "company_logo_snapshot")) {
    db.exec(
      `ALTER TABLE invoices ADD COLUMN company_logo_snapshot TEXT NOT NULL DEFAULT ''`,
    );
  }
  if (!inv.some((c) => c.name === "deduction_amount")) {
    db.exec(
      `ALTER TABLE invoices ADD COLUMN deduction_amount REAL NOT NULL DEFAULT 0`,
    );
  }
  if (!inv.some((c) => c.name === "deduction_label")) {
    db.exec(
      `ALTER TABLE invoices ADD COLUMN deduction_label TEXT NOT NULL DEFAULT 'Absent Deduction'`,
    );
  }
  if (!inv.some((c) => c.name === "deduction_count")) {
    db.exec(
      `ALTER TABLE invoices ADD COLUMN deduction_count REAL NOT NULL DEFAULT 0`,
    );
  }
}

function ensureCompanyRow() {
  const row = getDb()
    .prepare("SELECT id FROM company_profile WHERE id = 1")
    .get();
  if (!row) {
    getDb()
      .prepare(
        `INSERT INTO company_profile (id, company_name, company_arabic, address_line1, address_line2, address_line3, phone, trn) VALUES (1, '', '', '', '', '', '', '')`,
      )
      .run();
  }
}

function ensureDefaultAdmin() {
  const cnt = getDb().prepare("SELECT COUNT(*) as c FROM users").get();
  if (cnt.c === 0) {
    const hash = bcrypt.hashSync("admin123", 10);
    getDb()
      .prepare(
        `INSERT INTO users (username, password_hash, role) VALUES ('admin', ?, 'admin')`,
      )
      .run(hash);
  }
}

const sessions = new Map();

export function createSession(userId, role) {
  const token = randomUUID();
  sessions.set(token, { userId, role });
  return token;
}

export function validateSession(token) {
  if (!token) return null;
  return sessions.get(token) ?? null;
}

export function destroySession(token) {
  sessions.delete(token);
}

/** Clear every login session (in-memory). Call when the app quits so the next run requires sign-in. */
export function destroyAllSessions() {
  sessions.clear();
}

export function requireRole(role, session) {
  if (!session) return false;
  if (session.role === "admin") return true;
  return session.role === role;
}

export function isAdmin(session) {
  return session?.role === "admin";
}

export function listEmployees() {
  return getDb().prepare("SELECT id, full_name, father_name, created_at FROM employees ORDER BY full_name ASC").all();
}

export function saveEmployee({ id, full_name, father_name }) {
  const db = getDb();
  if (id) {
    db.prepare("UPDATE employees SET full_name = ?, father_name = ? WHERE id = ?").run(full_name, father_name, id);
    return id;
  } else {
    // Check if duplicate exists
    const existing = db.prepare("SELECT id FROM employees WHERE LOWER(full_name) = ? AND LOWER(father_name) = ?")
      .get(full_name.trim().toLowerCase(), (father_name || '').trim().toLowerCase());
    if (existing) {
      return existing.id;
    }
    const r = db.prepare("INSERT INTO employees (full_name, father_name) VALUES (?, ?)")
      .run(full_name, father_name);
    return r.lastInsertRowid;
  }
}

export function deleteEmployee(id) {
  getDb().prepare("DELETE FROM employees WHERE id = ?").run(id);
}

export function addEmployeeDocumentBatch({ employee_id, source_file_names, combined_pdf_path, page_count }) {
  const r = getDb().prepare(
    "INSERT INTO employee_document_batches (employee_id, source_file_names, combined_pdf_path, page_count) VALUES (?, ?, ?, ?)"
  ).run(employee_id, JSON.stringify(source_file_names), combined_pdf_path, page_count);
  return r.lastInsertRowid;
}

export function listEmployeeDocumentBatches(employeeId) {
  return getDb().prepare(
    "SELECT id, employee_id, source_file_names, combined_pdf_path, page_count, created_at FROM employee_document_batches WHERE employee_id = ? ORDER BY id DESC"
  ).all(employeeId);
}

export function listAllDocumentBatches() {
  return getDb().prepare(
    `SELECT b.id, b.employee_id, b.source_file_names, b.combined_pdf_path, b.page_count, b.created_at, e.full_name, e.father_name
     FROM employee_document_batches b
     JOIN employees e ON b.employee_id = e.id
     ORDER BY b.id DESC`
  ).all();
}

export function getEmployeeDocumentBatch(id) {
  return getDb().prepare("SELECT id, combined_pdf_path FROM employee_document_batches WHERE id = ?").get(id);
}

export function deleteEmployeeDocumentBatch(id) {
  getDb().prepare("DELETE FROM employee_document_batches WHERE id = ?").run(id);
}
