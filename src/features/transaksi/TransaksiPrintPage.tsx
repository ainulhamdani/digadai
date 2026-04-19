import { Link, useParams } from "react-router-dom";

export function TransaksiPrintPage() {
  const { id, detailId } = useParams();
  const printUrl = detailId ? `/api/print/transaksi/${id}/${detailId}` : `/api/print/transaksi/${id}`;

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title">
          <h2>Cetak Transaksi</h2>
        </div>
        <div className="toolbar-actions">
          <a className="btn btn-info" href={printUrl} target="_blank" rel="noreferrer">
            Buka Langsung
          </a>
          <Link className="btn btn-success" to={id ? `/admin/transaksi/detail/${id}` : "/admin/transaksi"}>
            Kembali
          </Link>
        </div>
      </div>

      <div className="page-card print-card">
        <iframe title="Cetak Transaksi" src={printUrl} className="print-frame" />
      </div>
    </section>
  );
}
