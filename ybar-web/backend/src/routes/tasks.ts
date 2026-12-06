import { NextFunction, Response, Router } from 'express';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';
import db from '../db';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import * as path from 'path';
import * as fs from 'fs';

const router = Router();

// Configure multer for file uploads
const uploadsDir = process.env.UPLOADS_DIR || path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const mediaExtensions = new Map([
  ['image/jpeg', '.jpg'], ['image/png', '.png'], ['image/gif', '.gif'],
  ['video/mp4', '.mp4'], ['video/quicktime', '.mov'], ['video/x-msvideo', '.avi'],
]);
const upload = multer({
  storage: multer.diskStorage({
    destination: uploadsDir,
    filename: (_req, file, cb) => cb(null, randomUUID() + mediaExtensions.get(file.mimetype)),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 10, fields: 1, parts: 12, fieldSize: 65536 },
  fileFilter: (_req, file, cb) => {
    if (mediaExtensions.has(file.mimetype)) cb(null, true);
    else cb(Object.assign(new Error('Unsupported media type'), { status: 415 }));
  },
});

router.get('/files/:id', authenticateToken, (req: AuthRequest, res) => {
  const file = db.prepare(`
    SELECT f.file_path, f.file_type FROM task_files f JOIN tasks t ON t.id = f.task_id
    WHERE f.id = ? AND (? = 'admin' OR t.worker_id = ?)
  `).get(req.params.id, req.user!.role, req.user!.id) as { file_path: string; file_type: string } | undefined;
  if (!file || path.basename(file.file_path) !== file.file_path) return res.sendStatus(404);
  res.set('Content-Security-Policy', "sandbox; default-src 'none'");
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Content-Type', mediaExtensions.has(file.file_type) ? file.file_type : 'application/octet-stream');
  res.sendFile(file.file_path, { root: path.resolve(uploadsDir), cacheControl: false });
});

// Get tasks for a job
router.get('/job/:jobId', authenticateToken, (req: AuthRequest, res) => {
  try {
    const tasks = db.prepare(`
      SELECT
        t.*,
        u.name as worker_name,
        u.email as worker_email,
        (SELECT COUNT(*) FROM task_files WHERE task_id = t.id) as file_count
      FROM tasks t
      LEFT JOIN users u ON t.worker_id = u.id
      WHERE t.job_id = ? AND (? = 'admin' OR t.worker_id = ? OR
        (t.status = 'available' AND EXISTS (SELECT 1 FROM jobs j WHERE j.id = t.job_id AND
        j.status = 'active' AND date('now') BETWEEN j.start_date AND j.end_date)))
      ORDER BY t.created_at DESC
    `).all(req.params.jobId, req.user!.role, req.user!.id);

    res.json({ tasks });
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({ error: 'Failed to fetch tasks' });
  }
});

// Get available tasks for worker
router.get('/available', authenticateToken, requireRole('worker'), (req: AuthRequest, res) => {
  try {
    const tasks = db.prepare(`
      SELECT
        t.*,
        j.title as job_title,
        j.pay_per_task,
        j.description as job_description
      FROM tasks t
      JOIN jobs j ON t.job_id = j.id
      WHERE t.status = 'available'
        AND j.status = 'active'
        AND date('now') BETWEEN j.start_date AND j.end_date
      ORDER BY t.created_at DESC
    `).all();

    res.json({ tasks });
  } catch (error) {
    console.error('Get available tasks error:', error);
    res.status(500).json({ error: 'Failed to fetch available tasks' });
  }
});

// Get worker's tasks
router.get('/my-tasks', authenticateToken, requireRole('worker'), (req: AuthRequest, res) => {
  try {
    const tasks = db.prepare(`
      SELECT
        t.*,
        j.title as job_title,
        j.pay_per_task,
        (SELECT COUNT(*) FROM task_files WHERE task_id = t.id) as file_count
      FROM tasks t
      JOIN jobs j ON t.job_id = j.id
      WHERE t.worker_id = ?
      ORDER BY t.updated_at DESC
    `).all(req.user!.id);

    res.json({ tasks });
  } catch (error) {
    console.error('Get my tasks error:', error);
    res.status(500).json({ error: 'Failed to fetch tasks' });
  }
});

// Get single task
router.get('/:id', authenticateToken, (req: AuthRequest, res) => {
  try {
    const task = db.prepare(`
      SELECT
        t.*,
        j.title as job_title,
        j.description as job_description,
        j.pay_per_task,
        u.name as worker_name,
        u.email as worker_email
      FROM tasks t
      JOIN jobs j ON t.job_id = j.id
      LEFT JOIN users u ON t.worker_id = u.id
      WHERE t.id = ? AND (? = 'admin' OR t.worker_id = ? OR
        (t.status = 'available' AND j.status = 'active' AND date('now') BETWEEN j.start_date AND j.end_date))
    `).get(req.params.id, req.user!.role, req.user!.id);

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // Get task files
    const files = db.prepare(`
      SELECT * FROM task_files WHERE task_id = ?
    `).all(req.params.id);

    res.json({ task: { ...task, files } });
  } catch (error) {
    console.error('Get task error:', error);
    res.status(500).json({ error: 'Failed to fetch task' });
  }
});

// Create task (admin only)
router.post('/', authenticateToken, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const {
      job_id,
      title,
      description,
      latitude,
      longitude,
      location_name
    } = req.body;

    if (!job_id || !title || !description) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if ((latitude != null && (!Number.isFinite(latitude) || Math.abs(latitude) > 90)) ||
        (longitude != null && (!Number.isFinite(longitude) || Math.abs(longitude) > 180))) {
      return res.status(400).json({ error: 'Coordinates are outside the geographic range' });
    }
    const result = db.prepare(`
      INSERT INTO tasks (
        job_id, title, description, latitude, longitude, location_name, status
      ) VALUES (?, ?, ?, ?, ?, ?, 'available')
    `).run(job_id, title, description, latitude ?? null, longitude ?? null, location_name || null);

    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({ task });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Failed to create task' });
  }
});

