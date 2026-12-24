import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Polyline, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const COLORS = {
  AVAILABLE: '#16a34a',
  FEW_SEATS_LEFT: '#d97706',
  FULL: '#dc2626',
};

const LABELS = {
  AVAILABLE: 'Seats available',
  FEW_SEATS_LEFT: 'Few seats left',
  FULL: 'Full',
};

async function getJson(url) {
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export default function MapView() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [routes, setRoutes] = useState([]);
  const [routeId, setRouteId] = useState('');

  useEffect(() => {
    getJson('/api/routes')
      .then((list) => {
        setRoutes(list);
        if (list.length > 0) setRouteId(String(list[0].id));
        else setError('No routes found');
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!routeId) return undefined;
    let active = true;

    async function load() {
      try {
        const live = await getJson('/api/live/routes/' + routeId);
        if (active) { setData(live); setError(''); }
      } catch (e) {
        if (active) setError(e.message);
      }
    }

    load();
    const timer = setInterval(load, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [routeId]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading map...</p>;

  const line = data.stops.map((s) => [s.lat, s.lng]);
  return (
    <div>
            <select value={routeId} onChange={(e) => { setData(null); setRouteId(e.target.value); }}>
        {routes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      <p className="muted">
        {data.route.name} &middot; {data.buses.length} buses tracked &middot; updates every 5 seconds
      </p>
      <MapContainer center={line[0]} zoom={14} className="map">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Polyline positions={line} pathOptions={{ color: '#2563eb', weight: 4 }} />

        {data.stops.map((s) => (
          <CircleMarker
            key={s.order}
            center={[s.lat, s.lng]}
            radius={6}
            pathOptions={{ color: '#1e3a8a', fillColor: '#ffffff', fillOpacity: 1, weight: 3 }}
          >
            <Popup>
              <b>{s.name}</b>
              <br />
              Stop {s.order}
            </Popup>
          </CircleMarker>
        ))}

        {data.buses.map((b) => (
          <CircleMarker
            key={b.id}
            center={[b.lat, b.lng]}
            radius={11}
            pathOptions={{
              color: '#ffffff',
              weight: 3,
              fillColor: b.isStale ? '#9ca3af' : COLORS[b.seatStatus],
              fillOpacity: 1,
            }}
          >
            <Popup>
              <b>{b.numberPlate}</b> ({b.type})
              <br />
              {LABELS[b.seatStatus]}: {b.availableSeats} seats
              <br />
              Speed: {b.speed} km/h
              <br />
              {b.isStale ? 'Location is old (bus offline?)' : 'Updated ' + b.ageSeconds + ' s ago'}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
