/**
 * Single-Owner Allowlist Guard (Client & Server safe)
 *
 * Reads optional OWNER_GOOGLE_EMAIL / VITE_OWNER_GOOGLE_EMAIL and
 * OWNER_GOOGLE_SUB / VITE_OWNER_GOOGLE_SUB without hardcoding any unverified email.
 */

export interface OwnerIdentityInput {
  email?: string | null;
  googleSub?: string | null;
  provider?: string | null;
}

export interface OwnerAllowlistCheckResult {
  allowed: boolean;
  mode: 'enforced' | 'unconfigured_open';
  reason?: string;
}

function readEnvValue(keys: string[], env?: Record<string, string | undefined>): string {
  const procEnv = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  for (const k of keys) {
    const fromArg = env?.[k];
    if (typeof fromArg === 'string' && fromArg.trim()) return fromArg.trim();
    if (procEnv && typeof procEnv[k] === 'string' && procEnv[k]!.trim()) {
      return procEnv[k]!.trim();
    }
    try {
      const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> })?.env;
      const v = metaEnv?.[k];
      if (typeof v === 'string' && v.trim()) return v.trim();
    } catch {
      // Ignore outside Vite/ESM module env
    }
  }
  return '';
}

export function getConfiguredOwnerAllowlist(env?: Record<string, string | undefined>): {
  emails: string[];
  subs: string[];
  configured: boolean;
} {
  const rawEmails = readEnvValue(['OWNER_GOOGLE_EMAIL', 'VITE_OWNER_GOOGLE_EMAIL'], env);
  const rawSubs = readEnvValue(['OWNER_GOOGLE_SUB', 'VITE_OWNER_GOOGLE_SUB'], env);
  const emails = rawEmails
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const subs = rawSubs
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    emails,
    subs,
    configured: emails.length > 0 || subs.length > 0,
  };
}

export function evaluateOwnerIdentity(
  identity: OwnerIdentityInput,
  env?: Record<string, string | undefined>
): OwnerAllowlistCheckResult {
  const { emails, subs, configured } = getConfiguredOwnerAllowlist(env);
  if (!configured) {
    return { allowed: true, mode: 'unconfigured_open' };
  }

  const email = (identity.email || '').trim().toLowerCase();
  const sub = (identity.googleSub || '').trim();

  if (subs.length > 0) {
    if (!sub || !subs.includes(sub)) {
      return {
        allowed: false,
        mode: 'enforced',
        reason: 'Unauthorized: Google subject ID does not match the configured owner account.',
      };
    }
  }

  if (emails.length > 0) {
    if (!email || !emails.includes(email)) {
      return {
        allowed: false,
        mode: 'enforced',
        reason: `Unauthorized: "${identity.email || 'unknown account'}" is not on the Yashwanth Hub owner allowlist.`,
      };
    }
  }

  return { allowed: true, mode: 'enforced' };
}
