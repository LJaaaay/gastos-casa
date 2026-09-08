import { createBrowserClient } from "@supabase/ssr";

/**
 * Fabrica nao-generica para o ReturnType abaixo sair ja instanciado.
 * Um `ReturnType<typeof createBrowserClient>` direto deixaria os
 * genericos por resolver e o cliente cairia para any nos ~28 pontos
 * que o consomem.
 */
function make() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { detectSessionInUrl: false } },
  );
}

let client: ReturnType<typeof make> | undefined;

/**
 * Cliente unico do browser.
 *
 * Duas razoes para memoizar em vez de instanciar por chamada:
 *
 * 1. Cada instancia sobe seu proprio GoTrueClient sobre o mesmo
 *    storage, e elas brigam para renovar o token.
 * 2. detectSessionInUrl faz cada instancia nova varrer a URL atras de
 *    um ?code= e troca-lo sozinha. Em /auth/callback isso corria com a
 *    troca explicita da pagina: quem perdia a corrida ja encontrava o
 *    code_verifier consumido e falhava, mesmo com a sessao criada com
 *    sucesso pelo vencedor. Desligado, a troca acontece so onde ela
 *    esta escrita.
 */
export function createClient() {
  if (!client) client = make();
  return client;
}
