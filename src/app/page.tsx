// "use client" is required by Next.js to run this code on the browser instead of the server
"use client";

// Import React State hooks to manage variables on the screen without reloading the page
import { useState } from 'react';
// Import the Next.js router to physically change pages
import { useRouter } from 'next/navigation';

export default function LoginGateway() {
  // Store what the user types into the input box
  const [email, setEmail] = useState('');
  
  // Boolean to lock the button and show a spinner while waiting for the server
  const [loading, setLoading] = useState(false);
  
  // String to hold any red text errors (like 'Email not found')
  const [error, setError] = useState('');
  
  // Initialize the router function to redirect the user
  const router = useRouter();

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
        // Package the typed email into a JSON string payload
        body: JSON.stringify({ email })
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
    <main className="auth-container">
      {/* 'glass-panel' applies the premium Glassmorphism backdrop-filter */}
      <div className="glass-panel" style={{ maxWidth: '400px', width: '100%', textAlign: 'center' }}>
        <h1>Global Connect</h1>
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
          
          {/* If the 'error' string is not empty, dynamically render a red paragraph block */}
          {error && <p style={{ color: 'var(--danger-color)', fontSize: '0.9rem', textAlign: 'left' }}>{error}</p>}
          
          {/* Submit button dynamically changes text based on the 'loading' boolean */}
          <button type="submit" className="glass-btn primary" disabled={loading} style={{ width: '100%' }}>
            {loading ? 'Authenticating...' : 'Secure Login'}
          </button>
        </form>
      </div>
      
      {/* Absolute positioned background Orbs for Premium Lighting aesthetics */}
      <div style={{ position: 'fixed', top: '20%', left: '10%', width: '300px', height: '300px', background: 'var(--primary-color)', filter: 'blur(100px)', opacity: 0.3, zIndex: -1, borderRadius: '50%' }}></div>
      <div style={{ position: 'fixed', bottom: '10%', right: '20%', width: '400px', height: '400px', background: 'var(--success-color)', filter: 'blur(120px)', opacity: 0.2, zIndex: -1, borderRadius: '50%' }}></div>
    </main>
  );
}
