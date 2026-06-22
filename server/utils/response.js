const success = (res, data = {}, message = "Success", statusCode = 200) =>
  res.status(statusCode).json({ success: true, message, ...data });

const error = (res, message = "Something went wrong", statusCode = 400, errors = null) =>
  res.status(statusCode).json({ success: false, message, ...(errors && { errors }) });

const paginate = (res, data, total, page, limit) =>
  res.json({
    success: true,
    data,
    pagination: { total, page: +page, limit: +limit, pages: Math.ceil(total / limit) },
  });

module.exports = { success, error, paginate };
