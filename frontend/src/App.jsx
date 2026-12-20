import { useState, useEffect } from 'react'

function App() {
  const [message, setMessage] = useState('Loading...')

  useEffect(() => {
    fetch('http://127.0.0.1:8000/')
      .then((response) => response.json())
      .then((data) => setMessage(data.message))
      .catch(() => setMessage('Could not reach the backend'))
  }, [])

  return (
    <div>
      <h1>ReBuild</h1>
      <p>Don't Demolish. Reimagine.</p>
      <p>Backend says: {message}</p>
    </div>
  )
}

export default App 