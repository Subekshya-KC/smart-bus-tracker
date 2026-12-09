const express = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const AppError = require('../utils/AppError');
const parseId = require('../utils/parseId');
const { getSeatStatus } = require('../utils/seatStatus');

const router = express.Router();

// ---------- Validation ----------

const busSchema = z
    .object({
        numberPlate: z.string().trim().min(3, 'Number plate is too short'),
        capacity: z.number().int().positive().max(100),
        occupiedSeats: z.number().int().min(0).default(0),
        type: z.enum(['LOCAL', 'MICRO', 'TOURIST']).default('LOCAL'),
        driverId: z.number().int().positive().nullable().optional(),
    })
    .refine((bus) => bus.occupiedSeats <= bus.capacity, {
        message: 'occupiedSeats cannot be more than capacity',
        path: ['occupiedSeats'],
    });

const seatsSchema = z.object({
    occupiedSeats: z.number().int().min(0),
});

const locationSchema = z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    speed: z.number().min(0).max(120).default(0),
});

const STALE_AFTER_SECONDS = 120;

// ---------- Helpers ----------

// Only select the driver's name, never the whole user (it contains the password hash)
const withDriver = { driver: { select: { name: true } } };

function formatBus(bus) {
    return {
        id: bus.id,
        numberPlate: bus.numberPlate,
        type: bus.type,
        capacity: bus.capacity,
        occupiedSeats: bus.occupiedSeats,
        availableSeats: bus.capacity - bus.occupiedSeats,
        seatStatus: getSeatStatus(bus.capacity, bus.occupiedSeats),
        driverId: bus.driverId,
        driver: bus.driver ? bus.driver.name : null,
    };
}

async function checkDriver(driverId) {
    if (driverId == null) return;
    const driver = await prisma.user.findUnique({ where: { id: driverId } });
    if (!driver || driver.role !== 'DRIVER') {
        throw new AppError('driverId must belong to a user with role DRIVER', 400);
    }
}

// ---------- Routes ----------

// GET /api/buses  (public)
router.get('/', async(req, res, next) => {
    try {
        const buses = await prisma.bus.findMany({
            include: withDriver,
            orderBy: { id: 'asc' },
        });
        res.json(buses.map(formatBus));
    } catch (error) {
        next(error);
    }
});

// GET /api/buses/:id  (public)
router.get('/:id', async(req, res, next) => {
    try {
        const bus = await prisma.bus.findUnique({
            where: { id: parseId(req.params.id) },
            include: withDriver,
        });
        if (!bus) throw new AppError('Bus not found', 404);
        res.json(formatBus(bus));
    } catch (error) {
        next(error);
    }
});

// POST /api/buses  (admin)
router.post(
    '/',
    authenticate,
    authorize('ADMIN'),
    validate(busSchema),
    async(req, res, next) => {
        try {
            await checkDriver(req.body.driverId);
            const bus = await prisma.bus.create({
                data: {...req.body, driverId: req.body.driverId || null },
                include: withDriver,
            });
            res.status(201).json(formatBus(bus));
        } catch (error) {
            next(error);
        }
    }
);

// PUT /api/buses/:id  (admin)
router.put(
    '/:id',
    authenticate,
    authorize('ADMIN'),
    validate(busSchema),
    async(req, res, next) => {
        try {
            await checkDriver(req.body.driverId);
            const bus = await prisma.bus.update({
                where: { id: parseId(req.params.id) },
                data: {...req.body, driverId: req.body.driverId || null },
                include: withDriver,
            });
            res.json(formatBus(bus));
        } catch (error) {
            next(error);
        }
    }
);

// PATCH /api/buses/:id/seats  (driver of that bus, or admin)
router.patch(
    '/:id/seats',
    authenticate,
    authorize('DRIVER', 'ADMIN'),
    validate(seatsSchema),
    async(req, res, next) => {
        try {
            const id = parseId(req.params.id);
            const bus = await prisma.bus.findUnique({ where: { id } });
            if (!bus) throw new AppError('Bus not found', 404);

            if (req.user.role === 'DRIVER' && bus.driverId !== req.user.id) {
                throw new AppError('You can only update your own bus', 403);
            }
            if (req.body.occupiedSeats > bus.capacity) {
                throw new AppError('occupiedSeats cannot be more than capacity', 400);
            }

            const updated = await prisma.bus.update({
                where: { id },
                data: { occupiedSeats: req.body.occupiedSeats },
                include: withDriver,
            });
            res.json(formatBus(updated));
        } catch (error) {
            next(error);
        }
    }
);

// POST /api/buses/:id/location  (driver of that bus, or admin)
// Each call saves a new row, so we keep the history of where the bus has been.
router.post(
    '/:id/location',
    authenticate,
    authorize('DRIVER', 'ADMIN'),
    validate(locationSchema),
    async(req, res, next) => {
        try {
            const id = parseId(req.params.id);
            const bus = await prisma.bus.findUnique({ where: { id } });
            if (!bus) throw new AppError('Bus not found', 404);

            if (req.user.role === 'DRIVER' && bus.driverId !== req.user.id) {
                throw new AppError('You can only update your own bus', 403);
            }

            const location = await prisma.busLocation.create({
                data: {
                    busId: id,
                    lat: req.body.lat,
                    lng: req.body.lng,
                    speed: req.body.speed,
                },
            });
            res.status(201).json(location);
        } catch (error) {
            next(error);
        }
    }
);

// GET /api/buses/:id/location  (public) -> latest known position
router.get('/:id/location', async(req, res, next) => {
    try {
        const id = parseId(req.params.id);
        const bus = await prisma.bus.findUnique({ where: { id } });
        if (!bus) throw new AppError('Bus not found', 404);

        const latest = await prisma.busLocation.findFirst({
            where: { busId: id },
            orderBy: { timestamp: 'desc' },
        });
        if (!latest) throw new AppError('No location reported for this bus yet', 404);

        const ageSeconds = Math.round((Date.now() - latest.timestamp.getTime()) / 1000);
        res.json({
            busId: id,
            numberPlate: bus.numberPlate,
            lat: latest.lat,
            lng: latest.lng,
            speed: latest.speed,
            updatedAt: latest.timestamp,
            ageSeconds: ageSeconds,
            isStale: ageSeconds > STALE_AFTER_SECONDS,
        });
    } catch (error) {
        next(error);
    }
});

// DELETE /api/buses/:id  (admin)
router.delete('/:id', authenticate, authorize('ADMIN'), async(req, res, next) => {
    try {
        await prisma.bus.delete({ where: { id: parseId(req.params.id) } });
        res.status(204).send();
    } catch (error) {
        next(error);
    }
});

module.exports = router;