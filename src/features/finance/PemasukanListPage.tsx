import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../../lib/api";
import type { PaginatedResponse, Pemasukan } from "../../types/models";
import { DataTable } from "../../components/ui/DataTable";
import { Pagination } from "../../components/ui/Pagination";

export function PemasukanListPage() {
  const [rows, setRows] = useState<PaginatedResponse<Pemasukan> | null>(null);
  const [page, setPage] = useState(1);

  async function load() {
    setRows(await apiFetch<PaginatedResponse<Pemasukan>>(`/api/pemasukan?page=${page}`));
  }

  useEffect(() => {
    void load();
  }, [page]);

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title">
          <h2>Pemasukan</h2>
        </div>
        <Link className="btn btn-info" to="/admin/pemasukan/add">
          Tambah Data
        </Link>
      </div>

      <div className="page-card">
        <DataTable
          rows={rows?.data ?? []}
          columns={[
            { key: "tanggal", title: "Tanggal", render: row => row.tanggal },
            { key: "nota", title: "No. Nota", render: row => row.no_nota },
            { key: "jumlah", title: "Jumlah", render: row => row.jumlah },
            { key: "pengeluaran", title: "Pengeluaran", render: row => row.pengeluaran },
            { key: "keterangan", title: "Keterangan", render: row => row.keterangan },
            {
              key: "aksi",
              title: "Aksi",
              render: row => (
                <div className="button-group">
                  <Link className="btn btn-warning btn-sm" to={`/admin/pemasukan/edit/${row.id}`}>
                    Edt
                  </Link>
                </div>
              ),
            },
          ]}
        />
        <Pagination page={rows?.pagination.page ?? 1} lastPage={rows?.pagination.lastPage ?? 1} onChange={setPage} />
      </div>
    </section>
  );
}
