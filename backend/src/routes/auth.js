const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const asyncHandler = require('../middleware/asyncHandler');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const registerSchema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(8),
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
});

function signToken(user) {
    return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
}

function publicUser(user) {
    return { id: user.id, name: user.name, email: user.email, role: user.role };
}

// Register (always creates a PASSENGER)
router.post('/register', asyncHandler(async(req, res) => {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
        return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
        data: { name: data.name, email, passwordHash },
    });

    res.status(201).json({ success: true, token: signToken(user), user: publicUser(user) });
}));

// Login
router.post('/login', asyncHandler(async(req, res) => {
    const data = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });

    const ok = user && (await bcrypt.compare(data.password, user.passwordHash));
    if (!ok) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    res.json({ success: true, token: signToken(user), user: publicUser(user) });
}));

// Who am I
router.get('/me', authenticate, asyncHandler(async(req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user: publicUser(user) });
}));

module.exports = router;