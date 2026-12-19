const crypto = require('crypto');
const { now, parseCookies } = require('./utils');

const COOKIE_NAME = 'a_deux_session';
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  if (!password || !salt || !expectedHash) return false;
  const actualHash = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  return expected.length === actualHash.length && crypto.timingSafeEqual(actualHash, expected);
}

function attachUser(req, res, next) {
  const store = req.app.locals.store;
  const cookies = parseCookies(req.headers.cookie || '');
  const token = cookies[COOKIE_NAME];
  const session = token
    ? store.data.sessions.find((item) => item.token === token && new Date(item.expiresAt) > new Date())
    : null;
  if (session) {
    req.session = session;
    req.user = store.data.users.find((user) => user.id === session.userId) || null;
    req.profile = req.user
      ? store.data.profiles.find((profile) => profile.id === req.user.profileId) || null
      : null;
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user || !req.profile) {
    return res.status(401).json({ error: 'Connectez-vous pour continuer.' });
  }
  next();
}

function createSession(store, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  store.data.sessions = store.data.sessions.filter(
    (session) => new Date(session.expiresAt) > new Date(),
  );
  store.data.sessions.push({
    token,
    userId,
    createdAt: now(),
    expiresAt: new Date(Date.now() + SESSION_DURATION_MS).toISOString(),
  });
  return token;
}

function setSessionCookie(req, res, token) {
  const secure = process.env.COOKIE_SECURE === 'true' ? '; Secure' : '';
  res.append(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_DURATION_MS / 1000)}${secure}`,
  );
}

function clearSessionCookie(req, res) {
  res.append('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function removeSession(store, token) {
  if (!token) return;
  store.data.sessions = store.data.sessions.filter((session) => session.token !== token);
}

function sessionToken(req) {
  return parseCookies(req.headers.cookie || '')[COOKIE_NAME] || '';
}

function userDTO(user, profile) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    profile,
  };
}

module.exports = {
  COOKIE_NAME,
  hashPassword,
  verifyPassword,
  attachUser,
  requireAuth,
  createSession,
  setSessionCookie,
  clearSessionCookie,
  removeSession,
  sessionToken,
  userDTO,
};
