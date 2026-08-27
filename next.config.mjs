/**
 * Static export para GitHub Pages.
 *
 * BASE_PATH fica vazio quando o repo e <usuario>.github.io (app na raiz
 * do dominio). Para um repo de projeto, basta exportar
 * NEXT_PUBLIC_BASE_PATH=/nome-do-repo no build.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  images: { unoptimized: true },
  ...(basePath
    ? { basePath, assetPrefix: `${basePath}/` }
    : {}),
};

export default nextConfig;
