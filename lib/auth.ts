import { useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';

import { supabase } from './supabase';
import { getProfile, type Profile, type Role } from './profiles';

export type AuthState = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  role: Role;
  isPendingTeacher: boolean;
  isRejectedTeacher: boolean;
  loading: boolean;
  notice: string | null;
};

let state: AuthState = {
  session: null,
  user: null,
  profile: null,
  role: 'student',
  isPendingTeacher: false,
  isRejectedTeacher: false,
  loading: true,
  notice: null,
};

const listeners = new Set<() => void>();
let started = false;
let ignoreEvents = false;

function emit(next: Partial<AuthState>) {
  state = { ...state, ...next };
  state.role = state.profile?.role ?? 'student';
  state.isPendingTeacher =
    state.profile?.role === 'teacher' && state.profile?.approval_status === 'pending';
  state.isRejectedTeacher =
    state.profile?.role === 'teacher' && state.profile?.approval_status === 'rejected';
  listeners.forEach((l) => l());
}

async function applySession(session: Session | null) {
  if (!session) {
    emit({
      session: null,
      user: null,
      profile: null,
      isPendingTeacher: false,
      isRejectedTeacher: false,
      loading: false,
    });
    return;
  }
  const profile = await getProfile(session.user.id);
  if (profile && profile.is_active === false) {
    await supabase.auth.signOut();
    emit({
      session: null,
      user: null,
      profile: null,
      isPendingTeacher: false,
      isRejectedTeacher: false,
      loading: false,
      notice: 'Your account has been deactivated. Please contact an administrator.',
    });
    return;
  }
  emit({ session, user: session.user, profile, loading: false });
}

export function initAuth() {
  if (started) return;
  started = true;

  supabase.auth
    .getSession()
    .then(({ data }) => applySession(data.session))
    .catch(() => emit({ loading: false }));

  supabase.auth.onAuthStateChange((_event, session) => {
    if (ignoreEvents) return;
    setTimeout(() => {
      applySession(session);
    }, 0);
  });
}

export function useAuth(): AuthState {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return state;
}

export function setNotice(notice: string | null) {
  emit({ notice });
}

export async function refreshProfile() {
  await applySession(state.session);
}

export type SignUpProfile = { full_name: string; role: 'student' | 'teacher' };

export async function signUp(email: string, password: string, profile: SignUpProfile) {
  ignoreEvents = true;
  try {
    const approvalStatus = profile.role === 'teacher' ? 'pending' : 'approved';
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: profile.full_name,
          role: profile.role,
          approval_status: approvalStatus,
        },
      },
    });
    if (error) return { error: error.message, needsEmail: false };

    if (data.session) {
      await supabase
        .from('profiles')
        .update({
          full_name: profile.full_name,
          role: profile.role,
          approval_status: approvalStatus,
        })
        .eq('id', data.session.user.id);
      await supabase.auth.signOut();
      return { error: null, needsEmail: false };
    }
    return { error: null, needsEmail: true };
  } catch (e: any) {
    return { error: e?.message ?? 'Sign up failed.', needsEmail: false };
  } finally {
    ignoreEvents = false;
  }
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const msg = /invalid login/i.test(error.message)
      ? 'Wrong email or password.'
      : error.message;
    return { error: msg };
  }
  emit({ notice: null });
  await applySession(data.session);
  if (!state.session) return { error: state.notice ?? 'Sign in failed.' };
  return { error: null };
}

export async function signOut() {
  try {
    await supabase.auth.signOut();
  } finally {
    emit({
      session: null,
      user: null,
      profile: null,
      isPendingTeacher: false,
      isRejectedTeacher: false,
      notice: null,
    });
  }
}

export async function changePassword(newPassword: string) {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return { error: error?.message ?? null };
}

export async function sendPasswordResetCode(email: string, redirectTo?: string) {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      redirectTo ? { redirectTo } : undefined
    );
    if (error) {
      return { error: `Supabase error: ${error.message}` };
    }
    return { error: null };
  } catch (e: any) {
    return { error: e?.message ?? 'Network error while requesting reset code.' };
  }
}

export async function verifyResetCodeAndUpdatePassword(
  email: string,
  token: string,
  newPassword: string
) {
  ignoreEvents = true;
  try {
    const cleanEmail = email.trim();
    const cleanToken = token.trim();

    let verified = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: 'recovery',
    });

    if (verified.error || !verified.data.session) {
      verified = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanToken,
        type: 'email',
      });
    }

    if (verified.error || !verified.data.session) {
      return {
        error: verified.error?.message ?? 'Invalid or expired code. Please check your email.',
      };
    }

    const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword });
    if (pwErr) return { error: pwErr.message };

    await applySession(verified.data.session);
    return { error: null };
  } catch (e: any) {
    return { error: e?.message ?? 'Could not reset password.' };
  } finally {
    ignoreEvents = false;
  }
}