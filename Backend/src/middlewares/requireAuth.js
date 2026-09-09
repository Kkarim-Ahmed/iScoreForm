/**
 * Gates a route behind the shared admin password. Expects
 * `Authorization: Bearer <token>`, issued by POST /api/auth/login.
 * @module middlewares/requireAuth
 */

import ApiError from '../utils/ApiError.js';
import { verifyToken } from '../modules/auth/auth.service.js';

export default function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!verifyToken(token)) {
    return next(ApiError.unauthorized('Please log in to continue.'));
  }
  next();
}
