import { NavLink, useNavigate } from "react-router-dom";
import { useRef, useState, useEffect } from "react";
import { getToken } from "../lib/useSession";
import AppLogo from "./AppLogo";

const links = [
  {
    to: "/",
    label: "Dashboard",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },
  {
    to: "/account",
    label: "Account",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
  {
    to: "/company",
    label: "Company",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
        <line x1="9" y1="22" x2="9" y2="16" />
        <line x1="15" y1="22" x2="15" y2="16" />
        <line x1="9" y1="16" x2="15" y2="16" />
        <path d="M8 6h2v2H8V6zm4 0h2v2h-2V6zm4 0h2v2h-2V6zM8 10h2v2H8v-2zm4 0h2v2h-2v-2zm4 0h2v2h-2v-2z" />
      </svg>
    ),
  },
  {
    to: "/invoices",
    label: "Invoices",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
        <path d="M14 2v4a2 2 0 0 0 2 2h4" />
        <path d="M10 9H8" />
        <path d="M16 13H8" />
        <path d="M16 17H8" />
      </svg>
    ),
  },
  {
    to: "/persons",
    label: "Persons",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    to: "/transactions",
    label: "Transactions",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m7 15 5 5 5-5" />
        <path d="m7 9 5-5 5 5" />
        <path d="M12 4v16" />
      </svg>
    ),
  },
  {
    to: "/finance",
    label: "Finance",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
  {
    to: "/employee-documents",
    label: "Employee Docs",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
    ),
  },
  {
    to: "/backup",
    label: "Backup",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
        <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
        <line x1="6" y1="6" x2="6.01" y2="6" />
        <line x1="6" y1="18" x2="6.01" y2="18" />
      </svg>
    ),
  },
];

export default function Layout({ user, onLogout, children }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [theme, setTheme] = useState("dark");
  const [collapsed, setCollapsed] = useState(false);
  const nav = useNavigate();
  const tRef = useRef(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme") || "dark";
    setTheme(savedTheme);
    document.body.className = savedTheme + "-theme";
    const savedCollapse = localStorage.getItem("sidebar-collapsed") === "true";
    setCollapsed(savedCollapse);
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    localStorage.setItem("theme", newTheme);
    document.body.className = newTheme + "-theme";
  };

  const toggleCollapse = () => {
    const newCollapse = !collapsed;
    setCollapsed(newCollapse);
    localStorage.setItem("sidebar-collapsed", String(newCollapse));
  };

  const onSearch = (v) => {
    setQ(v);
    if (tRef.current) clearTimeout(tRef.current);
    if (!v.trim()) {
      setResults(null);
      return;
    }
    tRef.current = setTimeout(async () => {
      const tok = getToken();
      if (!tok) return;
      const r = await window.api.search.global(tok, v);
      if (r.ok && r.invoices && r.persons) {
        setResults({
          invoices: r.invoices,
          persons: r.persons,
        });
      }
    }, 200);
  };

  return (
    <div className={`layout ${collapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="sidebar no-print">
        <div className="sidebar-brand sidebar-brand-row">
          <AppLogo size={32} />
          <span className="brand-text">Invoice Manager</span>
          <button
            type="button"
            className="btn-toggle-sidebar"
            onClick={toggleCollapse}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                transform: collapsed ? "rotate(180deg)" : "none",
                transition: "transform 0.3s ease",
              }}
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        </div>
        <nav>
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                "nav-link" + (isActive ? " active" : "")
              }
              end={l.to === "/"}
              title={l.label}
            >
              <span className="nav-icon">{l.icon}</span>
              <span className="nav-label">{l.label}</span>
            </NavLink>
          ))}
          {user.role === "admin" && (
            <NavLink
              to="/users"
              className={({ isActive }) =>
                "nav-link" + (isActive ? " active" : "")
              }
              title="Users"
            >
              <span className="nav-icon">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </span>
              <span className="nav-label">Users</span>
            </NavLink>
          )}
        </nav>
        <div className="sidebar-footer">
          <div className="user-info">
            <div className="username">{user.username}</div>
            <div className="role" style={{ fontSize: "0.75rem" }}>
              {user.role}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-signout"
            style={{ marginTop: "0.5rem", width: "100%" }}
            onClick={() => void onLogout()}
            title="Sign out"
          >
            <span className="signout-icon">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </span>
            <span className="signout-label">Sign out</span>
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar no-print">
          <div className="search-global" style={{ position: "relative" }}>
            <input
              placeholder="Search invoices, clients, amounts…"
              value={q}
              onChange={(e) => onSearch(e.target.value)}
              onBlur={() => setTimeout(() => setResults(null), 200)}
            />

            {results &&
              (results.invoices.length > 0 || results.persons.length > 0) && (
                <div className="search-results">
                  {results.invoices.map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => {
                        nav(`/invoices/${inv.id}`);
                        setResults(null);
                        setQ("");
                      }}
                    >
                      Invoice #{inv.invoice_number} — {inv.client_name_snapshot}{" "}
                      — {inv.invoice_date}
                    </button>
                  ))}
                  {results.persons.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        nav("/persons");
                        setResults(null);
                      }}
                    >
                      Person: {p.name}
                      {p.phone ? ` — ${p.phone}` : ""}
                    </button>
                  ))}
                </div>
              )}
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={toggleTheme}
            style={{ marginLeft: "1rem" }}
          >
            {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
          </button>
        </header>
        <div className="content">{children}</div>
        <footer className="app-footer no-print">Developed by Aleem</footer>
      </div>
    </div>
  );
}
