import { app, dialog, ipcMain, shell, BrowserWindow } from "electron";
import {
  getDb,
  createSession,
  validateSession,
  destroySession,
  isAdmin,
  listEmployees,
  saveEmployee,
  deleteEmployee,
  addEmployeeDocumentBatch,
  listEmployeeDocumentBatches,
  listAllDocumentBatches,
  getEmployeeDocumentBatch,
  deleteEmployeeDocumentBatch
} from "./database";
import bcrypt from "bcryptjs";
import { scanEmployeeDocsFolder } from "./employeeDocScanner";
import { mergeDocumentsForEmployee } from "./employeeDocuments";
import fs from "fs";
import { existsSync, readdirSync, statSync } from "fs";
import { join } from "path";
import { runAnalytics } from "./analytics";
import {
  performBackup,
  restoreFromBackup,
  getBackupDir,
  dailyBackupIfNeeded,
} from "./backup";

function sess(tok) {
  return validateSession(tok);
}

export function registerIpcHandlers() {
  ipcMain.handle("auth:login", (_e, username, password) => {
    const row = getDb()
      .prepare("SELECT id, password_hash, role FROM users WHERE username = ?")
      .get(username.trim());
    if (!row || !bcrypt.compareSync(password, row.password_hash)) {
      return { ok: false, error: "Invalid username or password" };
    }
    const token = createSession(row.id, row.role);
    return { ok: true, token, user: { id: row.id, username, role: row.role } };
  });

  ipcMain.handle("auth:logout", (_e, token) => {
    destroySession(token);
    return { ok: true };
  });

  ipcMain.handle("auth:session", (_e, token) => {
    const s = sess(token);
    if (!s) return { ok: false };
    const u = getDb()
      .prepare("SELECT id, username, role FROM users WHERE id = ?")
      .get(s.userId);
    return { ok: true, user: u };
  });

  ipcMain.handle("auth:changeCredentials", (_e, token, payload) => {
    const s = sess(token);
    if (!s) return { ok: false, error: "Unauthorized" };
    const row = getDb()
      .prepare(
        "SELECT id, username, password_hash, role FROM users WHERE id = ?",
      )
      .get(s.userId);
    if (!row) return { ok: false, error: "User not found" };
    if (!bcrypt.compareSync(payload.currentPassword, row.password_hash)) {
      return { ok: false, error: "Current password is incorrect" };
    }
    const newUsername = (payload.newUsername ?? row.username).trim();
    if (!newUsername) return { ok: false, error: "Username cannot be empty" };
    if (newUsername !== row.username) {
      const taken = getDb()
        .prepare("SELECT id FROM users WHERE username = ? AND id != ?")
        .get(newUsername, row.id);
      if (taken) return { ok: false, error: "That username is already taken" };
    }
    let passwordHash = row.password_hash;
    const np = payload.newPassword?.trim() ?? "";
    if (np.length > 0) {
      if (np.length < 6)
        return {
          ok: false,
          error: "New password must be at least 6 characters",
        };
      passwordHash = bcrypt.hashSync(np, 10);
    }
    getDb()
      .prepare("UPDATE users SET username = ?, password_hash = ? WHERE id = ?")
      .run(newUsername, passwordHash, row.id);
    return {
      ok: true,
      user: { id: row.id, username: newUsername, role: row.role },
    };
  });

  ipcMain.handle("users:list", (_e, token) => {
    if (!sess(token)) return { ok: false, error: "Unauthorized" };
    if (!isAdmin(sess(token))) return { ok: false, error: "Admin only" };
    const rows = getDb()
      .prepare("SELECT id, username, role, created_at FROM users ORDER BY id")
      .all();
    return { ok: true, users: rows };
  });

  ipcMain.handle("users:create", (_e, token, username, password, role) => {
    if (!isAdmin(sess(token))) return { ok: false, error: "Admin only" };
    try {
      const hash = bcrypt.hashSync(password, 10);
      const r = getDb()
        .prepare(
          "INSERT INTO users (username, password_hash, role) VALUES (?,?,?)",
        )
        .run(username.trim(), hash, role === "admin" ? "admin" : "user");
      return { ok: true, id: r.lastInsertRowid };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  });

  ipcMain.handle("users:delete", (_e, token, id) => {
    if (!isAdmin(sess(token))) return { ok: false, error: "Admin only" };
    const self = sess(token).userId;
    if (id === self) return { ok: false, error: "Cannot delete yourself" };
    getDb().prepare("DELETE FROM users WHERE id = ?").run(id);
    return { ok: true };
  });

  ipcMain.handle("company:get", (_e, token) => {
    if (!sess(token)) return { ok: false };
    const row = getDb()
      .prepare("SELECT * FROM company_profile WHERE id = 1")
      .get();
    return { ok: true, company: row };
  });

  ipcMain.handle("company:save", (_e, token, data) => {
    if (!sess(token)) return { ok: false, error: "Unauthorized" };
    getDb()
      .prepare(
        `UPDATE company_profile SET company_name=?, company_arabic=?, address_line1=?, address_line2=?, address_line3=?, phone=?, trn=?, company_logo=?, updated_at=datetime('now') WHERE id=1`,
      )
      .run(
        data.company_name,
        data.company_arabic ?? "",
        data.address_line1,
        data.address_line2,
        data.address_line3,
        data.phone,
        data.trn,
        data.company_logo ?? "",
      );
    return { ok: true };
  });

  ipcMain.handle("persons:list", (_e, token) => {
    if (!sess(token)) return { ok: false };
    const rows = getDb()
      .prepare("SELECT * FROM persons ORDER BY name COLLATE NOCASE")
      .all();
    return { ok: true, persons: rows };
  });

  ipcMain.handle("persons:save", (_e, token, p) => {
    if (!sess(token)) return { ok: false };
    const trn = (p.trn || "").replace(/\D/g, "");
    if (trn && (trn.length < 10 || trn.length > 15)) {
      return { ok: false, error: "TRN must be 10–15 digits or empty" };
    }
    if (p.id) {
      getDb()
        .prepare(
          `UPDATE persons SET name=?, phone=?, address=?, trn=?, updated_at=datetime('now') WHERE id=?`,
        )
        .run(p.name, p.phone || "", p.address || "", trn, p.id);
      return { ok: true, id: p.id };
    }
    const r = getDb()
      .prepare(
        `INSERT INTO persons (name, phone, address, trn) VALUES (?,?,?,?)`,
      )
      .run(p.name, p.phone || "", p.address || "", trn);
    return { ok: true, id: r.lastInsertRowid };
  });

  ipcMain.handle("persons:delete", (_e, token, id) => {
    if (!sess(token)) return { ok: false };
    getDb().prepare("DELETE FROM persons WHERE id = ?").run(id);
    return { ok: true };
  });

  ipcMain.handle("transactions:list", (_e, token, opts) => {
    if (!sess(token)) return { ok: false };
    let sql = `SELECT t.*, p.name as person_name FROM transactions t LEFT JOIN persons p ON p.id = t.person_id`;
    const args = [];
    if (opts?.personId) {
      sql += ` WHERE t.person_id = ?`;
      args.push(opts.personId);
    }
    sql += ` ORDER BY t.date_iso DESC, t.id DESC`;
    const rows = getDb()
      .prepare(sql)
      .all(...args);
    return { ok: true, transactions: rows };
  });

  ipcMain.handle("transactions:add", (_e, token, row) => {
    if (!sess(token)) return { ok: false };
    const d = new Date();
    const day = d.getDate();
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    const date_iso = d.toISOString().slice(0, 10);
    const time_str = d.toTimeString().slice(0, 8);
    const r = getDb()
      .prepare(
        `INSERT INTO transactions (person_id, transaction_kind, amount, description, invoice_id, day, month, year, date_iso, time_str)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        row.person_id,
        row.transaction_kind,
        row.amount,
        row.description || "",
        row.invoice_id ?? null,
        day,
        month,
        year,
        date_iso,
        time_str,
      );
    const id = r.lastInsertRowid;
    if (
      row.person_id &&
      (row.transaction_kind === "person_given" ||
        row.transaction_kind === "person_received")
    ) {
      updatePersonTotals(row.person_id);
    }
    return { ok: true, id };
  });

  ipcMain.handle("transactions:delete", (_e, token, id) => {
    if (!sess(token)) return { ok: false };
    const t = getDb()
      .prepare(
        "SELECT person_id, transaction_kind FROM transactions WHERE id=?",
      )
      .get(id);
    if (!t) return { ok: false };
    getDb().prepare("DELETE FROM transactions WHERE id=?").run(id);
    if (
      t.person_id &&
      (t.transaction_kind === "person_given" ||
        t.transaction_kind === "person_received")
    ) {
      updatePersonTotals(t.person_id);
    }
    return { ok: true };
  });

  ipcMain.handle("finance:summary", (_e, token) => {
    if (!sess(token)) return { ok: false };
    const rev = getDb()
      .prepare(
        `SELECT COALESCE(SUM(amount),0) as s FROM transactions WHERE transaction_kind='revenue'`,
      )
      .get().s;
    const exp = getDb()
      .prepare(
        `SELECT COALESCE(SUM(amount),0) as s FROM transactions WHERE transaction_kind='expense'`,
      )
      .get().s;
    const pending = getDb()
      .prepare(`SELECT COALESCE(SUM(grand_total),0) as s FROM invoices`)
      .get().s;
    return {
      ok: true,
      totalRevenue: rev,
      totalExpenses: exp,
      netBalance: rev - exp,
      invoicesTotal: pending,
    };
  });

  ipcMain.handle("invoices:nextNumber", (_e, token) => {
    if (!sess(token)) return { ok: false };
    const row = getDb()
      .prepare(
        `SELECT MAX(CAST(invoice_number AS INTEGER)) as m FROM invoices WHERE invoice_number GLOB '[0-9]*'`,
      )
      .get();
    const next = (row.m ?? 0) + 1;
    return { ok: true, next: String(next).padStart(3, "0") };
  });

  ipcMain.handle("invoices:save", (_e, token, payload) => {
    if (!sess(token)) return { ok: false, error: "Unauthorized" };
    const db = getDb();
    const d = parseDateParts(payload.invoice_date);
    try {
      const tx = db.transaction(() => {
        if (payload.id) {
          db.prepare(`DELETE FROM invoice_items WHERE invoice_id = ?`).run(
            payload.id,
          );
          db.prepare(
            `UPDATE invoices SET
              invoice_number=?, invoice_month=?, invoice_date=?, client_id=?, theme_id=?,
              company_name_snapshot=?, company_address=?, company_phone=?, company_trn=?, company_arabic_snapshot=?,
              company_logo_snapshot=?, client_name_snapshot=?, client_address=?, client_phone=?, client_trn=?,
              subtotal=?, vat_total=?, grand_total=?, deduction_amount=?, deduction_count=?, deduction_label=?,
              amount_in_words=?, day=?, month=?, year=?
             WHERE id=?`,
          ).run(
            payload.invoice_number,
            payload.invoice_month,
            payload.invoice_date,
            payload.client_id,
            payload.theme_id,
            payload.company_name_snapshot,
            payload.company_address,
            payload.company_phone,
            payload.company_trn,
            payload.company_arabic_snapshot,
            payload.company_logo_snapshot ?? "",
            payload.client_name_snapshot,
            payload.client_address,
            payload.client_phone,
            payload.client_trn,
            payload.subtotal,
            payload.vat_total,
            payload.grand_total,
            payload.deduction_amount ?? 0,
            payload.deduction_count ?? 0,
            payload.deduction_label ?? "Absent Deduction",
            payload.amount_in_words,
            d.day,
            d.month,
            d.year,
            payload.id,
          );
          insertItems(payload.id, payload.items);
          return payload.id;
        } else {
          const ins = db
            .prepare(
              `INSERT INTO invoices (
                invoice_number, invoice_month, invoice_date, client_id, theme_id,
                company_name_snapshot, company_address, company_phone, company_trn, company_arabic_snapshot,
                company_logo_snapshot, client_name_snapshot, client_address, client_phone, client_trn,
                subtotal, vat_total, grand_total, deduction_amount, deduction_count, deduction_label,
                amount_in_words, day, month, year
              ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            )
            .run(
              payload.invoice_number,
              payload.invoice_month,
              payload.invoice_date,
              payload.client_id,
              payload.theme_id,
              payload.company_name_snapshot,
              payload.company_address,
              payload.company_phone,
              payload.company_trn,
              payload.company_arabic_snapshot,
              payload.company_logo_snapshot ?? "",
              payload.client_name_snapshot,
              payload.client_address,
              payload.client_phone,
              payload.client_trn,
              payload.subtotal,
              payload.vat_total,
              payload.grand_total,
              payload.deduction_amount ?? 0,
              payload.deduction_count ?? 0,
              payload.deduction_label ?? "Absent Deduction",
              payload.amount_in_words,
              d.day,
              d.month,
              d.year,
            );
          const newId = Number(ins.lastInsertRowid);
          insertItems(newId, payload.items);
          return newId;
        }
      });
      const id = tx();
      return { ok: true, id };
    } catch (e) {
      console.error("Invoice save error:", e);
      return { ok: false, error: String(e) };
    }
  });

  ipcMain.handle("invoices:get", (_e, token, id) => {
    if (!sess(token)) return { ok: false };
    const inv = getDb().prepare("SELECT * FROM invoices WHERE id = ?").get(id);
    if (!inv) return { ok: false, error: "Not found" };
    const items = getDb()
      .prepare(
        "SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY line_order",
      )
      .all(id);
    return { ok: true, invoice: inv, items };
  });

  ipcMain.handle("invoices:list", (_e, token) => {
    if (!sess(token)) return { ok: false };
    const rows = getDb()
      .prepare(
        `SELECT i.*, p.name as client_name_join FROM invoices i LEFT JOIN persons p ON p.id = i.client_id ORDER BY i.year DESC, i.month DESC, i.day DESC, i.id DESC`,
      )
      .all();
    return { ok: true, invoices: rows };
  });

  ipcMain.handle("invoices:delete", (_e, token, id) => {
    if (!sess(token)) return { ok: false };
    getDb().prepare("DELETE FROM invoices WHERE id = ?").run(id);
    return { ok: true };
  });

  ipcMain.handle("search:global", (_e, token, q) => {
    if (!sess(token)) return { ok: false };
    const term = `%${q.trim()}%`;
    const invoices = getDb()
      .prepare(
        `SELECT id, invoice_number, client_name_snapshot, invoice_date, grand_total FROM invoices WHERE
         invoice_number LIKE ? OR client_name_snapshot LIKE ? OR invoice_date LIKE ? OR CAST(grand_total AS TEXT) LIKE ?
         ORDER BY id DESC LIMIT 50`,
      )
      .all(term, term, term, term);
    const persons = getDb()
      .prepare(
        `SELECT id, name, phone FROM persons WHERE name LIKE ? OR phone LIKE ? LIMIT 30`,
      )
      .all(term, term);
    return { ok: true, invoices, persons };
  });

  ipcMain.handle("analytics:run", (_e, token) => {
    if (!sess(token)) return { ok: false };
    return { ok: true, ...runAnalytics() };
  });

  ipcMain.handle("backup:manual", async (_e, token) => {
    if (!isAdmin(sess(token))) return { ok: false, error: "Admin only" };
    const p = await dialog.showSaveDialog({
      title: "Save backup",
      defaultPath: join(
        app.getPath("documents"),
        `invoice-backup-${Date.now()}.db`,
      ),
      filters: [{ name: "SQLite DB", extensions: ["db"] }],
    });
    if (p.canceled || !p.filePath) return { ok: false, canceled: true };
    const dest = performBackup(p.filePath);
    return { ok: true, path: dest };
  });

  ipcMain.handle("backup:autoNow", (_e, token) => {
    if (!sess(token)) return { ok: false };
    const path = dailyBackupIfNeeded(true);
    return { ok: true, path };
  });

  ipcMain.handle("backup:list", (_e, token) => {
    if (!sess(token)) return { ok: false };
    const dir = getBackupDir();
    if (!existsSync(dir)) return { ok: true, files: [] };
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".db"))
      .map((f) => {
        const fp = join(dir, f);
        const st = statSync(fp);
        return { name: f, path: fp, mtime: st.mtimeMs };
      })
      .sort((a, b) => b.mtime - a.mtime);
    return { ok: true, files };
  });

  ipcMain.handle("backup:restore", async (_e, token) => {
    if (!isAdmin(sess(token))) return { ok: false, error: "Admin only" };
    const p = await dialog.showOpenDialog({
      title: "Select backup database",
      filters: [{ name: "SQLite DB", extensions: ["db"] }],
      properties: ["openFile"],
    });
    if (p.canceled || !p.filePaths[0]) return { ok: false, canceled: true };
    try {
      await restoreFromBackup(p.filePaths[0]);
      return { ok: true, restart: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  });

  ipcMain.handle("seed:sample", (_e, token) => {
    if (!isAdmin(sess(token))) return { ok: false, error: "Admin only" };
    try {
      seedSampleData();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  });

  ipcMain.handle("employeeDocScan:pickFolder", async (_e, token) => {
    if (!sess(token)) return { ok: false, error: "Unauthorized" };
    const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    const p = await dialog.showOpenDialog(win, {
      title: "Select folder with employee documents",
      properties: ["openDirectory"]
    });
    if (p.canceled || !p.filePaths[0]) return { ok: false, canceled: true };
    return { ok: true, folderPath: p.filePaths[0] };
  });

  ipcMain.handle("employeeDocScan:scanFolder", async (e, token, folderPath) => {
    if (!sess(token)) return { ok: false, error: "Unauthorized" };
    try {
      const results = await scanEmployeeDocsFolder(folderPath, (progress) => {
        e.sender.send("employeeDocScan:progress", progress);
      });
      return { ok: true, ...results };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle("employeeDocScan:confirmAndGenerate", async (_e, token, groups) => {
    if (!sess(token)) return { ok: false, error: "Unauthorized" };
    try {
      const results = [];
      for (const group of groups) {
        // Save employee (or retrieve existing duplicate)
        const empId = saveEmployee({
          full_name: group.guessedName,
          father_name: group.guessedFatherName
        });
        
        // Merge documents into one PDF
        const mergeResult = await mergeDocumentsForEmployee(
          group.guessedName,
          group.guessedFatherName,
          group.files.map(f => f.path)
        );
        
        if (mergeResult.ok) {
          addEmployeeDocumentBatch({
            employee_id: empId,
            source_file_names: group.files.map(f => f.name || path.basename(f.path)),
            combined_pdf_path: mergeResult.combinedPdfPath,
            page_count: mergeResult.pageCount
          });
          results.push({
            name: group.guessedName,
            combinedPdfPath: mergeResult.combinedPdfPath,
            pageCount: mergeResult.pageCount,
            ok: true
          });
        } else {
          results.push({
            name: group.guessedName,
            ok: false,
            error: mergeResult.error
          });
        }
      }
      return { ok: true, results };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle("employees:list", (_e, token) => {
    if (!sess(token)) return { ok: false, error: "Unauthorized" };
    return { ok: true, employees: listEmployees() };
  });

  ipcMain.handle("employeeDocuments:listAllBatches", (_e, token) => {
    if (!sess(token)) return { ok: false, error: "Unauthorized" };
    return { ok: true, batches: listAllDocumentBatches() };
  });

  ipcMain.handle("employeeDocuments:listBatches", (_e, token, employeeId) => {
    if (!sess(token)) return { ok: false, error: "Unauthorized" };
    return { ok: true, batches: listEmployeeDocumentBatches(employeeId) };
  });

  ipcMain.handle("employeeDocuments:openFile", async (_e, token, filePath) => {
    if (!sess(token)) return { ok: false, error: "Unauthorized" };
    if (!fs.existsSync(filePath)) return { ok: false, error: "File not found on disk" };
    await shell.openPath(filePath);
    return { ok: true };
  });

  ipcMain.handle("employeeDocuments:deleteBatch", async (_e, token, batchId) => {
    if (!sess(token)) return { ok: false, error: "Unauthorized" };
    const batch = getEmployeeDocumentBatch(batchId);
    if (batch) {
      if (fs.existsSync(batch.combined_pdf_path)) {
        try {
          fs.unlinkSync(batch.combined_pdf_path);
        } catch (e) {
          console.error(`Failed to delete physical file: ${batch.combined_pdf_path}`, e);
        }
      }
      deleteEmployeeDocumentBatch(batchId);
      return { ok: true };
    }
    return { ok: false, error: "Batch not found" };
  });
}

function parseDateParts(iso) {
  const d = new Date(iso + "T12:00:00");
  return { day: d.getDate(), month: d.getMonth() + 1, year: d.getFullYear() };
}

function insertItems(invoiceId, items) {
  const st = getDb().prepare(
    `INSERT INTO invoice_items (invoice_id, line_order, description, hours, unit_price, vat_pct, taxable, vat_amount, net_amount)
     VALUES (?,?,?,?,?,?,?,?,?)`,
  );
  items.forEach((it, i) => {
    st.run(
      invoiceId,
      i,
      it.description,
      it.hours,
      it.unit_price,
      it.vat_pct,
      it.taxable,
      it.vat_amount,
      it.net_amount,
    );
  });
}

function updatePersonTotals(personId) {
  const given = getDb()
    .prepare(
      `SELECT COALESCE(SUM(amount),0) as s FROM transactions WHERE person_id=? AND transaction_kind='person_given'`,
    )
    .get(personId).s;
  const received = getDb()
    .prepare(
      `SELECT COALESCE(SUM(amount),0) as s FROM transactions WHERE person_id=? AND transaction_kind='person_received'`,
    )
    .get(personId).s;
  const balance = received - given;
  getDb()
    .prepare(
      `UPDATE persons SET total_given=?, total_received=?, balance=?, updated_at=datetime('now') WHERE id=?`,
    )
    .run(given, received, balance, personId);
}

function seedSampleData() {
  const db = getDb();
  db.prepare(
    `UPDATE company_profile SET company_name=?, company_arabic=?, address_line1=?, address_line2=?, address_line3=?, phone=?, trn=?, updated_at=datetime('now') WHERE id=1`,
  ).run(
    "BETTERWAY FOR ELECTROMECHANICAL EQUIPMENT",
    "شركة بتروي العمال تركيب المعدات الكهر و ميكانيكية و صيانتها",
    "INSTALLTION AND MAINTENANCE CO.",
    "Building 44 Office no 401 Al Murar Dubai, UAE",
    "",
    "054-3676346, 052-7745290",
    "",
  );
  const p1 = db
    .prepare(`INSERT INTO persons (name, phone, address, trn) VALUES (?,?,?,?)`)
    .run(
      "M/S DANAT AL BUSTAN ELECTROMECHANICAL WORKS L.L.C",
      "",
      "Dubai, UAE",
      "100486896200003",
    );
  const pid = Number(p1.lastInsertRowid);
  db.prepare(
    `INSERT INTO transactions (person_id, transaction_kind, amount, description, invoice_id, day, month, year, date_iso, time_str)
     VALUES (NULL,'revenue',5000,'Sample revenue',NULL,1,4,2026,'2026-04-01','10:00:00')`,
  ).run();
  db.prepare(
    `INSERT INTO transactions (person_id, transaction_kind, amount, description, invoice_id, day, month, year, date_iso, time_str)
     VALUES (NULL,'expense',1200,'Office supplies',NULL,2,4,2026,'2026-04-02','11:00:00')`,
  ).run();
  db.prepare(
    `INSERT INTO transactions (person_id, transaction_kind, amount, description, invoice_id, day, month, year, date_iso, time_str)
     VALUES (?,'person_received',2251.2,'Invoice payment sample',NULL,11,6,2024,'2024-06-11','12:00:00')`,
  ).run(pid);
  updatePersonTotals(pid);

  const inv = db
    .prepare(
      `INSERT INTO invoices (invoice_number, invoice_month, invoice_date, client_id, theme_id,
       company_name_snapshot, company_address, company_phone, company_trn, company_arabic_snapshot,
       company_logo_snapshot,
       client_name_snapshot, client_address, client_phone, client_trn,
       subtotal, vat_total, grand_total, amount_in_words, day, month, year)
       VALUES ('008','April','2024-06-11',?,'betterway-pdf',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      pid,
      "BETTERWAY FOR ELECTROMECHANICAL EQUIPMENT",
      "INSTALLTION AND MAINTENANCE CO.\nBuilding 44 Office no 401 Al Murar Dubai, UAE",
      "054-3676346, 052-7745290",
      "",
      "شركة بتروي العمال تركيب المعدات الكهر و ميكانيكية و صيانتها",
      "",
      "M/S DANAT AL BUSTAN ELECTROMECHANICAL WORKS L.L.C",
      "Dubai, UAE",
      "",
      "100486896200003",
      2144,
      107.2,
      2251.2,
      "Two Thousand Two Hundred Fifty-One Dirhams and Twenty Fils Only",
      11,
      6,
      2024,
    );
  const iid = Number(inv.lastInsertRowid);
  db.prepare(
    `INSERT INTO invoice_items (invoice_id, line_order, description, hours, unit_price, vat_pct, taxable, vat_amount, net_amount)
     VALUES (?,?,?,?,?,?,?,?,?)`,
  ).run(iid, 0, "Steel Fixers", 8, 268, 5, 2144, 107.2, 2251.2);
}
