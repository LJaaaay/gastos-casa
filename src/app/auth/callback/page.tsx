"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useSession } from "@/components/SessionProvider";

/**
 * Callback do magic link sem servidor: o proprio browser troca o code
 * (PKCE) ou o token do fragmento (#access_token) por uma sessao.
 */
export default function AuthCallbackPage() {
  const router = useRouter();
  const { refresh } = useSession();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;

    async function run() {
      const supabase = createClient();
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.replace(/^#/, ""));

      const errorDescription =
        url.searchParams.get("error_description") ??
        hash.get("error_description");
      if (errorDescription) {
        if (alive) setError(errorDescription);
        return;
      }

      const code = url.searchParams.get("code");
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          if (alive) setError(error.message);
          return;
        }
      } else if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) {
          if (alive) setError(error.message);
          return;
        }
      } else {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) {
          if (alive) setError("El enlace ya no es valido. Pide uno nuevo.");
          return;
        }
      }

      // Limpa o token da barra de direcciones antes de seguir.
      window.history.replaceState({}, "", window.location.pathname);
      await refresh();
      if (alive) router.replace("/");
    }

    void run();
    return () => {
      alive = false;
    };
  }, [router, refresh]);

  return (
    <main className="pt-safe flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      {error ? (
        <>
          <p className="text-negative">{error}</p>
          <Link href="/login" className="text-sm text-primary underline">
            Volver al login
          </Link>
        </>
      ) : (
        <>
          <Loader2 className="h-6 w-6 animate-spin text-muted" />
          <p className="text-sm text-muted">Entrando...</p>
        </>
      )}
    </main>
  );
}
