/**
 * Express application setup.
 * Wires middleware, routes, and error handling.
 * @module app
 */

import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import errorHandler from './middlewares/errorHandler.js';

// Module routes
import authRoutes from './modules/auth/auth.routes.js';
import questionnaireRoutes from './modules/questionnaire/questionnaire.routes.js';
import questionnaireResponseRoutes from './modules/questionnaire-response/questionnaire-response.routes.js';
import prizeDrawRoutes from './modules/prize-draw/prize-draw.routes.js';
import prizeDrawEntryRoutes from './modules/prize-draw-entry/prize-draw-entry.routes.js';
import formsRoutes from './modules/forms/forms.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';

import path from 'path';

const app = express();

// ── Security ──────────────────────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);


// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Input sanitization (strip MongoDB operators from req.body) ────────────────
function sanitize(obj) {
  if (obj && typeof obj === 'object') {
    for (const key of Object.keys(obj)) {
      if (key.startsWith('$')) {
        delete obj[key];
      } else {
        sanitize(obj[key]);
      }
    }
  }
  return obj;
}

app.use((req, _res, next) => {
  if (req.body) sanitize(req.body);
  next();
});

// ── Logging ───────────────────────────────────────────────────────────────────
app.use(morgan('dev'));

// ── Rate limiting on write endpoints ──────────────────────────────────────────
const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later', errors: [] },
});

// Public submissions are a different shape of traffic from creator actions:
// a whole office answering a form or entering a draw arrives from a handful of
// shared IPs within minutes, so they need a far higher ceiling than the
// hundred-per-quarter-hour that suits creating and editing forms.
const submissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 2000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later', errors: [] },
});

/** Matches the public submission paths: /:id/responses and /:id/entries. */
const SUBMISSION_PATH = /^\/[^/]+\/(responses|entries)\/?$/;

const limitWrites = (req, res, next) => {
  if (!['POST', 'PUT', 'DELETE'].includes(req.method)) return next();
  if (req.method === 'POST' && SUBMISSION_PATH.test(req.path)) {
    return submissionLimiter(req, res, next);
  }
  return writeLimiter(req, res, next);
};

app.use('/api/questionnaires', limitWrites);
app.use('/api/prize-draws', limitWrites);

// A shared password is only as safe as how hard it is to guess by brute
// force — far stricter than the general write limiter above.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again later', errors: [] },
});
app.use('/api/auth/login', loginLimiter);

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.json({ success: true, message: 'iScoreForm API is running' });
});

app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'OK', timestamp: new Date().toISOString() });
});

// ── Static Files ──────────────────────────────────────────────────────────────
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));



// ── Module routes ─────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/questionnaires', questionnaireRoutes);
app.use('/api/questionnaires/:id/responses', questionnaireResponseRoutes);
app.use('/api/prize-draws', prizeDrawRoutes);
app.use('/api/prize-draws/:id/entries', prizeDrawEntryRoutes);
app.use('/api/forms', formsRoutes);
app.use('/api/forms', dashboardRoutes);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found', errors: [] });
});

// ── Centralized error handler ─────────────────────────────────────────────────
app.use(errorHandler);

export default app;