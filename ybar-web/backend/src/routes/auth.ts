import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { authenticateToken, AuthRequest, cookieName, generateToken, sessionOptions } from '../middleware/auth';
import db from '../db';

const router = Router();

// Register new user
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, phone, role = 'worker' } = req.body;

    if (typeof email !== 'string' || !email.includes('@') || typeof name !== 'string' || !name.trim() ||
        typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ error: 'Provide an email, name, and password of at least 12 characters and at most 72 bytes' });
    }

    if (role !== 'worker') {
      return res.status(400).json({ error: 'Invalid role' });
    }

    // Check if user already exists
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(400).json({ error: 'User already exists' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Insert user
    const result = db.prepare(`
      INSERT INTO users (email, password_hash, role, name, phone)
      VALUES (?, ?, ?, ?, ?)
    `).run(email, passwordHash, role, name, phone || null);

    const user = {
      id: Number(result.lastInsertRowid),
      email,
      role,
      name
    };

    const token = generateToken({ id: user.id, email: user.email, role: user.role });

    res.cookie(cookieName, token, sessionOptions);
    res.status(201).json({ user, token });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Failed to register user' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Get user
    const user = db.prepare(`
      SELECT id, email, password_hash, role, name, phone, session_version
      FROM users
      WHERE email = ?
    `).get(email) as any;

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check password
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken({ id: user.id, email: user.email, role: user.role }, user.session_version);

    res.cookie(cookieName, token, sessionOptions);
    res.json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
        phone: user.phone
      },
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Failed to login' });
  }
});

router.get('/me', authenticateToken, (req: AuthRequest, res) => {
  const user = db.prepare('SELECT id, email, role, name, phone FROM users WHERE id = ?').get(req.user!.id);
  res.json({ user });
});

router.post('/logout', (_req, res) => {
  res.clearCookie(cookieName, sessionOptions).sendStatus(204);
});

export default router;
