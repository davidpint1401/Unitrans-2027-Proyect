# Activar Asesoría Paga en Vivo + Notificaciones a David (Supabase + Gemini + Vercel)

Tu proyecto de Supabase: **`https://qflayyqcgixstpmqyjxf.supabase.co`**.

## 1. Ejecutar el esquema en Supabase (1 minuto)
1. Abre Supabase (`qflayyqcgixstpmqyjxf`) → **SQL Editor → New Query**.
2. Pega y ejecuta completo [`supabase/schema.sql`](supabase/schema.sql) (es seguro re-ejecutarlo: agrega las columnas `location` y `preferred_datetime` si ya habías creado las tablas).
3. En **Project Settings → API Keys**, copia tu **Secret key** (`sb_secret_...`).

## 2. Variables obligatorias en Vercel (`Settings → Environment Variables`)
| Variable | Valor |
|---|---|
| `SUPABASE_URL` | `https://qflayyqcgixstpmqyjxf.supabase.co` |
| `SUPABASE_SECRET_KEY` | Tu clave `sb_secret_...` de Supabase |
| `GEMINI_API_KEY` | Tu clave `AIza...` de Google AI Studio |
| `ADMIN_PASSWORD` | Tu clave privada para `/admin.html` |

## 3. Notificaciones automáticas a tu Telegram (instantáneas)
Para que te llegue un aviso al instante en tu teléfono cada vez que alguien suba un comprobante de pago (o te escriba cuando la IA está pausada), necesitas estas dos variables en Vercel (`Production`):

1. **`TELEGRAM_BOT_TOKEN`**: el token que te dio **`@BotFather`** al crear el bot.
2. **`TELEGRAM_ADMIN_CHAT_ID`**: tu ID numérico de Telegram.
   - Primero abre el chat de tu nuevo bot en Telegram y pulsa **Iniciar** (o envía `/start`) para que el bot tenga permiso de escribirte.
   - Luego busca **`@userinfobot`** en Telegram, envíale `/start` y copia el número que aparece en `Id:` (por ejemplo `123456789`).
   - Pégalo en Vercel como **`TELEGRAM_ADMIN_CHAT_ID`** (en `Production`).
