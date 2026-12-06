import 'dotenv/config';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import multer from 'multer';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import db from './db';
import { createTables } from './db/schema';
import authRoutes from './routes/auth';
import jobsRoutes from './routes/jobs';
import tasksRoutes from './routes/tasks';
import paymentsRoutes from './routes/payments';
import profileRoutes from './routes/profile';
import devicesRoutes from './routes/devices';
import pointsRoutes from './routes/points';
import clientsRoutes from './routes/clients';

const app = express();
app.use(helmet({
  contentSecurityPolicy: { directives: {
    scriptSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'none'"],
    upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
  } },
}));
// Set this only when the server is reachable exclusively through that proxy.
if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY);
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const site = req.get('Sec-Fetch-Site');
  if (site && !['same-origin', 'none'].includes(site) && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return res.sendStatus(403);
  }
  next();
});
app.use(express.json({ limit: '128kb' }));
app.use('/api/auth/register', rateLimit({
  windowMs: 60 * 60_000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false,
}));
app.use('/api/auth/login', rateLimit({
  windowMs: 15 * 60_000, limit: 30, skipSuccessfulRequests: true,
  standardHeaders: 'draft-8', legacyHeaders: false,
}));
app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/tasks', tasksRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/devices', devicesRoutes);
app.use('/api/points', pointsRoutes);
app.use('/api/clients', clientsRoutes);
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use(['/api', '/uploads'], (_req, res) => res.sendStatus(404));

const frontend = path.resolve(__dirname, '../../frontend/dist');
app.use(express.static(frontend));
app.get('/{*path}', (req, res, next) => {
  if (path.extname(req.path) || !req.accepts('html')) return next();
  res.sendFile('index.html', { root: frontend });
});

const errorHandler: express.ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err instanceof multer.MulterError ? 400 : err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : 'Request rejected' });
};
app.use(errorHandler);

createTables(db);
if (process.env.NODE_ENV === 'production') {
  const demoUsers = db.prepare("SELECT email, password_hash FROM users WHERE email IN (?, ?, ?)").all(
    'admin@ybar.com', 'worker1@ybar.com', 'worker2@ybar.com',
  ) as { email: string; password_hash: string }[];
  if (demoUsers.some(user => bcrypt.compareSync(user.email === 'admin@ybar.com' ? 'admin123' : 'worker123', user.password_hash))) {
    throw new Error('Rotate the seeded demo credentials before starting production.');
  }
}
const port = Number(process.env.PORT || 3001);
app.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`ybar listening on port ${port}`));
