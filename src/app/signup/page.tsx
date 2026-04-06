"use client";

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function SignupGateway() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [managerEmail, setManagerEmail] = useState('');
  const [projectName, setProjectName] = useState('');
  const [shift, setShift] = useState('Morning Shift');

  const vantaRef = useRef<HTMLDivElement>(null);
  const [vantaEffect, setVantaEffect] = useState<any>(null);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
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

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, managerEmail, projectName, shift })
      });
      
      const data = await res.json();

      if (data.success) {
        setSuccess('Registration successful! Redirecting to login...');
        setTimeout(() => {
           router.push('/');
        }, 1500);
      } else {
        setError(data.message || 'Registration failed.');
      }
    } catch (err) {
      setError('An error occurred during registration.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-container" style={{ overflow: 'hidden', position: 'relative' }}>
      <div ref={vantaRef} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: -2 }}></div>
      
      <div className="glass-panel" style={{ maxWidth: '400px', width: '100%', textAlign: 'center', zIndex: 1, maxHeight: '90vh', overflowY: 'auto' }}>
        <h2>Employee Registration</h2>
        <p style={{ marginBottom: '1.5rem', fontSize: '0.9rem' }}>Create a secure password or establish a new profile.</p>
        
        <form onSubmit={handleSignup} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          
          <input 
            type="text" 
            placeholder="Full Name (E.g. John Doe)" 
            className="glass-input" 
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <input 
            type="email" 
            placeholder="Corporate Email Address" 
            className="glass-input" 
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input 
            type="password" 
            placeholder="Secure Password" 
            className="glass-input" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          
          <input 
            type="email" 
            placeholder="Manager's Email (Optional)" 
            className="glass-input" 
            value={managerEmail}
            onChange={(e) => setManagerEmail(e.target.value)}
          />

          <input 
            type="text" 
            placeholder="Project Name (Optional)" 
            className="glass-input" 
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
          />

          <select
             className="glass-input" 
             value={shift} 
             onChange={(e) => setShift(e.target.value)}
             style={{ padding: '0.8rem' }}
          >
             <option value="Morning Shift">Morning Shift</option>
             <option value="Afternoon Shift">Afternoon Shift</option>
             <option value="Night Shift">Night Shift</option>
             <option value="General Shift">General Shift</option>
          </select>
          
          {error && <p style={{ color: 'var(--danger-color)', fontSize: '0.9rem', textAlign: 'left' }}>{error}</p>}
          {success && <p style={{ color: 'var(--success-color)', fontSize: '0.9rem', textAlign: 'left' }}>{success}</p>}
          
          <button type="submit" className="glass-btn primary" disabled={loading} style={{ width: '100%', marginTop: '0.5rem' }}>
            {loading ? 'Registering...' : 'Complete Sign Up'}
          </button>
        </form>

        <div style={{ marginTop: '1.5rem' }}>
           <Link href="/" style={{ color: 'white', textDecoration: 'underline', fontSize: '0.9rem' }}>
               Back to Login
           </Link>
        </div>
      </div>
      
      <div style={{ position: 'fixed', top: '20%', left: '10%', width: '300px', height: '300px', background: 'var(--primary-color)', filter: 'blur(100px)', opacity: 0.3, zIndex: -1, borderRadius: '50%' }}></div>
      <div style={{ position: 'fixed', bottom: '10%', right: '20%', width: '400px', height: '400px', background: 'var(--success-color)', filter: 'blur(120px)', opacity: 0.2, zIndex: -1, borderRadius: '50%' }}></div>
    </main>
  );
}
