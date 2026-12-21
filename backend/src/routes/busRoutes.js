const express = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const AppError = require('../utils/AppError');
const parseId = require('../utils/parseId');

const router = express.Router();

const basicFields = {
    name: z.string().trim().min(2),
    source: z.string().trim().min(2),
    destination: z.string().trim().min(2),
    distanceKm: z.number().positive(),
};

const createRouteSchema = z
    .object({
        ...basicFields,
        stops: z
            .array(
                z.object({
                    stationId: z.number().int().positive(),
                    fareFromOrigin: z.number().min(0),
                })
            )
            .min(2, 'A route needs at least 2 stops'),
    })
    .refine((r) => new Set(r.stops.map((s) => s.stationId)).size === r.stops.length, {
        message: 'A station cannot appear twice in the same route',
        path: ['stops'],
    });

const updateRouteSchema = z.object(basicFields);

const withStops = {
    routeStations: {
        orderBy: { stopOrder: 'asc' },
        include: { station: true },
    },
};

function formatRoute(route) {
    return {
        id: route.id,
        name: route.name,
        source: route.source,
        destination: route.destination,
        distanceKm: route.distanceKm,
        stops: route.routeStations.map((rs) => ({
            order: rs.stopOrder,
            stationId: rs.stationId,
            name: rs.station.name,
            lat: rs.station.lat,
            lng: rs.station.lng,
            fareFromOrigin: rs.fareFromOrigin,
        })),
    };
}

// GET /api/routes  (public)
router.get('/', async(req, res, next) => {
    try {
        const routes = await prisma.route.findMany({
            include: { _count: { select: { routeStations: true } } },
            orderBy: { id: 'asc' },
        });
        res.json(
            routes.map((r) => ({
                id: r.id,
                name: r.name,
                source: r.source,
                destination: r.destination,
                distanceKm: r.distanceKm,
                stopCount: r._count.routeStations,
            }))
        );
    } catch (error) {
        next(error);
    }
});

// GET /api/routes/:id  (public) -> route with ordered stops and fares
router.get('/:id', async(req, res, next) => {
    try {
        const route = await prisma.route.findUnique({
            where: { id: parseId(req.params.id) },
            include: withStops,
        });
        if (!route) throw new AppError('Route not found', 404);
        res.json(formatRoute(route));
    } catch (error) {
        next(error);
    }
});

// POST /api/routes  (admin) -> creates route AND its stops together
router.post('/', authenticate, authorize('ADMIN'), validate(createRouteSchema), async(req, res, next) => {
    try {
        const { stops, ...routeData } = req.body;
        const route = await prisma.route.create({
            data: {
                ...routeData,
                routeStations: {
                    create: stops.map((stop, index) => ({
                        stationId: stop.stationId,
                        stopOrder: index + 1,
                        fareFromOrigin: stop.fareFromOrigin,
                    })),
                },
            },
            include: withStops,
        });
        res.status(201).json(formatRoute(route));
    } catch (error) {
        next(error);
    }
});

// PUT /api/routes/:id  (admin) -> basic fields only
router.put('/:id', authenticate, authorize('ADMIN'), validate(updateRouteSchema), async(req, res, next) => {
    try {
        const route = await prisma.route.update({
            where: { id: parseId(req.params.id) },
            data: req.body,
            include: withStops,
        });
        res.json(formatRoute(route));
    } catch (error) {
        next(error);
    }
});

// DELETE /api/routes/:id  (admin) -> removes stops and schedules too
router.delete('/:id', authenticate, authorize('ADMIN'), async(req, res, next) => {
    try {
        const id = parseId(req.params.id);
        const existing = await prisma.route.findUnique({ where: { id } });
        if (!existing) throw new AppError('Route not found', 404);

        await prisma.$transaction([
            prisma.routeStation.deleteMany({ where: { routeId: id } }),
            prisma.schedule.deleteMany({ where: { routeId: id } }),
            prisma.route.delete({ where: { id } }),
        ]);
        res.status(204).send();
    } catch (error) {
        next(error);
    }
});

module.exports = router;