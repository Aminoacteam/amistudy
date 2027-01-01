import type { SecretPayload, ToneMode } from './types';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function createSecretShareUrl(payload: SecretPayload): string {
  const json = JSON.stringify({
    z: payload.zh.slice(0, 120),
    f: payload.from.slice(0, 24),
    m: payload.mode,
  });
  const encoded = toBase64Url(json);
  const url = new URL(window.location.href);
  url.searchParams.set('secret', encoded);
  url.hash = '';
  return url.toString();
}

export function readSecretFromUrl(): SecretPayload | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('secret');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(raw)) as { z?: string; f?: string; m?: string };
    if (!parsed.z || typeof parsed.z !== 'string') return null;
    const mode: ToneMode =
      parsed.m === 'tone' || parsed.m === 'tone2' || parsed.m === 'normal'
        ? parsed.m
        : 'normal';
    return {
      zh: parsed.z,
      from: typeof parsed.f === 'string' && parsed.f.trim() ? parsed.f.trim() : '神秘好友',
      mode,
    };
  } catch {
    return null;
  }
}

export function clearSecretFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.delete('secret');
  window.history.replaceState({}, '', url.toString());
}
