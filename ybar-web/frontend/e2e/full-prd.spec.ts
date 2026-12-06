import { test, expect } from '@playwright/test';
import { createTask } from './fixtures';

test.describe('2017 requirements beyond the online release @full-prd', () => {
  test('an agreement expires when the job closes', async ({ request }) => {
    const { admin, worker, job, task } = await createTask(request);
    await expect(await request.post(`/api/tasks/${task.id}/assign`, { headers: worker.headers })).toBeOK();
    await expect(await request.put(`/api/jobs/${job.id}`, { headers: admin.headers,
      data: { start_date: '2020-01-01', end_date: '2020-01-02' } })).toBeOK();
    const late = await request.post(`/api/tasks/${task.id}/submit`, {
      headers: worker.headers, multipart: { submission_data: 'After closing' },
    });
    expect(late.status(), 'A closed job should reject a late submission').toBe(409);
  });

  test('a worker can submit a sound recording', async ({ request }) => {
    const { worker, task } = await createTask(request);
    await expect(await request.post(`/api/tasks/${task.id}/assign`, { headers: worker.headers })).toBeOK();
    // A silent mono 8 kHz, 16-bit PCM WAV containing one audio sample.
    const wav = Buffer.from('524946462600000057415645666d74201000000001000100401f0000803e00000200100064617461020000000000', 'hex');
    const audio = await request.post(`/api/tasks/${task.id}/submit`, {
      headers: worker.headers, multipart: { files: { name: 'sample.wav', mimeType: 'audio/wav', buffer: wav } },
    });
    expect(audio.status(), 'The server should accept an audio observation').toBe(200);
  });

  test('a field note survives closing the page offline and reconnecting', async ({ page, context, request }) => {
    const { task, worker } = await createTask(request);
    await expect(await request.post(`/api/tasks/${task.id}/assign`, { headers: worker.headers })).toBeOK();
    await expect(await page.request.post('/api/auth/login', { data: { email: 'worker1@ybar.com', password: 'worker123' } })).toBeOK();
    const url = `/worker/tasks/${task.id}`;
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await expect(page.locator('textarea')).toBeVisible();
    await context.setOffline(true);
    await page.locator('textarea').fill('Reading recorded offline');
    await page.close();
    await context.setOffline(false);
    const reopened = await context.newPage();
    await reopened.goto(url);
    await expect(reopened.locator('textarea')).toBeVisible();
    expect(await reopened.locator('textarea').inputValue()).toBe('Reading recorded offline');
  });
});
