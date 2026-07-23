import { useEffect, useState } from "react";
import { getToken, useSession } from "../lib/useSession";

export default function BackupPage() {
  const token = getToken();
  const { user } = useSession();
  const [files, setFiles] = useState([]);
  const [msg, setMsg] = useState(null);

  const load = async () => {
    const r = await window.api.backup.list(token);
    if (r.ok && r.files) setFiles(r.files);
  };

  useEffect(() => {
    void load();
  }, [token]);

  const manual = async () => {
    setMsg(null);
    const r = await window.api.backup.manual(token);
    if (r.ok && r.path) setMsg(`Saved: ${r.path}`);
    else if (r.canceled) setMsg("Canceled");
    else setMsg(r.error || "Failed");
  };

  const autoNow = async () => {
    const r = await window.api.backup.autoNow(token);
    if (r.ok && r.path) setMsg(`Backup: ${r.path}`);
    else setMsg("No new file (already backed up today) or error");
    void load();
  };

  const restore = async () => {
    if (!confirm("Restore will replace the current database. Continue?"))
      return;
    const r = await window.api.backup.restore(token);
    if (r.ok && r.restart) {
      alert("Database restored. The app will reload.");
      window.location.reload();
    } else if (r.canceled) setMsg("Canceled");
    else setMsg(r.error || "Failed");
  };

  const seed = async () => {
    if (!confirm("Load sample UAE company, client, invoice, and transactions?"))
      return;
    const r = await window.api.seed.sample(token);
    setMsg(r.ok ? "Sample data loaded." : r.error || "Failed");
  };

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Backup & restore</h1>
      <p style={{ color: "var(--muted)" }}>
        Automatic daily backups are stored under your app user data folder. You
        can also run a manual backup or restore from a `.db` file (admin).
      </p>
      {msg && (
        <div className="card" style={{ color: "var(--muted)" }}>
          {msg}
        </div>
      )}
      <div className="card" style={{ marginTop: "1rem" }}>
        <h2>Actions</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void autoNow()}
          >
            Run backup now
          </button>
          {user?.role === "admin" && (
            <button type="button" className="btn" onClick={() => void manual()}>
              Save backup as…
            </button>
          )}
          {user?.role === "admin" && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => void restore()}
            >
              Restore from file…
            </button>
          )}
          {user?.role === "admin" && (
            <button type="button" className="btn" onClick={() => void seed()}>
              Load sample data
            </button>
          )}
        </div>
      </div>
      <div className="card">
        <h2>Recent automatic backups</h2>
        <table className="data">
          <thead>
            <tr>
              <th>File</th>
              <th>Modified</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {files.map((f) => (
              <tr key={f.path}>
                <td>{f.name}</td>
                <td>{new Date(f.mtime).toLocaleString()}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() =>
                      void window.api.shell.showItemInFolder(f.path)
                    }
                  >
                    Show in folder
                  </button>
                </td>
              </tr>
            ))}
            {files.length === 0 && (
              <tr>
                <td colSpan={3} style={{ color: "var(--muted)" }}>
                  No backups yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
