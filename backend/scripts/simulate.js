const { haversineKm } = require('../src/utils/haversine');

const BASE = process.env.API_URL || 'http://localhost:5000';
const TICK_MS = 3000;
const SPEEDUP = Number(process.env.SPEEDUP || 10);
const BUS_SPEED_KMH = 15;

async function api(method, url, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(BASE + url, {
    method: method,
    headers: headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(method + ' ' + url + ' -> ' + res.status + ' ' + text);
  return text ? JSON.parse(text) : null;
}

function cumulative(stops) {
  const out = [0];
  for (let i = 1; i < stops.length; i++) {
    out.push(
      out[i - 1] +
        haversineKm(stops[i - 1].lat, stops[i - 1].lng, stops[i].lat, stops[i].lng)
    );
  }
  return out;
}

// GPS position after travelling d km from the first stop
function positionAt(stops, cum, d) {
  for (let i = 0; i < stops.length - 1; i++) {
    if (d <= cum[i + 1]) {
      const segment = cum[i + 1] - cum[i];
      const f = segment === 0 ? 0 : (d - cum[i]) / segment;
      return {
        lat: stops[i].lat + (stops[i + 1].lat - stops[i].lat) * f,
        lng: stops[i].lng + (stops[i + 1].lng - stops[i].lng) * f,
      };
    }
  }
  const last = stops[stops.length - 1];
  return { lat: last.lat, lng: last.lng };
}

async function main() {
  const login = await api('POST', '/api/auth/login', {
    email: 'admin@bustracker.com',
    password: 'password123',
  });
  const token = login.token;

  const routes = await api('GET', '/api/routes');
  if (routes.length === 0) throw new Error('No routes found. Run: npx prisma db seed');
  const routeId = Number(process.argv[2]) || routes[0].id;

  const route = await api('GET', '/api/routes/' + routeId);
  const stops = route.stops;
  const cum = cumulative(stops);
  const total = cum[cum.length - 1];

  const schedules = await api('GET', '/api/schedules?routeId=' + routeId);
  const busIds = Array.from(new Set(schedules.map((s) => s.busId)));
  if (busIds.length === 0) throw new Error('No buses scheduled on route ' + routeId);

  console.log('Route: ' + route.name + ' (' + total.toFixed(2) + ' km, ' + stops.length + ' stops)');
  console.log('Buses: ' + busIds.join(', ') + ' | speedup x' + SPEEDUP);
  console.log('Press Ctrl + C to stop.\n');

  const stepKm = (BUS_SPEED_KMH * SPEEDUP * (TICK_MS / 1000)) / 3600;
  const buses = busIds.map((id, i) => ({
    id: id,
    distance: (total / busIds.length) * i,
  }));

  async function tick() {
    for (const bus of buses) {
      bus.distance += stepKm;
      if (bus.distance > total) bus.distance = 0;
      const pos = positionAt(stops, cum, bus.distance);
      try {
        await api('POST', '/api/buses/' + bus.id + '/location', {
          lat: pos.lat,
          lng: pos.lng,
          speed: BUS_SPEED_KMH,
        }, token);
        console.log(
          'bus ' + bus.id + ' at ' + bus.distance.toFixed(2) + ' km  (' +
            pos.lat.toFixed(4) + ', ' + pos.lng.toFixed(4) + ')'
        );
      } catch (err) {
        console.log('failed: ' + err.message);
      }
    }
  }

  await tick();
  setInterval(tick, TICK_MS);
}

main().catch((err) => {
  console.error('Simulator error: ' + err.message);
  process.exit(1);
});
