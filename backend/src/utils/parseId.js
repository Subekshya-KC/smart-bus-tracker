const AppError = require('./AppError');

function parseId(value) {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Invalid id', 400);
    }
    return id;
}

module.exports = parseId;