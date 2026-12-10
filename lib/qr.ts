// The QR code carries the event code and, in Anti-proxy mode, a token that
// changes every 30 seconds. Everything else (is the event open? has it
// started? is this student allowed?) is checked by the database, so a forged
// or edited QR can never change the rules.
export type QRPayload = { v: 1 | 2; event: string; t?: string };

export function buildQRPayload(eventCode: string, token?: string | null): string {
  const payload: QRPayload = token
    ? { v: 2, event: eventCode.trim().toUpperCase(), t: token }
    : { v: 1, event: eventCode.trim().toUpperCase() };
  return JSON.stringify(payload);
}

export type ParseQRResult =
  | { ok: true; code: string; token?: string }
  | { ok: false; message: string };

// Accepts the JSON QR payload, or a plain event code typed by the student.
export function parseQRPayload(raw: string): ParseQRResult {
  const text = (raw ?? '').trim();
  if (!text) return { ok: false, message: 'Empty QR code.' };

  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      const okVersion = parsed?.v === 1 || parsed?.v === 2;
      if (!okVersion || typeof parsed.event !== 'string' || !parsed.event.trim()) {
        return { ok: false, message: 'This is not an attendance QR code.' };
      }
      const r = finish(parsed.event);
      if (!r.ok) return r;
      const token = typeof parsed.t === 'string' ? parsed.t.trim().toUpperCase() : undefined;
      return { ...r, token: token || undefined };
    } catch {
      return { ok: false, message: 'Invalid QR code.' };
    }
  }
  return finish(text);
}

function finish(code: string): { ok: true; code: string } | { ok: false; message: string } {
  const c = code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,30}$/.test(c)) {
    return { ok: false, message: 'This is not an attendance QR code.' };
  }
  return { ok: true, code: c };
}
