const express = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const { getSeatStatus } = require('../utils/seatStatus');
const { cumulativeDistances, distanceToStop, estimateEtaMinutes } = require('../utils/eta');

const router = express.Router();

const querySchema = z.object({
    from: z.string().trim().min(1),
    to: z.string().trim().min(1),
});

// GET /api/search?from=Sundhara&to=Kalanki  (public)
router.get('/', async(req, res, next) => {
    try {
        const parsed = querySchema.safeParse(req.query);
        if (!parsed.success) {
            throw new AppError('Query parameters "from" and "to" are required', 400);
        }

        const from = parsed.data.from.toLowerCase();
        const to = parsed.data.to.toLowerCase();
        if (from === to) {
            throw new AppError('Source and destination must be different', 400);
        }

        const routes = await prisma.route.findMany({
            include: {
                routeStations: { orderBy: { stopOrder: 'asc' }, include: { station: true } },
                schedules: {
                    include: {
                        bus: { include: { locations: { orderBy: { timestamp: 'desc' }, take: 1 } } },
                    },
                },
            },
        });

        const results = [];

        for (const route of routes) {
            const start = route.routeStations.find((rs) => rs.station.name.toLowerCase() === from);
            const end = route.routeStations.find((rs) => rs.station.name.toLowerCase() === to);

            // both stations must be on the route, and in the right direction
            if (!start || !end || start.stopOrder >= end.stopOrder) continue;

            const fare = end.fareFromOrigin - start.fareFromOrigin;
            const stopsBetween = end.stopOrder - start.stopOrder;

            const stops = route.routeStations.map((rs) => rs.station);
            const cum = cumulativeDistances(stops);
            const startIndex = route.routeStations.indexOf(start);
            const distanceKm = cum[route.routeStations.indexOf(end)] - cum[startIndex];

            for (const schedule of route.schedules) {
                const bus = schedule.bus;

                // Live arrival at the source stop: only if GPS is under 2 minutes old
                const latest = bus.locations[0];
                let arrival = null;
                if (latest && Date.now() - latest.timestamp.getTime() <= 120000) {
                    const d = distanceToStop(stops, latest.lat, latest.lng, startIndex);
                    if (d) {
                        arrival = {
                            distanceKm: Math.round(d.distanceKm * 100) / 100,
                            etaMinutes: estimateEtaMinutes(d.distanceKm),
                        };
                    }
                }

                results.push({
                    distanceKm: Math.round(distanceKm * 100) / 100,
                    travelMinutes: estimateEtaMinutes(distanceKm),
                    arrival,
                    routeId: route.id,
                    routeName: route.name,
                    departureTime: schedule.departureTime,
                    fare,
                    stopsBetween,
                    bus: {
                        id: bus.id,
                        numberPlate: bus.numberPlate,
                        type: bus.type,
                        availableSeats: bus.capacity - bus.occupiedSeats,
                        seatStatus: getSeatStatus(bus.capacity, bus.occupiedSeats),
                    },
                });
            }
        }

        results.sort((a, b) => a.departureTime.localeCompare(b.departureTime));

        res.json({
            from: parsed.data.from,
            to: parsed.data.to,
            count: results.length,
            results,
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;