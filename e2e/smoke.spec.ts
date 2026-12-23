import { expect, test } from '@playwright/test';

test('loads the page and draws the board without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('./');

  await expect(page.getByRole('heading', { name: 'Snake AI' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Snake board' })).toHaveAttribute('width', '480');
  expect(errors).toEqual([]);
});
