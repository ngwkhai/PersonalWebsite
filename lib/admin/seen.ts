import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { redis } from '@/lib/rate-limit';
import type { Unseen } from './queries';

/**
 * When you last opened each section, so the navigation can count what is new
 * since then. Kept in Redis: one small hash, read on every admin page.
 */

const KEY = 'admin:seen';
export type Section = keyof Unseen;

export async function getSeen(): Promise<Record<Section, number>> {
  const empty = { chats: 0, matches: 0, inbox: 0, system: 0 };
  if (!redis) return empty;
  try {
    const stored = (await redis.hgetall<Record<string, number | string>>(KEY)) ?? {};
    return {
      chats: Number(stored.chats ?? 0),
      matches: Number(stored.matches ?? 0),
      inbox: Number(stored.inbox ?? 0),
      system: Number(stored.system ?? 0),
    };
  } catch (error) {
    unstable_rethrow(error);
    return empty;
  }
}

export async function markSeen(section: Section) {
  if (!redis) return;
  try {
    await redis.hset(KEY, { [section]: Date.now() });
  } catch (error) {
    console.error('[admin] markSeen failed', error);
  }
}
