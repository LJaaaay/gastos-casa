"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { useSession } from "@/components/SessionProvider";

type Status = "working" | "error";

/**
 * As mensagens do Supabase sao tecnicas e em ingles. Traduzimos para
 * algo acionavel; o texto cru vai so para o console, para debug.
 */
function friendlyMessage(raw: string): string {
  const text = raw.toLowerCase();

  if (text.includes("expired")) {
    return "Este enlace ya vencio. Por seguridad duran poco tiempo.";
  }
  if (text.includes("already") || text.includes("used")) {
    return "Este enlace ya se uso. Cada enlace sirve una sola vez.";
  }
  if (text.includes("invalid") || text.includes("bad_code")) {
    return "Este enlace no es valido. Puede que se haya cortado al copiarlo.";
  }
  if (text.includes("redirect") || text.includes("not allowed")) {
    return "Este enlace no apunta a esta direccion del app.";
  }
  return "No pudimos completar el acceso con este enlace.";
}

/**
 * Callback do magic link sem servidor: o proprio browser troca o code
 * (PKCE) ou o token do fragmento (#access_token) por uma sessao.
 */
export default function AuthCallbackPage() {
  const router = useRouter();
  const { refresh } = useSession();
  const [status, setStatus] = useState<Status>("working");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let alive = true;

    function failWith(raw: string) {
      console.error("[auth/callback]", raw);
      if (!alive) return;
      setMessage(friendlyMessage(raw));
      setStatus("error");
    }

    async function run() {
      const supabase = createClient();
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.replace(/^#/, ""));

      const errorDescription =
        url.searchParams.get("error_description") ??
        hash.get("error_description");
      const code = url.searchParams.get("code");
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");

      // Tira o code/token da barra de direcciones antes de qualquer
      // await: nao sobra token no historico nem em screenshot, e um
      // reload nao tenta trocar um code ja gasto.
      window.history.replaceState({}, "", window.location.pathname);

      if (errorDescription) return failWith(errorDescription);

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) return failWith(error.message);
      } else if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) return failWith(error.message);
      } else {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) return failWith("no code and no session in url");
      }

      await refresh();
      if (alive) router.replace("/");
    }

    void run();
    return () => {
      alive = false;
    };
  }, [router, refresh]);

  return (
    <main className="pt-safe mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      {status === "working" ? (
        <>
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
          <div>
            <p className="font-medium">Entrando...</p>
            <p className="mt-1 text-sm text-muted">
              Validando tu enlace, no cierres esta pantalla.
            </p>
          </div>
        </>
      ) : (
        <>
          <MailWarning className="h-7 w-7 text-warning" />
          <div>
            <p className="font-medium">No pudimos entrar</p>
            <p className="mt-1 text-sm text-muted">{message}</p>
          </div>
          <Button
            type="button"
            className="w-full"
            onClick={() => router.replace("/login")}
          >
            Pedir un enlace nuevo
          </Button>
        </>
      )}
    </main>
  );
}
