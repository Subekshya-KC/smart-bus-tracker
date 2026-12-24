require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const rateLimit = require('express-rate-limit');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Bus Tracker API is running' });
});

app.get('/', (req, res) => {
    res.json({ message: 'Smart Bus Tracker API', try: '/api/stations' });
});

app.use('/api/auth/login', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { error: 'Too many attempts. Try again in 15 minutes.' },
}));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/stations', require('./routes/stations'));
app.use('/api/buses', require('./routes/buses'));
app.use('/api/routes', require('./routes/busRoutes'));
app.use('/api/schedules', require('./routes/schedules'));
app.use('/api/search', require('./routes/search'));
app.use('/api/live', require('./routes/live'));
app.use(notFound);
app.use(errorHandler);

// Start listening only when run directly, so tests can import the app
if (require.main === module) {
    const PORT = process.env.PORT || 5000;
    const server = app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });

    server.on('error', (err) => {
        console.error('Failed to start server:', err.message);
        process.exit(1);
    });
}

module.exports = app;