import { BottomNav } from "@/components/BottomNav";

export function AppShell({
  title,
  action,
  children,
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col">
      {title ? (
        <header className="pt-safe-header sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/95 px-4 pb-3 backdrop-blur">
          <h1 className="text-lg font-semibold">{title}</h1>
          {action}
        </header>
      ) : null}
      <main className="flex-1 px-4 py-4">{children}</main>
      <BottomNav />
    </div>
  );
}
