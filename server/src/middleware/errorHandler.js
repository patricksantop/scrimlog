// eslint-disable-next-line no-unused-vars -- Express identifies error handlers by arity
export function errorHandler(err, req, res, next) {
  console.error(err.stack || err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Erro interno do servidor.' } });
}
