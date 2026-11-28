import 'server-only';
import { sql } from 'drizzle-orm';
import { unstable_rethrow } from 'next/navigation';
import { db } from '@/lib/db';
import { redis } from '@/lib/rate-limit';

export type Check = {
  key: string;
  label: string;
  state: 'ok' | 'missing' | 'error';
  note: string;
};

const present = (...names: string[]) => names.every((name) => Boolean(process.env[name]?.trim()));

async function databaseCheck(): Promise<Check> {
  const base = { key: 'db', label: 'Cơ sở dữ liệu (Neon)' };
  if (!db)
    return { ...base, state: 'missing', note: 'Chưa đặt DATABASE_URL — log sẽ không được ghi.' };
  try {
    const result = await db.execute<{ migrated: string | null }>(
      sql`select to_regclass('public.chat_turns')::text as migrated`,
    );
    return result.rows[0]?.migrated
      ? { ...base, state: 'ok', note: 'Đã kết nối, bảng đã tạo.' }
      : { ...base, state: 'error', note: 'Đã kết nối nhưng chưa migrate. Chạy pnpm db:migrate.' };
  } catch (error) {
    unstable_rethrow(error);
    return {
      ...base,
      state: 'error',
      note: `Không kết nối được: ${(error as Error).message.slice(0, 120)}`,
    };
  }
}

async function redisCheck(): Promise<Check> {
  const base = { key: 'redis', label: 'Redis (Upstash)' };
  if (!redis)
    return {
      ...base,
      state: 'missing',
      note: 'Chưa cấu hình — chat, match và đăng nhập đều bị khóa ở production.',
    };
  try {
    await redis.ping();
    return { ...base, state: 'ok', note: 'Rate limit và ngân sách AI đang hoạt động.' };
  } catch (error) {
    unstable_rethrow(error);
    return {
      ...base,
      state: 'error',
      note: `Không kết nối được: ${(error as Error).message.slice(0, 120)}`,
    };
  }
}

function envCheck(key: string, label: string, names: string[], ok: string, missing: string): Check {
  return present(...names)
    ? { key, label, state: 'ok', note: ok }
    : { key, label, state: 'missing', note: missing };
}

export async function healthChecks(): Promise<Check[]> {
  const [database, cache] = await Promise.all([databaseCheck(), redisCheck()]);
  return [
    database,
    cache,
    envCheck(
      'openai',
      'OpenAI',
      ['OPENAI_API_KEY'],
      'Đã có API key.',
      'Thiếu OPENAI_API_KEY — chatbot và match tắt.',
    ),
    envCheck(
      'resend',
      'Email (Resend)',
      ['RESEND_API_KEY', 'CONTACT_EMAIL'],
      'Form liên hệ và email thông báo dùng được.',
      'Thiếu RESEND_API_KEY hoặc CONTACT_EMAIL.',
    ),
    envCheck(
      'analytics',
      'Vercel Web Analytics API',
      ['VERCEL_TOKEN', 'VERCEL_PROJECT_ID'],
      'Sẵn sàng đọc số liệu truy cập.',
      'Thiếu VERCEL_TOKEN hoặc VERCEL_PROJECT_ID.',
    ),
    envCheck(
      'privacy',
      'Ẩn danh hóa IP',
      ['IP_HASH_SECRET'],
      'IP được băm trước khi lưu.',
      'Thiếu IP_HASH_SECRET — sẽ không lưu mã khách truy cập.',
    ),
    envCheck(
      'cron',
      'Cron hằng ngày',
      ['CRON_SECRET'],
      'Cron được bảo vệ bằng secret.',
      'Thiếu CRON_SECRET — cron sẽ từ chối chạy.',
    ),
  ];
}
