import { test, expect } from '@playwright/test';

test('Android Chrome can install ybar and navigate a worker session', async ({ page, context }, testInfo) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const session = await context.newCDPSession(page);
  const { errors, data } = await session.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  expect(JSON.parse(data!).display).toBe('standalone');
  expect((await session.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);

  await page.getByLabel('Email address').fill('worker1@ybar.com');
  await page.getByLabel('Password').fill('worker123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/worker');
  await expect(page.getByRole('heading', { name: 'Worker Dashboard' })).toBeVisible();
  await testInfo.attach('Android worker dashboard', { body: await page.screenshot({ path: testInfo.outputPath('worker-dashboard.png') }), contentType: 'image/png' });
  await page.reload();
  await page.getByRole('button', { name: 'Navigation menu' }).click();
  await page.getByRole('link', { name: 'My Tasks', exact: true }).click();
  await expect(page).toHaveURL('/worker/my-tasks');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'You are offline' })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole('link', { name: 'Try again' }).click();
  await expect(page).toHaveURL('/worker');
});
