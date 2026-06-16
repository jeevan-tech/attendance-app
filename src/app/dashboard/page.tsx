"use client";
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import HolographicDropdown from './_components/HolographicDropdown';

const passInfoMap: Record<string, { title: string; desc: string; icon: string; themeColor: string; bgGradient: string }> = {
  late_pass: {
    title: 'Late Pass Forgiveness',
    desc: 'Bypasses and waives 1 late check-in event.',
    icon: '🎟️',
    themeColor: '#3b82f6',
    bgGradient: 'linear-gradient(135deg, rgba(30, 58, 138, 0.4) 0%, rgba(30, 58, 138, 0.1) 100%)'
  },
  friday_pass: {
    title: 'Half-Day Friday',
    desc: 'Enables checkout after just 4 hours on a Friday.',
    icon: '🕒',
    themeColor: '#10b981',
    bgGradient: 'linear-gradient(135deg, rgba(6, 95, 70, 0.4) 0%, rgba(6, 95, 70, 0.1) 100%)'
  },
  remote_day: {
    title: 'No-Questions Remote Day',
    desc: 'WFH pass for the next business day.',
    icon: '🏠',
    themeColor: '#8b5cf6',
    bgGradient: 'linear-gradient(135deg, rgba(88, 28, 135, 0.4) 0%, rgba(88, 28, 135, 0.1) 100%)'
  }
};

function AuroraBackground({ streak }: { streak: number }) {
  let orb1Color = 'rgba(124, 58, 237, 0.2)'; 
  let orb2Color = 'rgba(13, 148, 136, 0.15)'; 
  let orb3Color = 'rgba(59, 130, 246, 0.15)'; 
  let bgColor = '#0B0F19';

  if (streak <= 5) {
    bgColor = '#030712'; 
    orb1Color = 'rgba(30, 58, 138, 0.25)'; 
    orb2Color = 'rgba(15, 23, 42, 0.3)'; 
    orb3Color = 'rgba(23, 37, 84, 0.2)'; 
  } else if (streak <= 15) {
    bgColor = '#050b14'; 
    orb1Color = 'rgba(107, 33, 168, 0.25)'; 
    orb2Color = 'rgba(13, 148, 136, 0.25)'; 
    orb3Color = 'rgba(49, 46, 129, 0.2)'; 
  } else {
    bgColor = '#0b0518'; 
    orb1Color = 'rgba(219, 39, 119, 0.28)'; 
    orb2Color = 'rgba(6, 182, 212, 0.2)'; 
    orb3Color = 'rgba(124, 58, 237, 0.25)'; 
  }

  return (
    <div className="fixed inset-0 z-[-2] overflow-hidden transition-colors duration-1000" style={{ backgroundColor: bgColor }}>
      <div 
        className="aurora-orb animate-aurora-pulse" 
        style={{ 
          top: '-10%', 
          left: '-10%', 
          width: '50vw', 
          height: '50vw', 
          backgroundColor: orb1Color, 
          animationDuration: '8s' 
        }} 
      />
      <div 
        className="aurora-orb animate-aurora-pulse" 
        style={{ 
          bottom: '-10%', 
          right: '-10%', 
          width: '60vw', 
          height: '60vw', 
          backgroundColor: orb2Color, 
          animationDuration: '12s',
          animationDelay: '-3s'
        }} 
      />
      <div 
        className="aurora-orb animate-aurora-pulse" 
        style={{ 
          top: '20%', 
          left: '30%', 
          width: '40vw', 
          height: '40vw', 
          backgroundColor: orb3Color, 
          animationDuration: '10s',
          animationDelay: '-6s'
        }} 
      />
    </div>
  );
}

