import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiFetch, apiPostJson } from "../../lib/api";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { FormField } from "../../components/forms/FormField";
import { useCurrentSession } from "../../hooks/useCurrentSession";

export function PengaturanPage() {
  const { session } = useCurrentSession();
  const [state, setState] = useState({
    peminjaman_angka: "7",
    peminjaman_waktu: "DAY",
    perpanjang_angka: "7",
    perpanjang_waktu: "DAY",
    jatuh_tempo_angka: "1",
    jatuh_tempo_waktu: "DAY",
  });
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    const splitValue = (value: string | undefined, fallback: string) => (value ?? fallback).split(" ");
    const [peminjamanAngka, peminjamanWaktu] = splitValue(session.pengaturan.peminjaman, "7 DAY");
    const [perpanjangAngka, perpanjangWaktu] = splitValue(session.pengaturan.perpanjangan, "7 DAY");
    const [jatuhTempoAngka, jatuhTempoWaktu] = splitValue(session.pengaturan.jatuh_tempo, "1 DAY");
    setState({
      peminjaman_angka: peminjamanAngka ?? "7",
      peminjaman_waktu: peminjamanWaktu ?? "DAY",
      perpanjang_angka: perpanjangAngka ?? "7",
      perpanjang_waktu: perpanjangWaktu ?? "DAY",
      jatuh_tempo_angka: jatuhTempoAngka ?? "1",
      jatuh_tempo_waktu: jatuhTempoWaktu ?? "DAY",
    });
  }, [session]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await apiPostJson("/api/settings/pengaturan", state, "PUT");
    setMessage("Data berhasil diperbarui");
  }

  const readOnly = session?.user.level !== "Super Admin";

  return (
    <section className="page-section">
      <div className="toolbar-card"><div className="toolbar-title"><h2>Edit Pengaturan</h2></div></div>
      <FlashAlert message={message} tone="success" />
      <form className="page-card" onSubmit={onSubmit}>
        <FormField label="Peminjaman"><input className="form-control" value={state.peminjaman_angka} disabled={readOnly} onChange={event => setState(current => ({ ...current, peminjaman_angka: event.target.value }))} /></FormField>
        <FormField label="">
          <select className="form-control" value={state.peminjaman_waktu} disabled={readOnly} onChange={event => setState(current => ({ ...current, peminjaman_waktu: event.target.value }))}>
            <option value="DAY">Hari</option><option value="WEEK">Minggu</option><option value="MONTH">Bulan</option><option value="YEAR">Tahun</option>
          </select>
        </FormField>
        <FormField label="Perpanjangan"><input className="form-control" value={state.perpanjang_angka} disabled={readOnly} onChange={event => setState(current => ({ ...current, perpanjang_angka: event.target.value }))} /></FormField>
        <FormField label="">
          <select className="form-control" value={state.perpanjang_waktu} disabled={readOnly} onChange={event => setState(current => ({ ...current, perpanjang_waktu: event.target.value }))}>
            <option value="DAY">Hari</option><option value="WEEK">Minggu</option><option value="MONTH">Bulan</option><option value="YEAR">Tahun</option>
          </select>
        </FormField>
        <FormField label="Jatuh Tempo"><input className="form-control" value={state.jatuh_tempo_angka} disabled={readOnly} onChange={event => setState(current => ({ ...current, jatuh_tempo_angka: event.target.value }))} /></FormField>
        <FormField label="">
          <select className="form-control" value={state.jatuh_tempo_waktu} disabled={readOnly} onChange={event => setState(current => ({ ...current, jatuh_tempo_waktu: event.target.value }))}>
            <option value="DAY">Hari</option><option value="WEEK">Minggu</option><option value="MONTH">Bulan</option><option value="YEAR">Tahun</option>
          </select>
        </FormField>
        {!readOnly ? <div className="form-actions"><button className="btn btn-primary" type="submit">Simpan</button></div> : <FlashAlert message="Anda tidak memiliki akses" tone="danger" />}
      </form>
    </section>
  );
}
