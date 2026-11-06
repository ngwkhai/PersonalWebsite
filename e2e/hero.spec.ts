import { test, expect } from '@playwright/test';
import { profile } from '../content/cv';

test.describe('the restore signature', () => {
  test('server-renders the correctly spelled name', async ({ request }) => {
    // Crawlers and no-JS readers must never receive the stripped spelling.
    const html = await (await request.get('/vi')).text();
    expect(html).toContain('Nguyễn Đình Khải');
    expect(html).not.toContain('Nguyen Dinh Khai</span>');
  });

  test('exposes the accented name to assistive technology', async ({ page }) => {
    await page.goto('/vi');
    // textContent would include the aria-hidden per-glyph spans, which have no
    // spaces between words. The accessible name is what actually gets read,
    // and it comes from the sr-only span.
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Nguyễn Đình Khải');
  });

  test('does not animate under prefers-reduced-motion', async ({ page }) => {
    // The project config sets reducedMotion: 'reduce', so no glyph should ever
    // be shown stripped — the name is complete from the first frame.
    await page.goto('/vi');
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toHaveAccessibleName('Nguyễn Đình Khải');
    await expect(heading).toContainText('Nguyễn Đình Khải');
  });

  test('writes the name given names first for English and French readers', async ({ page }) => {
    for (const locale of ['en', 'fr']) {
      await page.goto(`/${locale}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(profile.name);
    }
  });
});
