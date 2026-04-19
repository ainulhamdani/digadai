import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch, apiPostJson } from "../../lib/api";
import type { Pemasukan, PemasukanPayload } from "../../types/models";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { FormField } from "../../components/forms/FormField";

interface PemasukanFormPageProps {
  mode: "create" | "edit";
}

export function PemasukanFormPage({ mode }: PemasukanFormPageProps) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [state, setState] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    no_nota: "",
    jumlah: "",
    pengeluaran: "",
    keterangan: "",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "edit" && id) {
      void apiFetch<Pemasukan>(`/api/pemasukan/${id}`).then(data =>
        setState({
          tanggal: data.tanggal,
          no_nota: data.no_nota,
          jumlah: String(data.jumlah),
          pengeluaran: String(data.pengeluaran),
          keterangan: data.keterangan,
        }),
      );
    }
  }, [id, mode]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const payload: PemasukanPayload = state;
      if (mode === "create") {
        await apiPostJson("/api/pemasukan", payload);
      } else {
        await apiPostJson(`/api/pemasukan/${id}`, payload, "PUT");
      }
      navigate("/admin/pemasukan");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan pemasukan");
    }
  }

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title">
          <h2>Pemasukan</h2>
        </div>
      </div>
      <FlashAlert message={error} tone="danger" />
      <form className="page-card" onSubmit={onSubmit}>
        <FormField label="Tanggal"><input className="form-control" type="date" value={state.tanggal} onChange={event => setState(current => ({ ...current, tanggal: event.target.value }))} /></FormField>
        <FormField label="No. Nota"><input className="form-control" value={state.no_nota} onChange={event => setState(current => ({ ...current, no_nota: event.target.value }))} /></FormField>
        <FormField label="Jumlah"><input className="form-control" value={state.jumlah} onChange={event => setState(current => ({ ...current, jumlah: event.target.value }))} /></FormField>
        <FormField label="Pengeluaran"><input className="form-control" value={state.pengeluaran} onChange={event => setState(current => ({ ...current, pengeluaran: event.target.value }))} /></FormField>
        <FormField label="Keterangan"><textarea className="form-control" value={state.keterangan} onChange={event => setState(current => ({ ...current, keterangan: event.target.value }))} /></FormField>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">Simpan</button>
          <Link className="btn btn-success" to="/admin/pemasukan">Kembali</Link>
        </div>
      </form>
    </section>
  );
}
