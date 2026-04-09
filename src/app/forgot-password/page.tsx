"use client";
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  const vantaRef = useRef<HTMLDivElement>(null);
  const [vantaEffect, setVantaEffect] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    if (!vantaEffect && typeof window !== 'undefined') {
      const threeScript = document.createElement('script');
      threeScript.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r134/three.min.js";
      threeScript.async = true;
      document.body.appendChild(threeScript);

      threeScript.onload = () => {
         const vantaScript = document.createElement('script');
         vantaScript.src = "https://cdn.jsdelivr.net/npm/vanta@latest/dist/vanta.net.min.js";
         vantaScript.async = true;
         document.body.appendChild(vantaScript);

         vantaScript.onload = () => {
             if ((window as any).VANTA && vantaRef.current) {
                 const eff = (window as any).VANTA.NET({
                   el: vantaRef.current,
                   mouseControls: true,
                   touchControls: true,
                   gyroControls: false,
                   minHeight: 200.00,
                   minWidth: 200.00,
                   scale: 1.00,
                   scaleMobile: 1.00,
                   color: 0x3b82f6,
                   backgroundColor: 0x0f172a
                 });
                 setVantaEffect(eff);
             }
         };
      };
    }
    return () => {
      if (vantaEffect) vantaEffect.destroy();
    };
  }, [vantaEffect]);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, newPassword })
      });
      
      const data = await res.json();

      if (data.success) {
        setSuccess(data.message);
        setTimeout(() => {
           router.push('/');
        }, 3000);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('An error occurred during password reset.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-container" style={{ overflow: 'hidden', position: 'relative' }}>
      <div ref={vantaRef} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: -2 }}></div>
      
      <div className="glass-panel" style={{ maxWidth: '400px', width: '100%', textAlign: 'center', zIndex: 1 }}>
        <h1>Reset Password</h1>
        <p style={{ marginBottom: '2rem' }}>Enter your email and a new password to reset it securely.</p>
        
        <form onSubmit={handleReset} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <input 
            type="email" 
            placeholder="Corporate Email Address" 
            className="glass-input" 
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />

          <input 
            type="password" 
            placeholder="New Secure Password" 
            className="glass-input" 
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          
          {error && <p style={{ color: 'var(--danger-color)', fontSize: '0.9rem', textAlign: 'left' }}>{error}</p>}
          {success && <p style={{ color: 'var(--success-color)', fontSize: '0.9rem', textAlign: 'left' }}>{success}</p>}
          
          <button type="submit" className="glass-btn primary" disabled={loading} style={{ width: '100%' }}>
            {loading ? 'Processing...' : 'Reset Password'}
          </button>
        </form>

        <div style={{ marginTop: '1.5rem' }}>
           <a href="/" style={{ color: 'white', textDecoration: 'underline', fontSize: '0.9rem' }}>
               Back to Login
           </a>
        </div>
      </div>
      
      <div style={{ position: 'fixed', top: '20%', left: '10%', width: '300px', height: '300px', background: 'var(--primary-color)', filter: 'blur(100px)', opacity: 0.3, zIndex: -1, borderRadius: '50%' }}></div>
      <div style={{ position: 'fixed', bottom: '10%', right: '20%', width: '400px', height: '400px', background: 'var(--success-color)', filter: 'blur(120px)', opacity: 0.2, zIndex: -1, borderRadius: '50%' }}></div>
    </main>
  );
}
