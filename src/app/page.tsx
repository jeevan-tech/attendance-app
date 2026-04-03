"use client";
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginGateway() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();

      if (data.success) {
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        if (data.user.IsManager) {
           router.push('/manager');
        } else {
           router.push('/dashboard');
        }
      } else {
        setError('Email not recognized in the system.');
      }
    } catch (err) {
      setError('An error occurred during authentication.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-container">
      <div className="glass-panel" style={{ maxWidth: '400px', width: '100%', textAlign: 'center' }}>
        <h1>Global Connect</h1>
        <p style={{ marginBottom: '2rem' }}>Sign in to your corporate attendance portal.</p>
        
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <input 
            type="email" 
            placeholder="Corporate Email Address" 
            className="glass-input" 
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
          {error && <p style={{ color: 'var(--danger-color)', fontSize: '0.9rem', textAlign: 'left' }}>{error}</p>}
          <button type="submit" className="glass-btn primary" disabled={loading} style={{ width: '100%' }}>
            {loading ? 'Authenticating...' : 'Secure Login'}
          </button>
        </form>
      </div>
      
      {/* Background Orbs for Premium Look */}
      <div style={{ position: 'fixed', top: '20%', left: '10%', width: '300px', height: '300px', background: 'var(--primary-color)', filter: 'blur(100px)', opacity: 0.3, zIndex: -1, borderRadius: '50%' }}></div>
      <div style={{ position: 'fixed', bottom: '10%', right: '20%', width: '400px', height: '400px', background: 'var(--success-color)', filter: 'blur(120px)', opacity: 0.2, zIndex: -1, borderRadius: '50%' }}></div>
    </main>
  );
}
