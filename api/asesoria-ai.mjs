/* Vercel Function — Chat aprobado con análisis de texto y audios vía Google Gemini 2.5 Flash */
import crypto from 'node:crypto';
import {
  isBackendConfigured,
  getAdminClient,
  jsonResponse,
  parseDataUrl,
  uploadPrivateFile,
  hydrateSession
} from './_lib/supabase.mjs';
import { buildSystemPrompt } from './_lib/knowledge.mjs';
import { notifyDavid } from './_lib/notify.mjs';

async function askGemini(session, history, latestText, audioParsed) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      replyText: '¡Gracias por escribirme! Ya recibí tu mensaje aquí y te respondo en breve. ¿Hay alguna otra duda que quieras dejarme anotada?',
      nextStep: session.current_step
    };
  }

  const contents = (history || []).slice(-18).map((m) => ({
    role: m.sender_role === 'user' ? 'user' : 'model',
    parts: [{ text: m.content_text || '[Nota de voz enviada]' }]
  }));

  const currentParts = [];
  if (latestText) currentParts.push({ text: latestText });
  if (audioParsed) {
    currentParts.push({
      inlineData: {
        mimeType: audioParsed.mime.split(';')[0],
        data: audioParsed.base64
      }
    });
    if (!latestText) {
      currentParts.push({
        text: 'Escucha y analiza con muchísimo cariño esta nota de voz, responde de forma detallada y personalizada cada duda según su ruta y ubicación, y pregunta al final si le quedó alguna duda antes de pasar al siguiente paso.'
      });
    }
  }
  contents.push({ role: 'user', parts: currentParts });

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: buildSystemPrompt(session) }] },
      contents,
      generationConfig: {
        temperature: 0.35,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }
  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  try {
    const parsed = JSON.parse(rawText);
    const step = Math.max(1, Math.min(4, Number(parsed.nextStep) || session.current_step));
    return {
      replyText: String(parsed.replyText || '').trim() || '¡Gracias por compartirlo! ¿Te quedó alguna duda sobre este paso?',
      nextStep: step
    };
  } catch {
    return {
      replyText: rawText.trim() || '¡Gracias por escribirme! ¿Tienes alguna duda sobre este paso antes de avanzar?',
      nextStep: session.current_step
    };
  }
}

export async function POST(request) {
  if (!isBackendConfigured()) {
    return jsonResponse({ backendReady: false }, 503);
  }
  try {
    const body = await request.json();
    const sessionId = String(body.session_id || '').trim();
    const uid = String(body.user_uid || '').trim();
    const text = String(body.text || '').trim().slice(0, 2000);
    const audioDataUrl = String(body.audio_data_url || '');

    if (!sessionId || !uid || (!text && !audioDataUrl)) {
      return jsonResponse({ error: 'Mensaje vacío o sesión inválida' }, 400);
    }

    const sb = getAdminClient();
    const { data: session, error: sesErr } = await sb
      .from('asesoria_sessions')
      .select('*')
      .eq('id', sessionId)
      .eq('user_uid', uid)
      .maybeSingle();

    if (sesErr || !session || session.status !== 'approved') {
      return jsonResponse({ error: 'Esta asesoría no está abierta para nuevos mensajes' }, 403);
    }

    let audioPath = '';
    let audioMime = '';
    let audioParsed = null;

    if (audioDataUrl) {
      audioParsed = parseDataUrl(audioDataUrl);
      if (!audioParsed || !audioParsed.mime.startsWith('audio/') || audioParsed.buffer.length > 3.8 * 1024 * 1024) {
        return jsonResponse({ error: 'Audio inválido o demasiado grande' }, 400);
      }
      audioMime = audioParsed.mime;
      const ext = audioMime.includes('mp4') ? 'm4a' : (audioMime.includes('ogg') ? 'ogg' : 'webm');
      audioPath = `${session.id}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
      await uploadPrivateFile('asesoria-audios', audioPath, audioParsed.buffer, audioMime);
    }

    const { data: history } = await sb
      .from('asesoria_messages')
      .select('sender_role, content_text')
      .eq('session_id', session.id)
      .order('created_at', { ascending: true });

    const { error: insErr } = await sb.from('asesoria_messages').insert({
      session_id: session.id,
      sender_role: 'user',
      content_text: text,
      audio_path: audioPath,
      audio_mime: audioMime
    });
    if (insErr) throw insErr;

    if (session.ai_enabled !== false) {
      const ai = await askGemini(session, history, text, audioParsed);
      await sb.from('asesoria_messages').insert({
        session_id: session.id,
        sender_role: 'ai',
        content_text: ai.replyText
      });
      if (ai.nextStep !== session.current_step) {
        await sb
          .from('asesoria_sessions')
          .update({ current_step: ai.nextStep })
          .eq('id', session.id);
        session.current_step = ai.nextStep;
      }
    } else {
      await notifyDavid({
        subject: `Nuevo mensaje en chat supervisado (${session.user_name})`,
        text: `Recibiste ${audioPath ? 'una nota de voz' : 'un mensaje de texto'} en la asesoría de ${session.user_name} (${session.ruta}).\n\nResponder en: https://fundacionunitrans.vercel.app/admin.html`
      });
    }

    const updated = await hydrateSession(session, false);
    return jsonResponse({ backendReady: true, session: updated });
  } catch (err) {
    console.error('[asesoria-ai POST]', err?.code || '', err?.message || String(err));
    return jsonResponse({ error: 'No se pudo procesar tu mensaje' }, 500);
  }
}
