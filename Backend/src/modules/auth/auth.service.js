/**
 * Auth service — a single shared password gates the admin app.
 *
 * There is no per-user identity here on purpose: this is one team sharing
 * one login, not a multi-account system. A token is just an expiry
 * timestamp signed with the password itself, so rotating APP_PASSWORD
 * automatically invalidates every token issued under the old one — no
 * separate signing secret to manage.
 * @module modules/auth/auth.service
 */

import { createHmac, timingSafeEqual } from 'crypto';
import ApiError from '../../utils/ApiError.js';

const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days — a shared admin login, not a bank

function secret() {
  const value = process.env.APP_PASSWORD;
  if (!value) throw ApiError.internal('APP_PASSWORD is not configured on the server.');
  return value;
}

function sign(payload) {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

/**
 * Checks the submitted password and, if it matches, issues a signed token.
 * @param {string} password
 * @returns {string} A `<expiry>.<signature>` token.
 * @throws {ApiError} 401 if the password is wrong.
 */
export function login(password) {
  if (password !== secret()) {
    throw ApiError.unauthorized('Incorrect password.');
  }
  const expiresAt = String(Date.now() + TOKEN_TTL_MS);
  return `${expiresAt}.${sign(expiresAt)}`;
}

/**
 * Verifies a token's signature and expiry.
 * @param {string} token
 * @returns {boolean}
 */
export function verifyToken(token) {
  if (!token || typeof token !== 'string') return false;

  const [expiresAt, signature] = token.split('.');
  if (!expiresAt || !signature) return false;

  // Constant-time comparison — a shared password behind HTTPS doesn't need
  // this for the password itself, but the signature check is free to do right.
  const given = Buffer.from(signature);
  const wanted = Buffer.from(sign(expiresAt));
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return false;

  return Number(expiresAt) > Date.now();
}
