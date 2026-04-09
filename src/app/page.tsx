// "use client" is required by Next.js to run this code on the browser instead of the server
"use client";

// Import React State hooks to manage variables on the screen without reloading the page
import { useState, useEffect, useRef } from 'react';
// Import the Next.js router to physically change pages
import { useRouter } from 'next/navigation';

export default function LoginGateway() {
  // Store what the user types into the input boxes
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Reference for the Vanta background
  const vantaRef = useRef<HTMLDivElement>(null);
  const [vantaEffect, setVantaEffect] = useState<any>(null);
  
  // Boolean to lock the button and show a spinner while waiting for the server
  const [loading, setLoading] = useState(false);
  
  // String to hold any red text errors (like 'Email not found')
  const [error, setError] = useState('');
  
  // Initialize the router function to redirect the user
  const router = useRouter();

  // Load Vanta Background dynamically on mount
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
                   backgroundColor: 0x0f172a // Matches the dark modern theme
                 });
                 setVantaEffect(eff);
             }
         };
      };
    }
    
    // Cleanup Vanta on dismount
    return () => {
      if (vantaEffect) vantaEffect.destroy();
    };
  }, [vantaEffect]);

  // This executes when the user clicks the "Secure Login" button
  const handleLogin = async (e: React.FormEvent) => {
    // Prevent the default HTML form submission which refreshes the whole page
    e.preventDefault();
    
    // Start the loading state and clear any old error messages
    setLoading(true);
    setError('');

    try {
      // Send a POST request to our Custom API endpoint located at '/api/auth'
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Package the typed email and password into a JSON string payload
        body: JSON.stringify({ email, password })
      });
      
      // Parse the JSON Object returned by the server
      const data = await res.json();

      // If the Server verifies the user successfully...
      if (data.success) {
        // Save the authenticated user's profile tightly into the browser's Local Storage
        // This persists their login so they don't have to sign in every time they refresh
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        
        // Logical Gateway Routing:
        // If the server tagged them as a Manager, push them securely to the Analytics Analytics route
        if (data.user.IsManager) {
           router.push('/manager');
        } else {
           // Otherwise, push them to the standard Check-In Dashboard route
           router.push('/dashboard');
        }
      } else {
        // The server returned success: false (User not found)
        setError('Email not recognized in the system.');
      }
    } catch (err) {
      // This catches total network failures (like if the wifi drops)
      setError('An error occurred during authentication.');
    } finally {
      // Always stop the loading spinner, regardless of success or failure
      setLoading(false);
    }
  };

  return (
    // 'auth-container' uses flexbox in globals.css to center everything
    <main className="auth-container" style={{ overflow: 'hidden', position: 'relative' }}>
      {/* ISOLATED VANTA CONTAINER: Prevents React Hydration DOM Collisions */}
      <div ref={vantaRef} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: -2 }}></div>
      
      {/* 'glass-panel' applies the premium Glassmorphism backdrop-filter */}
      <div className="glass-panel" style={{ maxWidth: '400px', width: '100%', textAlign: 'center', zIndex: 1 }}>
        <h1>DES Tracking system</h1>
        <p style={{ marginBottom: '2rem' }}>Sign in to your corporate attendance portal.</p>
        
        {/* The secure login form binds 'handleLogin' to the Submission Enter key */}
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          
          {/* Email input field bound explicitly to the 'email' state */}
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
            placeholder="Secure Password" 
            className="glass-input" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          
          {/* If the 'error' string is not empty, dynamically render a red paragraph block */}
          {error && <p style={{ color: 'var(--danger-color)', fontSize: '0.9rem', textAlign: 'left' }}>{error}</p>}
          
          {/* Submit button dynamically changes text based on the 'loading' boolean */}
          <button type="submit" className="glass-btn primary" disabled={loading} style={{ width: '100%' }}>
            {loading ? 'Authenticating...' : 'Secure Login'}
          </button>
        </form>

        <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
           <a href="/signup" style={{ color: 'white', textDecoration: 'underline', fontSize: '0.9rem' }}>
               Don't have an account? Sign Up
           </a>
           <a href="/forgot-password" style={{ color: 'var(--danger-color)', textDecoration: 'underline', fontSize: '0.9rem' }}>
               Forgot Password? Reset it here
           </a>
        </div>
      </div>
      
      {/* Absolute positioned background Orbs for Premium Lighting aesthetics */}
      <div style={{ position: 'fixed', top: '20%', left: '10%', width: '300px', height: '300px', background: 'var(--primary-color)', filter: 'blur(100px)', opacity: 0.3, zIndex: -1, borderRadius: '50%' }}></div>
      <div style={{ position: 'fixed', bottom: '10%', right: '20%', width: '400px', height: '400px', background: 'var(--success-color)', filter: 'blur(120px)', opacity: 0.2, zIndex: -1, borderRadius: '50%' }}></div>
    </main>
  );
}
