"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchHouseholdContext, type HouseholdContext } from "@/lib/queries";

type SessionState = {
  loading: boolean;
  userId: string | null;
  email: string | null;
  household: HouseholdContext | null;
  refresh: () => Promise<void>;
};

const Ctx = createContext<SessionState | null>(null);

/**
 * Sessao + casa carregadas no cliente. Sem middleware: o build e
 * estatico, entao quem decide o que aparece e o browser. A seguranca
 * de verdade continua no RLS do Supabase.
 */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [household, setHousehold] = useState<HouseholdContext | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      setUserId(null);
      setEmail(null);
      setHousehold(null);
      setLoading(false);
      return;
    }

    setUserId(session.user.id);
    setEmail(session.user.email ?? null);
    setHousehold(await fetchHouseholdContext());
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") void load();
    });

    return () => subscription.unsubscribe();
  }, [load]);

  const value = useMemo<SessionState>(
    () => ({ loading, userId, email, household, refresh: load }),
    [loading, userId, email, household, load],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionState {
  const value = useContext(Ctx);
  if (!value) throw new Error("useSession fuera del SessionProvider");
  return value;
}

/** Dentro de <AuthGuard> a casa sempre existe. */
export function useHousehold(): HouseholdContext {
  const { household } = useSession();
  if (!household) throw new Error("useHousehold fuera del AuthGuard");
  return household;
}
