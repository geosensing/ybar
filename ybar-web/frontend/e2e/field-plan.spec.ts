import { expect, test } from '@playwright/test';
import { credentials, photo } from './fixtures';
import type { Task } from '../src/types';

test('a 1,000-stop plan survives import, assignment, and review @fieldwork', async ({ page, request }) => {
  const admin = await credentials(request, 'admin');
  const worker = await credentials(page.request, 'worker');
  const day = new Date().toISOString().slice(0, 10);
  const created = await request.post('/api/jobs', {
    headers: admin.headers,
    data: { title: 'Delhi field plan', description: 'Record the meter reading and photograph the display.',
      start_date: day, end_date: day, pay_per_task: 20, n_tasks: 1000, n_tasks_per_worker_allowed: 10, status: 'active' },
  });
  await expect(created).toBeOK();
  const { job } = await created.json();
  const sites = Array.from({ length: 1000 }, (_, i) => ({
    title: `Stop ${i + 1}`, latitude: Number((28.60 + i / 100000).toFixed(5)), longitude: 77.21,
  }));
  const rows = sites.map(site => [site.title, site.latitude, site.longitude, day, '09:00', '09:15'].join(','));
  const csv = ['title,lat,long,date,start_time,end_time', ...rows].join('\n');
  try {
    const upload = await request.post(`/api/jobs/${job.id}/upload-tasks`, {
      headers: admin.headers, multipart: { file: { name: 'sites.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) } },
    });
    await expect(upload).toBeOK();
    expect((await upload.json()).created).toBe(1000);
    const list = await request.get(`/api/tasks/job/${job.id}`, { headers: admin.headers });
    await expect(list).toBeOK();
    const tasks: Task[] = (await list.json()).tasks;
    const observed = new Map(tasks.map(task => [task.title, task]));
    expect(tasks).toHaveLength(1000);
    expect(observed.size).toBe(1000);
    for (const site of sites) {
      expect(observed.get(site.title)).toMatchObject({ ...site, start_time: day + ' 09:00', end_time: day + ' 09:15' });
    }
    const firstVisits = sites.slice(0, 11).map(site => observed.get(site.title)!);
    for (const task of firstVisits.slice(0, 10)) {
      await expect(await page.request.post(`/api/tasks/${task.id}/assign`)).toBeOK();
    }
    expect((await page.request.post(`/api/tasks/${firstVisits[10].id}/assign`)).status()).toBe(409);
    const unclaimed = await request.get(`/api/tasks/${firstVisits[10].id}`, { headers: admin.headers });
    expect((await unclaimed.json()).task).toMatchObject({ status: 'available', worker_id: null });
    const chosen = firstVisits[1];
    await page.goto(`/worker/tasks/${chosen.id}`);
    await expect(page.getByText('28.60001, 77.21', { exact: true })).toBeVisible();
    await expect(page.getByText(day + ' 09:00', { exact: false })).toBeVisible();
    await page.locator('textarea').fill('Meter read 68 dBA at the assigned stop.');
    await page.locator('input[type=file]').setInputFiles(photo);
    await page.getByRole('button', { name: 'Submit Task', exact: true }).click();
    await expect(page).toHaveURL('/worker/my-tasks');
    const detail = await request.get(`/api/tasks/${chosen.id}`, { headers: admin.headers });
    const { task } = await detail.json();
    expect(task).toMatchObject({ job_id: job.id, worker_id: worker.user.id, status: 'submitted',
      submission_data: 'Meter read 68 dBA at the assigned stop.' });
    const file = await request.get(`/api/tasks/files/${task.files[0].id}`, { headers: admin.headers });
    expect(await file.body()).toEqual(photo.buffer);
    await expect(await request.post(`/api/tasks/${chosen.id}/review`, {
      headers: admin.headers, data: { status: 'approved', worker_rating: 5 },
    })).toBeOK();
    const payments = await page.request.get('/api/payments/my-payments');
    expect((await payments.json()).payments.filter((p: { task_id: number }) => p.task_id === chosen.id))
      .toMatchObject([{ amount: 20, status: 'pending' }]);
  } finally {
    await request.put(`/api/jobs/${job.id}`, { headers: admin.headers, data: { status: 'completed' } });
  }
});
