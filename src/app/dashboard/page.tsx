"use client";
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import AutonomyCore3D from '@/components/AutonomyCore3D';

export default function Dashboard() {
  const [user, setUser] = useState<any>(null);
  const [ipInfo, setIpInfo] = useState<{ip: string, isOffice: boolean} | null>(null);
  const [activeLog, setActiveLog] = useState<any>(null);
  const [completedLog, setCompletedLog] = useState<any>(null);
  
  // Autonomy Core & Micro-PTO Economy States
  const [showTradingFloor, setShowTradingFloor] = useState(false);
  const [redeemLoading, setRedeemLoading] = useState<string | null>(null);
  const [redemptionMessage, setRedemptionMessage] = useState('');
  const [redemptionError, setRedemptionError] = useState('');
  
  // V2 Specific Architectures
  const [tasks, setTasks] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [qnaThreads, setQnaThreads] = useState<any[]>([]);
  const [qnaMessage, setQnaMessage] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  
  const [showShiftForm, setShowShiftForm] = useState(false);
  const [requestedShift, setRequestedShift] = useState('Morning Shift');
  const [shiftComments, setShiftComments] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const router = useRouter();

  const fetchProfile = async (email: string) => {
    try {
      const res = await fetch(`/api/users?email=${encodeURIComponent(email)}`);
      const data = await res.json();
      if (data.success) {
        setUser((prev: any) => ({
          ...prev,
          ...data.user,
          Name: data.user.Title,
          Email: data.user.UserEmail,
          IsManager: prev?.IsManager
        }));
      }
    } catch (e) { console.error(e); }
  };

  const handleRedeem = async (rewardType: string) => {
    setRedeemLoading(rewardType);
    setRedemptionMessage('');
    setRedemptionError('');
    try {
      const res = await fetch('/api/rewards/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ UserEmail: user.Email, rewardType })
      });
      const data = await res.json();
      if (data.success) {
        setRedemptionMessage(data.message);
        setUser((prev: any) => ({
          ...prev,
          ...data.user,
          Name: data.user.Title,
          Email: data.user.UserEmail,
          IsManager: prev?.IsManager
        }));
        // Refresh notifications
        fetchV2Data(user.Email);
      } else {
        setRedemptionError(data.message || 'Failed to redeem reward.');
      }
    } catch (err) {
      setRedemptionError('Network error while processing redemption.');
    } finally {
      setRedeemLoading(null);
    }
  };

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
    fetchProfile(parsed.Email);
    fetchState(parsed.Email);
    fetchV2Data(parsed.Email);
    fetchIp();
    startCamera();

    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
         const stream = videoRef.current.srcObject as MediaStream;
         stream.getTracks().forEach(t => t.stop());
      }
    };
  }, [router]);

  // 💓 Client-Side Heartbeat Telemetry Ping (Every 15 minutes)
  useEffect(() => {
    if (!activeLog || !activeLog.id) return;

    const dispatchHeartbeat = async () => {
      try {
        const res = await fetch('/api/logs', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: activeLog.id,
            type: 'HEARTBEAT'
          })
        });
        const data = await res.json();
        if (data.success) {
          if (data.log.is_auto_checked_out || data.log.CheckOutTime) {
            // Server forced auto-checkout (9 hours reached)
            setActiveLog(null);
            setCompletedLog(data.log);
            setMessage("You were automatically checked out by the system (shift duration limit reached).");
          } else {
            setActiveLog(data.log);
          }
        }
      } catch (err) {
        console.error("Heartbeat error:", err);
      }
    };

    // Run every 15 minutes (15 * 60 * 1000 ms)
    const intervalId = setInterval(dispatchHeartbeat, 15 * 60 * 1000);

    return () => clearInterval(intervalId);
  }, [activeLog]);

  const fetchState = async (email: string) => {
    try {
      const res = await fetch(`/api/logs?userEmail=${encodeURIComponent(email)}`);
      const data = await res.json();
      if (data.success && data.logs.length > 0) {
        const sortedLogs = data.logs.sort((a: any, b: any) => new Date(b.CheckInTime).getTime() - new Date(a.CheckInTime).getTime());
        const mostRecentLog = sortedLogs[0];
        const now = new Date().getTime();

        if (!mostRecentLog.CheckOutTime) {
            const checkInTime = new Date(mostRecentLog.CheckInTime).getTime();
            const diffHours = (now - checkInTime) / 36e5;
            if (diffHours < 24) {
               setActiveLog(mostRecentLog);
               setCompletedLog(null);
            } else {
               setActiveLog(null);
               setCompletedLog(null);
            }
        } else {
            const checkOutTime = new Date(mostRecentLog.CheckOutTime).getTime();
            const diffHoursFromOut = (now - checkOutTime) / 36e5;
            if (diffHoursFromOut < 10) {
               setActiveLog(null);
               setCompletedLog(mostRecentLog);
            } else {
               setActiveLog(null);
               setCompletedLog(null);
            }
        }
      }
    } catch {
       setError("Could not load previous logs.");
    } finally {
      setLoading(false);
    }
  };

  // 🚀 V2 Data Bootstrapper
  const fetchV2Data = async (email: string) => {
      try {
          const [resTasks, resNotifs, resQna] = await Promise.all([
             fetch(`/api/tasks?email=${encodeURIComponent(email)}`),
             fetch(`/api/notifications?email=${encodeURIComponent(email)}`),
             fetch(`/api/qna`)
          ]);
          const dataTasks = await resTasks.json();
          const dataNotifs = await resNotifs.json();
          const dataQna = await resQna.json();
          
          if (dataTasks.success) setTasks(dataTasks.tasks);
          if (dataNotifs.success) setNotifications(dataNotifs.notifications);
          if (dataQna.success) setQnaThreads(dataQna.messages);
      } catch (e) {
          console.error("V2 Data load failed", e);
      }
  };

  // 🔔 Mark Notifications
  const handleMarkNotificationsRead = async () => {
     try {
         await fetch('/api/notifications', {
             method: 'PUT',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ email: user.Email, markAll: true })
         });
         setNotifications([]);
         setShowNotifications(false);
     } catch (e) { console.error(e); }
  };

  const completeTask = async (taskId: string) => {
      try {
         const res = await fetch('/api/tasks', {
             method: 'PUT',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ id: taskId, Status: 'Completed' })
         });
         const data = await res.json();
         if (data.success) {
            setTasks(tasks.map(t => t.id === taskId ? { ...t, Status: 'Completed' } : t));
         }
      } catch (e) { alert("Failed to complete task"); }
  };

  const submitQna = async () => {
      if (!qnaMessage) return;
      try {
         const res = await fetch('/api/qna', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ SenderEmail: user.Email, SenderName: user.Name, Message: qnaMessage })
         });
         const data = await res.json();
         if (data.success) {
             setQnaThreads([...qnaThreads, data.message]);
             setQnaMessage('');
         }
      } catch(e) { alert('Failed to post message.'); }
  };

  const fetchIp = async () => {
    try {
      const res = await fetch('https://api.ipify.org?format=json');
      const data = await res.json();
      const ip = data.ip;
      const isOffice = ip.startsWith('104.');
      setIpInfo({ ip, isOffice });
    } catch (e) {
      setIpInfo({ ip: 'Unknown', isOffice: false });
    }
  };

  const startCamera = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError("Camera access requires a secure connection (HTTPS) or localhost.");
        return;
      }
      
      // Actively clear specific detached streams that trigger the "black box" fault
      if (videoRef.current && videoRef.current.srcObject) {
         const existingStream = videoRef.current.srcObject as MediaStream;
         existingStream.getTracks().forEach(t => t.stop());
         videoRef.current.srcObject = null;
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } });
      if (videoRef.current) {
         videoRef.current.srcObject = stream;
         // Explicitly fire playback to prevent iOS/Safari mounting black stream faults natively
         videoRef.current.onloadedmetadata = () => {
             videoRef.current?.play().catch(e => console.error("Camera playback violation:", e));
         };
         
         // Clear any previous camera errors now that it succeeded
         setError('');
      }
    } catch (err: any) { 
       console.error("Camera error:", err);
       setError("Please allow camera permissions to mark attendance. (" + err.message + ")"); 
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
    if (!photo) { setError("Camera feed not ready."); return; }

    if (actionType === 'CHECKOUT' && activeLog) {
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
             UserEmail: user.Email, EmployeeName: user.Name, ManagerEmail: user.ManagerEmail,
             LocationStatus: ipInfo?.isOffice ? "Corporate Network" : "External Network",
             Selfie: photo, IPAddress: ipInfo?.ip
          })
        });
        const data = await res.json();
        
        if (data.success) {
          setActiveLog(data.log);
          setMessage("Successfully Checked In!");
        } else setError(data.message || "Failed to check in.");

      } else if (actionType === 'CHECKOUT') {
        const res = await fetch('/api/logs', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: activeLog.id, type: 'CHECKOUT', payload: { SelfieOut: photo } })
        });
        const data = await res.json();
        
        if (data.success) {
          setActiveLog(null); 
          setCompletedLog(data.log);
          setMessage("Successfully Checked Out. Have a great day!");
        } else setError(data.message || "Failed to check out.");
      }
    } catch (err) { setError("Network error communicating with the server."); }
  };

  const handleShiftRequest = async () => {
    setError(''); setMessage('');
    try {
      const res = await fetch('/api/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.Email, type: 'REQUEST_SHIFT_CHANGE',
          payload: { RequestedShift: requestedShift, Comments: shiftComments }
        })
      });
      const data = await res.json();
      if (data.success) {
        setMessage('Shift change request submitted successfully!');
        setUser((prev: any) => ({ ...prev, Shift: data.user.Shift, ShiftChangeRequest: data.user.ShiftChangeRequest, ProjectName: data.user.ProjectName }));
        setShowShiftForm(false);
        setShiftComments('');
      } else setError(data.message || 'Failed to submit request');
    } catch { setError('Network error submitting request'); }
  };

  const logout = () => {
    localStorage.removeItem('currentUser');
    router.push('/');
  };

  if (loading || !user) return <div className="auth-container">Loading...</div>;

  const isJeevan = user.Email?.toLowerCase().trim() === 'baliji.jeevansaisantosh@movate.com';

  return (
    <div className="dashboard-container" style={{ maxWidth: '1200px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', position: 'relative' }}>
        <div>
          <h2 style={{ marginBottom: 0 }}>Welcome, {user.Name}</h2>
          <p>DES complete Tracking & Project Management Portal</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
           
           {/* IN-APP NOTIFICATION BELL */}
           <div style={{ position: 'relative' }}>
               <button onClick={() => setShowNotifications(!showNotifications)} className="glass-btn" style={{ background: 'transparent', padding: '0.5rem', fontSize: '1.2rem', position: 'relative' }}>
                  🔔
                  {notifications.length > 0 && (
                     <span style={{ position: 'absolute', top: '-5px', right: '-5px', background: 'var(--danger-color)', color: 'white', fontSize: '0.7rem', padding: '0.2rem 0.5rem', borderRadius: '50%', fontWeight: 'bold' }}>
                        {notifications.length}
                     </span>
                  )}
               </button>
               
               {showNotifications && (
                   <div className="glass-panel" style={{ position: 'absolute', top: '120%', right: 0, width: '300px', zIndex: 100, padding: '1rem' }}>
                       <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem' }}>
                           <h4 style={{ margin: 0 }}>Notifications</h4>
                           {notifications.length > 0 && <button onClick={handleMarkNotificationsRead} style={{ background: 'none', border: 'none', color: 'var(--primary-hover)', cursor: 'pointer', fontSize: '0.8rem' }}>Mark all read</button>}
                       </div>
                       <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', maxHeight: '300px', overflowY: 'auto' }}>
                          {notifications.map(n => (
                             <div key={n.id} style={{ background: 'rgba(0,0,0,0.3)', padding: '0.8rem', borderRadius: '8px' }}>
                                <p style={{ margin: 0, fontSize: '0.9rem' }}>{n.Message}</p>
                                <p style={{ fontSize: '0.7rem', opacity: 0.6, marginTop: '0.3rem' }}>{new Date(n.CreatedAt).toLocaleTimeString()}</p>
                             </div>
                          ))}
                          {notifications.length === 0 && <p style={{ textAlign: 'center', opacity: 0.5, fontSize: '0.9rem' }}>You're all caught up!</p>}
                       </div>
                   </div>
               )}
           </div>

           {user.IsManager && <button onClick={() => router.push('/manager')} className="glass-btn">Switch to Manager</button>}
           <button onClick={logout} className="glass-btn danger" style={{ padding: '0.5rem 1rem' }}>Logout</button>
        </div>
      </header>

      {/* CORE IDENTITY, AUTONOMY CORE AND CHECK-IN MODULES */}
      <div className={isJeevan ? "" : "grid-2"} style={isJeevan ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '2rem' } : undefined}>
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3>Identity Verification</h3>
          <div className="camera-container"><video ref={videoRef} autoPlay playsInline muted /></div>
          
          <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
            <p><strong>Detected IP:</strong> {ipInfo?.ip || 'Loading...'}</p>
            <p><strong>Network Status:</strong> {ipInfo ? (ipInfo.isOffice ? '🏢 Corporate Network' : '🏠 External Network') : '...'}</p>
            <p style={{ marginTop: '0.5rem' }}><strong>Project:</strong> {user.ProjectName || 'Loading...'}</p>
            <p><strong>Current Shift:</strong> {user.Shift || 'Loading...'}</p>
            <p><strong>Direct Manager:</strong> {user.ManagerEmail}</p>
          </div>

          <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
               <h4 style={{ margin: 0 }}>Shift Status</h4>
               {!user.ShiftChangeRequest && (
                 <button onClick={() => setShowShiftForm(!showShiftForm)} className="glass-btn" style={{ padding: '0.3rem 0.8rem', fontSize: '0.8rem' }}>Request Change</button>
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
                  <select className="glass-input" value={requestedShift} onChange={e => setRequestedShift(e.target.value)} style={{ padding: '0.5rem' }}>
                     <option value="Morning Shift">Morning Shift (05:30 AM - 01:30 PM)</option>
                     <option value="Afternoon Shift">Afternoon Shift (01:30 PM - 10:30 PM)</option>
                     <option value="Night Shift">Night Shift (09:30 PM - 05:30 AM)</option>
                     <option value="General Shift">General Shift (09:00 AM - 06:00 PM)</option>
                  </select>
                  <textarea className="glass-input" placeholder="Reason for change..." value={shiftComments} onChange={e => setShiftComments(e.target.value)} style={{ padding: '0.5rem', minHeight: '60px' }} />
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                     <button onClick={handleShiftRequest} className="glass-btn success" style={{ flex: 1, padding: '0.5rem', fontSize: '0.9rem' }}>Submit</button>
                     <button onClick={() => setShowShiftForm(false)} className="glass-btn danger" style={{ flex: 1, padding: '0.5rem', fontSize: '0.9rem' }}>Cancel</button>
                  </div>
               </div>
            )}
          </div>
        </div>

        {/* COLUMN 2: THE AUTONOMY CORE CARD (ONLY VISIBLE FOR JEEVAN) */}
        {isJeevan && (
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', position: 'relative', overflow: 'hidden' }}>
            <h3 style={{ margin: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Autonomy Core</span>
              <span style={{ fontSize: '0.8rem', background: 'rgba(255,255,255,0.08)', padding: '0.2rem 0.6rem', borderRadius: '12px', color: 'var(--primary-hover)', fontWeight: 'bold' }}>
                STAGE {user.core_evolution_stage || 1}
              </span>
            </h3>
            
            <AutonomyCore3D 
              evolutionStage={user.core_evolution_stage || 1}
              currentStreak={user.current_streak_days || 0}
              flowPoints={user.flow_points_balance || 0}
            />
            
            <div style={{ background: 'rgba(0, 0, 0, 0.2)', padding: '1.2rem', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)', marginTop: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', opacity: 0.8 }}>Current Streak:</span>
                <strong style={{ color: 'orange', fontSize: '1rem' }}>{user.current_streak_days || 0} Days 🔥</strong>
              </div>
              
              {/* Streak Progress Bar to stage transitions */}
              <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', overflow: 'hidden', marginBottom: '1.2rem' }}>
                <div style={{ 
                  width: `${Math.min(((user.current_streak_days || 0) / 30) * 100, 100)}%`, 
                  height: '100%', 
                  background: 'linear-gradient(90deg, var(--primary-color) 0%, var(--success-color) 100%)',
                  borderRadius: '4px',
                  transition: 'width 0.5s ease'
                }} />
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', opacity: 0.8 }}>Flow Energy Balance:</span>
                <strong style={{ color: 'var(--primary-hover)', fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  ⚡ {user.flow_points_balance || 0} FP
                </strong>
              </div>
            </div>

            <button 
              onClick={() => {
                setRedemptionMessage('');
                setRedemptionError('');
                setShowTradingFloor(true);
              }} 
              className="glass-btn primary" 
              style={{ width: '100%', padding: '0.8rem', marginTop: '0.5rem' }}
            >
              🛒 Enter Trading Floor
            </button>
          </div>
        )}

        {/* COLUMN 3: SHIFT STATUS ACTIONS */}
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
                <p>Verify your identity via webcam to officially check in.</p>
              </div>
              <button onClick={() => handleAction('CHECKIN')} className="glass-btn success" style={{ width: '100%', fontSize: '1.2rem', padding: '1.5rem' }}>
                Verify & Check In
              </button>
            </>
          )}

          {error && (
             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.8rem', marginTop: '1rem' }}>
                <p style={{ color: 'var(--danger-color)', margin: 0 }}>{error}</p>
                {(error.toLowerCase().includes('camera') || error.toLowerCase().includes('cam')) && (
                   <button onClick={startCamera} className="glass-btn" style={{ padding: '0.4rem 1.2rem', fontSize: '0.9rem', borderColor: 'orange', color: 'orange' }}>
                      ⚙️ Retry Webcam Access
                   </button>
                )}
             </div>
          )}
          {message && <p style={{ color: 'var(--success-color)', marginTop: '1rem' }}>{message}</p>}
        </div>
      </div>

      {/* V2 TASK MANAGEMENT AND Q&A MODULES */}
      <h3 style={{ marginTop: '3rem', marginBottom: '1.5rem' }}>Project Toolkit</h3>
      <div className="grid-2">
         {/* THE TO-DO BOARD */}
         <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', maxHeight: '500px' }}>
            <h3 style={{ marginBottom: '1rem', color: 'var(--success-color)' }}>My Tasks</h3>
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
               {tasks.map(task => (
                  <div key={task.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.05)', padding: '1.2rem', borderRadius: '12px', borderLeft: task.Status === 'Completed' ? '4px solid var(--success-color)' : '4px solid var(--primary-hover)' }}>
                     <div>
                        <h4 style={{ margin: '0 0 0.3rem 0', textDecoration: task.Status === 'Completed' ? 'line-through' : 'none', opacity: task.Status === 'Completed' ? 0.5 : 1 }}>
                           {task.Title}
                        </h4>
                        <p style={{ fontSize: '0.8rem', opacity: 0.6 }}>Assigned by {task.ManagerEmail}</p>
                     </div>
                     {task.Status === 'Pending' ? (
                         <button onClick={() => completeTask(task.id)} className="glass-btn success" style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}>Mark Complete</button>
                     ) : (
                         <span style={{ fontSize: '0.9rem', color: 'var(--success-color)' }}>Completed</span>
                     )}
                  </div>
               ))}
               {tasks.length === 0 && <p style={{ textAlign: 'center', opacity: 0.5, marginTop: '2rem' }}>No tasks assigned right now.</p>}
            </div>
         </div>

         {/* THE Q&A FORUM */}
         <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', maxHeight: '500px' }}>
            <h3 style={{ marginBottom: '1rem', color: '#3b82f6' }}>Team Q&A Board</h3>
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1rem' }}>
               {qnaThreads.map(msg => {
                   const isMe = msg.SenderEmail === user.Email;
                   return (
                     <div key={msg.id} style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '85%', background: isMe ? 'var(--primary-hover)' : 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '12px', borderBottomRightRadius: isMe ? '2px' : '12px', borderBottomLeftRadius: !isMe ? '2px' : '12px' }}>
                         <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.5rem', opacity: 0.8, fontSize: '0.8rem' }}>
                            <span style={{ fontWeight: 600 }}>{msg.SenderName} {isMe ? '(You)' : ''}</span>
                            <span>{new Date(msg.CreatedAt).toLocaleTimeString()}</span>
                         </div>
                         <p style={{ margin: 0, lineHeight: 1.4 }}>{msg.Message}</p>
                     </div>
                   );
                })}
                {qnaThreads.length === 0 && <p style={{ textAlign: 'center', opacity: 0.5, marginTop: '2rem' }}>No discussions yet.</p>}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
               <input 
                  className="glass-input" 
                  style={{ flex: 1, padding: '0.8rem' }} 
                  placeholder="Ask a question or reply..." 
                  value={qnaMessage}
                  onChange={(e) => setQnaMessage(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submitQna()}
               />
               <button onClick={submitQna} className="glass-btn success" style={{ padding: '0 1rem' }}>Send</button>
            </div>
         </div>
      </div>
      
      <div style={{ position: 'fixed', top: '10%', left: '-10%', width: '400px', height: '400px', background: 'var(--primary-color)', filter: 'blur(150px)', opacity: 0.15, zIndex: -1, borderRadius: '50%' }}></div>
      
      {/* MICRO-PTO TRADING FLOOR OVERLAY */}
      {showTradingFloor && isJeevan && (
        <div style={{ 
          position: 'fixed', 
          top: 0, 
          left: 0, 
          width: '100vw', 
          height: '100vh', 
          background: 'rgba(15, 23, 42, 0.75)', 
          backdropFilter: 'blur(12px)', 
          WebkitBackdropFilter: 'blur(12px)',
          zIndex: 1000, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          padding: '1rem',
          animation: 'fadeIn 0.3s ease-out'
        }}>
          <div className="glass-panel" style={{ 
            maxWidth: '650px', 
            width: '100%', 
            maxHeight: '90vh', 
            overflowY: 'auto',
            border: '1px solid rgba(168, 85, 247, 0.3)',
            boxShadow: '0 20px 50px rgba(168, 85, 247, 0.25)',
            position: 'relative'
          }}>
            <button 
              onClick={() => setShowTradingFloor(false)} 
              style={{ 
                position: 'absolute', 
                top: '1.5rem', 
                right: '1.5rem', 
                background: 'none', 
                border: 'none', 
                color: 'white', 
                fontSize: '1.5rem', 
                cursor: 'pointer',
                opacity: 0.7
              }}
            >
              ✕
            </button>
            
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
              <span>🛒 Micro-PTO Trading Floor</span>
            </h2>
            <p style={{ opacity: 0.8, marginBottom: '1.5rem' }}>
              Trade your earned <strong>Flow Energy</strong> for instant, automated benefits bypassing HR approval.
            </p>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255, 255, 255, 0.05)', padding: '0.8rem 1.2rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', marginBottom: '1.5rem' }}>
              <span style={{ fontSize: '0.95rem' }}>Your Current Energy:</span>
              <span style={{ color: 'var(--primary-hover)', fontWeight: 'bold', fontSize: '1.1rem' }}>⚡ {user.flow_points_balance || 0} Flow Points</span>
            </div>

            {redemptionMessage && (
              <div style={{ padding: '1rem', background: 'rgba(34, 197, 94, 0.15)', border: '1px solid var(--success-color)', borderRadius: '12px', color: '#86efac', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
                ✅ {redemptionMessage}
              </div>
            )}

            {redemptionError && (
              <div style={{ padding: '1rem', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid var(--danger-color)', borderRadius: '12px', color: '#fca5a5', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
                ❌ {redemptionError}
              </div>
            )}

            {/* List of rewards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Card 1: Late Pass */}
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                background: 'rgba(0,0,0,0.3)', 
                padding: '1.2rem', 
                borderRadius: '16px',
                border: '1px solid rgba(255,255,255,0.05)',
                gap: '1rem'
              }}>
                <div style={{ flex: 1 }}>
                  <h4 style={{ margin: 0, fontSize: '1.1rem', color: '#60a5fa', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    🎟️ Late Pass Waiver
                  </h4>
                  <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.85rem', opacity: 0.7 }}>
                    Nullify a late check-in if you get stuck in heavy Hyderabad traffic. Preserves your attendance streak.
                  </p>
                </div>
                <div style={{ textAlign: 'right', minWidth: '120px' }}>
                  <div style={{ fontWeight: 'bold', color: 'var(--primary-hover)', marginBottom: '0.5rem' }}>20 FP</div>
                  <button 
                    disabled={(user.flow_points_balance || 0) < 20 || redeemLoading === 'late_pass'} 
                    onClick={() => handleRedeem('late_pass')}
                    className="glass-btn success"
                    style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', width: '100%' }}
                  >
                    {redeemLoading === 'late_pass' ? 'Processing...' : 'Redeem'}
                  </button>
                </div>
              </div>

              {/* Card 2: 4-Hour Friday */}
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                background: 'rgba(0,0,0,0.3)', 
                padding: '1.2rem', 
                borderRadius: '16px',
                border: '1px solid rgba(255,255,255,0.05)',
                gap: '1rem'
              }}>
                <div style={{ flex: 1 }}>
                  <h4 style={{ margin: 0, fontSize: '1.1rem', color: '#34d399', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    🕒 The 4-Hour Friday
                  </h4>
                  <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.85rem', opacity: 0.7 }}>
                    Trade points to automatically log off at 1:00 PM on Friday. System bypasses HR to log a compliant shift.
                  </p>
                </div>
                <div style={{ textAlign: 'right', minWidth: '120px' }}>
                  <div style={{ fontWeight: 'bold', color: 'var(--primary-hover)', marginBottom: '0.5rem' }}>100 FP</div>
                  <button 
                    disabled={(user.flow_points_balance || 0) < 100 || redeemLoading === 'friday_pass'} 
                    onClick={() => handleRedeem('friday_pass')}
                    className="glass-btn success"
                    style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', width: '100%' }}
                  >
                    {redeemLoading === 'friday_pass' ? 'Processing...' : 'Redeem'}
                  </button>
                </div>
              </div>

              {/* Card 3: Remote Day */}
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                background: 'rgba(0,0,0,0.3)', 
                padding: '1.2rem', 
                borderRadius: '16px',
                border: '1px solid rgba(255,255,255,0.05)',
                gap: '1rem'
              }}>
                <div style={{ flex: 1 }}>
                  <h4 style={{ margin: 0, fontSize: '1.1rem', color: '#a78bfa', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    🏠 "No-Questions" Remote Day
                  </h4>
                  <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.85rem', opacity: 0.7 }}>
                    Trade points for an instant "Work From Home" pass for the next business day. Automatic manager Slack notification.
                  </p>
                </div>
                <div style={{ textAlign: 'right', minWidth: '120px' }}>
                  <div style={{ fontWeight: 'bold', color: 'var(--primary-hover)', marginBottom: '0.5rem' }}>250 FP</div>
                  <button 
                    disabled={(user.flow_points_balance || 0) < 250 || redeemLoading === 'remote_day'} 
                    onClick={() => handleRedeem('remote_day')}
                    className="glass-btn success"
                    style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', width: '100%' }}
                  >
                    {redeemLoading === 'remote_day' ? 'Processing...' : 'Redeem'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
