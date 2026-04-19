import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../../lib/api";
import type { Barang, PaginatedResponse } from "../../types/models";
import { DataTable } from "../../components/ui/DataTable";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { Pagination } from "../../components/ui/Pagination";
import { useCurrentSession } from "../../hooks/useCurrentSession";
import { Modal } from "../../components/ui/Modal";

export function BarangListPage() {
  const navigate = useNavigate();
  const { session } = useCurrentSession();
  const [rows, setRows] = useState<PaginatedResponse<Barang> | null>(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [passwordAction, setPasswordAction] = useState<null | { id: number; kind: "edit" | "delete" }>(null);
  const [confirmPassword, setConfirmPassword] = useState("");

  async function load() {
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (query) params.set("q", query);
      const response = await apiFetch<PaginatedResponse<Barang>>(`/api/barang?${params.toString()}`);
      setRows(response);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal memuat barang");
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

  async function confirmProtectedAction() {
    if (!passwordAction) return;
    const token = await apiFetch<{ token: string }>("/api/auth/confirm-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: confirmPassword }),
    });

    if (passwordAction.kind === "edit") {
      navigate(`/admin/barang/edit/${passwordAction.id}?token=${encodeURIComponent(token.token)}`);
      return;
    }

    await apiFetch(`/api/barang/${passwordAction.id}?token=${encodeURIComponent(token.token)}`, { method: "DELETE" });
    setPasswordAction(null);
    setConfirmPassword("");
    await load();
  }

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title">
          <h2>Barang</h2>
        </div>
        <div className="toolbar-actions">
          <Link className="btn btn-info" to="/admin/barang/add">
            Tambah Barang Masuk
          </Link>
          <form className="toolbar-actions" onSubmit={onSearch}>
            <input className="form-control" value={query} placeholder="Masukkan Nama atau No Nota" onChange={event => setQuery(event.target.value)} />
            <button className="btn btn-danger" type="submit">
              Cari
            </button>
          </form>
        </div>
      </div>

      <FlashAlert message={error} tone="danger" />
      <div className="page-card">
        <DataTable
          rows={rows?.data ?? []}
          columns={[
            { key: "nota", title: "No Nota", render: row => row.no_nota },
            { key: "nama", title: "Nama", render: row => row.nama },
            { key: "masuk", title: "Tanggal Masuk", render: row => row.tanggal_masuk },
            { key: "ket_masuk", title: "Keterangan Masuk", render: row => row.keterangan_masuk },
            { key: "keluar", title: "Tanggal Keluar", render: row => row.tanggal_keluar ?? "-" },
            { key: "ket_keluar", title: "Keterangan Keluar", render: row => row.keterangan_keluar ?? "-" },
            {
              key: "aksi",
              title: "Aksi",
              render: row => (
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
                  {!row.tanggal_keluar ? (
                    <>
                      <Link className="btn btn-success btn-sm" to={`/admin/barang/keluar/${row.id}`}>
                        Klr
                      </Link>
                      <Link className="btn btn-info btn-sm" to={`/admin/barang/lelang/${row.id}`}>
                        Llg
                      </Link>
                    </>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
        <Pagination page={rows?.pagination.page ?? 1} lastPage={rows?.pagination.lastPage ?? 1} onChange={setPage} />
      </div>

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
        <label className="form-label" htmlFor="barang-admin-password">
          Masukkan Password:
        </label>
        <input
          id="barang-admin-password"
          className="form-control"
          type="password"
          value={confirmPassword}
          onChange={event => setConfirmPassword(event.target.value)}
        />
      </Modal>
    </section>
  );
}
