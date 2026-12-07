function errorHandler(err, _req, res, _next) {
  console.error('[API Error]:', err.message);

  if (err.code === '23505') {
    return res.status(409).json({
      error: 'Conflict: A duplicate record already exists (e.g., email or booked time slot).',
    });
  }

  if (err.code === '23503') {
    return res.status(400).json({
      error: 'Invalid reference: Related entity does not exist.',
    });
  }

  const status = err.statusCode || 500;
  return res.status(status).json({
    error: err.message || 'Internal Server Error',
  });
}

module.exports = { errorHandler };
