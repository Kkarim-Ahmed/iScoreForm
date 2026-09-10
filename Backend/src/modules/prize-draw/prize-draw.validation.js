/**
 * Joi validation schemas for the Prize Draw module.
 * @module modules/prize-draw/prize-draw.validation
 */

import Joi from 'joi';

/** A Mongo ObjectId, as it arrives over the wire. */
const objectId = Joi.string()
  .trim()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    'string.pattern.base': 'That questionnaire selection is not valid. Please choose one from the list.',
    'any.required': 'Please select the questionnaire entrants must answer',
  });

/** Schema for creating a prize draw. */
export const createPrizeDrawSchema = Joi.object({
  title: Joi.string().trim().max(120).required().messages({
    'string.empty': 'Please enter a title for this prize draw',
    'any.required': 'Please enter a title for this prize draw',
    'string.max': 'The title cannot be longer than 120 characters',
  }),
  description: Joi.string().trim().max(500).allow('').default('').messages({
    'string.max': 'The description cannot be longer than 500 characters',
  }),
  prizeDetails: Joi.string().trim().max(500).required().messages({
    'string.empty': 'Please describe the prize',
    'any.required': 'Please describe the prize',
    'string.max': 'The prize details cannot be longer than 500 characters',
  }),
  entryMethod: Joi.string().valid('automatic', 'manual', 'questionnaire').required().messages({
    'any.only': 'That is not an entry method this app supports. Please pick one from the list.',
    'any.required': 'Please choose how entrants join this draw',
  }),
  questionnaireId: objectId.when('entryMethod', {
    is: 'questionnaire',
    then: Joi.required(),
    otherwise: Joi.valid(null, '').default(null),
  }),
  startDate: Joi.date().iso().required().messages({
    'date.format': 'Please enter a valid start date',
    'any.required': 'Please select a start date',
  }),
  endDate: Joi.date().iso().greater(Joi.ref('startDate')).required().messages({
    'date.format': 'Please enter a valid end date',
    'date.greater': 'The end date must be after the start date',
    'any.required': 'Please select an end date',
  }),
  status: Joi.string().valid('draft', 'active', 'closed').default('active'),
  winnerCount: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'Please enter the number of winners as a number',
    'number.min': 'A draw must have at least one winner',
  }),
});

/** Schema for updating a prize draw. */
export const updatePrizeDrawSchema = Joi.object({
  title: Joi.string().trim().max(120).messages({
    'string.max': 'The title cannot be longer than 120 characters',
  }),
  description: Joi.string().trim().max(500).allow('').messages({
    'string.max': 'The description cannot be longer than 500 characters',
  }),
  prizeDetails: Joi.string().trim().max(500).messages({
    'string.max': 'The prize details cannot be longer than 500 characters',
  }),
  entryMethod: Joi.string().valid('automatic', 'manual', 'questionnaire').messages({
    'any.only': 'That is not an entry method this app supports. Please pick one from the list.',
  }),
  questionnaireId: objectId.when('entryMethod', {
    is: 'questionnaire',
    then: Joi.required(),
    otherwise: Joi.valid(null, ''),
  }),
  startDate: Joi.date().iso().messages({
    'date.format': 'Please enter a valid start date',
  }),
  endDate: Joi.date().iso().messages({
    'date.format': 'Please enter a valid end date',
  }),
  status: Joi.string().valid('draft', 'active', 'closed'),
  winnerCount: Joi.number().integer().min(1).messages({
    'number.min': 'A draw must have at least one winner',
  }),
})
  .min(1)
  .messages({ 'object.min': 'Please change at least one detail before saving' });
