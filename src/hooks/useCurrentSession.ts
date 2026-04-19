import { createContext, useContext } from "react";
import type { SessionPayload } from "../types/models";

export interface SessionContextValue {
  loading: boolean;
  session: SessionPayload | null;
  refresh: () => Promise<void>;
  setSession: (session: SessionPayload | null) => void;
}

export const SessionContext = createContext<SessionContextValue | null>(null);

export function useCurrentSession() {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error("SessionContext missing");
  }
  return value;
}
