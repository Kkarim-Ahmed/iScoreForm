/**
 * Custom API error class for operational errors.
 * @module utils/ApiError
 */

export default class ApiError extends Error {
  /**
   * @param {number} statusCode - HTTP status code.
   * @param {string} message - Human-readable error message.
   * @param {Array<string>} [errors=[]] - Detailed validation errors.
   */
  constructor(statusCode, message, errors = []) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
  }

  /** @returns {ApiError} 400 Bad Request */
  static badRequest(message, errors = []) {
    return new ApiError(400, message, errors);
  }

  /** @returns {ApiError} 401 Unauthorized */
  static unauthorized(message = 'Please log in to continue.') {
    return new ApiError(401, message);
  }

  /** @returns {ApiError} 404 Not Found */
  static notFound(message = 'Resource not found') {
    return new ApiError(404, message);
  }

  /** @returns {ApiError} 409 Conflict */
  static conflict(message) {
    return new ApiError(409, message);
  }

  /** @returns {ApiError} 500 Internal Server Error */
  static internal(message = 'Internal server error') {
    return new ApiError(500, message);
  }
}
