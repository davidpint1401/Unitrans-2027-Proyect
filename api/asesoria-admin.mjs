/* Vercel Function — Panel de Supervisión de David Pinto (aprobar, cerrar con despedida, pausar IA y responder) */
import crypto from 'node:crypto';
import {
  isBackendConfigured,
  getAdminClient,
  jsonResponse,
  verifyAdminToken,
  parseDataUrl,
  uploadPrivateFile,
  hydrateSession
} from './_lib/supabase.mjs';
import { buildWelcomeMessage, buildClosingMessage } from './_lib/knowledge.mjs';
import { notifyDavid } from './_lib/notify.mjs';

export async function POST(request) {
  if (!isBackendConfigured()) {
    return jsonResponse({ backendReady: false }, 200);
  }
  if (!verifyAdminToken(request)) {
    return jsonResponse({ error: 'No autorizado' }, 401);
  }

  try {
    const body = await request.json();
    const action = String(body.action || '');
    const sb = getAdminClient();

    if (action === 'test_telegram') {
      const result = await notifyDavid({
        subject: '✅ Alertas activas · Unitrans App',
        text: 'David, tu conexión con Telegram está funcionando correctamente. Aquí recibirás un aviso inmediato cada vez que llegue un comprobante de asesoría o un mensaje supervisado.'
      });
      return jsonResponse({ ok: Boolean(result && result.sent), detail: result || null });
    }

    if (action === 'list') {
      const { data: rows, error } = await sb
        .from('asesoria_sessions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      const sessions = await Promise.all((rows || []).map((s) => hydrateSession(s, true)));
      return jsonResponse({ backendReady: true, sessions });
    }

    const sessionId = String(body.session_id || '').trim();
    if (!sessionId) return jsonResponse({ error: 'Falta session_id' }, 400);

    if (action === 'approve') {
      const { data: ses, error: upErr } = await sb
        .from('asesoria_sessions')
        .update({ status: 'approved', admin_note: '' })
        .eq('id', sessionId)
        .select('*')
        .single();
      if (upErr) throw upErr;

      const { data: existing } = await sb
        .from('asesoria_messages')
        .select('id')
        .eq('session_id', sessionId)
        .limit(1);

      if (!existing || !existing.length) {
        await sb.from('asesoria_messages').insert({
          session_id: sessionId,
          sender_role: 'ai',
          content_text: buildWelcomeMessage(ses)
        });
      }
      return jsonResponse({ ok: true });
    }

    if (action === 'close') {
      const { data: ses, error: upErr } = await sb
        .from('asesoria_sessions')
        .update({ status: 'closed' })
        .eq('id', sessionId)
        .select('*')
        .single();
      if (upErr) throw upErr;

      await sb.from('asesoria_messages').insert({
        session_id: sessionId,
        sender_role: 'david',
        content_text: buildClosingMessage(ses)
      });
      return jsonResponse({ ok: true });
    }

    if (action === 'reject') {
      const reason = String(body.reason || 'Comprobante no verificado.').trim().slice(0, 240);
      const { error } = await sb
        .from('asesoria_sessions')
        .update({ status: 'rejected', admin_note: reason })
        .eq('id', sessionId);
      if (error) throw error;
      return jsonResponse({ ok: true });
    }

    if (action === 'toggle_ai') {
      const { data: row } = await sb
        .from('asesoria_sessions')
        .select('ai_enabled')
        .eq('id', sessionId)
        .maybeSingle();
      if (!row) return jsonResponse({ error: 'Sesión no encontrada' }, 404);
      const next = row.ai_enabled === false;
      await sb.from('asesoria_sessions').update({ ai_enabled: next }).eq('id', sessionId);
      return jsonResponse({ ok: true, ai_enabled: next });
    }

    if (action === 'set_step') {
      const step = Math.max(1, Math.min(4, Number(body.step) || 1));
      await sb.from('asesoria_sessions').update({ current_step: step }).eq('id', sessionId);
      return jsonResponse({ ok: true, current_step: step });
    }

    if (action === 'david_reply') {
      const text = String(body.text || '').trim().slice(0, 2000);
      let audioPath = '';
      let audioMime = '';
      if (body.audio_data_url) {
        const parsed = parseDataUrl(body.audio_data_url);
        if (!parsed || !parsed.mime.startsWith('audio/') || parsed.buffer.length > 3.8 * 1024 * 1024) {
          return jsonResponse({ error: 'Audio inválido' }, 400);
        }
        audioMime = parsed.mime;
        const ext = audioMime.includes('mp4') ? 'm4a' : (audioMime.includes('ogg') ? 'ogg' : 'webm');
        audioPath = `${sessionId}/david-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
        await uploadPrivateFile('asesoria-audios', audioPath, parsed.buffer, audioMime);
      }
      if (!text && !audioPath) return jsonResponse({ error: 'Respuesta vacía' }, 400);

      const { error } = await sb.from('asesoria_messages').insert({
        session_id: sessionId,
        sender_role: 'david',
        content_text: text,
        audio_path: audioPath,
        audio_mime: audioMime
      });
      if (error) throw error;
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Acción no reconocida' }, 400);
  } catch (err) {
    console.error('[asesoria-admin POST]', err?.code || '', err?.message || String(err));
    return jsonResponse({ error: 'Error en supervisión' }, 500);
  }
}
