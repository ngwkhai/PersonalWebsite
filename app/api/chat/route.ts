import { after } from 'next/server';
import { convertToModelMessages, generateId, stepCountIs, streamText, type UIMessage } from 'ai';
import { z } from 'zod';
import { openai, MODELS, estimateCost } from '@/lib/ai/models';
import { systemPrompt } from '@/lib/ai/prompt';
import { buildTools } from '@/lib/ai/tools';
import {
  guardAiRequest,
  recordSpend,
  chatBurstLimit,
  chatDailyLimit,
  redis,
} from '@/lib/rate-limit';
import { locales } from '@/i18n/routing';
import { getSettings } from '@/lib/settings';
import { logChatTurn, logError, requestContext, type ChatTurnLog } from '@/lib/log';

export const maxDuration = 30;

const MAX_MESSAGES = 24;
const MAX_CHARS = 2000;

const body = z.object({
  /** The chat id useChat sends; it groups turns into one conversation in the admin. */
  id: z.string().min(1).max(100).optional(),
  messages: z.array(z.unknown()).max(MAX_MESSAGES),
  locale: z.enum(locales).default('en'),
});

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return Response.json({ error: 'unconfigured' }, { status: 503 });
  }

  // Rate limiting is not optional in production. Without Redis there is no
  // ceiling on spend, so the route refuses to serve rather than run unmetered.
  if (process.env.NODE_ENV === 'production' && !redis) {
    console.error('[chat] Upstash is not configured; refusing to serve unmetered requests');
    return Response.json({ error: 'unconfigured' }, { status: 503 });
  }

  // Switched off from the admin. The dock already knows how to say so.
  if (!(await getSettings()).chatEnabled) {
    return Response.json({ error: 'unconfigured', paused: true }, { status: 503 });
  }

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'bad_request' }, { status: 400 });

  const messages = parsed.data.messages as UIMessage[];
  const locale = parsed.data.locale;
  const sessionId = parsed.data.id;

  const started = Date.now();
  const context = requestContext(request.headers);
  const last = messages.at(-1);
  // After a client-side tool runs, the client sends the thread back with the
  // assistant message last, to let the agent finish the same answer.
  const continuation = last?.role === 'assistant';
  const question =
    [...messages]
      .reverse()
      .find((message) => message.role === 'user')
      ?.parts.filter((part) => part.type === 'text')
      .map((part) => part.text)
      .join('') ?? '';
  // The id the answer will carry in the browser, which is what a 👍/👎 on it
  // refers back to. A continuation keeps the id of the message it continues.
  const responseId = continuation && last ? last.id : generateId();

  const log = (entry: Partial<ChatTurnLog> & Pick<ChatTurnLog, 'status'>) => {
    if (!sessionId) return;
    after(() =>
      logChatTurn({
        sessionId,
        messageId: responseId,
        locale,
        context,
        question,
        continuation,
        ...entry,
      }),
    );
  };

  // Cap input length before anything is billed.
  const characters = messages.reduce(
    (total, message) =>
      total +
      message.parts.reduce((sum, part) => sum + (part.type === 'text' ? part.text.length : 0), 0),
    0,
  );
  if (characters > MAX_CHARS * MAX_MESSAGES) {
    log({ status: 'too_long' });
    return Response.json({ error: 'too_long' }, { status: 413 });
  }

  const guard = await guardAiRequest(request.headers, [chatBurstLimit, chatDailyLimit]);
  if (!guard.ok) {
    log({ status: guard.reason });
    return Response.json({ error: guard.reason }, { status: 429 });
  }

  const modelMessages = await convertToModelMessages(messages);

  // Registered now, while the request is in scope, and fed when the stream
  // settles. The timeout covers a stream that never reports either way.
  let settle: (entry: Partial<ChatTurnLog> & Pick<ChatTurnLog, 'status'>) => void = () => {};
  const settled = new Promise<Partial<ChatTurnLog> & Pick<ChatTurnLog, 'status'>>((resolve) => {
    settle = resolve;
    setTimeout(() => resolve({ status: 'error', answer: null }), maxDuration * 1000);
  });
  if (sessionId) {
    after(async () =>
      logChatTurn({
        sessionId,
        messageId: responseId,
        locale,
        context,
        question,
        continuation,
        ...(await settled),
      }),
    );
  }

  const result = streamText({
    model: openai(MODELS.chat),
    system: systemPrompt(locale),
    messages: modelMessages,
    tools: buildTools(locale),
    // Enough for search → refine → answer, or search → show → answer. Beyond
    // that the agent is looping rather than working.
    stopWhen: stepCountIs(6),
    maxOutputTokens: 1200,
    // temperature is deliberately absent: the GPT-5.6 models are reasoning
    // models and the SDK warns that they ignore it. Setting it implied a
    // control over output variance that does not exist.
    onFinish: async ({ usage, text, toolCalls, toolResults }) => {
      const cost = estimateCost(MODELS.chat, usage);
      await recordSpend(cost);
      settle({
        status: 'ok',
        answer: text,
        tools: toolCalls.map((call) => ({ name: call.toolName, input: call.input })),
        sources: toolResults.flatMap((result) =>
          result.toolName === 'searchKnowledge'
            ? (
                (result.output as { passages?: { url: string; title?: string }[] }).passages ?? []
              ).map(({ url, title }) => ({ url, title }))
            : [],
        ),
        model: MODELS.chat,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        cachedTokens: usage.inputTokenDetails?.cacheReadTokens,
        costUsd: cost,
        latencyMs: Date.now() - started,
      });
    },
    onError: ({ error }) => {
      console.error('[chat] stream failed', error);
      settle({ status: 'error', latencyMs: Date.now() - started });
      after(() => logError('chat', error));
    },
    onAbort: () => {
      settle({
        status: 'error',
        answer: '(khách dừng câu trả lời)',
        latencyMs: Date.now() - started,
      });
    },
  });

  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    generateMessageId: () => responseId,
  });
}
