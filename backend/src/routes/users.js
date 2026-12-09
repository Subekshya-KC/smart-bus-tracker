const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/users  -> list all users (ADMIN only)
router.get('/', authenticate, authorize('ADMIN'), async(req, res, next) => {
    try {
        const users = await prisma.user.findMany({
            select: { id: true, name: true, email: true, role: true, createdAt: true },
            orderBy: { id: 'asc' },
        });
        res.json(users);
    } catch (error) {
        next(error);
    }
});

module.exports = router;