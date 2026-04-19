import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useMemo, useState } from "react";
import { apiPostJson } from "../../lib/api";
import { useCurrentSession } from "../../hooks/useCurrentSession";
import { BranchHeader } from "./BranchHeader";
import { FlashAlert } from "../ui/FlashAlert";

interface NavGroup {
  label: string;
  icon: string;
  children: { to: string; label: string }[];
  hidden?: boolean;
}

export function AdminLayout() {
  const navigate = useNavigate();
  const { session, setSession } = useCurrentSession();
  const [flash, setFlash] = useState<string | null>(null);

  const navGroups = useMemo<NavGroup[]>(() => {
    const isMigrated = Boolean(session?.isMigrated);
    const isSuperAdmin = session?.user.level === "Super Admin";

    return [
      {
        label: "Transaksi",
        icon: "icon-list",
        children: [
          { to: "/admin/transaksi/add", label: "Transaksi Baru" },
          { to: "/admin/transaksi", label: "Daftar Transaksi" },
        ],
      },
      {
        label: isMigrated ? "Cash Flow" : "Pemasukan",
        icon: "icon-download-alt",
        children: isMigrated
          ? [
              { to: "/admin/cashflow/add", label: "CashFlow Baru" },
              { to: "/admin/cashflow", label: "Daftar CashFlow" },
            ]
          : [
              { to: "/admin/pemasukan/add", label: "Pemasukan Baru" },
              { to: "/admin/pemasukan", label: "Daftar Pemasukan" },
            ],
      },
      {
        label: "Barang",
        icon: "icon-tags",
        children: [
          { to: "/admin/barang/add", label: "Tambah Barang Masuk" },
          { to: "/admin/barang", label: "Daftar Barang" },
          { to: "/admin/lelang", label: "Daftar Lelang" },
        ],
      },
      {
        label: "Laporan",
        icon: "icon-book",
        children: isMigrated
          ? [
              { to: "/admin/laporan/transaksi", label: "Laporan Transaksi" },
              { to: "/admin/laporan/cashflow", label: "Laporan Cash Flow" },
            ]
          : [
              { to: "/admin/laporan/transaksi", label: "Laporan Transaksi" },
              { to: "/admin/laporan/pemasukan", label: "Laporan Pemasukan" },
            ],
      },
      {
        label: "Pengaturan",
        icon: "icon-wrench",
        hidden: !isSuperAdmin,
        children: [
          { to: "/admin/pengaturan", label: "Edit Pengaturan" },
          { to: "/admin/pengguna", label: "Instansi Pengguna" },
          { to: "/admin/manage-admin", label: "Manajemen Admin" },
          { to: "/admin/manage-open-hour", label: "Jam Buka" },
          { to: "/admin/log", label: "Log" },
        ],
      },
    ];
  }, [session]);

  if (!session) return null;

  async function logout() {
    await apiPostJson("/api/auth/logout", {});
    setSession(null);
    navigate("/admin/login");
  }

  return (
    <div className="admin-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand-section">
            <Link to="/admin" className="brand-text">
              DIGADAI
            </Link>
            <nav className="main-nav">
              <NavLink to="/admin" end>
                Beranda
              </NavLink>
              {navGroups
                .filter(group => !group.hidden)
                .map(group => (
                  <div className="nav-dropdown" key={group.label}>
                    <span>{group.label}</span>
                    <div className="nav-dropdown-menu">
                      {group.children.map(item => (
                        <NavLink key={item.to} to={item.to}>
                          {item.label}
                        </NavLink>
                      ))}
                    </div>
                  </div>
                ))}
            </nav>
          </div>
          <div className="account-nav">
            <span>Administrator</span>
            <div className="nav-dropdown-menu account-menu">
              <NavLink to="/admin/password">Ubah Password</NavLink>
              <button type="button" onClick={logout}>
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="container admin-container">
        <BranchHeader instansi={session.instansi} />
        <FlashAlert message={flash} tone="success" />
        <Outlet context={{ setFlash }} />
        <footer className="footer-card">
          <center><h6>Digadai &copy; {new Date().getFullYear()}.</h6></center>
        </footer>
      </main>
    </div>
  );
}
