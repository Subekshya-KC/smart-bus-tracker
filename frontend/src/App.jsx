import { useEffect, useState } from 'react';
import axios from 'axios';

function App() {
  const [status, setStatus] = useState('Checking...');

  useEffect(() => {
    axios.get('http://localhost:5000/api/health')
      .then(res => setStatus(res.data.message))
      .catch(() => setStatus('Backend not reachable'));
  }, []);

  return (
    <div style={{ padding: 40, fontFamily: 'sans-serif' }}>
      <h1>Smart Bus Tracker</h1>
      <p>API status: {status}</p>
    </div>
  );
}

export default App;