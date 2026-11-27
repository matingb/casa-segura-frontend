# Casa Segura Frontend

Aplicación web de gestión comercial e inventario de Casa Segura, construida con Next.js, React y TypeScript. Se comunica con la API REST del [backend](../casa-segura-backend/README.md), que gestiona los datos y la autenticación. Las solicitudes a `/api` se redirigen a la URL configurada en `NEXT_PUBLIC_API_URL` (por defecto, `http://localhost:8080`).

## Componentes

- `src/app/`: páginas de acceso y módulos de productos, stock, clientes, operaciones, cuentas financieras, pedidos de reposición, listas de precios y configuración.
- `src/components/`: estructura de la aplicación y componentes de interfaz reutilizables.
- `src/context/`: estado compartido de sesión, sucursal, cotización y notificaciones.
- `src/lib/`: clientes de API, tipos, utilidades de negocio y exportación a PDF/Excel.
- `src/**/*.test.*`: pruebas unitarias y de componentes con Vitest.

## Requisitos

Node.js y npm. Para levantar todo el sistema localmente también se necesita Docker Desktop (o compatible) y la [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started).

## Arranque local

Los repositorios `casa-segura-frontend` y `casa-segura-backend` deben estar juntos en la misma carpeta. Desde una terminal ubicada en `casa-segura-frontend`, inicia Supabase y la API:

```powershell
Set-Location ..\casa-segura-backend
npm install
supabase start
supabase status
```

Supabase local levanta la base de datos, Auth y Storage; el backend incluye las migraciones y el seed de desarrollo. Supabase Studio queda en <http://127.0.0.1:54323>. Si todavía no existe, crea el archivo local de entorno del backend:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

En `casa-segura-backend/.env`, configura `SUPABASE_URL` como `http://127.0.0.1:54321`, `DB_URL` como `postgresql://postgres:postgres@127.0.0.1:54322/postgres`, `SUPABASE_KEY` con la clave `anon` y `SUPABASE_SERVICE_ROLE_KEY` con la clave `service_role` que muestra `supabase status`. La clave `service_role` es privada y debe quedar solo en el backend. Luego, en esa terminal, ejecuta:

```powershell
npm run dev
```

En otra terminal ubicada en cualquiera de los dos repositorios, inicia el frontend:

```powershell
Set-Location ..\casa-segura-frontend
npm install
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

Abre <http://localhost:3000>. El archivo `.env.example` del frontend apunta a la API local en el puerto `8080`; puedes cambiar `NEXT_PUBLIC_API_URL` en `.env.local` si usas otra URL. Al terminar, detén Supabase con `supabase stop` desde la carpeta del backend. La [guía del backend](../casa-segura-backend/README.md) incluye detalles adicionales de instalación y configuración.
