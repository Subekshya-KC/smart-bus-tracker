const { haversineKm } = require('../src/utils/haversine');

test('one degree of latitude is about 111.19 km', () => {
  expect(haversineKm(0, 0, 1, 0)).toBeCloseTo(111.19, 1);
});

test('same point has distance 0', () => {
  expect(haversineKm(27.7, 85.3, 27.7, 85.3)).toBe(0);
});
