const {
    cumulativeDistances,
    distanceToStop,
    estimateEtaMinutes,
} = require('../src/utils/eta');

const stops = [
    { lat: 0, lng: 0 },
    { lat: 1, lng: 0 },
    { lat: 2, lng: 0 },
];

test('cumulative distances add up along the route', () => {
    const c = cumulativeDistances(stops);
    expect(c[0]).toBe(0);
    expect(c[1]).toBeCloseTo(111.19, 1);
    expect(c[2]).toBeCloseTo(222.39, 1);
});

test('bus at the first stop is two stops from the last', () => {
    const r = distanceToStop(stops, 0, 0, 2);
    expect(r.stopsAway).toBe(2);
    expect(r.distanceKm).toBeCloseTo(222.39, 1);
});

test('bus that already passed the station returns null', () => {
    expect(distanceToStop(stops, 2, 0, 1)).toBeNull();
});

test('7.5 km at 15 km/h is 30 minutes', () => {
    expect(estimateEtaMinutes(7.5, 15)).toBe(30);
});

test('missing speed falls back to 15 km/h', () => {
    expect(estimateEtaMinutes(15)).toBe(60);
});
test('bus halfway between stops is measured from where it is', () => {
    expect(distanceToStop(stops, 0.5, 0, 1).distanceKm).toBeCloseTo(55.6, 1);
});

test('bus just past a stop no longer counts as arriving there', () => {
    expect(distanceToStop(stops, 1.1, 0, 1)).toBeNull();
});