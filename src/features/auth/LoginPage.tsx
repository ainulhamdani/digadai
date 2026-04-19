import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { apiPostJson, HttpError } from "../../lib/api";
import { useCurrentSession } from "../../hooks/useCurrentSession";
import { FlashAlert } from "../../components/ui/FlashAlert";
import type { SessionPayload } from "../../types/models";

export function LoginPage() {
  const navigate = useNavigate();
  const { setSession } = useCurrentSession();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const form = new FormData(event.currentTarget);
    try {
      const session = await apiPostJson<SessionPayload>("/api/auth/login", {
        username: form.get("u"),
        password: form.get("p"),
      });
      setSession(session);
      navigate("/admin");
    } catch (caught) {
      const message = caught instanceof HttpError ? caught.message : "Login gagal";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-stack">
      <section className="card profile-card">
        <div className="profile-logo">DGD</div>
        <div>
          <h3>DIGADAI</h3>
          <p>Aplikasi administrasi gadai.</p>
        </div>
      </section>

      <section className="card login-card">
        <form onSubmit={onSubmit}>
          <legend>Login Admin</legend>
          <FlashAlert message={error} tone="danger" />
          <div className="form-row">
            <label className="form-label" htmlFor="u">
              Username
            </label>
            <div className="form-input">
              <input id="u" name="u" type="text" required autoFocus className="form-control" />
            </div>
          </div>
          <div className="form-row">
            <label className="form-label" htmlFor="p">
              Password
            </label>
            <div className="form-input">
              <input id="p" name="p" type="password" required className="form-control" />
            </div>
          </div>
          <div className="form-actions">
            <button className="btn btn-success" type="submit" disabled={submitting}>
              {submitting ? "Processing..." : "Login"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
