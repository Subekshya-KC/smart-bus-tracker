const express = require('express');
const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const parseId = require('../utils/parseId');
const { getSeatStatus } = require('../utils/seatStatus');

const router = express.Router();
const STALE_AFTER_SECONDS = 120;

// GET /api/live/routes/:id  (public) -> route stops + latest position of every bus on it
router.get('/routes/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const route = await prisma.route.findUnique({
      where: { id },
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
    });
    if (!route) throw new AppError('Route not found', 404);

    const seen = new Set();
    const buses = [];
    for (const schedule of route.schedules) {
      const bus = schedule.bus;
      if (seen.has(bus.id)) continue;
      seen.add(bus.id);

      const latest = bus.locations[0];
      if (!latest) continue;

      const ageSeconds = Math.round((Date.now() - latest.timestamp.getTime()) / 1000);
      buses.push({
        id: bus.id,
        numberPlate: bus.numberPlate,
        type: bus.type,
        lat: latest.lat,
        lng: latest.lng,
        speed: latest.speed,
        ageSeconds: ageSeconds,
        isStale: ageSeconds > STALE_AFTER_SECONDS,
        availableSeats: bus.capacity - bus.occupiedSeats,
        seatStatus: getSeatStatus(bus.capacity, bus.occupiedSeats),
      });
    }

    res.json({
      route: { id: route.id, name: route.name },
      stops: route.routeStations.map((rs) => ({
        order: rs.stopOrder,
        name: rs.station.name,
        lat: rs.station.lat,
        lng: rs.station.lng,
      })),
      buses: buses,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
