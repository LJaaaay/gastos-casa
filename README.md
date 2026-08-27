# Gastos de la Casa

Gastos compartidos de la casa para dos roommates. Next.js 15 exportado
como sitio estatico, hospedado en GitHub Pages, con Supabase (Postgres +
Auth + RLS) como unico backend.

- Moneda: MXN. Interfaz en espanol. Zona horaria: America/Mexico_City.
- Reparto 50/50 por defecto, ajustable caso por caso.
- Instalable como PWA (sin service worker por ahora).

## Como funciona sin servidor

El build es `output: 'export'`: no hay middleware, server actions ni
route handlers. Todo pasa en el browser:

| Antes (Vercel) | Ahora (Pages) |
|---|---|
| `middleware.ts` protegia las rutas | `<AuthGuard>` revisa `getSession()` en el cliente |
| Server actions (`"use server"`) | `src/lib/mutations.ts` llama las RPC via supabase-js |
| Server components con `await` | `src/lib/queries.ts` + `useAsync()` con estado de carga |
| `/auth/callback` route handler | `/auth/callback` pagina client que hace `exchangeCodeForSession` |
| `/historial/[id]` | `/historial/detalle?id=...` y `/historial/editar?id=...` |

El guard es solo UX. Quien realmente impide leer o escribir datos ajenos
es el RLS de Supabase (`supabase/migrations/0002_rls.sql`), que no
cambio en esta migracion.

Rutas dinamicas: el export estatico no puede generar `[id]` sin conocer
los ids en build time, por eso el detalle y la edicion viven en query
params.

## Setup

### 1. Supabase

Corre los archivos de `supabase/migrations/` en orden, en el SQL Editor:

1. `0001_schema.sql` — tablas, triggers de validacion del reparto y log
2. `0002_rls.sql` — RLS y politicas
3. `0003_logic.sql` — vistas `v_open_balances` / `v_recurring_status` y
   las RPC `close_period`, `create_expense`, `update_expense`
4. `0004_onboarding_and_seed.sql` — `create_household`, `join_household`
   y el seed de categorias
5. `0005_storage_receipts.sql` — bucket privado `receipts`

En **Authentication > Providers > Email** deja activado el magic link.

### 2. Local

```bash
cp .env.local.example .env.local   # pega URL y anon key
npm install
npm run dev
```

### 3. Deploy

Push a `main`. El workflow `.github/workflows/deploy.yml` hace build,
copia `out/index.html` a `out/404.html` (el fallback SPA del Pages) y
publica con `upload-pages-artifact` + `deploy-pages`.

En **Settings > Pages**, deja **Source: GitHub Actions**.

Secrets del repositorio (**Settings > Secrets and variables > Actions**):

| Secret | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | la anon/publishable key |

La anon key es publica por diseno: viaja en el bundle y esta pensada
para eso. Nunca pongas la service_role key aca.

Si algun dia mueves el app a un repo de proyecto (no
`<usuario>.github.io`), crea la **variable** (no secret)
`NEXT_PUBLIC_BASE_PATH` con `/nombre-del-repo`. El `next.config.mjs`,
el manifest y `withBase()` en `src/lib/paths.ts` toman ese valor solos.

## PWA

- `public/manifest.json` se genera en el `prebuild` con el basePath
  correcto (`scripts/generate-manifest.mjs`).
- Iconos placeholder generados por `npm run icons`
  (`scripts/generate-icons.mjs`, PNG escrito a mano, sin dependencias).
  Reemplaza los archivos de `public/` cuando haya arte final.
- Safe areas: `body` reserva `env(safe-area-inset-*)` y las barras fijas
  de arriba y abajo usan `.pt-safe-header` / `.pb-safe-nav`, para que en
  modo standalone nada quede bajo el notch ni bajo la barra de gestos.

## Tests

```bash
npm test
```

Cubre la aritmetica de centavos y el reparto 50/50 con valores impares
(seccion 11 de la spec). Los tests de RLS y de cierre corren contra la
base, con dos usuarios distintos.

## Estructura

```
src/
  app/            rutas (todas client components)
  components/     UI + AuthGuard + SessionProvider
  lib/
    queries.ts    lecturas via supabase-js
    mutations.ts  escrituras y RPC
    money.ts      centavos enteros, cero float
    paths.ts      withBase() para assets
scripts/          iconos, manifest, fallback SPA
supabase/         migraciones SQL
```
