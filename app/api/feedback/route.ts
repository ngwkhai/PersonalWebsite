import { after } from 'next/server';
import { z } from 'zod';
import { logFeedback } from '@/lib/log';
import { clientKey, feedbackLimit } from '@/lib/rate-limit';

const body = z.object({
  sessionId: z.string().min(1).max(100),
  messageId: z.string().min(1).max(100),
  rating: z.union([z.literal(1), z.literal(-1)]),
});

/** A 👍 or 👎 on one of the agent's answers. */
export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'bad_request' }, { status: 400 });

  if (feedbackLimit && !(await feedbackLimit.limit(clientKey(request.headers))).success) {
    return Response.json({ error: 'rate' }, { status: 429 });
  }

  after(() => logFeedback(parsed.data));
  return new Response(null, { status: 204 });
}
