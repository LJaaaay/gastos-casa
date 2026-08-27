"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useSession } from "@/components/SessionProvider";

export function FullScreenLoader({ label }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-muted">
      <Loader2 className="h-6 w-6 animate-spin" />
      {label ? <p className="text-sm">{label}</p> : null}
    </div>
  );
}

/**
 * Guard de UX, nao de seguranca: sem sessao manda pro /login, sem casa
 * manda pro /onboarding. Quem realmente barra dados e o RLS.
 */
export function AuthGuard({
  children,
  requireHousehold = true,
}: {
  children: React.ReactNode;
  requireHousehold?: boolean;
}) {
  const { loading, userId, household } = useSession();
  const router = useRouter();

  const needsLogin = !loading && !userId;
  const needsHousehold = !loading && !!userId && requireHousehold && !household;

  useEffect(() => {
    if (needsLogin) router.replace("/login");
    else if (needsHousehold) router.replace("/onboarding");
  }, [needsLogin, needsHousehold, router]);

  if (loading) return <FullScreenLoader />;
  if (needsLogin) return <FullScreenLoader label="Redirigiendo al login" />;
  if (needsHousehold) return <FullScreenLoader label="Preparando tu casa" />;

  return <>{children}</>;
}
