import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiFetch, apiPostJson } from "../../lib/api";
import type { OpenHourState } from "../../types/models";
import { FlashAlert } from "../../components/ui/FlashAlert";

const DAYS = [
  { value: "1", label: "Senin" },
  { value: "2", label: "Selasa" },
  { value: "3", label: "Rabu" },
  { value: "4", label: "Kamis" },
  { value: "5", label: "Jumat" },
  { value: "6", label: "Sabtu" },
  { value: "0", label: "Minggu" },
];

export function OpenHourPage() {
  const [state, setState] = useState<OpenHourState>({
    use_open_hour: false,
    hari_buka: {},
    jam_buka: {},
  });
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<OpenHourState>("/api/settings/open-hour").then(setState);
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await apiPostJson("/api/settings/open-hour", state, "PUT");
    setMessage("Data berhasil diperbarui");
  }

  return (
    <section className="page-section">
      <div className="toolbar-card"><div className="toolbar-title"><h2>Jam Buka</h2></div></div>
      <FlashAlert message={message} tone="success" />
      <form className="page-card" onSubmit={onSubmit}>
        <label className="form-row">
          <span className="form-label">Gunakan Jam Buka</span>
          <span className="form-input">
            <select className="form-control" value={state.use_open_hour ? "1" : "0"} onChange={event => setState(current => ({ ...current, use_open_hour: event.target.value === "1" }))}>
              <option value="1">Ya</option>
              <option value="0">Tidak</option>
            </select>
          </span>
        </label>
        {DAYS.map(day => {
          const range = (state.jam_buka[`day_${day.value}`] ?? "08:00-17:00").split("-");
          return (
            <div className="form-row" key={day.value}>
              <span className="form-label">{day.label}</span>
              <span className="form-input">
                <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(state.hari_buka[`day_${day.value}`])}
                    onChange={event =>
                      setState(current => ({
                        ...current,
                        hari_buka: { ...current.hari_buka, [`day_${day.value}`]: event.target.checked },
                      }))
                    }
                  />
                  Buka
                </label>
                <div className="button-group" style={{ marginTop: 10 }}>
                  <input
                    className="form-control"
                    type="time"
                    value={range[0] ?? "08:00"}
                    onChange={event =>
                      setState(current => ({
                        ...current,
                        jam_buka: { ...current.jam_buka, [`day_${day.value}`]: `${event.target.value}-${range[1] ?? "17:00"}` },
                      }))
                    }
                  />
                  <input
                    className="form-control"
                    type="time"
                    value={range[1] ?? "17:00"}
                    onChange={event =>
                      setState(current => ({
                        ...current,
                        jam_buka: { ...current.jam_buka, [`day_${day.value}`]: `${range[0] ?? "08:00"}-${event.target.value}` },
                      }))
                    }
                  />
                </div>
              </span>
            </div>
          );
        })}
        <div className="form-actions"><button className="btn btn-primary" type="submit">Simpan</button></div>
      </form>
    </section>
  );
}
