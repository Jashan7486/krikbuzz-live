import { HttpError } from '../utils/httpError.js';

// Replaces req.body with the cleaned data, or responds with 400
export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const message = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
      .join('; ');
    return next(new HttpError(400, message));
  }
  req.body = result.data;
  next();
};
