import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../../lib/api";
import type { Cashflow, PaginatedResponse } from "../../types/models";
import { DataTable } from "../../components/ui/DataTable";
import { Pagination } from "../../components/ui/Pagination";

export function CashflowListPage() {
  const [rows, setRows] = useState<PaginatedResponse<Cashflow> | null>(null);
  const [page, setPage] = useState(1);

  async function load() {
    setRows(await apiFetch<PaginatedResponse<Cashflow>>(`/api/cashflow?page=${page}`));
  }

  useEffect(() => {
    void load();
  }, [page]);

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title">
          <h2>Cash Flow</h2>
        </div>
        <Link className="btn btn-info" to="/admin/cashflow/add">Tambah Data</Link>
      </div>
      <div className="page-card">
        <DataTable
          rows={rows?.data ?? []}
          columns={[
            { key: "tanggal", title: "Tanggal", render: row => row.tanggal },
            { key: "tipe", title: "Tipe", render: row => row.tipe },
            { key: "kategori", title: "Kategori", render: row => row.kategori },
            { key: "nota", title: "No. Nota", render: row => row.no_nota },
            { key: "jumlah", title: "Jumlah", render: row => row.jumlah },
            { key: "ket", title: "Keterangan", render: row => row.keterangan },
            { key: "aksi", title: "Aksi", render: row => <Link className="btn btn-warning btn-sm" to={`/admin/cashflow/edit/${row.id}`}>Edt</Link> },
          ]}
        />
        <Pagination page={rows?.pagination.page ?? 1} lastPage={rows?.pagination.lastPage ?? 1} onChange={setPage} />
      </div>
    </section>
  );
}
