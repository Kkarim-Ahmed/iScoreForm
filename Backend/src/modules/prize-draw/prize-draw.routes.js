/**
 * Prize Draw routes.
 * @module modules/prize-draw/prize-draw.routes
 */

import { Router } from 'express';
import asyncHandler from '../../middlewares/asyncHandler.js';
import requireAuth from '../../middlewares/requireAuth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import * as controller from './prize-draw.controller.js';
import { createPrizeDrawSchema, updatePrizeDrawSchema } from './prize-draw.validation.js';

const router = Router();

router.post('/', requireAuth, validateRequest(createPrizeDrawSchema), asyncHandler(controller.create));
router.get('/', requireAuth, asyncHandler(controller.list));
// Public: this is how form.html loads the draw an entrant was sent to.
router.get('/:id', asyncHandler(controller.getById));
router.put('/:id', requireAuth, validateRequest(updatePrizeDrawSchema), asyncHandler(controller.update));

// Spinning the wheel. The winner is decided here so the result is recorded
// before the animation runs; reset is what unlocks a completed draw.
router.get('/:id/wheel', requireAuth, asyncHandler(controller.wheel));
router.post('/:id/draw', requireAuth, asyncHandler(controller.draw));
router.post('/:id/draw/reset', requireAuth, asyncHandler(controller.resetDraw));
router.delete('/:id', requireAuth, asyncHandler(controller.remove));
router.post('/:id/restore', requireAuth, asyncHandler(controller.restore));

export default router;
