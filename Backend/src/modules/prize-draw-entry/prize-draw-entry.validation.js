/**
 * Joi validation schemas for Prize Draw Entry.
 * @module modules/prize-draw-entry/prize-draw-entry.validation
 */

import Joi from 'joi';

/** One answer to a question on a questionnaire-gated draw. */
const responseItemSchema = Joi.object({
  question: Joi.string().trim().required().messages({
    'string.empty': 'Your answers could not be read. Please reload the page and try again.',
    'any.required': 'Your answers could not be read. Please reload the page and try again.',
  }),
  type: Joi.string()
    .valid('short', 'long', 'multipleChoice', 'checkbox', 'rating', 'number', 'email', 'date', 'file', 'scale')
    .required(),
  // Lets the service match an answer to its question by identity rather than by
  // text. Optional: older clients do not send it, and the service falls back.
  questionKey: Joi.string().trim().max(64).optional(),

  // Answer validation lives in the questionnaire-response service, which knows
  // which questions are required and which files arrived.
  answer: Joi.any().optional(),
});

/** Schema for submitting a prize draw entry. */
export const createEntrySchema = Joi.object({
  name: Joi.string().trim().max(120).required().messages({
    'string.empty': 'Please enter your full name',
    'any.required': 'Please enter your full name',
    'string.max': 'Your name cannot be longer than 120 characters',
  }),
  employeeId: Joi.string().trim().max(60).required().messages({
    'string.empty': 'Please enter your employee ID',
    'any.required': 'Please enter your employee ID',
    'string.max': 'Your employee ID cannot be longer than 60 characters',
  }),
  email: Joi.string().trim().max(160).email().required().messages({
    'string.empty': 'Please enter your email address',
    'any.required': 'Please enter your email address',
    'string.email': 'Please enter a valid email address',
    'string.max': 'Your email address cannot be longer than 160 characters',
  }),
  phone: Joi.string().trim().max(40).allow('').default('').messages({
    'string.max': 'Your phone number cannot be longer than 40 characters',
  }),
  consent: Joi.boolean().valid(true).required().messages({
    'any.only': 'Please accept the prize draw terms before entering',
    'any.required': 'Please accept the prize draw terms before entering',
  }),
  // Present only for questionnaire-gated draws.
  responses: Joi.array().items(responseItemSchema).optional(),
});

/** Schema for an administrator adding a prize draw entry manually. */
export const createManualEntrySchema = Joi.object({
  name: Joi.string().trim().max(120).required().messages({
    'string.empty': 'Name is required',
    'any.required': 'Name is required',
    'string.max': 'Name cannot exceed 120 characters',
  }),
  employeeId: Joi.string().trim().max(60).allow('').optional().messages({
    'string.max': 'Employee ID cannot exceed 60 characters',
  }),
  email: Joi.string().trim().max(160).email().allow('').optional().messages({
    'string.email': 'Must be a valid email address',
    'string.max': 'Email cannot exceed 160 characters',
  }),
  phone: Joi.string().trim().max(40).allow('').optional().messages({
    'string.max': 'Phone cannot exceed 40 characters',
  }),
});

/** Schema for bulk-pasting names into a prize draw. */
export const bulkPasteSchema = Joi.object({
  names: Joi.string().trim().min(1).max(50000).required().messages({
    'string.empty': 'Please paste at least one name',
    'any.required': 'Please paste at least one name',
    'string.max': 'The pasted text is too long. Try splitting it into smaller batches.',
  }),
});

