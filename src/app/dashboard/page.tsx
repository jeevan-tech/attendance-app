"use client";
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';

export default function Dashboard() {
  // We use detailed state management to track all variables on the screen dynamically
  const [user, setUser] = useState<any>(null); // Stores the logged-in user profile
  const [ipInfo, setIpInfo] = useState<{ip: string, isOffice: boolean} | null>(null); // Stores IP and network status
  const [activeLog, setActiveLog] = useState<any>(null); // Stores an active shift log if they haven't checked out
  const [completedLog, setCompletedLog] = useState<any>(null); // Stores a completed shift log for today to prevent duplicate check-ins
  const [loading, setLoading] = useState(true); // Loading lock
  const [error, setError] = useState(''); // Red error text
  const [message, setMessage] = useState(''); // Green success text
  
  // Shift Management States
  const [showShiftForm, setShowShiftForm] = useState(false);
  const [requestedShift, setRequestedShift] = useState('Morning Shift');
  const [shiftComments, setShiftComments] = useState('');

  // HTML5 Reference to physically stream the computer's camera directly into the webpage
  const videoRef = useRef<HTMLVideoElement>(null);
  const router = useRouter();

  const fetchProfile = async (email: string) => {
    try {
      const res = await fetch(`/api/users?email=${encodeURIComponent(email)}`);
      const data = await res.json();
      if (data.success) {
        setUser((prev: any) => ({ ...prev, Shift: data.user.Shift, ShiftChangeRequest: data.user.ShiftChangeRequest, ProjectName: data.user.ProjectName }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  // useEffect runs immediately when the page loads
  useEffect(() => {
    // 1. Check LocalStorage for authentication
    const storedUser = localStorage.getItem('currentUser');
    if (!storedUser) {
      // If they bypassed the login screen, kick them out back to the homepage
      router.push('/');
      return;
    }
    const parsed = JSON.parse(storedUser);
    
    // 2. Prevent Managers without Employee assignments from hitting this dashboard
    if (parsed.IsManager && parsed.Name === 'Manager') {
      router.push('/manager');
      return;
    }
    
    // 3. Save the valid user to state and fire off our core loading functions
    setUser(parsed);
    fetchProfile(parsed.Email);
    fetchState(parsed.Email);
    fetchIp();
    startCamera();

    // 4. Cleanup function: When the user leaves this page, mathematically force the camera hardware to turn off
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
         const stream = videoRef.current.srcObject as MediaStream;
         stream.getTracks().forEach(t => t.stop());
      }
    };
  }, [router]);

  // Ask the backend API if this user has any active logs today
  const fetchState = async (email: string) => {
    try {
      const res = await fetch(`/api/logs?userEmail=${encodeURIComponent(email)}`);
      const data = await res.json();
      if (data.success && data.logs.length > 0) {
        // We isolate all logs that were generated specifically today
        const todayStr = new Date().toDateString();
        const logsToday = data.logs.filter((l: any) => new Date(l.CheckInTime).toDateString() === todayStr);
        
        // Scan for active or completed logs within today's array
        const active = logsToday.find((l: any) => !l.CheckOutTime);
        const completed = logsToday.find((l: any) => l.CheckOutTime);

        setActiveLog(active || null);
        if (!active && completed) {
           setCompletedLog(completed);
        }
      }
    } catch {
       setError("Could not load previous logs.");
    } finally {
      // Unlock the page rendering
      setLoading(false);
    }
  };

  // Ping an external server (ipify) to figure out precisely what Network the employee is connected to
  const fetchIp = async () => {
    try {
      const res = await fetch('https://api.ipify.org?format=json');
      const data = await res.json();
      const ip = data.ip;
      // NETWORK CHECK RULE: "104.x.x.x Block is office network"
      // If it starts with 104., we successfully mark them as WFO / Corporate Network
      const isOffice = ip.startsWith('104.');
      setIpInfo({ ip, isOffice });
    } catch (e) {
      setIpInfo({ ip: 'Unknown', isOffice: false });
    }
  };

  // Launch the user's Webcam natively inside the browser via the MediaDevices API
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      // Map the raw hardware stream strictly to our <video> element
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      setError("Please allow camera permissions to mark attendance.");
    }
  };

  // Helper function to extract the current camera frame and compress it into a tiny base64 text string
  const captureImage = (): string | null => {
    if (!videoRef.current) return null;
    
    // We create a temporary 2D invisible canvas strictly for drawing the image data
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    
    if (ctx) {
      // Paint the exact frame from the <video> source
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      // Export as a low-quality JPEG string (0.8 = 80%) to save massive amounts of database storage space!
      return canvas.toDataURL('image/jpeg', 0.8);
    }
    return null;
  };

  // The main controller executing the Check-in or Check-out logic
  const handleAction = async (actionType: 'CHECKIN' | 'CHECKOUT') => {
    setError('');
    setMessage('');
    
    // Instantly snap the photo the second they click the button
    const photo = captureImage();
    if (!photo) {
      setError("Camera feed not ready.");
      return;
    }

    if (actionType === 'CHECKOUT' && activeLog) {
      // CLIENT-SIDE VALIDATION: 4 Hour Minimum Rule
      const checkInTime = new Date(activeLog.CheckInTime);
      const now = new Date();
      
      // We subtract the timestamps (in milliseconds), then format it into raw Hours.
      const diffHours = Math.abs(now.getTime() - checkInTime.getTime()) / 36e5;
      
      // If the difference is legitimately less than 4, block the action physically here on the UI.
      if (diffHours < 4) {
        setError("You must complete a minimum of 4 hours before checking out.");
        return;
      }
    }

    try {
      if (actionType === 'CHECKIN') {
        // Tell the Backend to build a massive new database record via the POST route
        const res = await fetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            UserEmail: user.Email,
            EmployeeName: user.Name,
            ManagerEmail: user.ManagerEmail,
            // Assign custom string based on the IP validation rule previously calculated
            LocationStatus: ipInfo?.isOffice ? "Corporate Network" : "External Network",
            Selfie: photo,
            IPAddress: ipInfo?.ip
          })
        });
        const data = await res.json();
        
        if (data.success) {
          // Immediately flip the screen UI into "Checkout Mode"
          setActiveLog(data.log);
          setMessage("Successfully Checked In!");
        } else {
          setError(data.message || "Failed to check in.");
        }
      } else if (actionType === 'CHECKOUT') {
        
        // Tell the Backend to tightly UPDATE the existing record with checkout data via the PUT route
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
          // Kill the activeLog state mathematically reverting the UI back to Check-In mode for tomorrow
          setActiveLog(null); 
          setCompletedLog(data.log); // Update to completed log to prevent duplicate checkins today
          setMessage("Successfully Checked Out. Have a great day!");
        } else {
          setError(data.message || "Failed to check out.");
        }
      }
    } catch (err) {
      setError("Network error communicating with the server.");
    }
  };

  const handleShiftRequest = async () => {
    setError('');
    setMessage('');
    try {
      const res = await fetch('/api/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.Email,
          type: 'REQUEST_SHIFT_CHANGE',
          payload: { RequestedShift: requestedShift, Comments: shiftComments }
        })
      });
      const data = await res.json();
      if (data.success) {
        setMessage('Shift change request submitted successfully!');
        setUser((prev: any) => ({ ...prev, Shift: data.user.Shift, ShiftChangeRequest: data.user.ShiftChangeRequest, ProjectName: data.user.ProjectName })); // update local state with new request
        setShowShiftForm(false);
        setShiftComments('');
      } else {
        setError(data.message || 'Failed to submit request');
      }
    } catch {
      setError('Network error submitting request');
    }
  };

  // Simply clear LocalStorage tokens and redirect
  const logout = () => {
    localStorage.removeItem('currentUser');
    router.push('/');
  };

  // Wait for React to sync variables before showing HTML
  if (loading || !user) return <div className="auth-container">Loading...</div>;

  return (
    // 'dashboard-container' locks the HTML width perfectly in the center of the viewport
    <div className="dashboard-container">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h2 style={{ marginBottom: 0 }}>Welcome, {user.Name}</h2>
          <p>DES Tracking System Attendance Portal</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
           {/* If they happen to ALSO be a Manager, render a special button allowing them to swap interfaces */}
           {user.IsManager && <button onClick={() => router.push('/manager')} className="glass-btn">Switch to Manager</button>}
           <button onClick={logout} className="glass-btn danger" style={{ padding: '0.5rem 1rem' }}>Logout</button>
        </div>
      </header>

      {/* grid-2 gracefully snaps the two massive boxes next to each other on desktop, and stacks on mobile */}
      <div className="grid-2">
        
        {/* Left Core Box: The Camera Subsystem  */}
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3>Identity Verification</h3>
          <div className="camera-container">
            {/* Native HTML5 Video Element natively linked to raw webcam feed */}
            <video ref={videoRef} autoPlay playsInline muted />
          </div>
          
          <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
            <p><strong>Detected IP:</strong> {ipInfo?.ip || 'Loading...'}</p>
            {/* Ternary condition checks isOffice boolean -> Corporate Network otherwise External WFH */}
            <p><strong>Network Status:</strong> {ipInfo ? (ipInfo.isOffice ? '🏢 Corporate Network' : '🏠 External Network') : '...'}</p>
            <p style={{ marginTop: '0.5rem' }}><strong>Project:</strong> {user.ProjectName || 'Loading...'}</p>
            <p><strong>Current Shift:</strong> {user.Shift || 'Loading...'}</p>
          </div>

          {/* Shift Request Module */}
          <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
               <h4 style={{ margin: 0 }}>Shift Status</h4>
               {!user.ShiftChangeRequest && (
                 <button onClick={() => setShowShiftForm(!showShiftForm)} className="glass-btn" style={{ padding: '0.3rem 0.8rem', fontSize: '0.8rem' }}>
                    Request Change
                 </button>
               )}
            </div>
            
            {user.ShiftChangeRequest && (
               <div style={{ marginTop: '1rem', padding: '0.8rem', background: 'rgba(0,0,0,0.2)', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.9rem', marginBottom: '0.3rem' }}><strong>Requested:</strong> {user.ShiftChangeRequest.RequestedShift}</p>
                  {user.ShiftChangeRequest.Comments && <p style={{ fontSize: '0.8rem', fontStyle: 'italic', opacity: 0.8 }}>"{user.ShiftChangeRequest.Comments}"</p>}
                  <p style={{ fontSize: '0.8rem', marginTop: '0.5rem', color: user.ShiftChangeRequest.Status === 'Pending' ? 'orange' : user.ShiftChangeRequest.Status === 'Approved' ? 'var(--success-color)' : 'var(--danger-color)' }}>
                     Status: {user.ShiftChangeRequest.Status}
                  </p>
               </div>
            )}

            {showShiftForm && !user.ShiftChangeRequest && (
               <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <select 
                    className="glass-input" 
                    value={requestedShift} 
                    onChange={e => setRequestedShift(e.target.value)}
                    style={{ padding: '0.5rem' }}
                  >
                     <option value="Morning Shift">Morning Shift (8 hours)</option>
                     <option value="Afternoon Shift">Afternoon Shift (8 hours)</option>
                     <option value="Night Shift">Night Shift (8 hours)</option>
                     <option value="General Shift">General Shift (8 hours)</option>
                  </select>
                  <textarea 
                    className="glass-input" 
                    placeholder="Reason for change..." 
                    value={shiftComments}
                    onChange={e => setShiftComments(e.target.value)}
                    style={{ padding: '0.5rem', minHeight: '60px' }}
                  />
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                     <button onClick={handleShiftRequest} className="glass-btn success" style={{ flex: 1, padding: '0.5rem', fontSize: '0.9rem' }}>Submit</button>
                     <button onClick={() => setShowShiftForm(false)} className="glass-btn danger" style={{ flex: 1, padding: '0.5rem', fontSize: '0.9rem' }}>Cancel</button>
                  </div>
               </div>
            )}
          </div>
        </div>

        {/* Right Core Box: Action Subsystem */}
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '2rem', textAlign: 'center' }}>
          
          {/* Using highly advanced React Ternary rendering:
              If activeLog exists -> render "Shift Underway" UI.
              If completedLog exists -> render "Shift Completed" UI.
              If neither exists -> render "Start Shift" UI.
           */}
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
          ) : completedLog ? (
            <>
              <div>
                <h3 style={{ color: 'var(--primary-color)', fontSize: '2rem', marginBottom: '1rem' }}>Shift Completed</h3>
                <p>You have successfully completed your shift for today. Have a great rest of your day!</p>
                <p style={{ marginTop: '0.5rem' }}><strong>Completed at:</strong> {new Date(completedLog.CheckOutTime).toLocaleTimeString()}</p>
              </div>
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

          {/* Conditional mapping to dynamically render Error strings or Success messaging boxes rapidly */}
          {error && <p style={{ color: 'var(--danger-color)' }}>{error}</p>}
          {message && <p style={{ color: 'var(--success-color)' }}>{message}</p>}
        </div>
      </div>
      
      {/* Absolute positioned background Orbs for Premium Lighting aesthetics */}
      <div style={{ position: 'fixed', top: '10%', left: '-10%', width: '400px', height: '400px', background: 'var(--primary-color)', filter: 'blur(150px)', opacity: 0.15, zIndex: -1, borderRadius: '50%' }}></div>
    </div>
  );
}
