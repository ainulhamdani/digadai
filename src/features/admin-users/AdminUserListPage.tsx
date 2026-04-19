import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../../lib/api";
import type { AdminUser, PaginatedResponse } from "../../types/models";
import { DataTable } from "../../components/ui/DataTable";
import { Pagination } from "../../components/ui/Pagination";
import { Modal } from "../../components/ui/Modal";

export function AdminUserListPage() {
  const [rows, setRows] = useState<PaginatedResponse<AdminUser> | null>(null);
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  async function load() {
    setRows(await apiFetch<PaginatedResponse<AdminUser>>(`/api/admin-users?page=${page}`));
  }

  useEffect(() => {
    void load();
  }, [page]);

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title"><h2>Manage Admin</h2></div>
        <Link className="btn btn-info" to="/admin/manage-admin/add">Tambah Data</Link>
      </div>
      <div className="page-card">
        <DataTable
          rows={rows?.data ?? []}
          columns={[
            { key: "id", title: "ID", render: row => row.id },
            { key: "username", title: "Username", render: row => row.username },
            { key: "nama", title: "Nama, Kontak", render: row => <div>{row.nama}<br />{row.kontak}<br />{row.alamat}</div> },
            { key: "level", title: "Level", render: row => row.level },
            {
              key: "aksi",
              title: "Aksi",
              render: row => (
                <div className="button-group">
                  <Link className="btn btn-success btn-sm" to={`/admin/manage-admin/edit/${row.id}`}>Edt</Link>
                  <button className="btn btn-danger btn-sm" type="button" onClick={() => setDeleteId(row.id)}>Del</button>
                </div>
              ),
            },
          ]}
        />
        <Pagination page={rows?.pagination.page ?? 1} lastPage={rows?.pagination.lastPage ?? 1} onChange={setPage} />
      </div>

      <Modal
        open={deleteId !== null}
        title="Konfirmasi Hapus"
        onClose={() => setDeleteId(null)}
        actions={
          <>
            <button className="btn btn-default" type="button" onClick={() => setDeleteId(null)}>
              Tidak
            </button>
            <button
              className="btn btn-primary"
              type="button"
              onClick={async () => {
                if (deleteId === null) return;
                await apiFetch(`/api/admin-users/${deleteId}`, { method: "DELETE" });
                setDeleteId(null);
                await load();
              }}
            >
              Ya
            </button>
          </>
        }
      >
        Apakah Anda yakin admin ini akan dihapus?
      </Modal>
    </section>
  );
}
