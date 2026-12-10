const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
  const v = email.trim();
  if (!v) return 'Email is required.';
  if (v.length > 120 || !EMAIL_RE.test(v)) return 'Enter a valid email address.';
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password needs at least one letter and one number.';
  }
  return null;
}

export function validateName(name: string): string | null {
  const v = name.trim();
  if (v.length < 2) return 'Enter your full name.';
  if (v.length > 60) return 'Name is too long (max 60 characters).';
  return null;
}

export function validateEventCode(code: string): string | null {
  if (!/^[A-Z0-9-]{4,30}$/.test(code.trim().toUpperCase())) {
    return 'Event code: 4-30 letters, numbers or dashes.';
  }
  return null;
}

// 0 (weak) .. 4 (strong), used by the password strength bar
export function passwordStrength(p: string): number {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) s++;
  return s;
}
