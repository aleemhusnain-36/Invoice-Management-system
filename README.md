# Invoice Manager (Offline)

Desktop **Electron + React + Node** application for **UAE-style TAX invoices**, persons, transactions, finance summaries, search, backups, role-based login, and offline analytics. Data is stored in **SQLite** via **sql.js** (WASM, no native compiler required).

## Requirements

- **Node.js** 18+ and **npm**
- **Windows** (build targets NSIS installer and portable `.exe`)

## Project layout

```
invoice-management-app/
├── electron.vite.config.ts    # Electron-Vite (main / preload / renderer)
├── package.json
├── src/
│   ├── main/                  # Electron main: DB, IPC, backup scheduler, analytics
│   ├── preload/               # contextBridge API
│   └── renderer/            # React UI (Vite)
│       ├── index.html
│       └── src/
│           ├── pages/         # Dashboard, invoices, persons, etc.
│           ├── components/    # Layout, InvoicePrintView + themes
│           └── lib/           # Money words, session
└── out/                       # Build output (after `npm run build`)
```

## Install

```bash
cd invoice-management-app
npm install
```

## Development

```bash
npm run dev
```

Default login (created on first DB init):

- **Username:** `admin`
- **Password:** `admin123`

Change the password by adding another admin user under **Users** (or replace the hash in the DB — not exposed in UI yet).

## Build for production

```bash
npm run build
```

Then create a Windows installer / portable app:

```bash
npm run dist
```

Artifacts appear under `release/`. The packaged app copies `sql-wasm.wasm` into resources (see `package.json` → `build.extraResources`).

## Sample data

In the app: **Backup → Load sample data** (admin). This inserts:

- Company profile similar to the reference invoice
- One client person
- Sample revenue / expense / person transactions
- One sample invoice with line items

## Database & backup

- Database file: `%APPDATA%/Invoice Manager/invoice_app.db` (path follows Electron `userData`).
- Automatic daily backup: `userData/backups/auto-YYYY-MM-DD.db`
- Manual backup / restore: **Backup** page (restore is admin-only).

## Invoice themes

Three themes share the same table structure; only styling changes:

- **Classic (pad)** — bordered table, Times-like typography
- **Minimal** — light borders, sans-serif
- **Corporate navy** — dark title band

Theme is saved per invoice (`theme_id` column).

## Security notes

- Sessions are in-memory in the main process (lost on app quit).
- Passwords are hashed with **bcryptjs**.
- **Admin** can manage users, manual backup, restore, and sample seed; **user** role has full app use except those.

## Windows Defender / Antivirus

Because this is an unsigned Electron application, Windows Defender or SmartScreen may flag it as a "unrecognized app" or "threat." This is a common false positive for custom desktop apps.

**How to run it:**
1. When the blue SmartScreen window appears, click **"More info"**.
2. Click **"Run anyway"**.

**If the app is being deleted:**
- Add the application folder or the `release` folder to your **Antivirus Exclusions**.
- For production, consider obtaining a **Code Signing Certificate** (though this is a paid service) to prevent these warnings.

---

MIT License.
