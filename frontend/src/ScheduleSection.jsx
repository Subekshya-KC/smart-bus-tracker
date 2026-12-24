import { useEffect, useState } from 'react';

async function request(url, token, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body && JSON.stringify(body),
  });
  if (res.status === 204) return null; // delete sends no content
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || data.message || 'Request failed');
  return data;
}

export default function ScheduleSection({ token, buses }) {
  const [schedules, setSchedules] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [busId, setBusId] = useState('');
  const [routeId, setRouteId] = useState('');
  const [time, setTime] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([request('/api/schedules', token), request('/api/routes', token)])
      .then(([scheduleList, routeList]) => {
        setSchedules(scheduleList);
        setRoutes(routeList);
      })
      .catch((e) => setError(e.message));
  }, [token]);

  async function change(url, method, body) {
    setError('');
    try {
      await request(url, token, method, body);
      setSchedules(await request('/api/schedules', token));
    } catch (e) {
      setError(e.message);
    }
  }

  function add() {
    // One bus on two routes would give wrong live arrival times
    const clash = schedules.some((s) => s.busId === Number(busId) && s.routeId !== Number(routeId));
    if (clash) {
      setError('This bus is already scheduled on another route');
      return;
    }
    change('/api/schedules', 'POST', {
      busId: Number(busId),
      routeId: Number(routeId),
      departureTime: time,
    });
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Schedules</h2>
      {error && <p className="error">{error}</p>}
      <div className="row" style={{ flexDirection: 'column' }}>
        <select className="field" value={busId} onChange={(e) => setBusId(e.target.value)}>
          <option value="">Choose bus...</option>
          {buses.map((b) => <option key={b.id} value={b.id}>{b.numberPlate}</option>)}
        </select>
        <select className="field" value={routeId} onChange={(e) => setRouteId(e.target.value)}>
          <option value="">Choose route...</option>
          {routes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <input className="field" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        <button className="go" onClick={add} disabled={!busId || !routeId || !time}>Add schedule</button>
      </div>

      {schedules.map((s) => (
        <p key={s.id}>
          {s.departureTime} · {s.numberPlate} · {s.routeName}{' '}
          <button onClick={() => change('/api/schedules/' + s.id, 'DELETE')}>Remove</button>
        </p>
      ))}
    </div>
  );
}