function notFound(req, res) {
    res.status(404).json({
        error: `Route not found: ${req.method} ${req.originalUrl}`,
    });
}

function isForeignKeyError(err) {
    const cause = err.cause || {};
    const meta = err.meta || {};
    const adapterError = meta.driverAdapterError || {};
    const adapterCause = adapterError.cause || {};
    const text = String(err.message || '') + ' ' + String(cause.message || '');

    return (
        err.code === 'P2003' ||
        err.code === '23503' ||
        cause.code === '23503' ||
        adapterCause.kind === 'ForeignKeyConstraintViolation' ||
        text.toLowerCase().includes('foreign key constraint')
    );
}

function errorHandler(err, req, res, next) {
    if (err.name === 'ZodError') {
        return res.status(400).json({
            error: 'Validation failed',
            details: err.issues.map(function(i) {
                return { field: i.path.join('.'), message: i.message };
            }),
        });
    }

    let status = err.statusCode || 500;
    let message = err.message;

    if (err.code === 'P2002') {
        status = 409;
        message = 'A record with this value already exists';
    } else if (err.code === 'P2025') {
        status = 404;
        message = 'Record not found';
    } else if (isForeignKeyError(err)) {
        status = 409;
        message =
            'Operation blocked: related records exist, or a referenced record is missing';
    } else if (err.type === 'entity.parse.failed') {
        status = 400;
        message = 'Invalid JSON body';
    }

    if (status === 500) {
        console.error(err);
    }

    res.status(status).json({
        error: status === 500 ? 'Internal server error' : message,
    });
}

module.exports = { notFound, errorHandler };