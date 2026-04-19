import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { apiFetch, apiPostJson } from "../../lib/api";
import type { Barang, Lelang, LelangPayload } from "../../types/models";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { FormField } from "../../components/forms/FormField";

interface LelangFormPageProps {
  mode: "create" | "edit";
}

export function LelangFormPage({ mode }: LelangFormPageProps) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const [state, setState] = useState({
    no_nota: "",
    nama: "",
    tanggal_keluar: new Date().toISOString().slice(0, 10),
    harga_lelang: "",
    keterangan: "",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    const url = mode === "edit" ? `/api/lelang/${id}` : `/api/barang/${id}`;
    void apiFetch<Lelang | Barang>(url).then(data => {
      if ("tanggal_lelang" in data) {
        setState({
          no_nota: data.no_nota,
          nama: data.nama,
          tanggal_keluar: data.tanggal_lelang,
          harga_lelang: String(data.harga),
          keterangan: data.keterangan,
        });
        return;
      }

      setState(current => ({
        ...current,
        no_nota: data.no_nota,
        nama: data.nama,
      }));
    });
  }, [id, mode]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const payload: LelangPayload = state;
      if (mode === "create") {
        await apiPostJson(`/api/barang/${id}/lelang`, payload);
      } else {
        await apiPostJson(`/api/lelang/${id}`, { ...payload, token: searchParams.get("token") ?? "" }, "PUT");
      }
      navigate("/admin/lelang");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan lelang");
    }
  }

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title">
          <h2>Lelang Barang</h2>
        </div>
      </div>

      <FlashAlert message={error} tone="danger" />
      <form className="page-card" onSubmit={onSubmit}>
        <FormField label="Nomor Nota" htmlFor="no_nota">
          <input className="form-control" id="no_nota" value={state.no_nota} readOnly={mode === "create"} onChange={event => setState(current => ({ ...current, no_nota: event.target.value }))} />
        </FormField>
        <FormField label="Nama Barang" htmlFor="nama">
          <input className="form-control" id="nama" value={state.nama} readOnly={mode === "create"} onChange={event => setState(current => ({ ...current, nama: event.target.value }))} />
        </FormField>
        <FormField label="Tanggal Lelang" htmlFor="tanggal_keluar">
          <input className="form-control" id="tanggal_keluar" type="date" value={state.tanggal_keluar} onChange={event => setState(current => ({ ...current, tanggal_keluar: event.target.value }))} />
        </FormField>
        <FormField label="Harga Lelang" htmlFor="harga_lelang">
          <input className="form-control" id="harga_lelang" value={state.harga_lelang} onChange={event => setState(current => ({ ...current, harga_lelang: event.target.value }))} />
        </FormField>
        <FormField label="Keterangan" htmlFor="keterangan">
          <textarea className="form-control" id="keterangan" value={state.keterangan} onChange={event => setState(current => ({ ...current, keterangan: event.target.value }))} />
        </FormField>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">
            Simpan
          </button>
          <Link className="btn btn-success" to="/admin/lelang">
            Kembali
          </Link>
        </div>
      </form>
    </section>
  );
}
