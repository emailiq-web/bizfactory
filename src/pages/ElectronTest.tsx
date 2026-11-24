export default function ElectronTest() {
  return (
    <div style={{ padding: 40, color: 'white', background: '#050505', minHeight: '100vh' }}>
      <h1 style={{ fontSize: 24, marginBottom: 16 }}>✅ Electron Test Page</h1>
      <p style={{ marginBottom: 8 }}>Origin: <code id="origin">{window.location.origin}</code></p>
      <p style={{ marginBottom: 8 }}>UA: <code id="ua">{navigator.userAgent}</code></p>
      <p style={{ marginBottom: 8 }}>localStorage: <code id="ls">{typeof localStorage}</code></p>
      <p style={{ marginBottom: 8 }}>sessionStorage: <code id="ss">{typeof sessionStorage}</code></p>
      <div style={{ marginTop: 24 }}>
        <p style={{ marginBottom: 4 }}>Mock user from localStorage:</p>
        <pre id="mock-user" style={{ background: '#111', padding: 12, borderRadius: 8, fontSize: 12, maxWidth: 600, overflow: 'auto' }}>
          {(() => {
            try { return JSON.stringify(JSON.parse(localStorage.getItem('bf_auth') || 'null'), null, 2); }
            catch { return 'No user found'; }
          })()}
        </pre>
      </div>
    </div>
  );
}
