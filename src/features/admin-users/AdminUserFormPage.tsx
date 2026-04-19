import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch, apiPostJson } from "../../lib/api";
import type { AdminUser, AdminUserPayload } from "../../types/models";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { FormField } from "../../components/forms/FormField";

interface AdminUserFormPageProps {
  mode: "create" | "edit";
}

export function AdminUserFormPage({ mode }: AdminUserFormPageProps) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [state, setState] = useState<AdminUserPayload>({
    username: "",
    password: "",
    nama: "",
    kontak: "",
    alamat: "",
    level: "Pegawai",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "edit" && id) {
      void apiFetch<AdminUser>(`/api/admin-users/${id}`).then(data =>
        setState({
          username: data.username,
          password: "",
          nama: data.nama,
          kontak: data.kontak,
          alamat: data.alamat,
          level: data.level,
        }),
      );
    }
  }, [id, mode]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      if (mode === "create") await apiPostJson("/api/admin-users", state);
      else await apiPostJson(`/api/admin-users/${id}`, state, "PUT");
      navigate("/admin/manage-admin");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan admin");
    }
  }

  return (
    <section className="page-section">
      <div className="toolbar-card"><div className="toolbar-title"><h2>Manage Admin</h2></div></div>
      <FlashAlert message={error} tone="danger" />
      <form className="page-card" onSubmit={onSubmit}>
        <div className="form-grid">
          <div>
            <FormField label="Username"><input className="form-control" value={state.username} onChange={event => setState(current => ({ ...current, username: event.target.value }))} /></FormField>
            <FormField label="Password"><input className="form-control" type="password" value={state.password ?? ""} onChange={event => setState(current => ({ ...current, password: event.target.value }))} /></FormField>
            <FormField label="Ulangi Password"><input className="form-control" type="password" value={state.password ?? ""} onChange={event => setState(current => ({ ...current, password: event.target.value }))} /></FormField>
          </div>
          <div>
            <FormField label="Nama"><input className="form-control" value={state.nama} onChange={event => setState(current => ({ ...current, nama: event.target.value }))} /></FormField>
            <FormField label="Kontak"><input className="form-control" value={state.kontak} onChange={event => setState(current => ({ ...current, kontak: event.target.value }))} /></FormField>
            <FormField label="Alamat"><textarea className="form-control" value={state.alamat} onChange={event => setState(current => ({ ...current, alamat: event.target.value }))} /></FormField>
            <FormField label="Level">
              <select className="form-control" value={state.level} onChange={event => setState(current => ({ ...current, level: event.target.value as AdminUserPayload["level"] }))}>
                <option value="Super Admin">Super Admin</option>
                <option value="Pegawai">Pegawai</option>
              </select>
            </FormField>
          </div>
        </div>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">Simpan</button>
          <Link className="btn btn-success" to="/admin/manage-admin">Kembali</Link>
        </div>
      </form>
    </section>
  );
}
