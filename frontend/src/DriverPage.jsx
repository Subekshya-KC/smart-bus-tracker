import { useEffect, useRef, useState } from 'react';

const SEAT_LABEL = {
  AVAILABLE: 'Seats available',
  FEW_SEATS_LEFT: 'Few seats left',
  FULL: 'Full',
};

async function api(method, url, token, body) {
  const res = await fetch(url, {
    method: method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error((data && (data.error || data.message)) || 'Request failed');
  return data;
}

export default function DriverPage({ token, user }) {
  const [bus, setBus] = useState(null);
  const [error, setError] = useState('');
  const [sharing, setSharing] = useState(false);
  const [lastSent, setLastSent] = useState('');
  const watchRef = useRef(null);
  const lastPostRef = useRef(0);

  useEffect(() => {
    let active = true;
    api('GET', '/api/buses', token)
      .then((buses) => {
        if (!active) return;
        const mine = buses.find((b) => b.driverId === user.id);
        if (mine) setBus(mine);
        else setError('No bus is assigned to you yet. Ask an admin.');
      })
      .catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, [token, user.id]);

  useEffect(() => {
    return () => {
      if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    };
  }, []);

  async function changeSeats(delta) {
    if (!bus) return;
    const next = Math.max(0, Math.min(bus.capacity, bus.occupiedSeats + delta));
    if (next === bus.occupiedSeats) return;
    try {
      const updated = await api('PATCH', '/api/buses/' + bus.id + '/seats', token, { occupiedSeats: next });
      setBus(updated);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }

  function startSharing() {
    if (!navigator.geolocation) {
      setError('This browser does not support GPS.');
      return;
    }
    setError('');
    watchRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const now = Date.now();
        if (now - lastPostRef.current < 5000) return;
        lastPostRef.current = now;
        try {
          await api('POST', '/api/buses/' + bus.id + '/location', token, {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            speed: Math.max(0, Math.round((pos.coords.speed || 0) * 3.6)),
          });
          setLastSent(new Date().toLocaleTimeString());
        } catch (e) {
          setError(e.message);
        }
      },
      (err) => setError('GPS error: ' + err.message),
      { enableHighAccuracy: true }
    );
    setSharing(true);
  }

  function stopSharing() {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    watchRef.current = null;
    setSharing(false);
  }

  if (user.role !== 'DRIVER' && user.role !== 'ADMIN') {
    return <p className="error">This page is only for drivers.</p>;
  }

  return (
    <div>
      {error && <p className="error">{error}</p>}
      {bus && (
        <div>
          <div className="card">
            <div className="big">{bus.numberPlate}</div>
            <div className="muted">{bus.type} &middot; capacity {bus.capacity}</div>
            <p>
              <span className={'badge ' + bus.seatStatus}>{SEAT_LABEL[bus.seatStatus]}</span>
            </p>
            <div className="item">
              <button className="seatbtn" onClick={() => changeSeats(-1)}>-</button>
              <div style={{ textAlign: 'center' }}>
                <div className="big">{bus.occupiedSeats} / {bus.capacity}</div>
                <div className="muted">occupied &middot; {bus.availableSeats} free</div>
              </div>
              <button className="seatbtn" onClick={() => changeSeats(1)}>+</button>
            </div>
          </div>

          <div className="card">
            <div className="big">Share my location</div>
            <p className="muted">
              Sends your GPS position every 5 seconds so passengers see the bus on the map.
              Works best on a phone.
            </p>
            {!sharing && <button className="go" onClick={startSharing}>Start sharing</button>}
            {sharing && <button className="go stop" onClick={stopSharing}>Stop sharing</button>}
            {lastSent && <p className="muted">Last sent at {lastSent}</p>}
          </div>
        </div>
      )}
    </div>
  );
}