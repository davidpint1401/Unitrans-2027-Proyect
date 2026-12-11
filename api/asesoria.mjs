/* Vercel Function — Estado de asesoría y envío de comprobante con aviso inmediato a David */
import crypto from 'node:crypto';
import {
  isBackendConfigured,
  getAdminClient,
  jsonResponse,
  parseDataUrl,
  uploadPrivateFile,
  hydrateSession
} from './_lib/supabase.mjs';
import { notifyDavid } from './_lib/notify.mjs';

const VALID_LOCATIONS = ['Caracas', 'Puede viajar a Caracas', 'Fuera de Caracas', 'Fuera de Venezuela'];

export async function GET(request) {
  if (!isBackendConfigured()) {
    return jsonResponse({ backendReady: false }, 200);
  }
  const url = new URL(request.url);
  const uid = (url.searchParams.get('uid') || '').trim();
  if (!uid || uid.length > 64) {
    return jsonResponse({ error: 'uid inválido' }, 400);
  }
  try {
    const sb = getAdminClient();
    const { data: rows, error } = await sb
      .from('asesoria_sessions')
      .select('*')
      .eq('user_uid', uid)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) throw error;
    const session = rows && rows[0] ? await hydrateSession(rows[0], false) : null;
    return jsonResponse({ backendReady: true, session });
  } catch (err) {
    console.error('[asesoria GET]', err?.code || '', err?.message || String(err));
    return jsonResponse({ error: 'No se pudo consultar la asesoría' }, 500);
  }
}

export async function POST(request) {
  if (!isBackendConfigured()) {
    return jsonResponse({ backendReady: false }, 503);
  }
  try {
    const body = await request.json();
    if (!body || body.action !== 'create_request') {
      return jsonResponse({ error: 'Acción inválida' }, 400);
    }

    const uid = String(body.user_uid || '').trim().slice(0, 64);
    const userName = String(body.user_name || '').trim().slice(0, 80);
    const ruta = ['FTM', 'MTF', 'No binario', 'General'].includes(body.ruta) ? body.ruta : 'General';
    const location = VALID_LOCATIONS.includes(body.location) ? body.location : 'Caracas';
    const tema = String(body.tema || '').trim().slice(0, 120);
    const preferredDatetime = String(body.preferred_datetime || '').trim().slice(0, 32);
    const method = body.payment_method === 'usdt' ? 'usdt' : 'bs';
    const amount = String(body.payment_amount || '').trim().slice(0, 40);
    const ref = String(body.payment_reference || '').trim().slice(0, 50);

    if (!uid || !userName || !ref) {
      return jsonResponse({ error: 'Faltan datos obligatorios' }, 400);
    }

    let receiptPath = '';
    if (body.receipt_data_url) {
      const parsed = parseDataUrl(body.receipt_data_url);
      if (!parsed || !parsed.mime.startsWith('image/') || parsed.buffer.length > 3.8 * 1024 * 1024) {
        return jsonResponse({ error: 'Comprobante inválido o demasiado grande (máx. 3.8 MB)' }, 400);
      }
      const ext = parsed.mime.includes('png') ? 'png' : (parsed.mime.includes('webp') ? 'webp' : 'jpg');
      receiptPath = `${uid}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
      await uploadPrivateFile('asesoria-comprobantes', receiptPath, parsed.buffer, parsed.mime);
    }

    const sb = getAdminClient();
    const { data: created, error } = await sb
      .from('asesoria_sessions')
      .insert({
        user_uid: uid,
        user_name: userName,
        ruta,
        location,
        tema,
        preferred_datetime: preferredDatetime,
        payment_method: method,
        payment_amount: amount,
        payment_reference: ref,
        receipt_path: receiptPath,
        status: 'pending',
        current_step: 1,
        ai_enabled: true
      })
      .select('*')
      .single();

    if (error) throw error;

    await notifyDavid({
      subject: 'Nueva solicitud de asesoría pendiente en Unitrans App',
      text:
        `Persona: ${userName} (${ruta})\n` +
        `Ubicación: ${location}\n` +
        `Fecha/hora pedida: ${preferredDatetime || 'Por coordinar'}\n` +
        `Pago: ${amount} · Ref: ${ref}\n\n` +
        `Revisa el comprobante y aprueba aquí: https://fundacionunitrans.vercel.app/admin.html`
    });

    const session = created ? await hydrateSession(created, false) : null;
    return jsonResponse({ backendReady: true, session }, 201);
  } catch (err) {
    console.error('[asesoria POST]', err?.code || '', err?.message || String(err));
    return jsonResponse({ error: 'No se pudo registrar la solicitud' }, 500);
  }
}
