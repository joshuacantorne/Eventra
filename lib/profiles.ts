import { supabase } from './supabase';

export type Role = 'student' | 'teacher' | 'admin';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  avatar_url: string | null;
  is_active: boolean;
  approval_status: ApprovalStatus;
  created_at: string | null;
};

const COLUMNS = 'id, email, full_name, role, avatar_url, is_active, approval_status, created_at';

function base64ToUint8Array(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  let pad = 0;
  if (clean.endsWith('==')) pad = 2;
  else if (clean.endsWith('=')) pad = 1;
  const bytes = new Uint8Array((len * 3) / 4 - pad);
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const e1 = chars.indexOf(clean[i]);
    const e2 = chars.indexOf(clean[i + 1]);
    const e3 = chars.indexOf(clean[i + 2]);
    const e4 = chars.indexOf(clean[i + 3]);
    const n = (e1 << 18) | (e2 << 12) | ((e3 & 63) << 6) | (e4 & 63);
    bytes[p++] = (n >> 16) & 255;
    if (e3 !== 64 && p < bytes.length) bytes[p++] = (n >> 8) & 255;
    if (e4 !== 64 && p < bytes.length) bytes[p++] = n & 255;
  }
  return bytes;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select(COLUMNS)
    .eq('id', userId)
    .maybeSingle();
  if (error || !data) {
    const fallback = await supabase
      .from('profiles')
      .select('id, email, full_name, role, avatar_url, is_active, created_at')
      .eq('id', userId)
      .maybeSingle();
    if (fallback.error || !fallback.data) return null;
    return { ...(fallback.data as any), approval_status: 'approved' } as Profile;
  }
  return {
    ...(data as Profile),
    approval_status: (data as any).approval_status ?? 'approved',
  };
}

export async function updateProfileName(
  userId: string,
  fullName: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('profiles')
    .update({ full_name: fullName })
    .eq('id', userId);
  return { error: error?.message ?? null };
}

export async function listProfiles(opts?: {
  role?: Role;
  approval_status?: ApprovalStatus;
  search?: string;
  limit?: number;
}): Promise<Profile[]> {
  let q = supabase
    .from('profiles')
    .select(COLUMNS)
    .order('created_at', { ascending: false })
    .limit(opts?.limit ?? 200);
  if (opts?.role) q = q.eq('role', opts.role);
  if (opts?.approval_status) q = q.eq('approval_status', opts.approval_status);
  const { data, error } = await q;
  if (error || !data) {
    let q2 = supabase
      .from('profiles')
      .select('id, email, full_name, role, avatar_url, is_active, created_at')
      .order('full_name', { ascending: true })
      .limit(opts?.limit ?? 200);
    if (opts?.role) q2 = q2.eq('role', opts.role);
    const fb = await q2;
    if (fb.error || !fb.data) return [];
    return (fb.data as any[]).map((p) => ({ ...p, approval_status: 'approved' }));
  }
  let rows = (data as any[]).map((p) => ({
    ...p,
    approval_status: p.approval_status ?? 'approved',
  })) as Profile[];
  const s = opts?.search?.trim().toLowerCase();
  if (s) {
    rows = rows.filter(
      (p) =>
        (p.full_name ?? '').toLowerCase().includes(s) ||
        (p.email ?? '').toLowerCase().includes(s)
    );
  }
  return rows;
}

export async function adminUpdateProfile(
  id: string,
  patch: { role?: Role; is_active?: boolean; approval_status?: ApprovalStatus }
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('profiles').update(patch).eq('id', id);
  return { error: error?.message ?? null };
}

export async function uploadAvatar(
  userId: string,
  uri: string,
  mime = 'image/jpeg',
  base64?: string | null
): Promise<{ url?: string; error?: string }> {
  try {
    const body = base64
      ? base64ToUint8Array(base64)
      : await (await fetch(uri)).arrayBuffer();

    const ext = mime.includes('png') ? 'png' : 'jpg';
    const path = `${userId}/avatar.${ext}`;
    const { error } = await supabase.storage
      .from('avatars')
      .upload(path, body, { contentType: mime, upsert: true });
    if (error) return { error: error.message };

    const { data } = supabase.storage.from('avatars').getPublicUrl(path);
    const url = `${data.publicUrl}?t=${Date.now()}`;
    const { error: e2 } = await supabase
      .from('profiles')
      .update({ avatar_url: url })
      .eq('id', userId);
    return e2 ? { error: e2.message } : { url };
  } catch (e: any) {
    return { error: e?.message ?? 'Could not upload the photo.' };
  }
}