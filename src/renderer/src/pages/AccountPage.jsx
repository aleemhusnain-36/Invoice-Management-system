import { useEffect, useState } from "react";
import PasswordField from "../components/PasswordField";
import { getToken } from "../lib/useSession";

export default function AccountPage() {
  const token = getToken();
  const [username, setUsername] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    void (async () => {
      const r = await window.api.auth.session(token);
      if (r.ok && r.user) setUsername(r.user.username);
    })();
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (newPassword && newPassword !== confirmPassword) {
      setMsg("New passwords do not match.");
      return;
    }
    const r = await window.api.auth.changeCredentials(token, {
      currentPassword,
      newUsername: username.trim(),
      newPassword: newPassword || undefined,
    });
    if (!r.ok) {
      setMsg(r.error || "Failed");
      return;
    }
    setMsg("Saved.");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    window.setTimeout(() => {
      window.location.reload();
    }, 500);
  };

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Account</h1>
      <p style={{ color: "var(--muted)", maxWidth: 560 }}>
        Change your sign-in username and/or password. You must enter your
        current password to confirm.
      </p>
      <form
        className="card"
        onSubmit={(e) => void submit(e)}
        style={{ maxWidth: 480 }}
      >
        <div className="form-grid">
          <div>
            <label>Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
            />
          </div>
          <PasswordField
            label="Current password"
            value={currentPassword}
            onChange={setCurrentPassword}
            required
            autoComplete="current-password"
          />

          <PasswordField
            label="New password (optional — leave blank to keep current)"
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
          />

          <PasswordField
            label="Confirm new password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
          />

          {msg && (
            <div
              style={{
                color:
                  msg.includes("Failed") ||
                  msg.includes("incorrect") ||
                  msg.includes("match") ||
                  msg.includes("taken")
                    ? "var(--danger)"
                    : "var(--success)",
              }}
            >
              {msg}
            </div>
          )}
          <button type="submit" className="btn btn-primary">
            Save changes
          </button>
        </div>
      </form>
    </div>
  );
}
