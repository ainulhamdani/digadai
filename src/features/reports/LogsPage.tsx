import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import type { LogEntry, PaginatedResponse } from "../../types/models";
import { DataTable } from "../../components/ui/DataTable";
import { Pagination } from "../../components/ui/Pagination";

export function LogsPage() {
  const [rows, setRows] = useState<PaginatedResponse<LogEntry> | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    void apiFetch<PaginatedResponse<LogEntry>>(`/api/logs?page=${page}`).then(setRows);
  }, [page]);

  return (
    <section className="page-section">
      <div className="toolbar-card"><div className="toolbar-title"><h2>Logs</h2></div></div>
      <div className="page-card">
        <DataTable
          rows={rows?.data ?? []}
          columns={[
            { key: "tgl", title: "Tanggal", render: row => row.tgl },
            { key: "user", title: "User", render: row => row.user_nama ?? row.user },
            { key: "detail", title: "Detail", render: row => row.log },
          ]}
        />
        <Pagination page={rows?.pagination.page ?? 1} lastPage={rows?.pagination.lastPage ?? 1} onChange={setPage} />
      </div>
    </section>
  );
}
