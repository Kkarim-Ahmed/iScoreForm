/**
 * Auth controller.
 * @module modules/auth/auth.controller
 */

import * as authService from './auth.service.js';
import { sendSuccess } from '../../utils/responseHelper.js';

export function login(req, res) {
  const token = authService.login(req.body.password);
  sendSuccess(res, { token }, 'Logged in');
}
