import { expect, test } from '@playwright/test';

test('loads the page and draws the board without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('./');

  await expect(page.getByRole('heading', { name: 'Snake AI' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Snake board' })).toHaveAttribute('width', '480');
  expect(errors).toEqual([]);
});

test('plays from the first key press to game over and starts again', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Play yourself' }).click();
  const status = page.getByRole('status');
  await expect(status).toContainText('to start');

  // Heading up from the middle, the snake reaches the wall on its own.
  await page.keyboard.press('ArrowUp');
  await expect(status).toContainText('Game over');

  await page.keyboard.press('Space');
  await expect(status).toContainText('to pause');
  await page.keyboard.press('Space');
  await expect(status).toContainText('Paused');
});

test('trains the network in the background and shows its progress', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./');
  await expect(page.getByRole('status')).toContainText('untrained');

  await page.getByRole('button', { name: 'Start training' }).click();
  await expect(page.getByText(/^Generation \d+: best \d+/)).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Pause training' }).click();

  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByText('No generations yet')).toBeVisible();
  expect(errors).toEqual([]);
});
