import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { createTask, credentials, demoAccount, photo } from './fixtures';

test('Android Chrome can install ybar and navigate a worker session', async ({ page, context }, testInfo) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const session = await context.newCDPSession(page);
  const { errors, data } = await session.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  expect(JSON.parse(data!).display).toBe('standalone');
  expect((await session.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);

  await page.getByLabel('Email address').fill(demoAccount('worker').email);
  await page.getByLabel('Password').fill(demoAccount('worker').password);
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

test('a mobile worker submits a photo and video and sees the recorded payment', async ({ page, browser, baseURL, request }) => {
  const { job, task } = await createTask(request);
  await credentials(page.request, 'worker');
  await page.goto('/worker/jobs');
  await page.locator('select').selectOption(String(job.id));
  await page.getByRole('button', { name: 'Accept Task' }).click();
  await page.getByRole('heading', { name: task.title, exact: true }).click();

  const video = {
    name: 'field-clip.mp4', mimeType: 'video/mp4',
    buffer: await readFile(new URL('./media/field-clip.mp4', import.meta.url)),
  };
  const notes = 'The east entrance is open.';
  await page.locator('textarea').fill(notes);
  await page.locator('input[type="file"]').setInputFiles([photo, video]);
  await page.getByRole('button', { name: 'Submit Task', exact: true }).click();
  await expect(page).toHaveURL('/worker/my-tasks');

  const reviewer = await browser.newPage({ baseURL });
  try {
    await credentials(reviewer.request, 'admin');
    await reviewer.goto('/admin/review');
    await reviewer.getByRole('heading', { name: task.title, exact: true }).click();
    await expect(reviewer.getByText(notes, { exact: true })).toBeVisible();
    const player = reviewer.locator('video[controls]');
    await expect(player).toBeVisible();
    await player.evaluate(element => (element as HTMLVideoElement).play());
    await expect.poll(() => player.evaluate(element => (element as HTMLVideoElement).ended)).toBe(true);
    expect(await player.evaluate(element => (element as HTMLVideoElement).videoWidth)).toBe(32);
    const files = reviewer.locator('a[href^="/api/tasks/files/"]');
    await expect(files).toHaveCount(2);
    for (const [extension, original] of [['.png', photo], ['.mp4', video]] as const) {
      const link = files.filter({ hasText: extension });
      const href = await link.getAttribute('href');
      expect(href).toBeTruthy();
      const received = await reviewer.request.get(href!);
      await expect(received).toBeOK();
      expect(received.headers()['content-type']).toBe(original.mimeType);
      expect(await received.body()).toEqual(original.buffer);
    }

    await reviewer.getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(reviewer.getByRole('heading', { name: task.title, exact: true })).toHaveCount(0);
    await reviewer.goto('/admin/payments');
    const payment = reviewer.getByRole('row').filter({ hasText: task.title });
    await expect(payment.getByText('pending', { exact: true })).toBeVisible();
    await payment.getByRole('button', { name: 'Mark Paid' }).click();
    await expect(payment.getByText('paid', { exact: true })).toBeVisible();
  } finally {
    await reviewer.close();
  }

  await page.goto('/worker/payments');
  const payment = page.getByRole('row').filter({ hasText: task.title });
  await expect(payment).toHaveCount(1);
  await expect(payment.getByText('$20.00', { exact: true })).toBeVisible();
  await expect(payment.getByText('paid', { exact: true })).toBeVisible();
});
