const { haversineKm } = require('./haversine');

const DEFAULT_SPEED_KMH = 15; // average city bus speed in Kathmandu traffic

// stops: [{ lat, lng }, ...] in route order
// Returns running distance from the first stop: [0, d1, d1+d2, ...]
function cumulativeDistances(stops) {
    const result = [0];
    for (let i = 1; i < stops.length; i++) {
        const d = haversineKm(
            stops[i - 1].lat,
            stops[i - 1].lng,
            stops[i].lat,
            stops[i].lng
        );
        result.push(result[i - 1] + d);
    }
    return result;
}

// Which stop is closest to the bus?
function nearestStop(stops, lat, lng) {
    let bestIndex = 0;
    let bestDistance = Infinity;
    for (let i = 0; i < stops.length; i++) {
        const d = haversineKm(lat, lng, stops[i].lat, stops[i].lng);
        if (d < bestDistance) {
            bestDistance = d;
            bestIndex = i;
        }
    }
    return { index: bestIndex, distanceKm: bestDistance };
}

// Distance from the bus to stops[targetIndex] following the route.
// Returns null if the bus has already passed that stop.
function distanceToStop(stops, busLat, busLng, targetIndex) {
    const cumulative = cumulativeDistances(stops);
    const nearest = nearestStop(stops, busLat, busLng);
    if (nearest.index > targetIndex) return null;

    const alongRoute = cumulative[targetIndex] - cumulative[nearest.index];
    return {
        distanceKm: nearest.distanceKm + alongRoute,
        stopsAway: targetIndex - nearest.index,
    };
}

function estimateEtaMinutes(distanceKm, speedKmh) {
    const speed = speedKmh && speedKmh > 0 ? speedKmh : DEFAULT_SPEED_KMH;
    return Math.max(0, Math.round((distanceKm / speed) * 60));
}

module.exports = {
    DEFAULT_SPEED_KMH,
    cumulativeDistances,
    nearestStop,
    distanceToStop,
    estimateEtaMinutes,
};