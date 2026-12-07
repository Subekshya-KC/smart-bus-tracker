const express = require('express');
const prisma = require('../lib/prisma');

const router = express.Router();

// Work out seat status from capacity and occupied seats
function getSeatStatus(capacity, occupiedSeats) {
    const available = capacity - occupiedSeats;
    if (available <= 0) return 'FULL';
    if (available <= capacity * 0.2) return 'FEW_SEATS_LEFT';
    return 'AVAILABLE';
}

// GET /api/buses  -> list all buses with seat status
router.get('/', async(req, res) => {
    try {
        const buses = await prisma.bus.findMany({
            include: { driver: { select: { name: true } } },
        });

        const result = buses.map((bus) => ({
            id: bus.id,
            numberPlate: bus.numberPlate,
            type: bus.type,
            capacity: bus.capacity,
            occupiedSeats: bus.occupiedSeats,
            availableSeats: bus.capacity - bus.occupiedSeats,
            seatStatus: getSeatStatus(bus.capacity, bus.occupiedSeats),
            driver: bus.driver ? bus.driver.name : null,
        }));

        res.json(result);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch buses' });
    }
});

module.exports = router;