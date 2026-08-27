/**
 * Prefixo do deploy. Vazio em <usuario>.github.io; '/nome-do-repo'
 * quando o app vive numa subpasta do Pages.
 *
 * next/link e next/image ja aplicam o basePath sozinhos. Este helper e
 * para o que o Next nao toca: manifest, icones, og:image, fetch de
 * arquivos estaticos.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function withBase(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${BASE_PATH}${clean}`;
}

/**
 * Raiz absoluta do app, resolvida em runtime.
 *
 * O origin vem do browser, nao de env var: assim o mesmo build serve
 * localhost:3000 e ljaaaay.github.io/gastos-casa sem depender do que
 * esta configurado no dashboard do Supabase.
 *
 * No prerender do export estatico nao existe window; ai sobra so o
 * basePath, que ja serve para montar caminho relativo.
 */
export function getBaseUrl(): string {
  if (typeof window === "undefined") return BASE_PATH;
  return `${window.location.origin}${BASE_PATH}`;
}

/** URL absoluta de uma rota do app: absoluteUrl('/auth/callback'). */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${getBaseUrl()}${clean}`;
}
