function sanitizeString(value) {
  if (typeof value !== 'string') return value;
  return value.replace(/[<>]/g, '').trim();
}

function sanitizeBody(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    for (const key of Object.keys(req.body)) {
      if (typeof req.body[key] === 'string' && !key.toLowerCase().includes('password')) {
        req.body[key] = sanitizeString(req.body[key]);
      }
    }
  }
  next();
}

module.exports = { sanitizeBody, sanitizeString };
