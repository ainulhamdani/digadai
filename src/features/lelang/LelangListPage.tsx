import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../../lib/api";
import type { Lelang, PaginatedResponse } from "../../types/models";
import { DataTable } from "../../components/ui/DataTable";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { Pagination } from "../../components/ui/Pagination";
import { Modal } from "../../components/ui/Modal";

export function LelangListPage() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<PaginatedResponse<Lelang> | null>(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [passwordAction, setPasswordAction] = useState<null | { id: number; kind: "edit" | "delete" }>(null);
  const [confirmPassword, setConfirmPassword] = useState("");

  async function load() {
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (query) params.set("q", query);
      setRows(await apiFetch<PaginatedResponse<Lelang>>(`/api/lelang?${params.toString()}`));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal memuat lelang");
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
      navigate(`/admin/lelang/edit/${passwordAction.id}?token=${encodeURIComponent(token.token)}`);
      return;
    }

    await apiFetch(`/api/lelang/${passwordAction.id}?token=${encodeURIComponent(token.token)}`, { method: "DELETE" });
    setPasswordAction(null);
    setConfirmPassword("");
    await load();
  }

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title">
          <h2>Lelang</h2>
        </div>
        <form className="toolbar-actions" onSubmit={onSearch}>
          <input className="form-control" value={query} placeholder="Masukkan Nama atau No Nota" onChange={event => setQuery(event.target.value)} />
          <button className="btn btn-danger" type="submit">
            Cari
          </button>
        </form>
      </div>
      <FlashAlert message={error} tone="danger" />
      <div className="page-card">
        <DataTable
          rows={rows?.data ?? []}
          columns={[
            { key: "nota", title: "No Nota", render: row => row.no_nota },
            { key: "nama", title: "Nama", render: row => row.nama },
            { key: "tanggal", title: "Tanggal Lelang", render: row => row.tanggal_lelang },
            { key: "harga", title: "Harga", render: row => row.harga },
            { key: "ket", title: "Keterangan", render: row => row.keterangan },
            {
              key: "aksi",
              title: "Aksi",
              render: row => (
                <div className="button-group">
                  <button className="btn btn-warning btn-sm" type="button" onClick={() => setPasswordAction({ id: row.id, kind: "edit" })}>
                    Edt
                  </button>
                  <button className="btn btn-danger btn-sm" type="button" onClick={() => setPasswordAction({ id: row.id, kind: "delete" })}>
                    Del
                  </button>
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
        <label className="form-label" htmlFor="lelang-admin-password">
          Masukkan Password:
        </label>
        <input
          id="lelang-admin-password"
          className="form-control"
          type="password"
          value={confirmPassword}
          onChange={event => setConfirmPassword(event.target.value)}
        />
      </Modal>
    </section>
  );
}
