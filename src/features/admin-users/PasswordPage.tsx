import { useState } from "react";
import type { FormEvent } from "react";
import { apiPostJson } from "../../lib/api";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { FormField } from "../../components/forms/FormField";

export function PasswordPage() {
  const [state, setState] = useState({ p1: "", p2: "", p3: "" });
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiPostJson("/api/password", state, "PUT");
      setMessage("Password berhasil diperbaharui");
      setState({ p1: "", p2: "", p3: "" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal mengubah password");
    }
  }

  return (
    <section className="page-section">
      <div className="toolbar-card"><div className="toolbar-title"><h2>Ubah Password</h2></div></div>
      <FlashAlert message={message} tone="success" />
      <FlashAlert message={error} tone="danger" />
      <form className="page-card" onSubmit={onSubmit}>
        <FormField label="Password Lama"><input className="form-control" type="password" value={state.p1} onChange={event => setState(current => ({ ...current, p1: event.target.value }))} /></FormField>
        <FormField label="Password Baru"><input className="form-control" type="password" value={state.p2} onChange={event => setState(current => ({ ...current, p2: event.target.value }))} /></FormField>
        <FormField label="Ulangi Password Baru"><input className="form-control" type="password" value={state.p3} onChange={event => setState(current => ({ ...current, p3: event.target.value }))} /></FormField>
        <div className="form-actions"><button className="btn btn-primary" type="submit">Simpan</button></div>
      </form>
    </section>
  );
}
