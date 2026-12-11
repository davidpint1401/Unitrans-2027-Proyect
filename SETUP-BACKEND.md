# Activar Asesoría Paga en Vivo (Supabase + Google Gemini + Vercel)

Tu proyecto de Supabase ya está identificado: **`https://qflayyqcgixstpmqyjxf.supabase.co`**.
Como este sitio es **HTML/CSS/JS puro + Vercel Node.js Functions** (no Next.js), **no** necesitas `@supabase/ssr` ni `page.tsx`/`middleware.ts`: ya conectamos el cliente oficial `@supabase/supabase-js` directo en el servidor (`api/_lib/supabase.mjs`) con RLS bloqueado para el público.

Sigue estos 3 pasos rápidos:

## 1. Crear tablas y buckets privados en Supabase (1 minuto)
1. Abre tu proyecto en Supabase (`qflayyqcgixstpmqyjxf`) → **SQL Editor → New Query**.
2. Pega y ejecuta el contenido completo de [`supabase/schema.sql`](supabase/schema.sql).
   - Crea `asesoria_sessions`, `asesoria_messages` (con **Row Level Security** sin acceso público) y los buckets privados `asesoria-comprobantes` y `asesoria-audios`.
3. En **Project Settings → API Keys**, copia tu **Secret key** (`sb_secret_...`, antes llamada `service_role`). *Nunca la pongas en archivos públicos del frontend.*

## 2. Obtener tu clave de Google Gemini API (1 minuto)
1. Entra a [Google AI Studio](https://aistudio.google.com/apikey) y crea una API Key.
2. Usa `gemini-2.5-flash` por defecto, que escucha y analiza notas de voz (`.webm`/`.ogg`/`.m4a`) directamente sin costo extra de transcripción.

## 3. Agregar las 4 variables de entorno en Vercel (1 minuto)
En tu proyecto de Vercel (`fundacionunitrans`) ve a **Settings → Environment Variables** y agrega:

| Variable | Valor |
|---|---|
| `SUPABASE_URL` | `https://qflayyqcgixstpmqyjxf.supabase.co` |
| `SUPABASE_SECRET_KEY` | Tu clave `sb_secret_...` de Supabase |
| `GEMINI_API_KEY` | Tu clave de Google AI Studio |
| `ADMIN_PASSWORD` | Una contraseña larga y segura solo para ti (`/admin.html`) |

Haz **Redeploy** (o sube los cambios a GitHub) y listo:
- Tus usuarixs descargan Unitrans App desde la web y usan `/app.html`.
- Tú apruebas pagos de 15.000 Bs / $10 USDT y supervisas chats con texto y audios desde `/admin.html`.