// Assign task to worker
router.post('/:id/assign', authenticateToken, requireRole('worker'), (req: AuthRequest, res) => {
  try {
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id) as any;

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    if (task.status !== 'available') {
      return res.status(400).json({ error: 'Task is not available' });
    }

    const claim = db.prepare(`
      UPDATE tasks SET worker_id = ?, status = 'assigned', assigned_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND status = 'available' AND EXISTS (
        SELECT 1 FROM jobs j WHERE j.id = tasks.job_id AND j.status = 'active'
        AND date('now') BETWEEN j.start_date AND j.end_date AND j.n_tasks_per_worker_allowed > (
          SELECT COUNT(*) FROM tasks existing WHERE existing.job_id = j.id
          AND existing.worker_id = ? AND existing.status != 'rejected'
        )
      )
    `).run(req.user!.id, req.params.id, req.user!.id);
    if (!claim.changes) return res.status(409).json({ error: 'Job closed or task limit reached' });

    const updatedTask = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);

    res.json({ task: updatedTask });
  } catch (error) {
    console.error('Assign task error:', error);
    res.status(500).json({ error: 'Failed to assign task' });
  }
});

function canSubmit(req: AuthRequest, res: Response, next: NextFunction) {
  const task = db.prepare('SELECT worker_id, status FROM tasks WHERE id = ?').get(req.params.id) as
    { worker_id: number; status: string } | undefined;
  if (!task || task.worker_id !== req.user!.id) return res.sendStatus(404);
  if (task.status !== 'assigned') return res.status(409).json({ error: 'Task already submitted' });
  next();
}

router.post('/:id/submit', authenticateToken, requireRole('worker'), canSubmit, upload.array('files', 10), (req: AuthRequest, res, next) => {
  const files = (req.files || []) as Express.Multer.File[];
  try {
    const task = db.transaction(() => {
      const update = db.prepare(`
        UPDATE tasks SET status = 'submitted', submission_data = ?, submitted_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP WHERE id = ? AND worker_id = ? AND status = 'assigned'
      `).run(req.body.submission_data || null, req.params.id, req.user!.id);
      if (!update.changes) throw Object.assign(new Error('Task already submitted'), { status: 409 });
      const insert = db.prepare('INSERT INTO task_files (task_id, file_path, file_type, file_size) VALUES (?, ?, ?, ?)');
      for (const file of files) insert.run(req.params.id, file.filename, file.mimetype, file.size);
      return db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
    })();
    res.json({ task });
  } catch (error) {
    for (const file of files) fs.rmSync(file.path, { force: true });
    next(error);
  }
});

// Review task (admin only) - Enhanced with worker rating per PRD
router.post('/:id/review', authenticateToken, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const { status, reviewer_notes, worker_rating } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    // Validate worker rating if provided (1-5 scale per PRD)
    if (worker_rating !== undefined && (!Number.isInteger(worker_rating) || worker_rating < 1 || worker_rating > 5)) {
      return res.status(400).json({ error: 'Worker rating must be between 1 and 5' });
    }

    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id) as any;

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    if (task.status !== 'submitted') {
      return res.status(400).json({ error: 'Task is not submitted for review' });
    }

    const updatedTask = db.transaction(() => {
      const change = db.prepare(`
        UPDATE tasks
        SET status = ?, reviewer_notes = ?, worker_rating = ?, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'submitted'
      `).run(status, reviewer_notes || null, worker_rating || null, req.params.id);

      if (!change.changes) return;

      // Create payment and points if approved
      if (status === 'approved') {
        const job = db.prepare('SELECT pay_per_task, id FROM jobs WHERE id = ?').get(task.job_id) as any;

        db.prepare(`
          INSERT INTO payments (worker_id, task_id, amount, status)
          VALUES (?, ?, ?, 'pending')
        `).run(task.worker_id, req.params.id, job.pay_per_task);

        // Add points to worker account (per PRD points system)
        const currentBalance = db.prepare(`
          SELECT COALESCE(SUM(points), 0) as balance
          FROM points
          WHERE user_id = ?
        `).get(task.worker_id) as any;

        const newBalance = currentBalance.balance + job.pay_per_task;

        db.prepare(`
          INSERT INTO points (user_id, job_id, points, transaction_type, balance_after, description)
          VALUES (?, ?, ?, 'earned', ?, ?)
        `).run(
          task.worker_id,
          job.id,
          job.pay_per_task,
          newBalance,
          `Earned from task ${req.params.id}`
        );
      }

      return db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
    })();
    if (!updatedTask) return res.sendStatus(409);
    res.json({ task: updatedTask });
  } catch (error) {
    console.error('Review task error:', error);
    res.status(500).json({ error: 'Failed to review task' });
  }
});

// Get tasks pending review (admin only)
router.get('/pending/review', authenticateToken, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const tasks = db.prepare(`
      SELECT
        t.*,
        j.title as job_title,
        j.pay_per_task,
        u.name as worker_name,
        u.email as worker_email,
        (SELECT COUNT(*) FROM task_files WHERE task_id = t.id) as file_count
      FROM tasks t
      JOIN jobs j ON t.job_id = j.id
      JOIN users u ON t.worker_id = u.id
      WHERE t.status = 'submitted'
      ORDER BY t.submitted_at ASC
    `).all();

    res.json({ tasks });
  } catch (error) {
    console.error('Get pending tasks error:', error);
    res.status(500).json({ error: 'Failed to fetch pending tasks' });
  }
});

export default router;
