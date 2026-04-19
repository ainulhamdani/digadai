import { Navigate, Outlet, Route, Routes, useNavigate, useOutletContext } from "react-router-dom";
import { useCurrentSession } from "../hooks/useCurrentSession";
import { AuthLayout } from "../components/layout/AuthLayout";
import { AdminLayout } from "../components/layout/AdminLayout";
import { LoginPage } from "../features/auth/LoginPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { TransaksiListPage } from "../features/transaksi/TransaksiListPage";
import { TransaksiFormPage } from "../features/transaksi/TransaksiFormPage";
import { TransaksiDetailPage } from "../features/transaksi/TransaksiDetailPage";
import { TransaksiPrintPage } from "../features/transaksi/TransaksiPrintPage";
import { BarangListPage } from "../features/barang/BarangListPage";
import { BarangFormPage } from "../features/barang/BarangFormPage";
import { LelangListPage } from "../features/lelang/LelangListPage";
import { LelangFormPage } from "../features/lelang/LelangFormPage";
import { PemasukanListPage } from "../features/finance/PemasukanListPage";
import { PemasukanFormPage } from "../features/finance/PemasukanFormPage";
import { CashflowListPage } from "../features/finance/CashflowListPage";
import { CashflowFormPage } from "../features/finance/CashflowFormPage";
import { PengaturanPage } from "../features/settings/PengaturanPage";
import { OpenHourPage } from "../features/settings/OpenHourPage";
import { InstansiPage } from "../features/settings/InstansiPage";
import { AdminUserListPage } from "../features/admin-users/AdminUserListPage";
import { AdminUserFormPage } from "../features/admin-users/AdminUserFormPage";
import { PasswordPage } from "../features/admin-users/PasswordPage";
import { LogsPage } from "../features/reports/LogsPage";
import { ReportPage } from "../features/reports/ReportPage";

function AuthOnly() {
  const { loading, session } = useCurrentSession();
  if (loading) return <div className="page-loading">Memuat sesi...</div>;
  return session ? <Navigate to="/admin" replace /> : <Outlet />;
}

function Protected() {
  const { loading, session } = useCurrentSession();
  if (loading) return <div className="page-loading">Memuat aplikasi...</div>;
  return session ? <Outlet /> : <Navigate to="/admin/login" replace />;
}

export function useFlashOutlet() {
  return useOutletContext<{ setFlash: (message: string | null) => void }>();
}

export function AppRouter() {
  return (
    <Routes>
      <Route element={<AuthOnly />}>
        <Route
          path="/admin/login"
          element={
            <AuthLayout>
              <LoginPage />
            </AuthLayout>
          }
        />
      </Route>

      <Route element={<Protected />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<DashboardPage />} />
          <Route path="/admin/transaksi" element={<TransaksiListPage />} />
          <Route path="/admin/transaksi/add" element={<TransaksiFormPage mode="create" />} />
          <Route path="/admin/transaksi/edit/:id" element={<TransaksiFormPage mode="edit" />} />
          <Route path="/admin/transaksi/detail/:id" element={<TransaksiDetailPage />} />
          <Route path="/admin/transaksi/print/:id" element={<TransaksiPrintPage />} />
          <Route path="/admin/transaksi/print/:id/:detailId" element={<TransaksiPrintPage />} />
          <Route path="/admin/barang" element={<BarangListPage />} />
          <Route path="/admin/barang/add" element={<BarangFormPage mode="create" />} />
          <Route path="/admin/barang/edit/:id" element={<BarangFormPage mode="edit" />} />
          <Route path="/admin/barang/keluar/:id" element={<BarangFormPage mode="keluar" />} />
          <Route path="/admin/barang/lelang/:id" element={<LelangFormPage mode="create" />} />
          <Route path="/admin/lelang" element={<LelangListPage />} />
          <Route path="/admin/lelang/edit/:id" element={<LelangFormPage mode="edit" />} />
          <Route path="/admin/pemasukan" element={<PemasukanListPage />} />
          <Route path="/admin/pemasukan/add" element={<PemasukanFormPage mode="create" />} />
          <Route path="/admin/pemasukan/edit/:id" element={<PemasukanFormPage mode="edit" />} />
          <Route path="/admin/cashflow" element={<CashflowListPage />} />
          <Route path="/admin/cashflow/add" element={<CashflowFormPage mode="create" />} />
          <Route path="/admin/cashflow/edit/:id" element={<CashflowFormPage mode="edit" />} />
          <Route path="/admin/pengaturan" element={<PengaturanPage />} />
          <Route path="/admin/manage-open-hour" element={<OpenHourPage />} />
          <Route path="/admin/pengguna" element={<InstansiPage />} />
          <Route path="/admin/manage-admin" element={<AdminUserListPage />} />
          <Route path="/admin/manage-admin/add" element={<AdminUserFormPage mode="create" />} />
          <Route path="/admin/manage-admin/edit/:id" element={<AdminUserFormPage mode="edit" />} />
          <Route path="/admin/password" element={<PasswordPage />} />
          <Route path="/admin/log" element={<LogsPage />} />
          <Route path="/admin/laporan/transaksi" element={<ReportPage kind="transaksi" />} />
          <Route path="/admin/laporan/pemasukan" element={<ReportPage kind="pemasukan" />} />
          <Route path="/admin/laporan/cashflow" element={<ReportPage kind="cashflow" />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/admin/login" replace />} />
    </Routes>
  );
}
