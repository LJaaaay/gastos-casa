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
