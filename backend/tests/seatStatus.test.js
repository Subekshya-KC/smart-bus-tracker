const { getSeatStatus } = require('../src/utils/seatStatus');

test('plenty of seats is AVAILABLE', () => {
  expect(getSeatStatus(40, 10)).toBe('AVAILABLE');
});

test('20 percent or fewer left is FEW_SEATS_LEFT', () => {
  expect(getSeatStatus(40, 32)).toBe('FEW_SEATS_LEFT');
});

test('no seats left is FULL', () => {
  expect(getSeatStatus(40, 40)).toBe('FULL');
});
