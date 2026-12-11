/* Helper oficial de servidor para Supabase (@supabase/supabase-js) + Storage privado */
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

function getSupabaseUrl() {
  return (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
}

function getSupabaseSecretKey() {
  return (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

export function isBackendConfigured() {
  return Boolean(getSupabaseUrl() && getSupabaseSecretKey());
}

export function getAdminClient() {
  return createClient(getSupabaseUrl(), getSupabaseSecretKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });
}

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store'
    }
  });
}

export function verifyAdminToken(request) {
  const expected = process.env.ADMIN_PASSWORD || '';
  const provided = request.headers.get('x-admin-token') || '';
  if (!expected || !provided) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function parseDataUrl(dataUrl) {
  const match = /^data:([^;,]+);base64,(.+)$/.exec(String(dataUrl || ''));
  if (!match) return null;
  return { mime: match[1], base64: match[2], buffer: Buffer.from(match[2], 'base64') };
}

export async function uploadPrivateFile(bucket, objectPath, buffer, mime) {
  const sb = getAdminClient();
  const { error } = await sb.storage.from(bucket).upload(objectPath, buffer, {
    contentType: mime || 'application/octet-stream',
    upsert: true
  });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);
  return objectPath;
}

export async function createSignedUrl(bucket, objectPath, expiresIn = 3600) {
  if (!objectPath) return '';
  const sb = getAdminClient();
  const { data, error } = await sb.storage.from(bucket).createSignedUrl(objectPath, expiresIn);
  if (error || !data) return '';
  return data.signedUrl || '';
}

export async function hydrateSession(session, includeReceipt = false) {
  if (!session) return null;
  const sb = getAdminClient();
  const { data: messages, error } = await sb
    .from('asesoria_messages')
    .select('id, sender_role, content_text, audio_path, created_at')
    .eq('session_id', session.id)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);

  const hydratedMessages = await Promise.all(
    (messages || []).map(async (m) => ({
      id: m.id,
      sender_role: m.sender_role,
      content_text: m.content_text,
      audio_url: m.audio_path ? await createSignedUrl('asesoria-audios', m.audio_path, 3600) : '',
      created_at: m.created_at
    }))
  );

  const receipt_url = includeReceipt && session.receipt_path
    ? await createSignedUrl('asesoria-comprobantes', session.receipt_path, 3600)
    : '';

  return {
    ...session,
    receipt_url,
    messages: hydratedMessages
  };
}
