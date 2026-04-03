"use client";
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';

export default function Dashboard() {
  const [user, setUser] = useState<any>(null);
  const [ipInfo, setIpInfo] = useState<{ip: string, isOffice: boolean} | null>(null);
  const [activeLog, setActiveLog] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const router = useRouter();

  useEffect(() => {
    const storedUser = localStorage.getItem('currentUser');
    if (!storedUser) {
      router.push('/');
      return;
    }
    const parsed = JSON.parse(storedUser);
    if (parsed.IsManager && parsed.Name === 'Manager') {
      router.push('/manager');
      return;
    }
    setUser(parsed);
    fetchState(parsed.Email);
    fetchIp();
    startCamera();

    return () => {
      // Clean up camera on unmount
      if (videoRef.current && videoRef.current.srcObject) {
         const stream = videoRef.current.srcObject as MediaStream;
         stream.getTracks().forEach(t => t.stop());
      }
    };
  }, [router]);

  const fetchState = async (email: string) => {
    try {
      const res = await fetch(`/api/logs?userEmail=${encodeURIComponent(email)}`);
      const data = await res.json();
      if (data.success && data.logs.length > 0) {
        // Find if they have an active check in without a checkout for today
        const todayStr = new Date().toDateString();
        const active = data.logs.find((l: any) => !l.CheckOutTime && new Date(l.CheckInTime).toDateString() === todayStr);
        setActiveLog(active || null);
      }
    } catch {
       setError("Could not load previous logs.");
    } finally {
      setLoading(false);
    }
  };

  const fetchIp = async () => {
    try {
      const res = await fetch('https://api.ipify.org?format=json');
      const data = await res.json();
      const ip = data.ip;
      // Per instructions: "104.x.x.x Block is office network"
      const isOffice = ip.startsWith('104.');
      setIpInfo({ ip, isOffice });
    } catch (e) {
      setIpInfo({ ip: 'Unknown', isOffice: false });
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      setError("Please allow camera permissions to mark attendance.");
    }
  };

  const captureImage = (): string | null => {
    if (!videoRef.current) return null;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.8);
    }
    return null;
  };

  const handleAction = async (actionType: 'CHECKIN' | 'CHECKOUT') => {
    setError('');
    setMessage('');
    const photo = captureImage();
    
    if (!photo) {
      setError("Camera feed not ready.");
      return;
    }

    if (actionType === 'CHECKOUT' && activeLog) {
      // Client side explicit validation
      const checkInTime = new Date(activeLog.CheckInTime);
      const now = new Date();
      const diffHours = Math.abs(now.getTime() - checkInTime.getTime()) / 36e5;
      if (diffHours < 4) {
        setError("You must complete a minimum of 4 hours before checking out.");
        return;
      }
    }

    try {
      if (actionType === 'CHECKIN') {
        const res = await fetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            UserEmail: user.Email,
            EmployeeName: user.Name,
            ManagerEmail: user.ManagerEmail,
            LocationStatus: ipInfo?.isOffice ? "Corporate Network" : "External Network",
            Selfie: photo,
            IPAddress: ipInfo?.ip
          })
        });
        const data = await res.json();
        if (data.success) {
          setActiveLog(data.log);
          setMessage("Successfully Checked In!");
        } else {
          setError(data.message || "Failed to check in.");
        }
      } else if (actionType === 'CHECKOUT') {
        const res = await fetch('/api/logs', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: activeLog.id,
            type: 'CHECKOUT',
            payload: { SelfieOut: photo }
          })
        });
        const data = await res.json();
        if (data.success) {
          setActiveLog(null); // Clear active shift
          setMessage("Successfully Checked Out. Have a great day!");
        } else {
          setError(data.message || "Failed to check out.");
        }
      }
    } catch (err) {
      setError("Network error communicating with the server.");
    }
  };

  const logout = () => {
    localStorage.removeItem('currentUser');
    router.push('/');
  };

  if (loading || !user) return <div className="auth-container">Loading...</div>;

  return (
    <div className="dashboard-container">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h2 style={{ marginBottom: 0 }}>Welcome, {user.Name}</h2>
          <p>Global Connect Attendance Portal</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
           {user.IsManager && <button onClick={() => router.push('/manager')} className="glass-btn">Switch to Manager</button>}
           <button onClick={logout} className="glass-btn danger" style={{ padding: '0.5rem 1rem' }}>Logout</button>
        </div>
      </header>

      <div className="grid-2">
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3>Identity Verification</h3>
          <div className="camera-container">
            <video ref={videoRef} autoPlay playsInline muted />
          </div>
          
          <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
            <p><strong>Detected IP:</strong> {ipInfo?.ip || 'Loading...'}</p>
            <p><strong>Network Status:</strong> {ipInfo ? (ipInfo.isOffice ? '🏢 Corporate Network' : '🏠 External Network') : '...'}</p>
          </div>
        </div>

        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '2rem', textAlign: 'center' }}>
          {activeLog ? (
            <>
              <div>
                <h3 style={{ color: 'var(--success-color)', fontSize: '2rem', marginBottom: '1rem' }}>Active Shift</h3>
                <p><strong>Started at:</strong> {new Date(activeLog.CheckInTime).toLocaleTimeString()}</p>
                <p><strong>Location:</strong> {activeLog.LocationStatus}</p>
              </div>
              <button onClick={() => handleAction('CHECKOUT')} className="glass-btn danger" style={{ width: '100%', fontSize: '1.2rem', padding: '1.5rem' }}>
                End Shift & Check Out
              </button>
            </>
          ) : (
            <>
              <div>
                <h3 style={{ fontSize: '2rem', marginBottom: '1rem' }}>Ready to Work</h3>
                <p>Please look at the camera to verify your identity.</p>
              </div>
              <button onClick={() => handleAction('CHECKIN')} className="glass-btn success" style={{ width: '100%', fontSize: '1.2rem', padding: '1.5rem' }}>
                Verify & Check In
              </button>
            </>
          )}

          {error && <p style={{ color: 'var(--danger-color)' }}>{error}</p>}
          {message && <p style={{ color: 'var(--success-color)' }}>{message}</p>}
        </div>
      </div>
      
      {/* Background Orbs */}
      <div style={{ position: 'fixed', top: '10%', left: '-10%', width: '400px', height: '400px', background: 'var(--primary-color)', filter: 'blur(150px)', opacity: 0.15, zIndex: -1, borderRadius: '50%' }}></div>
    </div>
  );
}
