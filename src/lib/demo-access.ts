export interface DemoAccount {
  label: string;
  role: string;
  email: string;
  password: string;
  description?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function boundedText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized.length > 0 && normalized.length <= maxLength ? normalized : null;
}

/**
 * Demo credentials are intentionally opt-in and public in the browser bundle.
 * Only disposable, least-privilege users in an isolated sandbox may be configured.
 */
export function parseDemoAccounts(enabled: string | undefined, raw: string | undefined): DemoAccount[] {
  if (enabled?.trim().toLowerCase() !== 'true' || !raw?.trim()) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const accounts: DemoAccount[] = [];
    const seenEmails = new Set<string>();

    for (const item of parsed.slice(0, 12)) {
      if (!isRecord(item)) continue;
      const label = boundedText(item.label, 64);
      const role = boundedText(item.role, 48);
      const email = boundedText(item.email, 254)?.toLowerCase() ?? null;
      const password = boundedText(item.password, 256);
      const description = item.description === undefined ? undefined : boundedText(item.description, 140);

      if (!label || !role || !email || !password || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
      if (item.description !== undefined && description === null) continue;
      if (seenEmails.has(email)) continue;

      seenEmails.add(email);
      accounts.push({ label, role, email, password, ...(description ? { description } : {}) });
    }

    return accounts;
  } catch {
    return [];
  }
}

export const demoAccounts = parseDemoAccounts(
  import.meta.env.VITE_DEMO_ACCESS_ENABLED,
  import.meta.env.VITE_DEMO_ACCOUNTS_JSON,
);
