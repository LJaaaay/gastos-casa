/**
 * GitHub Pages devolve o 404.html quando a URL nao e um arquivo real.
 * Copiando o index.html para 404.html, um reload em /historial ou uma
 * rota com query param cai no app em vez da pagina de erro do Pages, e
 * o router do Next resolve o resto no cliente.
 *
 * O .nojekyll evita que o Pages ignore arquivos com underscore (_next).
 */
import { copyFileSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");
const index = join(out, "index.html");

if (!existsSync(index)) {
  console.error("out/index.html nao existe: rode o build antes.");
  process.exit(1);
}

copyFileSync(index, join(out, "404.html"));
writeFileSync(join(out, ".nojekyll"), "");
console.log("out/404.html e out/.nojekyll prontos");
