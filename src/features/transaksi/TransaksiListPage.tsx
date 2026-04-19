import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { apiFetch, apiPostJson, HttpError } from "../../lib/api";
import { formatCurrency, formatTanggal, transaksiStatusClass, transaksiStatusLabel } from "../../lib/format";
import type { PaginatedResponse, TransaksiView } from "../../types/models";
import { DataTable } from "../../components/ui/DataTable";
import { Pagination } from "../../components/ui/Pagination";
import { Modal } from "../../components/ui/Modal";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { useCurrentSession } from "../../hooks/useCurrentSession";

export function TransaksiListPage() {
  const { session } = useCurrentSession();
  const [rows, setRows] = useState<PaginatedResponse<TransaksiView> | null>(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [tanggal, setTanggal] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<null | { id: number; label: string; title: string }>(null);
  const [passwordAction, setPasswordAction] = useState<null | { id: number; kind: "edit" | "delete" }>(null);
  const [confirmPassword, setConfirmPassword] = useState("");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (query) params.set("q", query);
      if (tanggal) params.set("tgl", tanggal);
      const response = await apiFetch<PaginatedResponse<TransaksiView>>(`/api/transaksi?${params.toString()}`);
      setRows(response);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal memuat transaksi");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [page]);

  async function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    await load();
  }

  async function runSimpleAction(kind: "done" | "perpanjang", id: number) {
    await apiPostJson(`/api/transaksi/${id}/${kind}`, {});
    await load();
  }

  async function confirmProtectedAction() {
    if (!passwordAction) return;
    try {
      const result = await apiPostJson<{ token: string }>("/api/auth/confirm-password", { password: confirmPassword });
      if (passwordAction.kind === "delete") {
        await apiFetch(`/api/transaksi/${passwordAction.id}?token=${encodeURIComponent(result.token)}`, { method: "DELETE" });
      } else {
        window.location.href = `/admin/transaksi/edit/${passwordAction.id}?token=${encodeURIComponent(result.token)}`;
        return;
      }
      setPasswordAction(null);
      setConfirmPassword("");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Password admin tidak valid");
    }
  }

  const columns = useMemo(
    () => [
      {
        key: "nota",
        title: "No. Nota, Kode",
        render: (row: TransaksiView) => `${row.no_nota}, ${row.kode}`,
      },
      {
        key: "tanggal",
        title: "Tgl Transaksi",
        render: (row: TransaksiView) => formatTanggal(row.tgl_transaksi),
      },
      {
        key: "pemilik",
        title: "Pemilik",
        render: (row: TransaksiView) => (
          <div>
            <Link to={`/admin/transaksi/detail/${row.id}`}>{row.nama_pemilik}</Link>
            <br />
            {row.kontak}
          </div>
        ),
      },
      {
        key: "barang",
        title: "Nama Barang, Tipe",
        render: (row: TransaksiView) => `${row.nama_barang}, ${row.tipe} (${row.warna})`,
      },
      {
        key: "pinjaman",
        title: "Jumlah Pinjaman",
        render: (row: TransaksiView) => formatCurrency(row.total_pinjaman),
      },
      {
        key: "jatuh_tempo",
        title: "Jatuh Tempo",
        render: (row: TransaksiView) => formatTanggal(row.jatuh_tempo),
      },
      {
        key: "pegawai",
        title: "Pegawai",
        render: (row: TransaksiView) => row.user_nama ?? "Admin",
      },
      {
        key: "status",
        title: "Status",
        render: (row: TransaksiView) => (
          <span className={`status-badge ${transaksiStatusClass(row.status)}`}>{transaksiStatusLabel(row.status)}</span>
        ),
      },
      {
        key: "aksi",
        title: "Aksi",
        render: (row: TransaksiView) => (
          <div className="button-group">
            {session?.user.level === "Super Admin" ? (
              <>
                <button className="btn btn-warning btn-sm" type="button" onClick={() => setPasswordAction({ id: row.id, kind: "edit" })}>
                  Edt
                </button>
                <button className="btn btn-danger btn-sm" type="button" onClick={() => setPasswordAction({ id: row.id, kind: "delete" })}>
                  Del
                </button>
              </>
            ) : null}
            <Link className="btn btn-info btn-sm" to={`/admin/transaksi/print/${row.id}`}>
              Ctk
            </Link>
            <button className="btn btn-default btn-sm" type="button" onClick={() => setConfirmAction({ id: row.id, label: "Perpanjang", title: "Konfirmasi Perpanjangan" })}>
              Pjg
            </button>
            <button className="btn btn-primary btn-sm" type="button" onClick={() => window.location.assign(`/admin/transaksi/detail/${row.id}?mode=tambah`)}>
              Tbh
            </button>
            <button className="btn btn-success btn-sm" type="button" onClick={() => setConfirmAction({ id: row.id, label: "Lunas", title: "Konfirmasi Lunas" })}>
              LNS
            </button>
          </div>
        ),
      },
    ],
    [session?.user.level],
  );

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title">
          <h2>Transaksi</h2>
        </div>
        <div className="toolbar-actions">
          <Link className="btn btn-info" to="/admin/transaksi/add">
            Tambah Data
          </Link>
          <form className="toolbar-actions" onSubmit={onSearch}>
            <input className="form-control" placeholder="Masukkan No Nota atau Nama" value={query} onChange={event => setQuery(event.target.value)} />
            <input className="form-control" type="date" value={tanggal} onChange={event => setTanggal(event.target.value)} />
            <button className="btn btn-danger" type="submit">
              Cari
            </button>
          </form>
        </div>
      </div>

      <FlashAlert message={error} tone="danger" />
      <div className="page-card">
        {loading ? <div>Memuat transaksi...</div> : <DataTable columns={columns} rows={rows?.data ?? []} />}
        <Pagination page={rows?.pagination.page ?? 1} lastPage={rows?.pagination.lastPage ?? 1} onChange={setPage} />
      </div>

      <Modal
        open={Boolean(confirmAction)}
        title={confirmAction?.title ?? ""}
        onClose={() => setConfirmAction(null)}
        actions={
          <>
            <button className="btn btn-default" type="button" onClick={() => setConfirmAction(null)}>
              Tidak
            </button>
            <button
              className="btn btn-primary"
              type="button"
              onClick={async () => {
                if (!confirmAction) return;
                await runSimpleAction(confirmAction.label === "Lunas" ? "done" : "perpanjang", confirmAction.id);
                setConfirmAction(null);
              }}
            >
              Ya
            </button>
          </>
        }
      >
        Apakah Anda yakin transaksi ini akan di-{confirmAction?.label.toLowerCase()}?
      </Modal>

      <Modal
        open={Boolean(passwordAction)}
        title={passwordAction?.kind === "edit" ? "Konfirmasi Edit" : "Konfirmasi Hapus"}
        onClose={() => {
          setPasswordAction(null);
          setConfirmPassword("");
        }}
        actions={
          <>
            <button className="btn btn-default" type="button" onClick={() => setPasswordAction(null)}>
              Tidak
            </button>
            <button className="btn btn-primary" type="button" onClick={() => void confirmProtectedAction()}>
              Ya
            </button>
          </>
        }
      >
        <label className="form-label" htmlFor="admin-password">
          Masukkan Password:
        </label>
        <input
          id="admin-password"
          className="form-control"
          type="password"
          value={confirmPassword}
          onChange={event => setConfirmPassword(event.target.value)}
        />
      </Modal>
    </section>
  );
}
