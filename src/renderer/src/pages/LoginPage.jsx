import { useState } from "react";
import AppLogo from "../components/AppLogo";
import PasswordField from "../components/PasswordField";

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await onLogin(username, password);
    setBusy(false);
    if (!r.ok) setError(r.error || "Login failed");
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <AppLogo size={56} />
          <h1 style={{ margin: 0, textAlign: "center" }}>
            Umer&apos;s Invoice Manager
          </h1>
        </div>
        <p>Offline UAE tax invoices & business tools. Sign in to continue.</p>
        <form onSubmit={(e) => void submit(e)} className="form-grid">
          <div>
            <label htmlFor="u">Username</label>
            <input
              id="u"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <PasswordField
            id="p"
            label="Password"
            value={password}
            onChange={setPassword}
            required
            autoComplete="current-password"
          />

          {error && <div className="error-text">{error}</div>}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p
          style={{
            marginTop: "1.25rem",
            fontSize: "0.8rem",
            color: "var(--muted)",
          }}
        >
          Default admin: <strong>admin</strong> / <strong>admin123</strong>{" "}
          (change after first login)
        </p>
        <div className="login-page-footer">Developed by Aleem</div>
      </div>
    </div>
  );
}
