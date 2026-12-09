const express = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const parseId = require('../utils/parseId');

const router = express.Router();

const scheduleSchema = z.object({
    busId: z.number().int().positive(),
    routeId: z.number().int().positive(),
    departureTime: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:MM (24-hour)'),
});

function formatSchedule(s) {
    return {
        id: s.id,
        departureTime: s.departureTime,
        busId: s.busId,
        numberPlate: s.bus.numberPlate,
        routeId: s.routeId,
        routeName: s.route.name,
    };
}

const withInfo = { bus: true, route: true };

// GET /api/schedules  (public)  optional filter: ?routeId=1
router.get('/', async(req, res, next) => {
    try {
        const where = {};
        if (req.query.routeId) where.routeId = parseId(req.query.routeId);

        const schedules = await prisma.schedule.findMany({
            where,
            include: withInfo,
            orderBy: { departureTime: 'asc' },
        });
        res.json(schedules.map(formatSchedule));
    } catch (error) {
        next(error);
    }
});

// POST /api/schedules  (admin)
router.post('/', authenticate, authorize('ADMIN'), validate(scheduleSchema), async(req, res, next) => {
    try {
        const schedule = await prisma.schedule.create({
            data: req.body,
            include: withInfo,
        });
        res.status(201).json(formatSchedule(schedule));
    } catch (error) {
        next(error);
    }
});

// DELETE /api/schedules/:id  (admin)
router.delete('/:id', authenticate, authorize('ADMIN'), async(req, res, next) => {
    try {
        await prisma.schedule.delete({ where: { id: parseId(req.params.id) } });
        res.status(204).send();
    } catch (error) {
        next(error);
    }
});

module.exports = router;