/**
 * Joi validation schema for the Auth module.
 * @module modules/auth/auth.validation
 */

import Joi from 'joi';

export const loginSchema = Joi.object({
  password: Joi.string().required().messages({
    'string.empty': 'Please enter the password.',
    'any.required': 'Please enter the password.',
  }),
});
