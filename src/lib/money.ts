/**
 * Dinheiro sempre em centavos inteiros. Nada de float em nenhum
 * lugar do caminho: o banco guarda numeric(12,2) e aqui trafega
 * number inteiro, convertido para string com 2 casas so na borda.
 */

export const MXN = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 2,
});

/** 34012 -> "$340.12" */
export function formatCents(cents: number): string {
  return MXN.format(cents / 100);
}

/** "340.12" (numeric do Postgres) -> 34012 */
export function toCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const [int, frac = ""] = String(value).trim().split(".");
  const sign = int.startsWith("-") ? -1 : 1;
  const intPart = Math.abs(parseInt(int, 10) || 0);
  const fracPart = parseInt((frac + "00").slice(0, 2), 10) || 0;
  return sign * (intPart * 100 + fracPart);
}

/** 34012 -> "340.12" (formato aceito pelo numeric) */
export function centsToNumeric(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** "$1,234.5" digitado -> 123450 centavos */
export function parseInputToCents(raw: string): number {
  const cleaned = raw.replace(/[^\d.,-]/g, "").replace(/,/g, "");
  if (!cleaned || cleaned === "-" || cleaned === ".") return 0;
  return toCents(cleaned);
}

/**
 * Mesma regra do create_expense no banco: divide igual e o centavo
 * residual vai sempre para o primeiro membro da lista ordenada por
 * user_id. Sempre soma exatamente o total.
 */
export function splitEvenCents(
  totalCents: number,
  userIds: string[],
): Record<string, number> {
  const sorted = [...userIds].sort();
  const n = sorted.length;
  if (n === 0) return {};
  const share = Math.round(totalCents / n);
  const rest = totalCents - share * n;
  const out: Record<string, number> = {};
  sorted.forEach((id, i) => {
    out[id] = share + (i === 0 ? rest : 0);
  });
  return out;
}

export function sumCents(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

/** Percentual inteiro seguro para exibir "70/30" sem float feio. */
export function percentOf(part: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((part * 100) / total);
}
