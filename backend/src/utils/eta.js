const { haversineKm } = require('./haversine');

const DEFAULT_SPEED_KMH = 15; // average city bus speed in Kathmandu traffic

// Running distance from the first stop: [0, d1, d1+d2, ...]
function cumulativeDistances(stops) {
    const result = [0];
    for (let i = 1; i < stops.length; i++) {
        const d = haversineKm(stops[i - 1].lat, stops[i - 1].lng, stops[i].lat, stops[i].lng);
        result.push(result[i - 1] + d);
    }
    return result;
}

// How far along the route (km) is the bus? Projects the GPS point onto the
// closest road segment (flat-earth approximation, fine at city scale).
function positionOnRoute(stops, lat, lng) {
    const cum = cumulativeDistances(stops);
    const k = Math.cos((lat * Math.PI) / 180); // shrink longitude to match latitude
    let best = { offKm: Infinity, alongKm: 0 };
    for (let i = 0; i < stops.length - 1; i++) {
        const p = stops[i];
        const q = stops[i + 1];
        const dx = (q.lng - p.lng) * k;
        const dy = q.lat - p.lat;
        const len2 = dx * dx + dy * dy;
        let t = len2 ? ((lng - p.lng) * k * dx + (lat - p.lat) * dy) / len2 : 0;
        t = Math.max(0, Math.min(1, t));
        const offKm = haversineKm(lat, lng, p.lat + dy * t, p.lng + (q.lng - p.lng) * t);
        if (offKm < best.offKm) best = { offKm, alongKm: cum[i] + t * (cum[i + 1] - cum[i]) };
    }
    return {...best, cum };
}

// Distance from the bus to stops[targetIndex] following the route.
// Returns null if the bus has already passed that stop (50 m GPS tolerance).
function distanceToStop(stops, busLat, busLng, targetIndex) {
    const { offKm, alongKm, cum } = positionOnRoute(stops, busLat, busLng);
    const remaining = cum[targetIndex] - alongKm;
    if (remaining < -0.05) return null;
    return {
        distanceKm: Math.max(0, remaining) + offKm,
        stopsAway: cum.filter((d, i) => i <= targetIndex && d > alongKm + 0.05).length,
    };
}

function estimateEtaMinutes(distanceKm, speedKmh) {
    const speed = speedKmh && speedKmh > 0 ? speedKmh : DEFAULT_SPEED_KMH;
    return Math.max(0, Math.round((distanceKm / speed) * 60));
}

module.exports = {
    DEFAULT_SPEED_KMH,
    cumulativeDistances,
    distanceToStop,
    estimateEtaMinutes,
};