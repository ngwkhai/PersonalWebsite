import { unstable_rethrow } from 'next/navigation';
import { redis, SETTINGS_KEY } from '@/lib/rate-limit';

/**
 * Settings changed from the admin at runtime, kept in one Redis hash so they
 * apply on the next request with no redeploy. Every field has a default that
 * matches how the site behaved before the admin existed, so a missing or
 * unreadable hash changes nothing.
 */
export type Settings = {
  /** Off: /api/chat answers 503 and the dock says the assistant is not on. */
  chatEnabled: boolean;
  /** Off: /api/match answers 503, cached results included. */
  matchEnabled: boolean;
  /** Overrides AI_DAILY_BUDGET_USD when set. */
  budgetUsd: number | null;
  /** The daily cron emails a summary to CONTACT_EMAIL when something happened. */
  digestEmail: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  chatEnabled: true,
  matchEnabled: true,
  budgetUsd: null,
  digestEmail: false,
};

const flag = (value: unknown, fallback: boolean) =>
  value === undefined || value === null
    ? fallback
    : value === true || value === 'true' || value === 1 || value === '1';

export async function getSettings(): Promise<Settings> {
  if (!redis) return DEFAULT_SETTINGS;
  try {
    const raw = (await redis.hgetall<Record<string, unknown>>(SETTINGS_KEY)) ?? {};
    const budget = Number(raw.budgetUsd);
    return {
      chatEnabled: flag(raw.chatEnabled, true),
      matchEnabled: flag(raw.matchEnabled, true),
      budgetUsd: Number.isFinite(budget) && budget > 0 ? budget : null,
      digestEmail: flag(raw.digestEmail, false),
    };
  } catch (error) {
    // Never swallow Next's own signals (a prerender bailing out to dynamic).
    unstable_rethrow(error);
    // Failing open keeps the site as it was; the budget ceiling still holds.
    console.error('[settings] read failed', error);
    return DEFAULT_SETTINGS;
  }
}

export async function updateSettings(patch: Partial<Settings>) {
  if (!redis) throw new Error('Redis is not configured');
  const { budgetUsd, ...flags } = patch;
  const set: Record<string, string> = {};
  for (const [key, value] of Object.entries(flags)) set[key] = String(value);
  if (budgetUsd !== undefined && budgetUsd !== null) set.budgetUsd = String(budgetUsd);
  if (Object.keys(set).length > 0) await redis.hset(SETTINGS_KEY, set);
  if (budgetUsd === null) await redis.hdel(SETTINGS_KEY, 'budgetUsd');
}
