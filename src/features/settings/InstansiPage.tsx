import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiFetch, apiPostForm } from "../../lib/api";
import type { Instansi } from "../../types/models";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { FormField } from "../../components/forms/FormField";

export function InstansiPage() {
  const [state, setState] = useState<Instansi | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<Instansi>("/api/settings/instansi").then(setState);
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!state) return;
    const formData = new FormData();
    formData.set("nama", state.nama);
    formData.set("alamat", state.alamat);
    const fileInput = event.currentTarget.querySelector<HTMLInputElement>('input[name="logo"]');
    const file = fileInput?.files?.[0];
    if (file) formData.set("logo", file);
    await apiPostForm("/api/settings/instansi", formData, "PUT");
    setMessage("Data berhasil diperbarui");
  }

  if (!state) return <div className="page-loading">Memuat instansi...</div>;

  return (
    <section className="page-section">
      <div className="toolbar-card"><div className="toolbar-title"><h2>Edit Instansi Pengguna</h2></div></div>
      <FlashAlert message={message} tone="success" />
      <form className="page-card" onSubmit={onSubmit}>
        <div className="form-grid">
          <div>
            <FormField label="Nama"><input className="form-control" value={state.nama} onChange={event => setState(current => (current ? { ...current, nama: event.target.value } : current))} /></FormField>
            <FormField label="Alamat Instansi"><textarea className="form-control" value={state.alamat} onChange={event => setState(current => (current ? { ...current, alamat: event.target.value } : current))} /></FormField>
            <FormField label="File Logo"><input className="form-control" type="file" name="logo" accept="image/*" /></FormField>
            <div className="form-actions"><button className="btn btn-primary" type="submit">Simpan</button></div>
          </div>
          <div>
            <strong>Logo saat ini :</strong>
            <div style={{ marginTop: 12 }}>
              {state.logo ? <img src={`/uploads/${state.logo}`} alt={state.nama} className="instansi-logo" /> : <div>Belum ada Logo</div>}
            </div>
          </div>
        </div>
      </form>
    </section>
  );
}
