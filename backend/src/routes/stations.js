const express = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const AppError = require('../utils/AppError');
const parseId = require('../utils/parseId');
const { distanceToStop, estimateEtaMinutes, DEFAULT_SPEED_KMH } = require('../utils/eta');
const { getSeatStatus } = require('../utils/seatStatus');
const STALE_AFTER_SECONDS = 120;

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


// GET /api/stations/:id/board  (public) -> buses coming to this station
router.get('/:id/board', async(req, res, next) => {
    try {
        const id = parseId(req.params.id);

        const station = await prisma.station.findUnique({
            where: { id },
            include: {
                routeStations: {
                    include: {
                        route: {
                            include: {
                                routeStations: {
                                    orderBy: { stopOrder: 'asc' },
                                    include: { station: true },
                                },
                                schedules: {
                                    include: {
                                        bus: {
                                            include: {
                                                locations: { orderBy: { timestamp: 'desc' }, take: 1 },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });
        if (!station) throw new AppError('Station not found', 404);

        const arrivals = [];
        let untrackedBuses = 0;

        for (const link of station.routeStations) {
            const route = link.route;
            const stops = route.routeStations.map((rs) => ({
                stationId: rs.stationId,
                lat: rs.station.lat,
                lng: rs.station.lng,
            }));
            const targetIndex = stops.findIndex((s) => s.stationId === id);

            // one bus can have several schedules on a route, so count it once
            const seen = new Set();

            for (const schedule of route.schedules) {
                const bus = schedule.bus;
                if (seen.has(bus.id)) continue;
                seen.add(bus.id);

                const latest = bus.locations[0];
                if (!latest) {
                    untrackedBuses++;
                    continue;
                }
                const ageSeconds = Math.round((Date.now() - latest.timestamp.getTime()) / 1000);
                if (ageSeconds > STALE_AFTER_SECONDS) {
                    untrackedBuses++;
                    continue;
                }

                const result = distanceToStop(stops, latest.lat, latest.lng, targetIndex);
                if (!result) continue; // bus already passed this station

                arrivals.push({
                    routeId: route.id,
                    routeName: route.name,
                    bus: {
                        id: bus.id,
                        numberPlate: bus.numberPlate,
                        type: bus.type,
                        availableSeats: bus.capacity - bus.occupiedSeats,
                        seatStatus: getSeatStatus(bus.capacity, bus.occupiedSeats),
                    },
                    distanceKm: Math.round(result.distanceKm * 100) / 100,
                    stopsAway: result.stopsAway,
                    etaMinutes: estimateEtaMinutes(result.distanceKm),
                    lastUpdateSeconds: ageSeconds,
                });
            }
        }

        arrivals.sort((a, b) => a.etaMinutes - b.etaMinutes);

        res.json({
            station: { id: station.id, name: station.name },
            assumedSpeedKmh: DEFAULT_SPEED_KMH,
            count: arrivals.length,
            untrackedBuses,
            arrivals,
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;