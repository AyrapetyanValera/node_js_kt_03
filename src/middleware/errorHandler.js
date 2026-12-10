function errorHandler(err, req, res, next) {
  if (err.code === 'P2002') {
    return res.status(409).json({
      message: 'Конфликт уникальных данных: запись с таким значением уже существует',
      meta: err.meta,
    });
  }

  if (err.code === 'P2025') {
    return res.status(404).json({
      message: 'Запрашиваемая запись не найдена в базе данных',
    });
  }

  const statusCode = err.status || 500;
  res.status(statusCode).json({
    message: err.message || 'Внутренняя ошибка сервера',
  });
}

module.exports = errorHandler;
