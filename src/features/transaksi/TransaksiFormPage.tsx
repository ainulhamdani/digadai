import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { apiFetch, apiPostForm } from "../../lib/api";
import type { Transaksi, TransaksiPayload } from "../../types/models";
import { FlashAlert } from "../../components/ui/FlashAlert";
import { FormField } from "../../components/forms/FormField";

interface TransaksiFormPageProps {
  mode: "create" | "edit";
}

interface FormState {
  no_nota: string;
  pemilik: string;
  no_ktp: string;
  alamat: string;
  no_tlp: string;
  kode: string;
  nama_barang: string;
  tipe_barang: string;
  warna: string;
  tgl_tempo: string;
  jml_pinjaman: string;
}

function createInitialState(): FormState {
  const now = new Date();
  const due = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  return {
    no_nota: "",
    pemilik: "",
    no_ktp: "",
    alamat: "",
    no_tlp: "",
    kode: crypto.randomUUID().slice(0, 8),
    nama_barang: "",
    tipe_barang: "",
    warna: "",
    tgl_tempo: due.toISOString().slice(0, 10),
    jml_pinjaman: "",
  };
}

export function TransaksiFormPage({ mode }: TransaksiFormPageProps) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const [state, setState] = useState<FormState>(createInitialState);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (mode === "edit" && id) {
      void apiFetch<Transaksi>(`/api/transaksi/${id}`).then(data =>
        setState({
          no_nota: String(data.no_nota),
          pemilik: data.nama_pemilik,
          no_ktp: data.no_ktp,
          alamat: data.alamat,
          no_tlp: data.kontak,
          kode: data.kode,
          nama_barang: data.nama_barang,
          tipe_barang: data.tipe,
          warna: data.warna,
          tgl_tempo: data.jatuh_tempo.slice(0, 10),
          jml_pinjaman: String(data.jml_pinjaman),
        }),
      );
    }

    if (mode === "create") {
      void apiFetch<{ nextNota: number; defaultDueDate: string }>("/api/transaksi/meta").then(meta =>
        setState(current => ({
          ...current,
          no_nota: String(meta.nextNota),
          tgl_tempo: meta.defaultDueDate,
        })),
      );
    }
  }, [id, mode]);

  const title = useMemo(() => (mode === "create" ? "Transaksi" : "Transaksi"), [mode]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      Object.entries(state).forEach(([key, value]) => formData.set(key, value));
      const fileInput = event.currentTarget.querySelector<HTMLInputElement>('input[name="scan_ktp"]');
      const file = fileInput?.files?.[0];
      if (file) formData.set("scan_ktp", file);
      if (mode === "edit" && searchParams.get("token")) {
        formData.set("token", searchParams.get("token") ?? "");
      }
      await apiPostForm(mode === "create" ? "/api/transaksi" : `/api/transaksi/${id}`, formData, mode === "create" ? "POST" : "PUT");
      navigate("/admin/transaksi");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan transaksi");
    } finally {
      setSubmitting(false);
    }
  }

  function update(name: keyof FormState, value: string) {
    setState(current => ({ ...current, [name]: value }));
  }

  return (
    <section className="page-section">
      <div className="toolbar-card">
        <div className="toolbar-title">
          <h2>{title}</h2>
        </div>
      </div>

      <FlashAlert message={error} tone="danger" />

      <form className="page-card" onSubmit={onSubmit}>
        <div className="form-grid">
          <div>
            <FormField label="No. Nota" htmlFor="no_nota">
              <input id="no_nota" className="form-control" value={state.no_nota} onChange={event => update("no_nota", event.target.value)} />
            </FormField>
            <FormField label="Nama Pemilik" htmlFor="pemilik">
              <input id="pemilik" className="form-control" required value={state.pemilik} onChange={event => update("pemilik", event.target.value)} />
            </FormField>
            <FormField label="Nomor KTP" htmlFor="no_ktp" aside={<input name="scan_ktp" className="form-control" type="file" accept="image/*" />}>
              <input id="no_ktp" className="form-control" required value={state.no_ktp} onChange={event => update("no_ktp", event.target.value)} />
            </FormField>
            <FormField label="Alamat" htmlFor="alamat">
              <textarea id="alamat" className="form-control" required value={state.alamat} onChange={event => update("alamat", event.target.value)} />
            </FormField>
            <FormField label="Telp/HP" htmlFor="no_tlp">
              <input id="no_tlp" className="form-control" required value={state.no_tlp} onChange={event => update("no_tlp", event.target.value)} />
            </FormField>
          </div>

          <div>
            <FormField label="Kode Transaksi" htmlFor="kode">
              <input id="kode" className="form-control" required value={state.kode} onChange={event => update("kode", event.target.value)} />
            </FormField>
            <FormField label="Nama Barang" htmlFor="nama_barang">
              <input id="nama_barang" className="form-control" required value={state.nama_barang} onChange={event => update("nama_barang", event.target.value)} />
            </FormField>
            <FormField label="Tipe/Merk" htmlFor="tipe_barang">
              <input id="tipe_barang" className="form-control" required value={state.tipe_barang} onChange={event => update("tipe_barang", event.target.value)} />
            </FormField>
            <FormField label="Warna" htmlFor="warna">
              <input id="warna" className="form-control" required value={state.warna} onChange={event => update("warna", event.target.value)} />
            </FormField>
            <FormField label="Jatuh Tempo" htmlFor="tgl_tempo">
              <input id="tgl_tempo" className="form-control" type="date" required value={state.tgl_tempo} onChange={event => update("tgl_tempo", event.target.value)} />
            </FormField>
            <FormField label="Jumlah Pinjaman" htmlFor="jml_pinjaman">
              <input id="jml_pinjaman" className="form-control" required value={state.jml_pinjaman} onChange={event => update("jml_pinjaman", event.target.value)} />
            </FormField>
          </div>
        </div>

        <div className="form-actions">
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? "Processing..." : "Simpan"}
          </button>
          <Link className="btn btn-success" to="/admin/transaksi">
            Kembali
          </Link>
        </div>
      </form>
    </section>
  );
}
