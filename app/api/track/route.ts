import { after } from 'next/server';
import { z } from 'zod';
import { locales } from '@/i18n/routing';
import { logEvent, requestContext } from '@/lib/log';
import { clientKey, trackLimit } from '@/lib/rate-limit';
import { referrerHost } from '@/lib/privacy';
import { TRACK_EVENTS } from '@/lib/track-events';

const body = z.object({
  name: z.enum(TRACK_EVENTS),
  path: z.string().max(300).nullish(),
  locale: z.enum(locales).nullish().catch(null),
  referrer: z.string().max(500).nullish(),
  props: z
    .record(z.string().max(40), z.union([z.string().max(200), z.number(), z.boolean()]))
    .refine((value) => Object.keys(value).length <= 8)
    .nullish(),
});

const noContent = () => new Response(null, { status: 204 });

/**
 * Accepts activity beacons. Always answers 204 — even to a malformed or
 * rate-limited beacon — because nothing on the page waits for or reads the
 * answer, and a different status would only tell a script which inputs work.
 */
export async function POST(request: Request) {
  // sendBeacon posts text/plain, so the body is parsed by hand.
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return noContent();

  const context = requestContext(request.headers);
  if (context.device === 'bot') return noContent();

  if (trackLimit && !(await trackLimit.limit(clientKey(request.headers))).success) {
    return noContent();
  }

  const { name, path, locale, referrer, props } = parsed.data;
  const ownHost = new URL(request.url).hostname;
  after(() =>
    logEvent({
      name,
      path,
      locale,
      props,
      referrer: referrerHost(referrer, ownHost),
      context,
    }),
  );
  return noContent();
}
