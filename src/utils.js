const crypto = require('crypto');

function id(prefix = 'id') {
  return `${prefix}_${crypto.randomUUID()}`;
}

function now() {
  return new Date().toISOString();
}

function cleanText(value, maxLength = 5000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function normalizeText(value) {
  return cleanText(value, 1000)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function slugify(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'profil';
}

function safeImageUrl(value) {
  const url = cleanText(value, 2000);
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(url)) return url;
  return '';
}

function safeHttpUrl(value) {
  const url = cleanText(value, 2000);
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol) ? url : '';
  } catch {
    return '';
  }
}

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function clamp(number, min, max) {
  return Math.min(max, Math.max(min, number));
}

function parseCookies(header = '') {
  return header.split(';').reduce((cookies, part) => {
    const index = part.indexOf('=');
    if (index === -1) return cookies;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) cookies[key] = decodeURIComponent(value);
    return cookies;
  }, {});
}

module.exports = {
  id,
  now,
  cleanText,
  normalizeText,
  slugify,
  safeImageUrl,
  safeHttpUrl,
  asyncHandler,
  httpError,
  clamp,
  parseCookies,
};
