import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { apiFetch, apiPostJson } from "../../lib/api";
import type { Transaksi, TransaksiDetail } from "../../types/models";
import { formatCurrency, formatTanggal } from "../../lib/format";
import { DataTable } from "../../components/ui/DataTable";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { Modal } from "../../components/ui/Modal";

interface DetailPayload {
  transaksi: Transaksi;
  details: TransaksiDetail[];
  totalPinjaman: number;
}

export function TransaksiDetailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [payload, setPayload] = useState<DetailPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tambahPinjaman, setTambahPinjaman] = useState("");

  async function load() {
    if (!id) return;
    try {
      const detail = await apiFetch<DetailPayload>(`/api/transaksi/${id}/detail`);
      setPayload(detail);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal memuat detail transaksi");
    }
  }

  useEffect(() => {
    void load();
  }, [id]);

  const showTambah = new URLSearchParams(location.search).get("mode") === "tambah";

  const columns = useMemo(
    () => [
      { key: "tgl", title: "Tanggal", render: (row: TransaksiDetail) => formatTanggal(row.tgl_transaksi) },
      { key: "jenis", title: "Jenis", render: (row: TransaksiDetail) => row.jenis },
      { key: "pinjaman", title: "Jumlah Pinjaman", render: (row: TransaksiDetail) => formatCurrency(row.jml_pinjaman) },
      { key: "tebusan", title: "Jumlah Tebusan", render: (row: TransaksiDetail) => formatCurrency(row.jml_tebusan) },
      { key: "tempo", title: "Jatuh Tempo", render: (row: TransaksiDetail) => formatTanggal(row.jatuh_tempo) },
      {
        key: "cetak",
        title: "Cetak",
        render: (row: TransaksiDetail) => (
          <Link className="btn btn-info btn-sm" to={`/admin/transaksi/print/${payload?.transaksi.id}/${row.id}`}>
            Ctk
          </Link>
        ),
      },
    ],
    [payload?.transaksi.id],
  );

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title">
          <h2>Transaksi</h2>
        </div>
        <div className="toolbar-actions">
          {payload ? (
            <>
              <Link className="btn btn-info" to={`/admin/transaksi/print/${payload.transaksi.id}`}>
                Cetak
              </Link>
              <Link className="btn btn-success" to="/admin/transaksi">
                Kembali
              </Link>
            </>
          ) : null}
        </div>
      </div>

      <FlashAlert message={error} tone="danger" />

      {payload ? (
        <>
          <div className="detail-grid">
            <div className="detail-card">
              <h3>Data Transaksi</h3>
              <div className="detail-list">
                <div className="detail-item"><strong>No. Nota</strong>{payload.transaksi.no_nota}</div>
                <div className="detail-item"><strong>Nama Pemilik</strong>{payload.transaksi.nama_pemilik}</div>
                <div className="detail-item"><strong>No. KTP</strong>{payload.transaksi.no_ktp}</div>
                <div className="detail-item"><strong>Alamat</strong>{payload.transaksi.alamat}</div>
                <div className="detail-item"><strong>Telp/HP</strong>{payload.transaksi.kontak}</div>
                <div className="detail-item"><strong>Kode</strong>{payload.transaksi.kode}</div>
                <div className="detail-item"><strong>Nama Barang</strong>{payload.transaksi.nama_barang}</div>
                <div className="detail-item"><strong>Tipe</strong>{payload.transaksi.tipe}</div>
                <div className="detail-item"><strong>Warna</strong>{payload.transaksi.warna}</div>
                <div className="detail-item"><strong>Jatuh Tempo</strong>{formatTanggal(payload.transaksi.jatuh_tempo)}</div>
                <div className="detail-item"><strong>Jumlah Pinjaman</strong>{formatCurrency(payload.transaksi.jml_pinjaman)}</div>
              </div>
            </div>
            <div className="detail-card">
              <h3>KTP & Ringkasan</h3>
              {payload.transaksi.scan_ktp ? (
                <img src={`/api/transaksi/${payload.transaksi.id}/ktp`} alt="Scan KTP" className="instansi-logo" />
              ) : (
                <p>Tidak ada scan KTP.</p>
              )}
              <p className="helper-text">Gunakan aksi Tbh untuk menambah pinjaman transaksi ini.</p>
            </div>
          </div>

          <div className="page-card">
            <h3>Riwayat Transaksi</h3>
            <DataTable columns={columns} rows={payload.details} />
          </div>
        </>
      ) : null}

      <Modal
        open={showTambah}
        title="Tambah Pinjaman"
        onClose={() => navigate(`/admin/transaksi/detail/${id}`)}
        actions={
          <>
            <button className="btn btn-default" type="button" onClick={() => navigate(`/admin/transaksi/detail/${id}`)}>
              Batal
            </button>
            <button
              className="btn btn-primary"
              type="button"
              onClick={async () => {
                if (!id) return;
                await apiPostJson(`/api/transaksi/${id}/tambah`, { jumlah: tambahPinjaman });
                navigate(`/admin/transaksi/detail/${id}`);
                await load();
              }}
            >
              Simpan
            </button>
          </>
        }
      >
        <label className="form-label" htmlFor="tambah_pinjaman">
          Jumlah Tambahan Pinjaman
        </label>
        <input id="tambah_pinjaman" className="form-control" value={tambahPinjaman} onChange={event => setTambahPinjaman(event.target.value)} />
      </Modal>
    </section>
  );
}