function GlassCard({ children, title, className = "", style = {} }: { children: React.ReactNode; title?: string; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`glass-card ${className}`} style={style}>
      <div className="glass-card-highlight" />
      {title && (
        <h3 style={{ 
          fontSize: '0.75rem', 
          fontWeight: 600, 
          letterSpacing: '0.1em', 
          color: '#9ca3af', 
          textTransform: 'uppercase', 
          marginBottom: '1rem' 
        }}>
          {title}
        </h3>
      )}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {children}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [user, setUser] = useState<any>(null);
  const [ipInfo, setIpInfo] = useState<{ip: string, isOffice: boolean} | null>(null);
  const [activeLog, setActiveLog] = useState<any>(null);
  const [completedLog, setCompletedLog] = useState<any>(null);
  
  // Inventory Wallet states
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

  // Support Tickets / YAQ states
  const [taxonomy, setTaxonomy] = useState<{ products: string[], categories: string[] }>({ products: [], categories: [] });
  const [tickets, setTickets] = useState<any[]>([]);
  const [selectedProduct, setSelectedProduct] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [ticketType, setTicketType] = useState<'YAQ' | 'Bug'>('YAQ');
  const [ticketAction, setTicketAction] = useState('Handled by PC (Resolved)');
  const [ticketCount, setTicketCount] = useState<number>(1);
  const [ticketNote, setTicketNote] = useState('');
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketError, setTicketError] = useState('');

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
        fetchTaxonomy(data.user.ProjectName, data.user.ManagerEmail);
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

  const fetchTaxonomy = async (userProject?: string, managerEmail?: string) => {
    try {
      const res = await fetch('/api/forge/create');
      const data = await res.json();
      if (data.success && data.taxonomy) {
        const finalProducts: string[] = [];
        
        // 1. Add user's assigned project first
        if (userProject) {
          finalProducts.push(userProject);
        }

        // 2. Fetch manager's projects if managerEmail is provided
        if (managerEmail) {
          try {
            const mgrRes = await fetch(`/api/users?managerEmail=${encodeURIComponent(managerEmail)}`);
            const mgrData = await mgrRes.json();
            if (mgrData.success && Array.isArray(mgrData.users)) {
              mgrData.users.forEach((u: any) => {
                if (u.ProjectName && !finalProducts.includes(u.ProjectName)) {
                  finalProducts.push(u.ProjectName);
                }
              });
            }
          } catch (mgrErr) {
            console.error('Failed to fetch manager team projects:', mgrErr);
          }
        }

        // 3. Fallback/append dynamic taxonomy products from DB
        const dbProducts = data.taxonomy.custom_products || [];
        dbProducts.forEach((p: string) => {
          if (!finalProducts.includes(p)) {
            finalProducts.push(p);
          }
        });

        setTaxonomy({
          products: finalProducts,
          categories: data.taxonomy.custom_categories || []
        });
        setSelectedProduct(userProject || finalProducts[0] || '');
      }
    } catch (e) {
      console.error('Failed to fetch taxonomy:', e);
    }
  };

  const fetchTickets = async (email: string) => {
    try {
      const res = await fetch(`/api/support/tickets?agentId=${encodeURIComponent(email)}`);
      const data = await res.json();
      if (data.success) {
        setTickets(data.tickets || []);
      }
    } catch (e) {
      console.error('Failed to fetch tickets:', e);
    }
  };

  const handleCreateCategory = async (newCat: string) => {
    try {
      const res = await fetch('/api/forge/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'category', value: newCat })
      });
      const data = await res.json();
      if (data.success && data.taxonomy) {
        setTaxonomy({
          products: data.taxonomy.custom_products || [],
          categories: data.taxonomy.custom_categories || []
        });
      }
    } catch (e) {
      console.error('Failed to create category:', e);
    }
  };

  const handleCreateProduct = async (newProj: string) => {
    try {
      const res = await fetch('/api/forge/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'product', value: newProj })
      });
      const data = await res.json();
      if (data.success && data.taxonomy) {
        // Append user project if needed
        const dbProducts = data.taxonomy.custom_products || [];
        const finalProducts = [...dbProducts];
        if (user?.ProjectName && !finalProducts.includes(user.ProjectName)) {
          finalProducts.push(user.ProjectName);
        }
        setTaxonomy({
          products: finalProducts,
          categories: data.taxonomy.custom_categories || []
        });
      }
    } catch (e) {
      console.error('Failed to create product:', e);
    }
  };

  const handleSubmitTicket = async () => {
    if (!selectedProduct || !selectedCategory) {
      setTicketError('Please select both product sector and category.');
      return;
    }
    setTicketSubmitting(true);
    setTicketError('');
    setTicketMessage('');
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assigned_agent_id: user.Email,
          agent_name: user.Name,
          product_sector: selectedProduct,
          custom_category: selectedCategory,
          type: ticketType,
          action_taken: ticketAction,
          count: ticketCount,
          note: ticketNote
        })
      });
      const data = await res.json();
      if (data.success) {
        setTicketMessage(`Ticket ${data.ticket.ticket_id} logged successfully!`);
        setTickets(prev => [data.ticket, ...prev]);
        setSelectedCategory('');
        setTicketCount(1);
        setTicketNote('');
      } else {
        setTicketError(data.message || 'Failed to submit ticket.');
      }
    } catch (e) {
      setTicketError('Network error submitting ticket.');
    } finally {
      setTicketSubmitting(false);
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
    
    // Segment loading: fetch critical profile and state concurrently
    const loadCriticalData = async () => {
      try {
        await Promise.all([
          fetchProfile(parsed.Email),
          fetchState(parsed.Email)
        ]);
      } catch (err) {
        console.error("Critical dashboard loading failed:", err);
      } finally {
        setLoading(false);
      }
      
      // Load non-blocking data asynchronously in the background
      fetchV2Data(parsed.Email);
      fetchIp();
      fetchTaxonomy(parsed.ProjectName, parsed.ManagerEmail);
      fetchTickets(parsed.Email);
    };
    loadCriticalData();

  }, [router]);

  // Synchronize webcam stream mounting with loading completion (when video tag is rendered in DOM)
  useEffect(() => {
    if (!loading && user) {
      startCamera();
    }
    return () => {
      // Actively clean up camera stream on component unmount
      if (videoRef.current && videoRef.current.srcObject) {
         const stream = videoRef.current.srcObject as MediaStream;
         stream.getTracks().forEach(t => t.stop());
         videoRef.current.srcObject = null;
      }
    };
  }, [loading, user]);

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
            // Server forced auto-checkout (11 hours reached)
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
      // Fetch only the latest single log entry (limit=1) to prevent loading large historical lists
      const res = await fetch(`/api/logs?userEmail=${encodeURIComponent(email)}&limit=1`);
      const data = await res.json();
      if (data.success && data.logs && data.logs.length > 0) {
        const mostRecentLog = data.logs[0];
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
      } else {
        setActiveLog(null);
        setCompletedLog(null);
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
      // Check session storage cache first to load instantly
      const cached = sessionStorage.getItem('attendance_ip_info');
      if (cached) {
        setIpInfo(JSON.parse(cached));
        return;
      }

      const res = await fetch('https://api.ipify.org?format=json');
      const data = await res.json();
      const ip = data.ip;
      const isOffice = ip?.startsWith('104.') || false;
      const info = { ip, isOffice };
      setIpInfo(info);
      sessionStorage.setItem('attendance_ip_info', JSON.stringify(info));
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
      
      let stream: MediaStream;
      try {
        // Request camera with ideal constraints for tracking
        stream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } 
        });
      } catch (innerErr) {
        console.warn("Retrying with minimal video constraints...", innerErr);
        // Fallback to minimal constraints if ideal constraints fail
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }

      if (videoRef.current) {
         videoRef.current.srcObject = stream;
         // Explicitly fire playback to prevent iOS/Safari mounting black stream faults natively
         videoRef.current.onloadedmetadata = () => {
             videoRef.current?.play().catch(e => console.error("Camera playback violation:", e));
         };
         setError('');
      } else {
         console.warn("Video ref is null when stream became active. Retrying link in 100ms...");
         setTimeout(() => {
           if (videoRef.current) {
             videoRef.current.srcObject = stream;
             videoRef.current.play().catch(e => console.error("Camera playback retry violation:", e));
           }
         }, 100);
      }
    } catch (err: any) { 
       console.error("Camera error:", err);
       if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
         setError("Camera access denied. Please click the camera icon in your browser URL bar to allow permissions.");
       } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
         setError("No webcam found on this device. Please connect a camera.");
       } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
         setError("Webcam is already in use by another application. Please close other apps and retry.");
       } else {
         setError("Webcam error: " + err.message + ". Please allow permissions and retry.");
       }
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

  if (loading || !user) {
    return (
      <>
        <AuroraBackground streak={0} />
        <div className="dashboard-container" style={{ maxWidth: '1200px' }}>
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
            <div>
              <div className="shimmer-bg shimmer-text" style={{ width: '250px', height: '2.5rem', borderRadius: '8px' }} />
              <div className="shimmer-bg shimmer-text" style={{ width: '380px', height: '1.2rem', borderRadius: '6px' }} />
            </div>
            <div className="shimmer-bg" style={{ width: '120px', height: '2.8rem', borderRadius: '12px' }} />
          </header>

          <div className="bento-grid">
            <div className="glass-card bento-col-4" style={{ minHeight: '380px' }}>
              <div className="glass-card-highlight" />
              <div className="shimmer-bg shimmer-text" style={{ width: '60%', height: '1.5rem', borderRadius: '6px', marginBottom: '1.5rem' }} />
              <div className="shimmer-bg" style={{ width: '100%', height: '180px', borderRadius: '16px', marginBottom: '1.5rem' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <div className="shimmer-bg shimmer-text" style={{ width: '80%' }} />
                <div className="shimmer-bg shimmer-text" style={{ width: '95%' }} />
                <div className="shimmer-bg shimmer-text" style={{ width: '70%' }} />
              </div>
            </div>

            <div className="glass-card bento-col-4" style={{ minHeight: '380px' }}>
              <div className="glass-card-highlight" />
              <div className="shimmer-bg shimmer-text" style={{ width: '60%', height: '1.5rem', borderRadius: '6px', marginBottom: '1.5rem' }} />
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginBottom: '1.5rem' }}>
                <div className="shimmer-bg" style={{ width: '80px', height: '4.5rem', borderRadius: '12px' }} />
                <div className="shimmer-bg shimmer-text" style={{ width: '60px' }} />
              </div>
              <div className="shimmer-bg shimmer-text" style={{ width: '100%', marginBottom: '1rem' }} />
              <div className="shimmer-bg" style={{ width: '100%', height: '8px', borderRadius: '4px', marginBottom: '2rem' }} />
              <div className="shimmer-bg shimmer-text" style={{ width: '40%' }} />
            </div>

            <div className="glass-card bento-col-4" style={{ minHeight: '380px', justifyContent: 'center', alignItems: 'center' }}>
              <div className="glass-card-highlight" />
              <div className="shimmer-bg shimmer-text" style={{ width: '50%', height: '1.5rem', borderRadius: '6px', marginBottom: '1.5rem' }} />
              <div className="shimmer-bg shimmer-text" style={{ width: '80%', marginBottom: '2.5rem' }} />
              <div className="shimmer-bg" style={{ width: '100%', height: '4.5rem', borderRadius: '16px' }} />
            </div>

            <div className="glass-card bento-col-6" style={{ minHeight: '300px' }}>
              <div className="glass-card-highlight" />
              <div className="shimmer-bg shimmer-text" style={{ width: '40%', height: '1.5rem', borderRadius: '6px', marginBottom: '1.5rem' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="shimmer-bg" style={{ width: '100%', height: '4.2rem', borderRadius: '12px' }} />
                <div className="shimmer-bg" style={{ width: '100%', height: '4.2rem', borderRadius: '12px' }} />
              </div>
            </div>

            <div className="glass-card bento-col-6" style={{ minHeight: '300px' }}>
              <div className="glass-card-highlight" />
              <div className="shimmer-bg shimmer-text" style={{ width: '40%', height: '1.5rem', borderRadius: '6px', marginBottom: '1.5rem' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="shimmer-bg" style={{ width: '100%', height: '5rem', borderRadius: '12px' }} />
                <div className="shimmer-bg" style={{ width: '100%', height: '3.5rem', borderRadius: '12px' }} />
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  const isJeevan = user.Email?.toLowerCase().trim() === 'baliji.jeevansaisantosh@movate.com';

  return (
    <>
      <AuroraBackground streak={user.current_streak || 0} />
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

        {/* BENTO BOX GRID CONTAINER */}
        <div className="bento-grid">
          {/* CARD 1: IDENTITY DETAILS */}
          <GlassCard title="Identity Details" className="bento-col-4">
            <div style={{ padding: '0.8rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.04)', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <p style={{ margin: 0, fontSize: '0.85rem' }}><strong>Detected IP:</strong> <span style={{ fontFamily: 'monospace' }}>{ipInfo?.ip || 'Loading...'}</span></p>
              <p style={{ margin: 0, fontSize: '0.85rem' }}><strong>Network Status:</strong> {ipInfo ? (ipInfo.isOffice ? '🏢 Corporate Network' : '🏠 External Network') : '...'}</p>
              <p style={{ margin: 0, fontSize: '0.85rem' }}><strong>Project:</strong> {user.ProjectName || 'Loading...'}</p>
              <p style={{ margin: 0, fontSize: '0.85rem' }}><strong>Current Shift:</strong> {user.Shift || 'Loading...'}</p>
              <p style={{ margin: 0, fontSize: '0.85rem' }}><strong>Direct Manager:</strong> <span style={{ opacity: 0.85 }}>{user.ManagerEmail}</span></p>
            </div>

            <div style={{ marginTop: 'auto', paddingTop: '1rem', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                 <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 600 }}>Shift Allocator</h4>
                 {!user.ShiftChangeRequest && (
                   <button onClick={() => setShowShiftForm(!showShiftForm)} className="glass-btn" style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', borderRadius: '8px' }}>Request Change</button>
                 )}
              </div>
              
              {user.ShiftChangeRequest && (
                 <div style={{ padding: '0.8rem', background: 'rgba(0,0,0,0.2)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <p style={{ fontSize: '0.8rem', marginBottom: '0.3rem', margin: 0 }}><strong>Requested:</strong> {user.ShiftChangeRequest.RequestedShift}</p>
                    {user.ShiftChangeRequest.Comments && <p style={{ fontSize: '0.75rem', fontStyle: 'italic', margin: '0.3rem 0 0 0', opacity: 0.8 }}>"{user.ShiftChangeRequest.Comments}"</p>}
                    <p style={{ fontSize: '0.75rem', margin: '0.4rem 0 0 0', fontWeight: 'bold', color: user.ShiftChangeRequest.Status === 'Pending' ? 'orange' : user.ShiftChangeRequest.Status === 'Approved' ? 'var(--success-color)' : 'var(--danger-color)' }}>
                       Status: {user.ShiftChangeRequest.Status}
                    </p>
                 </div>
              )}

              {showShiftForm && !user.ShiftChangeRequest && (
                 <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
                    <select className="glass-input" value={requestedShift} onChange={e => setRequestedShift(e.target.value)} style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}>
                       <option value="Morning Shift">Morning Shift (05:30 AM - 01:30 PM)</option>
                       <option value="Afternoon Shift">Afternoon Shift (01:30 PM - 10:30 PM)</option>
                       <option value="Night Shift">Night Shift (09:30 PM - 05:30 AM)</option>
                       <option value="General Shift">General Shift (09:00 AM - 06:00 PM)</option>
                    </select>
                    <textarea className="glass-input" placeholder="Reason for change..." value={shiftComments} onChange={e => setShiftComments(e.target.value)} style={{ padding: '0.4rem 0.8rem', minHeight: '50px', fontSize: '0.85rem' }} />
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                       <button onClick={handleShiftRequest} className="glass-btn success" style={{ flex: 1, padding: '0.4rem', fontSize: '0.8rem' }}>Submit</button>
                       <button onClick={() => setShowShiftForm(false)} className="glass-btn danger" style={{ flex: 1, padding: '0.4rem', fontSize: '0.8rem' }}>Cancel</button>
                    </div>
                 </div>
              )}
            </div>
          </GlassCard>

          {/* CARD 2: WEBCAM FEED */}
          <GlassCard title="Identity Verification" className="bento-col-4">
            <div className="camera-container" style={{ flex: 1, minHeight: '190px', display: 'flex', borderRadius: '16px', overflow: 'hidden' }}>
              <video ref={videoRef} autoPlay playsInline muted style={{ objectFit: 'cover', width: '100%', height: '100%' }} />
            </div>
            <p style={{ fontSize: '0.75rem', opacity: 0.6, marginTop: '0.8rem', marginBottom: 0, textAlign: 'center' }}>
              Facial identity tracking verification is online.
            </p>
          </GlassCard>

          {/* CARD 3: SHIFT ACTIONS */}
          <GlassCard title="Shift Actions" className="bento-col-4">
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '1rem', padding: '0.5rem 0' }}>
              {activeLog ? (
                <>
                  <div style={{ textAlign: 'center' }}>
                    <h3 style={{ color: 'var(--success-color)', fontSize: '1.5rem', fontWeight: 700, margin: 0 }}>Active Shift</h3>
                    <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.85rem' }}>Started: {new Date(activeLog.CheckInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                    <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.85rem', opacity: 0.8 }}>Network: {activeLog.LocationStatus}</p>
                  </div>
                  <button onClick={() => handleAction('CHECKOUT')} className="glass-btn danger" style={{ width: '100%', fontSize: '1.05rem', padding: '0.8rem', borderRadius: '14px' }}>
                    End Shift & Check Out
                  </button>
                </>
              ) : completedLog ? (
                <>
                  <div style={{ textAlign: 'center' }}>
                    <h3 style={{ color: 'var(--primary-hover)', fontSize: '1.5rem', fontWeight: 700, margin: 0 }}>Shift Completed</h3>
                    <p style={{ margin: '0.4rem 0', fontSize: '0.85rem', opacity: 0.8 }}>You completed your shift log. Rest up!</p>
                    <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.6 }}>Out: {new Date(completedLog.CheckOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ textAlign: 'center' }}>
                    <h3 style={{ fontSize: '1.3rem', fontWeight: 600, margin: 0 }}>Ready to Work</h3>
                    <p style={{ margin: '0.3rem 0 0 0', fontSize: '0.8rem', opacity: 0.7 }}>Check in using webcam scan.</p>
                  </div>
                  <button onClick={() => handleAction('CHECKIN')} className="glass-btn success" style={{ width: '100%', fontSize: '1.05rem', padding: '0.8rem', borderRadius: '14px' }}>
                    Verify & Check In
                  </button>
                </>
              )}

              {error && (
                 <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem', marginTop: '0.4rem' }}>
                    <p style={{ color: 'var(--danger-color)', margin: 0, fontSize: '0.8rem', textAlign: 'center' }}>{error}</p>
                    {(error.toLowerCase().includes('camera') || error.toLowerCase().includes('cam')) && (
                       <button onClick={startCamera} className="glass-btn" style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', borderRadius: '8px', borderColor: 'orange', color: 'orange' }}>
                          Retry Webcam
                       </button>
                    )}
                 </div>
              )}
              {message && <p style={{ color: 'var(--success-color)', marginTop: '0.4rem', fontSize: '0.85rem', textAlign: 'center', fontWeight: 600 }}>{message}</p>}
            </div>
          </GlassCard>

          {/* CARD 4: MOMENTUM STREAK (ONLY VISIBLE FOR JEEVAN) */}
          {isJeevan && (
            <GlassCard title="Momentum Streak" className="bento-col-5">
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div className="text-gradient-white" style={{ fontSize: '3.6rem', lineHeight: 1 }}>
                    {user.current_streak || 0} <span style={{ fontSize: '1.2rem', color: '#9ca3af', fontWeight: 600 }}>Days 🔥</span>
                  </div>
                  <p style={{ margin: '0.4rem 0 1.2rem 0', fontSize: '0.8rem', opacity: 0.7 }}>Consecutive perfect attendance checks.</p>
                </div>

                <div style={{ background: 'rgba(0, 0, 0, 0.15)', padding: '1rem', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.03)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', alignItems: 'center', fontSize: '0.8rem' }}>
                    <span style={{ opacity: 0.8 }}>Milestone:</span>
                    <strong>{user.current_streak || 0} / 30 Days</strong>
                  </div>
                  
                  <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'visible', marginBottom: '1.2rem', position: 'relative' }}>
                    <div style={{ 
                      width: `${Math.min(((user.current_streak || 0) / 30) * 100, 100)}%`, 
                      height: '100%', 
                      background: 'linear-gradient(90deg, #3b82f6 0%, #10b981 50%, #8b5cf6 100%)',
                      borderRadius: '3px',
                      transition: 'width 0.8s cubic-bezier(0.4, 0, 0.2, 1)'
                    }} />
                    
                    {/* Milestone Indicators */}
                    <div style={{ position: 'absolute', top: '10px', left: '33.3%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: (user.current_streak || 0) >= 10 ? '#3b82f6' : 'rgba(255,255,255,0.3)' }} />
                      <span style={{ fontSize: '0.55rem', opacity: (user.current_streak || 0) >= 10 ? 1 : 0.6, marginTop: '2px', color: (user.current_streak || 0) >= 10 ? '#60a5fa' : 'white' }}>10d Drop</span>
                    </div>

                    <div style={{ position: 'absolute', top: '10px', left: '66.6%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: (user.current_streak || 0) >= 20 ? '#10b981' : 'rgba(255,255,255,0.3)' }} />
                      <span style={{ fontSize: '0.55rem', opacity: (user.current_streak || 0) >= 20 ? 1 : 0.6, marginTop: '2px', color: (user.current_streak || 0) >= 20 ? '#34d399' : 'white' }}>20d Drop</span>
                    </div>

                    <div style={{ position: 'absolute', top: '10px', left: '100%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: (user.current_streak || 0) >= 30 ? '#8b5cf6' : 'rgba(255,255,255,0.3)' }} />
                      <span style={{ fontSize: '0.55rem', opacity: (user.current_streak || 0) >= 30 ? 1 : 0.6, marginTop: '2px', color: (user.current_streak || 0) >= 30 ? '#a78bfa' : 'white' }}>30d Drop</span>
                    </div>
                  </div>
                </div>
              </div>
            </GlassCard>
          )}

          {/* CARD 5: UNLOCKED PASS WALLET (ONLY VISIBLE FOR JEEVAN) */}
          {isJeevan && (
            <GlassCard title="Unlocked Pass Wallet" className="bento-col-7">
              <p style={{ margin: '0 0 0.8rem 0', fontSize: '0.8rem', opacity: 0.7 }}>Click a pass to activate waiver. Automatic HR bypass.</p>
              
              {redemptionMessage && (
                <div style={{ padding: '0.5rem 0.8rem', background: 'rgba(34, 197, 94, 0.15)', border: '1px solid var(--success-color)', borderRadius: '8px', color: '#86efac', fontSize: '0.8rem', marginBottom: '0.8rem' }}>
                  ✅ {redemptionMessage}
                </div>
              )}
              {redemptionError && (
                <div style={{ padding: '0.5rem 0.8rem', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid var(--danger-color)', borderRadius: '8px', color: '#fca5a5', fontSize: '0.8rem', marginBottom: '0.8rem' }}>
                  ❌ {redemptionError}
                </div>
              )}

              <div className="inventory-grid" style={{ overflowY: 'auto', maxHeight: '180px', paddingRight: '4px', marginTop: 0 }}>
                {Array.isArray(user.inventory) && user.inventory.length > 0 ? (
                  user.inventory.map((pass: string, pIdx: number) => {
                    const info = passInfoMap[pass] || {
                      title: 'Unknown Pass',
                      desc: 'No details available.',
                      icon: '🎟️',
                      themeColor: '#fff',
                      bgGradient: 'linear-gradient(135deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0.05) 100%)'
                    };
                    return (
                      <div 
                        key={pIdx} 
                        className="inventory-card"
                        style={{ 
                          background: info.bgGradient,
                          borderColor: `rgba(255, 255, 255, 0.08)`,
                          minHeight: '125px'
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                            <span style={{ fontSize: '1.4rem' }}>{info.icon}</span>
                            <span style={{ 
                              fontSize: '0.6rem', 
                              fontWeight: 'bold', 
                              color: info.themeColor, 
                              textTransform: 'uppercase', 
                              border: `1px solid ${info.themeColor}`, 
                              padding: '0.1rem 0.3rem', 
                              borderRadius: '4px',
                              background: 'rgba(0,0,0,0.2)'
                            }}>
                              Unlocked
                            </span>
                          </div>
                          <h4 style={{ margin: 0, fontSize: '0.85rem', color: '#fff' }}>{info.title}</h4>
                          <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.65rem', opacity: 0.8, lineHeight: 1.25 }}>{info.desc}</p>
                        </div>
                        
                        <button
                          onClick={() => {
                            if (confirm(`Are you sure you want to activate your ${info.title}?`)) {
                              handleRedeem(pass);
                            }
                          }}
                          disabled={redeemLoading === pass}
                          className="glass-btn"
                          style={{ 
                            padding: '0.3rem', 
                            fontSize: '0.75rem', 
                            borderRadius: '6px', 
                            width: '100%', 
                            marginTop: '0.6rem',
                            minHeight: '24px',
                            background: 'rgba(255,255,255,0.08)',
                            color: 'white',
                            borderColor: info.themeColor
                          }}
                        >
                          {redeemLoading === pass ? 'Activating...' : 'Activate Pass'}
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <div style={{ 
                    gridColumn: '1 / -1', 
                    padding: '1.5rem 1rem', 
                    textAlign: 'center', 
                    background: 'rgba(0,0,0,0.15)', 
                    borderRadius: '12px',
                    border: '1px dashed rgba(255,255,255,0.1)'
                  }}>
                    <p style={{ fontSize: '0.75rem', opacity: 0.6, margin: 0 }}>No milestone drops unlocked yet. Complete shifts to build your momentum streak!</p>
                  </div>
                )}
              </div>
            </GlassCard>
          )}

          {/* PROJECT TOOLKIT SUBHEADER */}
          <div className="bento-col-12" style={{ marginTop: '1rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.5rem' }}>
             <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 600, color: 'var(--primary-hover)' }}>Project Toolkit</h3>
          </div>

          {/* CARD 6: TO-DO Tasks */}
          <GlassCard title="My Tasks" className="bento-col-6">
             <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.8rem', maxHeight: '250px' }}>
                {tasks.map(task => (
                   <div key={task.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: '0.9rem 1.1rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.04)', borderLeft: task.Status === 'Completed' ? '4px solid var(--success-color)' : '4px solid var(--primary-hover)' }}>
                      <div>
                         <h4 style={{ margin: '0 0 0.2rem 0', fontSize: '0.9rem', textDecoration: task.Status === 'Completed' ? 'line-through' : 'none', opacity: task.Status === 'Completed' ? 0.5 : 1 }}>
                            {task.Title}
                         </h4>
                         <p style={{ fontSize: '0.75rem', opacity: 0.6, margin: 0 }}>Assigned by {task.ManagerEmail}</p>
                      </div>
                      {task.Status === 'Pending' ? (
                          <button onClick={() => completeTask(task.id)} className="glass-btn success" style={{ padding: '0.3rem 0.8rem', fontSize: '0.75rem', borderRadius: '8px' }}>Mark Complete</button>
                      ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--success-color)' }}>Completed</span>
                      )}
                   </div>
                ))}
                {tasks.length === 0 && <p style={{ textAlign: 'center', opacity: 0.5, marginTop: '2rem', fontSize: '0.8rem' }}>No tasks assigned right now.</p>}
             </div>
          </GlassCard>

          {/* CARD 7: Q&A Board */}
          <GlassCard title="Team Q&A Board" className="bento-col-6">
             <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.8rem', marginBottom: '1rem', maxHeight: '180px' }}>
                {qnaThreads.map(msg => {
                    const isMe = msg.SenderEmail === user.Email;
                    return (
                      <div key={msg.id} style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '85%', background: isMe ? 'var(--primary-hover)' : 'rgba(255,255,255,0.04)', padding: '0.7rem 0.9rem', borderRadius: '12px', borderBottomRightRadius: isMe ? '2px' : '12px', borderBottomLeftRadius: !isMe ? '2px' : '12px', border: '1px solid rgba(255,255,255,0.02)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.2rem', opacity: 0.8, fontSize: '0.75rem' }}>
                             <span style={{ fontWeight: 600 }}>{msg.SenderName} {isMe ? '(You)' : ''}</span>
                             <span>{new Date(msg.CreatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                          <p style={{ margin: 0, lineHeight: 1.35, fontSize: '0.8rem' }}>{msg.Message}</p>
                      </div>
                    );
                 })}
                 {qnaThreads.length === 0 && <p style={{ textAlign: 'center', opacity: 0.5, marginTop: '2rem', fontSize: '0.8rem' }}>No discussions yet.</p>}
             </div>
             <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto' }}>
                <input 
                   className="glass-input" 
                   style={{ flex: 1, padding: '0.5rem 0.8rem', fontSize: '0.85rem' }} 
                   placeholder="Ask a question or reply..." 
                   value={qnaMessage}
                   onChange={(e) => setQnaMessage(e.target.value)}
                   onKeyDown={(e) => e.key === 'Enter' && submitQna()}
                />
                <button onClick={submitQna} className="glass-btn success" style={{ padding: '0 0.8rem', borderRadius: '8px', fontSize: '0.8rem' }}>Send</button>
             </div>
          </GlassCard>

          {/* CARD 8: Support Tickets & YAQ Desk (ONLY VISIBLE FOR JEEVAN) */}
          {isJeevan && (
            <GlassCard title="Support Operations & YAQ Desk" className="bento-col-12" style={{ marginTop: '1.5rem', overflow: 'visible' }}>
               <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem' }}>
                  
                  {/* Left Panel: Form to submit YAQ */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                     <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--primary-hover)', fontWeight: 600 }}>Create New YAQ / Bug Ticket</h4>
                     
                     <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <label style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Product Sector / Project</label>
                        <HolographicDropdown 
                           options={taxonomy.products}
                           selected={selectedProduct}
                           onChange={setSelectedProduct}
                           onCreateOption={handleCreateProduct}
                           placeholder="Select or type project..."
                           searchPlaceholder="Search or add project..."
                           createLabel="Create project"
                        />
                     </div>

                     <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <label style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Category</label>
                        <HolographicDropdown 
                           options={taxonomy.categories}
                           selected={selectedCategory}
                           onChange={setSelectedCategory}
                           onCreateOption={handleCreateCategory}
                           placeholder="Select or type category..."
                           searchPlaceholder="Search or add category..."
                           createLabel="Create category"
                        />
                     </div>

                     <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <label style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Ticket Type</label>
                        <div style={{ display: 'flex', background: 'rgba(0, 0, 0, 0.2)', padding: '4px', borderRadius: '8px', gap: '4px' }}>
                           <button 
                              type="button"
                              onClick={() => setTicketType('YAQ')}
                              className="glass-btn"
                              style={{ 
                                 flex: 1, 
                                 padding: '0.4rem', 
                                 background: ticketType === 'YAQ' ? 'var(--primary-hover)' : 'transparent',
                                 color: 'white',
                                 border: 'none',
                                 borderRadius: '6px',
                                 fontSize: '0.8rem',
                                 fontWeight: 600,
                                 cursor: 'pointer'
                              }}
                           >
                              YAQ
                           </button>
                           <button 
                              type="button"
                              onClick={() => setTicketType('Bug')}
                              className="glass-btn"
                              style={{ 
                                 flex: 1, 
                                 padding: '0.4rem', 
                                 background: ticketType === 'Bug' ? 'var(--primary-hover)' : 'transparent',
                                 color: 'white',
                                 border: 'none',
                                 borderRadius: '6px',
                                 fontSize: '0.8rem',
                                 fontWeight: 600,
                                 cursor: 'pointer'
                              }}
                           >
                              Bug
                           </button>
                        </div>
                     </div>

                     <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <label style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Volume Completed (EOD)</label>
                        <input 
                           type="number"
                           className="glass-input"
                           min={1}
                           value={ticketCount}
                           onChange={e => setTicketCount(parseInt(e.target.value) || 1)}
                           style={{ padding: '0.5rem 0.8rem', fontSize: '0.85rem', color: 'white' }}
                        />
                     </div>

                     <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <label style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Action Taken</label>
                        <select 
                           className="glass-input"
                           value={ticketAction}
                           onChange={e => setTicketAction(e.target.value)}
                           style={{ padding: '0.5rem 0.8rem', fontSize: '0.85rem', color: 'white' }}
                        >
                           <option value="Handled by PC (Resolved)" style={{ background: '#111827' }}>Handled by PC (Resolved)</option>
                           <option value="Escalated to Dev" style={{ background: '#111827' }}>Escalated to Dev</option>
                           <option value="Routed to Dev Team" style={{ background: '#111827' }}>Routed to Dev Team</option>
                        </select>
                     </div>

                     <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <label style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Notes / Comments</label>
                        <textarea 
                           className="glass-input"
                           placeholder="Describe specific details..."
                           value={ticketNote}
                           onChange={e => setTicketNote(e.target.value)}
                           style={{ padding: '0.5rem 0.8rem', fontSize: '0.85rem', color: 'white', minHeight: '60px', resize: 'vertical' }}
                        />
                     </div>

                     {ticketError && <p style={{ color: 'var(--danger-color)', margin: 0, fontSize: '0.8rem' }}>{ticketError}</p>}
                     {ticketMessage && <p style={{ color: 'var(--success-color)', margin: 0, fontSize: '0.8rem', fontWeight: 600 }}>{ticketMessage}</p>}

                     <button 
                        onClick={handleSubmitTicket} 
                        disabled={ticketSubmitting}
                        className="glass-btn success"
                        style={{ padding: '0.6rem', fontSize: '0.85rem', borderRadius: '10px', marginTop: '0.5rem' }}
                     >
                        {ticketSubmitting ? 'Logging...' : 'Log Support Entry'}
                     </button>
                  </div>

                  {/* Right Panel: Active Tickets List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                     <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--primary-hover)', fontWeight: 600 }}>Active Support Entries</h4>
                     <div style={{ flex: 1, overflowY: 'auto', maxHeight: '480px', display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingRight: '4px' }}>
                        {tickets.map(t => (
                           <div key={t.ticket_id} style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', background: 'rgba(255, 255, 255, 0.02)', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.04)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                 <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'white', fontFamily: 'monospace' }}>{t.ticket_id}</span>
                                    <span style={{ fontSize: '0.65rem', background: t.type === 'Bug' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(168, 85, 247, 0.1)', color: t.type === 'Bug' ? '#f87171' : '#c084fc', border: `1px solid ${t.type === 'Bug' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(168, 85, 247, 0.2)'}`, padding: '0.1rem 0.35rem', borderRadius: '4px', textTransform: 'uppercase', fontWeight: 600 }}>{t.type}</span>
                                 </div>
                                 <span style={{ fontSize: '0.6rem', color: '#6b7280' }}>
                                    {new Date(t.created_at).toLocaleDateString()}
                                 </span>
                              </div>
                              
                              <p style={{ margin: 0, fontSize: '0.75rem', color: '#d1d5db' }}>
                                 <strong>{t.product_sector}</strong>: {t.custom_category}
                              </p>

                              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', fontSize: '0.65rem' }}>
                                 <span style={{ color: '#c084fc', background: 'rgba(168,85,247,0.05)', padding: '0.1rem 0.35rem', borderRadius: '4px', border: '1px solid rgba(168,85,247,0.1)' }}>
                                    Action: {t.action_taken || 'Handled by PC (Resolved)'}
                                 </span>
                                 <span style={{ color: '#60a5fa', background: 'rgba(96,165,250,0.05)', padding: '0.1rem 0.35rem', borderRadius: '4px', border: '1px solid rgba(96,165,250,0.1)' }}>
                                    Volume: {t.count || 1}
                                 </span>
                              </div>

                              {t.note && (
                                 <p style={{ margin: '0.1rem 0 0 0', fontSize: '0.7rem', color: '#9ca3af', fontStyle: 'italic' }}>
                                    Note: "{t.note}"
                                 </p>
                              )}
                           </div>
                        ))}
                        {tickets.length === 0 && (
                           <p style={{ textAlign: 'center', opacity: 0.5, marginTop: '2rem', fontSize: '0.8rem' }}>No support entries logged.</p>
                        )}
                      </div>
                  </div>

               </div>
            </GlassCard>
          )}
        </div>
      </div>
    </>
  );
}
