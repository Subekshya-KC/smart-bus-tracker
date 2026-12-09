const express = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const AppError = require('../utils/AppError');
const parseId = require('../utils/parseId');

const router = express.Router();

const stationSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
});

// GET /api/stations  (public)
router.get('/', async(req, res, next) => {
    try {
        const stations = await prisma.station.findMany({ orderBy: { name: 'asc' } });
        res.json(stations);
    } catch (error) {
        next(error);
    }
});

// GET /api/stations/:id  (public)
router.get('/:id', async(req, res, next) => {
    try {
        const station = await prisma.station.findUnique({
            where: { id: parseId(req.params.id) },
        });
        if (!station) throw new AppError('Station not found', 404);
        res.json(station);
    } catch (error) {
        next(error);
    }
});

// POST /api/stations  (admin)
router.post('/', authenticate, authorize('ADMIN'), validate(stationSchema), async(req, res, next) => {
    try {
        const station = await prisma.station.create({ data: req.body });
        res.status(201).json(station);
    } catch (error) {
        next(error);
    }
});

// PUT /api/stations/:id  (admin)
router.put('/:id', authenticate, authorize('ADMIN'), validate(stationSchema), async(req, res, next) => {
    try {
        const station = await prisma.station.update({
            where: { id: parseId(req.params.id) },
            data: req.body,
        });
        res.json(station);
    } catch (error) {
        next(error);
    }
});

// DELETE /api/stations/:id  (admin)
router.delete('/:id', authenticate, authorize('ADMIN'), async(req, res, next) => {
    try {
        await prisma.station.delete({ where: { id: parseId(req.params.id) } });
        res.status(204).send();
    } catch (error) {
        next(error);
    }
});

module.exports = router;