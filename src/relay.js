'use strict';

const http = require('node:http');

const ALLOWED_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const ALLOWED_PATHS = new Set(['/oauth2redirect', '/oauth/callback', '/callback']);
const MAX_CALLBACK_URL_LENGTH = 8192;

/**
 * Validate a user-copied OAuth loopback callback URL.
 *
 * The intentionally narrow allow-list prevents this extension from becoming
 * a general-purpose request tool against arbitrary remote-local services.
 *
 * @param {string} rawUrl
 * @returns {URL}
 */
function validateCallbackUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
    throw new Error('A callback URL is required.');
  }
  if (rawUrl.length > MAX_CALLBACK_URL_LENGTH) {
    throw new Error('The callback URL is unexpectedly long and was rejected.');
  }

  let callback;
  try {
    callback = new URL(rawUrl);
  } catch {
    throw new Error('The supplied value is not a valid URL.');
  }

  if (callback.protocol !== 'http:') {
    throw new Error('Only http:// loopback callback URLs are accepted.');
  }
  if (callback.username || callback.password) {
    throw new Error('Callback URLs containing embedded credentials are rejected.');
  }
  if (!ALLOWED_HOSTS.has(callback.hostname)) {
    throw new Error('Only localhost, 127.0.0.1, or ::1 callback URLs are accepted.');
  }
  if (!callback.port) {
    throw new Error('The callback URL must contain an explicit listener port.');
  }

  const port = Number(callback.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('The callback URL contains an invalid port.');
  }
  if (!ALLOWED_PATHS.has(callback.pathname)) {
    throw new Error(`Callback path "${callback.pathname}" is not supported.`);
  }
  if (!callback.searchParams.get('code') || !callback.searchParams.get('state')) {
    throw new Error('The callback URL must contain OAuth code and state parameters.');
  }

  return callback;
}

/**
 * Relay a validated callback to its loopback listener.
 *
 * @param {URL} callback A URL returned by validateCallbackUrl.
 * @param {number} timeoutSeconds
 * @returns {Promise<{statusCode: number}>}
 */
function sendCallback(callback, timeoutSeconds = 30) {
  if (!(callback instanceof URL)) {
    return Promise.reject(new Error('A validated URL object is required.'));
  }

  const timeoutMs = Math.max(5, Math.min(120, timeoutSeconds)) * 1000;

  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        protocol: 'http:',
        hostname: callback.hostname === '[::1]' ? '::1' : callback.hostname,
        port: Number(callback.port),
        method: 'GET',
        path: `${callback.pathname}${callback.search}`,
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'remote-loopback-auth-relay-vscode/0.1.0',
          Accept: 'text/html,application/xhtml+xml'
        }
      },
      response => {
        response.resume();
        resolve({ statusCode: response.statusCode || 0 });
      }
    );

    request.once('timeout', () => request.destroy(new Error('request timed out')));
    request.once('error', reject);
    request.end();
  });
}

module.exports = {
  ALLOWED_PATHS,
  MAX_CALLBACK_URL_LENGTH,
  validateCallbackUrl,
  sendCallback
};
