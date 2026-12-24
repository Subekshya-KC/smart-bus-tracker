import { useCallback, useEffect, useState } from 'react';
import ScheduleSection from './ScheduleSection.jsx';

const emptyBus = { numberPlate: '', capacity: '', type: 'LOCAL' };

export default function AdminPage({ token }) {
  const [buses, setBuses] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [form, setForm] = useState(emptyBus);
  const [error, setError] = useState('');

  const api = useCallback(async (url, method = 'GET', body) => {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: body && JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.message || 'Request failed');
    return data;
  }, [token]);

  const load = useCallback(
    () => Promise.all([api('/api/buses'), api('/api/users')])
      .then(([busList, users]) => {
        setBuses(busList);
        setDrivers(users.filter((u) => u.role === 'DRIVER'));
      })
      .catch((e) => setError(e.message)),
    [api]
  );

  useEffect(() => { load(); }, [load]);

  async function save(url, method, body) {
    setError('');
    try {
      await api(url, method, body);
      await load();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }

  async function addBus() {
    const ok = await save('/api/buses', 'POST', { ...form, capacity: Number(form.capacity) });
    if (ok) setForm(emptyBus);
  }

  function assignDriver(bus, value) {
    // PUT replaces the whole bus, so send the current seat count too
    save('/api/buses/' + bus.id, 'PUT', {
      numberPlate: bus.numberPlate,
      capacity: bus.capacity,
      occupiedSeats: bus.occupiedSeats,
      type: bus.type,
      driverId: value ? Number(value) : null,
    });
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <div>
      {error && <p className="error">{error}</p>}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Add a bus</h2>
        <div className="row" style={{ flexDirection: 'column' }}>
          <input className="field" placeholder="Number plate" value={form.numberPlate} onChange={set('numberPlate')} />
          <input className="field" type="number" min="1" max="100" placeholder="Total seats" value={form.capacity} onChange={set('capacity')} />
          <select className="field" value={form.type} onChange={set('type')}>
            <option>LOCAL</option>
            <option>MICRO</option>
            <option>TOURIST</option>
          </select>
          <button className="go" onClick={addBus} disabled={!form.numberPlate || !form.capacity}>Add bus</button>
        </div>
      </div>
      <ScheduleSection token={token} buses={buses} />
      {buses.map((bus) => (
        <div className="card" key={bus.id}>
          <strong>{bus.numberPlate}</strong>
          <p className="muted">{bus.type}, {bus.capacity} seats</p>
          <label>
            Driver{' '}
            <select value={bus.driverId || ''} onChange={(e) => assignDriver(bus, e.target.value)}>
              <option value="">No driver</option>
              {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
        </div>
      ))}
    </div>
  );
}