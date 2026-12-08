export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, _next) {
  const status = err.statusCode || 500;
  console.error(`[API Error] ${req.method} ${req.originalUrl} -> ${status}:`, err.message);

  res.status(status).json({
    success: false,
    code: err.code || 'INTERNAL_ERROR',
    error: err.message || 'An unexpected server error occurred.',
    details: err.details || undefined,
  });
}
