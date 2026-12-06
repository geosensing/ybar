import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { demoAccount, createTask, photo } from './fixtures';

test('a submitted photo is readable by its owner and reviewer', async ({ request, playwright }) => {
  const { worker, admin, task } = await createTask(request);
  const url = `/api/tasks/${task.id}`;
  await expect(await request.post(url + '/assign', { headers: worker.headers })).toBeOK();
  await expect(await request.post(url + '/submit', {
    headers: worker.headers, multipart: { files: photo },
  })).toBeOK();
  const file = (await (await request.get(url, { headers: worker.headers })).json()).task.files[0];
  const media = `/api/tasks/files/${file.id}`;
  for (const { headers } of [worker, admin]) {
    const response = await request.get(media, { headers });
    expect(response.status()).toBe(200);
    expect(await response.body()).toEqual(photo.buffer);
  }
  const other = await playwright.request.newContext({ baseURL: 'http://127.0.0.1:3001' });
  try {
    expect((await other.get(media)).status()).toBe(401);
    await expect(await other.post('/api/auth/login', { data: demoAccount('secondWorker') })).toBeOK();
    expect((await other.get(media)).status()).toBe(404);
    expect((await other.get(url)).status()).toBe(404);
    expect((await other.get('/uploads/' + file.file_path)).status()).toBe(404);
  } finally {
    await other.dispose();
  }
});

test('public accounts have the worker role', async ({ request }) => {
  const data = { email: `new-worker-${randomUUID()}@example.test`, name: 'Field Worker', password: randomUUID() };
  expect((await request.post('/api/auth/register', { data: { ...data, role: 'admin' } })).status()).toBe(400);
  const created = await request.post('/api/auth/register', { data });
  expect(created.status()).toBe(201);
  expect((await created.json()).user.role).toBe('worker');
});

test('rejects invalid job budgets and retains coordinates at zero', async ({ request }) => {
  const { admin, job } = await createTask(request);
  expect((await request.put(`/api/jobs/${job.id}`, {
    headers: admin.headers, data: { pay_per_task: -5 },
  })).status()).toBe(400);
  const result = await request.post('/api/tasks', {
    headers: admin.headers, data: { job_id: job.id, title: 'Meridian', description: 'Survey', latitude: 0, longitude: 0 },
  });
  expect(result.status()).toBe(201);
  expect((await result.json()).task).toMatchObject({ latitude: 0, longitude: 0 });
});
