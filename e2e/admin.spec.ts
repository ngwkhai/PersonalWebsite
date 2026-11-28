import { test, expect } from '@playwright/test';

/**
 * The gate runs everywhere. Signing in needs a real credential, which only
 * exists when ADMIN_E2E_PASSWORD is set alongside the server's ADMIN_* values —
 * and Redis, since production refuses sign-in without a rate limit.
 *
 * Desktop only: every sign-in attempt counts against the real limiter, and
 * running the same attempts twice per run would spend the allowance for
 * nothing.
 */
test.skip(({ isMobile }) => isMobile, 'the gate does not vary by viewport');

test('the admin redirects to sign-in and is never indexed', async ({ page, request }) => {
  const response = await request.get('/admin/chats', { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers()['location']).toContain('/admin/login?next=%2Fadmin%2Fchats');
  expect(response.headers()['x-robots-tag']).toContain('noindex');

  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
});

test('the public site is untouched by the admin gate', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/en$/);
});

test.describe('signing in', () => {
  const password = process.env.ADMIN_E2E_PASSWORD;
  const username = process.env.ADMIN_USERNAME;
  const hasRedis = Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
  );
  test.skip(!password || !username || !hasRedis, 'needs ADMIN_E2E_PASSWORD, ADMIN_* and Redis');
  test.describe.configure({ mode: 'serial' });

  test('a wrong password is refused without saying which field was wrong', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByLabel('Tên đăng nhập').fill(username!);
    await page.getByLabel('Mật khẩu').fill('definitely-not-it');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(
      'Tên đăng nhập hoặc mật khẩu không đúng.',
    );
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('the right one opens the admin, and signing out closes it', async ({ page, context }) => {
    await page.goto('/admin/login');
    await page.getByLabel('Tên đăng nhập').fill(username!);
    await page.getByLabel('Mật khẩu').fill(password!);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.getByRole('heading', { name: 'Tổng quan', level: 1 })).toBeVisible();

    // Every section renders for a signed-in admin, even with an empty or absent
    // database (the suite runs with DATABASE_URL blanked).
    for (const [path, heading] of [
      ['/admin/chats', 'Hội thoại'],
      ['/admin/matches', 'Phân tích JD'],
      ['/admin/inbox', 'Hộp thư'],
      ['/admin/events', 'Hành vi'],
      ['/admin/system', 'Hệ thống'],
      ['/admin/insights', 'Insights'],
      ['/admin/export', 'Tải dữ liệu'],
      ['/admin/settings', 'Cài đặt'],
      ['/admin?range=30', 'Tổng quan'],
    ] as const) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
    }

    const cookie = (await context.cookies()).find((c) => c.name === 'admin_session');
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/admin' });

    await page.getByRole('button', { name: 'Đăng xuất' }).filter({ visible: true }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login$/);
  });
});
