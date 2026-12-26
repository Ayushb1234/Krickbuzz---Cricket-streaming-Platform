export const notFound = (req, res) => {
  return res.status(404).json({
    error: "Route not found",
    path: req.originalUrl,
  });
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  console.error(err);

  const candidate = err.statusCode || err.status;

  const statusCode =
    Number.isInteger(candidate) &&
    candidate >= 400 &&
    candidate <= 599
      ? candidate
      : 500;

  return res.status(statusCode).json({
    error:
      statusCode >= 500
        ? "Internal server error"
        : err.message,
  });
};