/* Notificaciones push instantáneas para David Pinto vía Telegram Bot.
 * Envía avisos operativos sin exponer datos médicos sensibles.
 * Variables en Vercel (Production):
 *   - TELEGRAM_BOT_TOKEN (token entregado por @BotFather)
 *   - TELEGRAM_ADMIN_CHAT_ID (ID numérico de tu chat de Telegram)
 */

const BOT_TOKEN_RE = /^\d+:[A-Za-z0-9_-]+$/;

export async function notifyDavid({ subject, text }) {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = String(process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim();

  if (!token || !chatId || !BOT_TOKEN_RE.test(token)) {
    return { sent: false, reason: 'missing_or_invalid_config' };
  }

  const tgUrl = `https://api.telegram.org/bot${token}/sendMessage`;
  try {
    const res = await fetch(tgUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `${subject}\n\n${text}`,
        disable_web_page_preview: true
      })
    });
    return { sent: res.ok, status: res.status };
  } catch {
    return { sent: false, reason: 'network_error' };
  }
}
