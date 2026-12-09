function getSeatStatus(capacity, occupiedSeats) {
    const available = capacity - occupiedSeats;
    if (available <= 0) return 'FULL';
    if (available <= capacity * 0.2) return 'FEW_SEATS_LEFT';
    return 'AVAILABLE';
}

module.exports = { getSeatStatus };