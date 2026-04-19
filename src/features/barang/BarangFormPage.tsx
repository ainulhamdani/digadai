import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { apiFetch, apiPostJson } from "../../lib/api";
import type { Barang, BarangPayload, Transaksi } from "../../types/models";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { FormField } from "../../components/forms/FormField";

interface BarangFormPageProps {
  mode: "create" | "edit" | "keluar";
}

interface FormState {
  no_nota: string;
  nama: string;
  tanggal_masuk: string;
  keterangan_masuk: string;
  barang_keluar: boolean;
  tanggal_keluar: string;
  keterangan_keluar: string;
}

export function BarangFormPage({ mode }: BarangFormPageProps) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const [state, setState] = useState<FormState>({
    no_nota: "",
    nama: "",
    tanggal_masuk: new Date().toISOString().slice(0, 10),
    keterangan_masuk: "",
    barang_keluar: mode === "keluar",
    tanggal_keluar: new Date().toISOString().slice(0, 10),
    keterangan_keluar: "",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    void apiFetch<Barang>(`/api/barang/${id}`).then(data =>
      setState({
        no_nota: data.no_nota,
        nama: data.nama,
        tanggal_masuk: data.tanggal_masuk,
        keterangan_masuk: data.keterangan_masuk,
        barang_keluar: mode === "keluar" || Boolean(data.tanggal_keluar),
        tanggal_keluar: data.tanggal_keluar ?? new Date().toISOString().slice(0, 10),
        keterangan_keluar: data.keterangan_keluar ?? "",
      }),
    );
  }, [id, mode]);

  async function fillFromNota() {
    if (!state.no_nota) return;
    const transaksi = await apiFetch<Transaksi>(`/api/transaksi/search-by-nota?no_nota=${encodeURIComponent(state.no_nota)}`);
    setState(current => ({
      ...current,
      nama: `${transaksi.nama_barang} ${transaksi.tipe} ${transaksi.warna}`,
    }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const payload: BarangPayload = {
        no_nota: state.no_nota,
        nama: state.nama,
        tanggal_masuk: state.tanggal_masuk,
        keterangan_masuk: state.keterangan_masuk,
        barang_keluar: state.barang_keluar,
        tanggal_keluar: state.tanggal_keluar,
        keterangan_keluar: state.keterangan_keluar,
      };
      const requestPayload = {
        ...payload,
        action_mode: mode,
        token: searchParams.get("token") ?? "",
      };
      if (mode === "create") {
        await apiPostJson("/api/barang", requestPayload);
      } else {
        await apiPostJson(`/api/barang/${id}`, requestPayload, "PUT");
      }
      navigate("/admin/barang");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan barang");
    }
  }

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title">
          <h2>{mode === "create" ? "Tambah Barang" : mode === "keluar" ? "Keluar Barang" : "Edit Barang"}</h2>
        </div>
      </div>

      <FlashAlert message={error} tone="danger" />
      <form className="page-card" onSubmit={onSubmit}>
        <div className="form-grid">
          <div>
            <FormField
              label="Nomor Nota"
              htmlFor="no_nota"
              aside={
                <button className="btn btn-primary btn-sm" type="button" onClick={() => void fillFromNota()}>
                  Cari
                </button>
              }
            >
              <input className="form-control" id="no_nota" value={state.no_nota} onChange={event => setState(current => ({ ...current, no_nota: event.target.value }))} />
            </FormField>
            <FormField label="Nama Barang" htmlFor="nama">
              <input className="form-control" id="nama" value={state.nama} onChange={event => setState(current => ({ ...current, nama: event.target.value }))} />
            </FormField>
            <FormField label="Tanggal Masuk" htmlFor="tanggal_masuk">
              <input className="form-control" id="tanggal_masuk" type="date" value={state.tanggal_masuk} onChange={event => setState(current => ({ ...current, tanggal_masuk: event.target.value }))} />
            </FormField>
            <FormField label="Keterangan Masuk" htmlFor="keterangan_masuk">
              <textarea className="form-control" id="keterangan_masuk" value={state.keterangan_masuk} onChange={event => setState(current => ({ ...current, keterangan_masuk: event.target.value }))} />
            </FormField>
          </div>

          {(mode === "keluar" || state.barang_keluar) && (
            <div>
              <FormField label="Barang Keluar?" htmlFor="barang_keluar">
                <input
                  id="barang_keluar"
                  type="checkbox"
                  checked={state.barang_keluar}
                  onChange={event => setState(current => ({ ...current, barang_keluar: event.target.checked }))}
                />
              </FormField>
              <FormField label="Tanggal Keluar" htmlFor="tanggal_keluar">
                <input className="form-control" id="tanggal_keluar" type="date" value={state.tanggal_keluar} onChange={event => setState(current => ({ ...current, tanggal_keluar: event.target.value }))} />
              </FormField>
              <FormField label="Keterangan Keluar" htmlFor="keterangan_keluar">
                <textarea className="form-control" id="keterangan_keluar" value={state.keterangan_keluar} onChange={event => setState(current => ({ ...current, keterangan_keluar: event.target.value }))} />
              </FormField>
            </div>
          )}
        </div>

        <div className="form-actions">
          <button className="btn btn-primary" type="submit">
            Simpan
          </button>
          <Link className="btn btn-success" to="/admin/barang">
            Kembali
          </Link>
        </div>
      </form>
    </section>
  );
}
