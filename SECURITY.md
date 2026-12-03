# Política de Seguridad y Resguardo de Datos — Fundación Unitrans

Este documento resume las medidas de ciberseguridad implementadas en el código del sitio web y los pasos obligatorios fuera del código (GitHub, Vercel y Google Drive) para proteger tanto la integridad del código como los datos sensibles de los pacientes.

---

## 1. Medidas implementadas en el código

### A. Resguardo de datos de pacientes (`google-apps-script/Codigo.gs` y `registro.js`)
- **Cero almacenamiento de datos personales en el navegador:** El dispositivo del usuario solo guarda `{ v: 1, fecha }` en `localStorage` para recordar que ya completó el registro. Ningún nombre, correo, teléfono ni dato clínico queda almacenado en el navegador.
- **Limpieza inmediata del DOM:** Tras enviar o verificar el registro, `registro.js` ejecuta `form.reset()` para borrar los valores ingresados de la memoria del formulario.
- **Validación estricta en cliente y servidor (`Codigo.gs`):**
  - El servidor vuelve a validar formato de correo, longitud de teléfono ($\ge 10$ dígitos), cédula de representante, fecha de nacimiento, cálculo de edad, reglas LOPNNA para menores de 18 años, consentimiento explícito y listas blancas exactas para cada campo de selección.
  - Rechaza payloads mayores a 20 KB o con tiempos de envío automatizados (`< 1 s`).
- **Protección contra inyección de fórmulas (CSV / Formula Injection):** `limpiar()` elimina caracteres de control ASCII y prefija `'` a todo valor que comience con `=`, `+`, `-`, `@`, tabuladores o retornos de carro (incluso con espacios iniciales).
- **Anti-spam y anti-enumeración:**
  - Campo trampa invisible (`sitioWeb`) ignorado por personas reales.
  - Límite de **5 intentos/hora** por correo para verificación (`accion: 'verificar'`), **3 registros/hora** por correo y un límite global por minuto contra ráfagas automatizadas.
  - En la verificación, el servidor responde únicamente `{ ok: true, registrado: boolean }` sin devolver nunca correos, teléfonos ni registros existentes al navegador.
- **Minimización en avisos por correo:** El aviso a `CORREO_AVISO` no incluye nombres ni datos personales en el asunto ni en el cuerpo.

### B. Integridad en el navegador y cabeceras HTTP (`vercel.json`)
- **Content-Security-Policy (CSP) estricta:** Sin `unsafe-inline` en `script-src` ni `style-src` (`script-src 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `upgrade-insecure-requests`).
- **Cabeceras de seguridad:** `Strict-Transport-Security` (HSTS preload), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin` y `Cross-Origin-Resource-Policy: same-origin`.
- **Privacidad de navegación en contacto/registro:** `/contacto.html` aplica `Referrer-Policy: no-referrer` y `Cache-Control: private, no-store`. Todos los enlaces externos usan `rel="noopener noreferrer"`.
- **Configuración congelada en tiempo de ejecución:** `registro-config.js` aplica `Object.freeze` recursivo sobre `window.UNITRANS_REGISTRO`.

### C. Integridad en automatización (`.github/workflows/precios.yml` y `CODEOWNERS`)
- El workflow de precios aplica privilegio mínimo (`permissions: {}` global, `contents: write` solo en el job necesario) y valida el formato de URL antes de descargar certificados intermedios.
- `scripts/actualizar-precios.mjs` exige `https://` y bloquea direcciones locales o privadas.
- `.github/CODEOWNERS` exige revisión explícita de `@davidpint1401`.

---

## 2. Pasos obligatorios fuera del código (GitHub, Vercel y Google Drive)

Ningún archivo `.html` o `.js` puede impedir por sí solo que alguien con acceso a tus cuentas modifique el repositorio o lea las hojas de cálculo. Para cerrar el sistema completo, verifica estas 4 acciones:

1. **Proteger la rama `main` en GitHub:**
   - Ve a **Settings → Branches → Add branch protection rule** para `main`.
   - Activa **Require a pull request before merging**, **Require approvals**, **Require review from Code Owners**, **Do not allow bypassing the above settings** y bloquea *force pushes* y eliminaciones.
   - Activa **2FA (autenticación en dos pasos)** en tu cuenta de GitHub.
2. **Asegurar Vercel:**
   - Activa **2FA** en la cuenta de Vercel (`davidpint1401`) y limita el acceso de miembros al proyecto.
3. **Actualizar y asegurar Google Apps Script y Google Drive:**
   - Copia el nuevo contenido de `google-apps-script/Codigo.gs` en **las dos hojas** (*Registros web Unitrans* y *Formularios de Atención UNITRANS2020 (respuestas)*) y publica una **Nueva versión** en **Implementar → Gestionar implementaciones** en ambas.
   - Activa **2FA** en `fundaunitrans2020@gmail.com` y en la cuenta dueña de las hojas.
   - Revisa **Compartir** en ambas hojas de Google Drive para que solo personas estrictamente autorizadas tengan acceso.
4. **Alcance del bloqueo visual (`data-privado`):**
   - Al ser un sitio estático sin servidor propio ni inicio de sesión, los precios de hormonas y teléfonos de especialistas siguen presentes en el HTML de `acompanamiento.html`. Si en el futuro se requiere ocultar información verdaderamente confidencial en la web, será necesario migrar esa parte a un backend con autenticación real (por ejemplo, funciones serverless en Vercel + base de datos cifrada).
