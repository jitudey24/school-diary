"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { MeDTO } from "@/lib/types";

/**
 * Session profile context (docs/07 §5) — the SERVER layouts fetch `/me`
 * authoritatively and feed this provider; client components read it for
 * presentation only (BR-01: never decide access here).
 */
const AuthContext = createContext<{ me: MeDTO | null }>({ me: null });

export function AuthProvider({ me, children }: { me: MeDTO; children: ReactNode }) {
  return <AuthContext.Provider value={{ me }}>{children}</AuthContext.Provider>;
}

export function useMe(): MeDTO | null {
  return useContext(AuthContext).me;
}
