import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import PasswordField from "../components/PasswordField";
import { getToken } from "../lib/useSession";

export default function UsersPage() {
  const token = getToken();
  const [me, setMe] = useState(null);
  const [rows, setRows] = useState([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("user");

  useEffect(() => {
    void (async () => {
      const s = await window.api.auth.session(token);
      if (s.ok && s.user) setMe(s.user);
      const r = await window.api.users.list(token);
      if (r.ok && r.users) setRows(r.users);
    })();
  }, [token]);

  if (me === null) {
    return (
      <div className="app-loading">
        <div className="spinner" />
      </div>
    );
  }

  if (me.role !== "admin") return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    const r = await window.api.users.create(token, username, password, role);
    if (r.ok) {
      setUsername("");
      setPassword("");
      const l = await window.api.users.list(token);
      if (l.ok && l.users) setRows(l.users);
    } else alert(r.error || "Error");
  };

  const del = async (id) => {
    if (!confirm("Delete user?")) return;
    await window.api.users.delete(token, id);
    const l = await window.api.users.list(token);
    if (l.ok && l.users) setRows(l.users);
  };

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Users (admin)</h1>
      <form
        className="card"
        onSubmit={(e) => void submit(e)}
        style={{ maxWidth: 480 }}
      >
        <h2>Add user</h2>
        <div className="form-grid">
          <div>
            <label>Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <PasswordField
            label="Password"
            value={password}
            onChange={setPassword}
            required
            autoComplete="new-password"
          />
          <div>
            <label>Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary">
            Create
          </button>
        </div>
      </form>
      <div className="card">
        <table className="data">
          <thead>
            <tr>
              <th>ID</th>
              <th>Username</th>
              <th>Role</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>{u.id}</td>
                <td>{u.username}</td>
                <td>{u.role}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => void del(u.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
