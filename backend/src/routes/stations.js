const express = require('express');
const prisma = require('../lib/prisma');

const router = express.Router();

// GET /api/stations  -> list all stations
router.get('/', async(req, res) => {
    try {
        const stations = await prisma.station.findMany({
            orderBy: { name: 'asc' },
        });
        res.json(stations);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch stations' });
    }
});

module.exports = router;