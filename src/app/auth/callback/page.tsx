"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { useSession } from "@/components/SessionProvider";

type Status = "working" | "error";
type Supabase = ReturnType<typeof createClient>;

/** Quanto esperar pela sessao chegar sozinha depois de um exchange que falhou. */
const SESSION_GRACE_MS = 2500;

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
 * Um code de magic link so pode ser trocado uma vez: a segunda tentativa
 * encontra o code_verifier ja consumido e falha. Guardar a promise em
 * modulo (nao em ref) faz o efeito duplicado do StrictMode, e um
 * remount da rota, reaproveitarem a mesma troca em vez de dispararem
 * outra. A chave e o proprio code, entao um link novo na mesma sessao
 * de SPA ainda e trocado normalmente.
 */
let pendingExchange: { code: string; promise: Promise<string | null> } | null = null;

function exchangeOnce(supabase: Supabase, code: string): Promise<string | null> {
  if (pendingExchange?.code === code) return pendingExchange.promise;

  const promise = supabase.auth
    .exchangeCodeForSession(code)
    .then(({ error }) => {
      if (error) console.error("[auth/callback] exchangeCodeForSession", error);
      return error ? error.message : null;
    })
    .catch((err: unknown) => {
      console.error("[auth/callback] exchangeCodeForSession lanzo", err);
      return err instanceof Error ? err.message : String(err);
    });

  pendingExchange = { code, promise };
  return promise;
}

/**
 * Ha sessao? Olha o storage primeiro e, se pedirem, espera um pouco
 * pelo onAuthStateChange antes de desistir: o exchange pode ter dado
 * erro do lado perdedor de uma corrida enquanto a sessao chegava pelo
 * vencedor.
 */
async function hasSession(supabase: Supabase, waitMs: number): Promise<boolean> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session) return true;
  if (waitMs <= 0) return false;

  return new Promise<boolean>((resolve) => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      if (next) done(true);
    });

    const timer = setTimeout(() => done(false), waitMs);

    function done(found: boolean) {
      clearTimeout(timer);
      subscription.unsubscribe();
      resolve(found);
    }
  });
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
    const supabase = createClient();

    async function enter() {
      await refresh();
      if (alive) router.replace("/");
    }

    /**
     * Nunca mostra erro sem antes confirmar que realmente nao ha
     * sessao. O sintoma que originou isto era exatamente este: tela de
     * erro com a sessao ja criada, e o botao de "pedir otro enlace"
     * entrando direto no app.
     */
    async function settle(raw: string, waitMs: number) {
      if (await hasSession(supabase, waitMs)) {
        console.warn("[auth/callback] hubo sesion pese al error:", raw);
        if (alive) await enter();
        return;
      }
      if (!alive) return;
      setMessage(friendlyMessage(raw));
      setStatus("error");
    }

    async function run() {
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

      if (errorDescription) {
        console.error("[auth/callback] el enlace llego con error", errorDescription);
        return settle(errorDescription, 0);
      }

      if (code) {
        const failure = await exchangeOnce(supabase, code);
        if (failure) return settle(failure, SESSION_GRACE_MS);
      } else if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) {
          console.error("[auth/callback] setSession", error);
          return settle(error.message, SESSION_GRACE_MS);
        }
      } else if (!(await hasSession(supabase, 0))) {
        return settle("no code and no session in url", 0);
      }

      if (alive) await enter();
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
