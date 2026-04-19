import { useEffect, useMemo, useState } from "react";
import { BrowserRouter } from "react-router-dom";
import { SessionContext } from "../hooks/useCurrentSession";
import { apiFetch } from "../lib/api";
import type { SessionPayload } from "../types/models";
import { AppRouter } from "./router";

export function App() {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<SessionPayload | null>(null);

  async function refresh() {
    try {
      const nextSession = await apiFetch<SessionPayload>("/api/auth/me");
      setSession(nextSession);
    } catch {
      setSession(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const value = useMemo(
    () => ({
      loading,
      session,
      refresh,
      setSession,
    }),
    [loading, session],
  );

  return (
    <SessionContext.Provider value={value}>
      <BrowserRouter>
        <AppRouter />
      </BrowserRouter>
    </SessionContext.Provider>
  );
}
