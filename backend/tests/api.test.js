process.env.JWT_SECRET = 'test-secret';

// Fake database, so tests run without PostgreSQL
jest.mock('../src/lib/prisma', () => ({
  route: { findMany: jest.fn().mockResolvedValue([]) },
  bus: { findUnique: jest.fn().mockResolvedValue({ id: 1, capacity: 30, driverId: 2 }) },
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/index');

const tokenFor = (id, role) => jwt.sign({ id, role }, process.env.JWT_SECRET);

test('search needs both from and to', async () => {
  const res = await request(app).get('/api/search?from=Sundhara');
  expect(res.status).toBe(400);
});

test('search returns an empty list when no route matches', async () => {
  const res = await request(app).get('/api/search?from=A&to=B');
  expect(res.status).toBe(200);
  expect(res.body.count).toBe(0);
});

test('adding a bus without login is rejected', async () => {
  const res = await request(app).post('/api/buses').send({});
  expect(res.status).toBe(401);
});

test('a driver cannot add a bus', async () => {
  const res = await request(app)
    .post('/api/buses')
    .set('Authorization', 'Bearer ' + tokenFor(2, 'DRIVER'))
    .send({});
  expect(res.status).toBe(403);
});

test('a driver cannot change seats on another bus', async () => {
  const res = await request(app)
    .patch('/api/buses/1/seats')
    .set('Authorization', 'Bearer ' + tokenFor(3, 'DRIVER'))
    .send({ occupiedSeats: 5 });
  expect(res.status).toBe(403);
});
