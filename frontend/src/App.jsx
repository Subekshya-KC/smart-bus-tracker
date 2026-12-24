import { useEffect, useState } from 'react';
import './index.css';
import MapView from './MapView.jsx';
import Login from './Login.jsx';
import DriverPage from './DriverPage.jsx';
import AdminPage from './AdminPage.jsx';

const SEAT_LABEL = {
  AVAILABLE: 'Seats available',
  FEW_SEATS_LEFT: 'Few seats left',
  FULL: 'Full',
};

function SeatBadge({ status, seats }) {
  return (
    <span className={'badge ' + status}>
      {SEAT_LABEL[status]} ({seats})
    </span>
  );
}

async function getJson(url) {
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || data.message || 'Request failed');
  return data;
}

function FindBus({ stations }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function search() {
    setError('');
    setResult(null);
    try {
      const url = '/api/search?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to);
      setResult(await getJson(url));
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <div className="card">
        <div className="row">
          <select value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="">From...</option>
            {stations.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
          </select>
          <select value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">To...</option>
            {stations.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
          </select>
          <button className="go" onClick={search} disabled={!from || !to}>Search</button>
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      {result && result.count === 0 && (
        <p className="muted">No buses go from {result.from} to {result.to} in this direction.</p>
      )}
      {result && result.results.map((r, i) => (
        <div className="card item" key={i}>
          <div>
            <div className="big">{r.departureTime} &middot; Rs {r.fare}</div>
            <div className="muted">
              {r.routeName} &middot; {r.stopsBetween} stops &middot; {r.bus.numberPlate} ({r.bus.type})
            </div>
            <div>Trip: {r.distanceKm} km, about {r.travelMinutes} min</div>
            <div>
              {r.arrival
                ? `Bus is ${r.arrival.distanceKm} km away, arrives in about ${r.arrival.etaMinutes} min`
                : 'No live arrival (bus is offline or has passed your stop)'}
            </div>
          </div>
          <SeatBadge status={r.bus.seatStatus} seats={r.bus.availableSeats} />
        </div>
      ))}
    </div>
  );
}

function Board({ stations }) {
  const [stationId, setStationId] = useState('');
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!stationId) return undefined;
    let active = true;

    async function load() {
      try {
        const data = await getJson('/api/stations/' + stationId + '/board');
        if (active) { setBoard(data); setError(''); }
      } catch (e) {
        if (active) setError(e.message);
      }
    }

    load();
    const timer = setInterval(load, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [stationId]);

  return (
    <div>
      <div className="card">
        <select value={stationId} onChange={(e) => { setBoard(null); setStationId(e.target.value); }}>
          <option value="">Choose your station...</option>
          {stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <p className="muted">Updates every 5 seconds. ETA assumes about {board ? board.assumedSpeedKmh : 15} km/h.</p>
      </div>

      {error && <p className="error">{error}</p>}
      {board && board.count === 0 && <p className="muted">No tracked buses are heading to {board.station.name} right now.</p>}
      {board && board.arrivals.map((a) => (
        <div className="card item" key={a.bus.id + '-' + a.routeId}>
          <div>
            <div className="big">{a.etaMinutes} min &middot; {a.distanceKm} km</div>
            <div className="muted">
              {a.routeName} &middot; {a.stopsAway} stops away &middot; {a.bus.numberPlate}
            </div>
          </div>
          <SeatBadge status={a.bus.seatStatus} seats={a.bus.availableSeats} />
        </div>
      ))}
    </div>
  );
}

function loadSession() {
  try {
    const session = JSON.parse(localStorage.getItem('session'));
    const part = session.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part)).exp * 1000 > Date.now() ? session : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [tab, setTab] = useState('find');
  const [stations, setStations] = useState([]);
  const [error, setError] = useState('');
  const [session, setSession] = useState(loadSession);

  useEffect(() => {
    getJson('/api/stations').then(setStations).catch((e) => setError(e.message));
  }, []);

  function handleLogin(token, user) {
    const s = { token: token, user: user };
    localStorage.setItem('session', JSON.stringify(s));
    setSession(s);
  }

  function logout() {
    localStorage.removeItem('session');
    setSession(null);
  }

  return (
    <div className="app">
      <div className="topbar">
        <h1>Kathmandu Bus Tracker</h1>
        {session && (
          <button className="logout" onClick={logout}>
            Logout ({session.user.name})
          </button>
        )}
      </div>
      <p className="sub">Find your bus, see when it arrives and whether it has seats.</p>

      <div className="tabs">
        <button className={tab === 'find' ? 'active' : ''} onClick={() => setTab('find')}>Find a bus</button>
        <button className={tab === 'board' ? 'active' : ''} onClick={() => setTab('board')}>Station board</button>
        <button className={tab === 'map' ? 'active' : ''} onClick={() => setTab('map')}>Live map</button>
        <button className={tab === 'staff' ? 'active' : ''} onClick={() => setTab('staff')}>Staff</button>
      </div>

      {error && <p className="error">Cannot reach the server: {error}</p>}
      {tab === 'find' && <FindBus stations={stations} />}
      {tab === 'board' && <Board stations={stations} />}
      {tab === 'map' && <MapView />}
      {tab === 'staff' && !session && <Login onLogin={handleLogin} />}
      {tab === 'staff' && session && (session.user.role === 'ADMIN'
        ? <AdminPage token={session.token} />
        : <DriverPage token={session.token} user={session.user} />)}
    </div>
  );
}