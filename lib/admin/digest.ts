import 'server-only';
import { Resend } from 'resend';
import { sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { SITE_URL } from '@/lib/site';
import type { Snapshot } from './snapshot';
import { fmtDay, fmtInt, fmtUsd } from './format';

/**
 * The daily summary email. Sent only when something happened, because an
 * email that says "nothing today" every day trains you to ignore all of them.
 */

async function topQuestions(day: string, limit = 5) {
  if (!db) return [];
  const result = await db.execute<{ question: string }>(sql`
    select question from chat_turns
    where created_at >= ${day}::date and created_at < (${day}::date + 1) and question <> ''
    order by created_at limit ${limit}
  `);
  return result.rows.map((row) => row.question);
}

export function hasNews(snapshot: Snapshot) {
  const a = snapshot.activity;
  return a.chatSessions + a.matches + a.contacts + a.errors > 0;
}

export async function sendDigest(
  snapshot: Snapshot,
  { force = false }: { force?: boolean } = {},
): Promise<'sent' | 'quiet' | 'unconfigured'> {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_EMAIL;
  if (!apiKey || !to) return 'unconfigured';
  // A test send from the settings page goes out even on a quiet day.
  if (!force && !hasNews(snapshot)) return 'quiet';

  const a = snapshot.activity;
  const questions = await topQuestions(snapshot.day);
  const admin = `${SITE_URL}/admin`;
  const lines = [
    `Tóm tắt ngày ${fmtDay(snapshot.day)} (UTC)`,
    '',
    snapshot.analytics
      ? `Truy cập: ${fmtInt(snapshot.analytics.visitors)} khách, ${fmtInt(snapshot.analytics.pageviews)} lượt xem`
      : 'Truy cập: không đọc được Vercel Analytics',
    `Chatbot: ${a.chatSessions} phiên, ${a.chatTurns} câu hỏi${a.disliked ? `, ${a.disliked} lần 👎` : ''}`,
    `Phân tích JD: ${a.matches}`,
    `Tin nhắn liên hệ: ${a.contacts}`,
    `Lỗi: ${a.errors}`,
    `Chi phí AI: ${fmtUsd(a.aiCost)}`,
    ...(questions.length
      ? ['', 'Một số câu hỏi:', ...questions.map((q) => `• ${q.slice(0, 160)}`)]
      : []),
    '',
    `Xem chi tiết: ${admin}`,
  ];

  const { error } = await new Resend(apiKey).emails.send({
    from: process.env.CONTACT_FROM ?? 'Portfolio <onboarding@resend.dev>',
    to,
    subject: `[Portfolio] ${fmtDay(snapshot.day)}: ${a.chatSessions} chat · ${a.matches} JD · ${a.contacts} tin nhắn${a.errors ? ` · ${a.errors} lỗi` : ''}`,
    text: lines.join('\n'),
  });
  if (error) throw new Error(error.message);
  return 'sent';
}
