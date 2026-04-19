import { useMemo, useState } from "react";
import { buildReportLabel } from "../../lib/format";

interface ReportPageProps {
  kind: "transaksi" | "pemasukan" | "cashflow";
}

export function ReportPage({ kind }: ReportPageProps) {
  const [scope, setScope] = useState<"daily" | "monthly">("daily");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const title = useMemo(() => {
    if (kind === "transaksi") return "Transaksi";
    if (kind === "pemasukan") return "Pemasukan";
    return "Cash Flow";
  }, [kind]);

  const baseUrl = `/api/reports/${kind}?scope=${scope}&date=${encodeURIComponent(date)}`;

  return (
    <section className="page-section">
      <div className="toolbar-card"><div className="toolbar-title"><h2>Cetak Laporan {title}</h2></div></div>
      <div className="page-card">
        <div className="form-row">
          <label className="form-label">Jenis</label>
          <div className="form-input">
            <select className="form-control" value={scope} onChange={event => setScope(event.target.value as "daily" | "monthly")}>
              <option value="daily">Harian</option>
              <option value="monthly">Bulanan</option>
            </select>
          </div>
        </div>
        <div className="form-row">
          <label className="form-label">Tanggal</label>
          <div className="form-input">
            <input className="form-control" type={scope === "daily" ? "date" : "month"} value={scope === "daily" ? date : date.slice(0, 7)} onChange={event => setDate(event.target.value)} />
            <span className="helper-text">Periode: {buildReportLabel(scope, date)}</span>
          </div>
        </div>
        <div className="report-actions">
          <a className="btn btn-primary" href={`${baseUrl}&format=html`} target="_blank" rel="noreferrer">Print</a>
          <a className="btn btn-success" href={`${baseUrl}&format=excel`} target="_blank" rel="noreferrer">Excel</a>
          <a className="btn btn-info" href={`${baseUrl}&format=pdf`} target="_blank" rel="noreferrer">PDF</a>
        </div>
      </div>
    </section>
  );
}
