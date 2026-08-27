"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { useSession } from "@/components/SessionProvider";
import { createClient } from "@/lib/supabase/client";
import { absoluteUrl } from "@/lib/paths";

export default function LoginPage() {
  const router = useRouter();
  const { loading: sessionLoading, userId } = useSession();

  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!sessionLoading && userId) router.replace("/");
  }, [sessionLoading, userId, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        // Explicito e montado em runtime: o mesmo build funciona em
        // localhost e em producao, sem depender da Site URL do dashboard.
        // (A URL ainda precisa estar na allowlist de Redirect URLs.)
        emailRedirectTo: absoluteUrl("/auth/callback"),
      },
    });

    setLoading(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <main className="pt-safe mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <h1 className="text-3xl font-semibold">Gastos de la Casa</h1>
      <p className="mt-2 text-muted">Sin discusiones a fin de mes.</p>

      {sent ? (
        <div className="mt-8 rounded-2xl border border-border bg-surface p-5">
          <Mail className="h-6 w-6 text-primary" />
          <p className="mt-3 font-medium">Revisa tu correo</p>
          <p className="mt-1 text-sm text-muted">
            Te mandamos un enlace magico a {email}. Abrelo en este mismo
            telefono.
          </p>
          <button
            className="mt-4 text-sm text-primary underline"
            onClick={() => setSent(false)}
          >
            Usar otro correo
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-8 space-y-4">
          <div>
            <Label htmlFor="email">Correo</Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
            />
          </div>
          <FieldError>{error}</FieldError>
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              "Enviar enlace"
            )}
          </Button>
          <p className="text-center text-xs text-muted">
            Sin contrasena. El enlace te deja adentro.
          </p>
        </form>
      )}
    </main>
  );
}
