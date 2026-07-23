import { Navigate, Route, Routes } from "react-router-dom";
import { useSession } from "./lib/useSession";
import LoginPage from "./pages/LoginPage";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import CompanyPage from "./pages/CompanyPage";
import PersonsPage from "./pages/PersonsPage";
import TransactionsPage from "./pages/TransactionsPage";
import FinancePage from "./pages/FinancePage";
import InvoiceListPage from "./pages/InvoiceListPage";
import InvoiceEditorPage from "./pages/InvoiceEditorPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import BackupPage from "./pages/BackupPage";
import UsersPage from "./pages/UsersPage";
import AccountPage from "./pages/AccountPage";
import EmployeeDocumentsPage from "./pages/EmployeeDocumentsPage";

export default function App() {
  const { user, loading, login, logout } = useSession();

  if (loading) {
    return (
      <div className="app-loading">
        <div className="spinner" />
        <p>Loading…</p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLogin={login} />;
  }

  return (
    <Layout user={user} onLogout={logout}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/company" element={<CompanyPage />} />
        <Route path="/persons" element={<PersonsPage />} />
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route path="/finance" element={<FinancePage />} />
        <Route path="/invoices" element={<InvoiceListPage />} />
        <Route path="/invoices/new" element={<InvoiceEditorPage />} />
        <Route path="/invoices/:id" element={<InvoiceEditorPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/backup" element={<BackupPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/employee-documents" element={<EmployeeDocumentsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
