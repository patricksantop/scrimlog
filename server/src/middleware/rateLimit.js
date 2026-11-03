import { rateLimit } from 'express-rate-limit';

// SPEC 10.2: POST /api/matches is limited to 20 requests per 10 minutes per IP.
export const createMatchLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message: 'Muitas partidas registradas em pouco tempo. Tente novamente em alguns minutos.',
      },
    });
  },
});
