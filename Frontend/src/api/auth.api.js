import axiosClient from './axiosClient';

/**
 * @param {string} password
 * @returns {Promise<{ token: string }>}
 */
export const login = (password) => axiosClient.post('/auth/login', { password });
