# TuBarbería

Agenda online y panel de gestión para barberías: reservas, barberos, servicios, clientes, inventario, recordatorios por WhatsApp y sugerencias para reactivar clientes según su historial.

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · Motion · Supabase (Postgres + Auth) · Vitest · Playwright · Vercel · GitHub Actions.

## Funcionalidades

- **Reserva pública** (`/reservar`): servicio → barbero (o cualquiera) → día y hora → datos. Evita choques de horario (validación en la app y restricción `EXCLUDE` en Postgres).
- **Panel** (`/admin`): agenda diaria por barbero, citas manuales, estados (completada, no asistió, cancelada), barberos, servicios, clientes e inventario con movimientos y alertas de stock bajo.
- **Reactivar** (`/admin/reactivar`): calcula cada cuánto viene cada cliente (mediana entre visitas), estima su próxima visita y lista a quienes ya les toca y no han agendado, con un mensaje de WhatsApp listo.
- **Notificaciones**: confirmación, recordatorio 24 h antes y cancelación por WhatsApp (Meta Cloud API o Evolution API) y/o correo (Resend). Ver [docs/whatsapp-y-bot.md](docs/whatsapp-y-bot.md).
- **API para bot** (n8n): catálogo, disponibilidad y reservas.

## Desarrollo local

```bash
npm install
npm run dev        # http://localhost:3000 — sin .env.local corre en modo demo
npm test           # pruebas unitarias
npm run build && npm run test:e2e   # pruebas E2E (levanta el build en el puerto 3100)
```

## Poner en marcha con datos reales

1. **Supabase** (plan gratis, región São Paulo): crea el proyecto, ejecuta `supabase/migrations/0001_init.sql` en el SQL Editor (y opcionalmente `supabase/seed.sql`). En *Authentication → Users* crea tu usuario administrador.
2. **Vercel**: crea el proyecto vinculado al repo (`vercel link`) y carga las variables de `.env.example` en *Settings → Environment Variables*.
3. **GitHub → Settings → Secrets and variables → Actions**: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` (están en `.vercel/project.json` tras `vercel link`), `APP_URL` (URL de producción) y `CRON_SECRET` (el mismo de Vercel).

> El plan gratuito de Supabase pausa el proyecto tras 7 días sin actividad; las visitas a la web y el cron horario lo mantienen activo.

## Flujo de ramas y despliegue

```
features/<nombre>  ──PR──▶  release/<versión>  ──QA aprueba──▶  main
      │                          │                               │
      └─ CI: lint, tipos, unitarias, build, E2E + preview en Vercel │
                                                                 └─ CI + deploy a producción
```

`vercel.json` desactiva los deploys automáticos de Vercel: solo GitHub Actions despliega, y solo si las pruebas pasan.

## Estructura

```
src/app/            páginas (portada, reservar, login, admin/*) y APIs (cron, bot)
src/lib/            lógica: disponibilidad, reservas, zona horaria, análisis, notificaciones
src/lib/data/       repositorio: Supabase o memoria (modo demo)
supabase/           migraciones SQL
tests/unit|e2e      Vitest y Playwright
.github/workflows/  CI/CD y recordatorios
```
