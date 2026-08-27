"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/AuthGuard";
import { useSession } from "@/components/SessionProvider";
import { OnboardingForm } from "./OnboardingForm";

export default function OnboardingPage() {
  return (
    <AuthGuard requireHousehold={false}>
      <OnboardingInner />
    </AuthGuard>
  );
}

function OnboardingInner() {
  const router = useRouter();
  const { email, household } = useSession();

  useEffect(() => {
    if (household) router.replace("/");
  }, [household, router]);

  return (
    <main className="pt-safe mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 py-10">
      <h1 className="text-2xl font-semibold">Casi listo</h1>
      <p className="mb-8 mt-2 text-muted">
        Crea la casa o entra con el codigo que te paso tu roomie.
      </p>
      <OnboardingForm defaultName={email?.split("@")[0] ?? ""} />
    </main>
  );
}
