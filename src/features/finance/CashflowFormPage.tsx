import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch, apiPostJson } from "../../lib/api";
import type { Cashflow, CashflowPayload } from "../../types/models";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { FormField } from "../../components/forms/FormField";

interface CashflowFormPageProps {
  mode: "create" | "edit";
}

export function CashflowFormPage({ mode }: CashflowFormPageProps) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [state, setState] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    tipe: "",
    kategori: "",
    no_nota: "",
    jumlah: "",
    keterangan: "",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "edit" && id) {
      void apiFetch<Cashflow>(`/api/cashflow/${id}`).then(data =>
        setState({
          tanggal: data.tanggal,
          tipe: data.tipe,
          kategori: data.kategori,
          no_nota: data.no_nota,
          jumlah: String(data.jumlah),
          keterangan: data.keterangan,
        }),
      );
    }
  }, [id, mode]);

  const kategoriOptions = useMemo(() => {
    if (state.tipe === "Pemasukan") return ["Pendapatan Jasa", "Pendapatan Bunga"];
    if (state.tipe === "Pengeluaran") {
      return ["Beban ATK", "Beban Telepon/Internet", "Beban Listrik", "Beban Air", "Biaya Operasional", "Peralatan Kantor", "Sumbangan"];
    }
    return [];
  }, [state.tipe]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const payload: CashflowPayload = state;
      if (mode === "create") await apiPostJson("/api/cashflow", payload);
      else await apiPostJson(`/api/cashflow/${id}`, payload, "PUT");
      navigate("/admin/cashflow");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan cashflow");
    }
  }

  return (
    <section className="page-section">
      <div className="toolbar-card"><div className="toolbar-title"><h2>Cash Flow</h2></div></div>
      <FlashAlert message={error} tone="danger" />
      <form className="page-card" onSubmit={onSubmit}>
        <FormField label="Tanggal"><input className="form-control" type="date" value={state.tanggal} onChange={event => setState(current => ({ ...current, tanggal: event.target.value }))} /></FormField>
        <FormField label="Tipe">
          <select className="form-control" value={state.tipe} onChange={event => setState(current => ({ ...current, tipe: event.target.value, kategori: "" }))}>
            <option value="">Pilih Tipe</option>
            <option value="Pemasukan">Pemasukan</option>
            <option value="Pengeluaran">Pengeluaran</option>
          </select>
        </FormField>
        <FormField label="Kategori">
          <select className="form-control" value={state.kategori} onChange={event => setState(current => ({ ...current, kategori: event.target.value }))}>
            <option value="">Pilih Kategori</option>
            {kategoriOptions.map(option => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </FormField>
        {state.tipe === "Pemasukan" ? (
          <FormField label="No. Nota"><input className="form-control" value={state.no_nota} onChange={event => setState(current => ({ ...current, no_nota: event.target.value }))} /></FormField>
        ) : null}
        <FormField label="Jumlah"><input className="form-control" value={state.jumlah} onChange={event => setState(current => ({ ...current, jumlah: event.target.value }))} /></FormField>
        <FormField label="Keterangan"><textarea className="form-control" value={state.keterangan} onChange={event => setState(current => ({ ...current, keterangan: event.target.value }))} /></FormField>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">Simpan</button>
          <Link className="btn btn-success" to="/admin/cashflow">Kembali</Link>
        </div>
      </form>
    </section>
  );
}
