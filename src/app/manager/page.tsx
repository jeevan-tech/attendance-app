"use client";
// Import React Hooks for variable tracking and lifecycle management
import React, { useEffect, useState } from 'react';
// Next.js Navigation router to safely push unauthorized users out
import { useRouter } from 'next/navigation';
// Recharts library components to mathematically draw exactly proportioned SVG Pie Charts
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
// XLSX Library to perform binary data conversion of JSON structures into Excel files
import * as xlsx from 'xlsx';

export default function ManagerDashboard() {
  // --- STATE DECLARATIONS ---
  const [user, setUser] = useState<any>(null); // Authenticated Manager's profile
  const [logs, setLogs] = useState<any[]>([]); // The raw array of their direct team's database entries
  const [teamMembers, setTeamMembers] = useState<any[]>([]); // Array of all users under this manager
  const [loading, setLoading] = useState(true); // Loading lock to prevent screen tearing
  
  // Advanced Date Filtering States
  const [timeframe, setTimeframe] = useState('Today'); // The dropdown selection string
  const [customStart, setCustomStart] = useState(''); // First custom calendar date string
  const [customEnd, setCustomEnd] = useState(''); // Second custom calendar date string
  
  // States to manage the Manager Comments UI logic
  const [editingId, setEditingId] = useState<string | null>(null); // Tracks WHICH log ID is currently being typed on
  const [commentText, setCommentText] = useState(''); // Tracks the live keystrokes of the manager's comment
  const router = useRouter();

  // --- INITIALIZATION ---
  useEffect(() => {
    // 1. Check LocalStorage for authentication
    const storedUser = localStorage.getItem('currentUser');
    if (!storedUser) {
      router.push('/');
      return;
    }
    const parsed = JSON.parse(storedUser);
    
    // 2. SECURITY CHECK: If an employee hacked the URL to /manager, boot them out back to the Employee Dashboard
    if (!parsed.IsManager) {
       router.push('/dashboard');
       return;
    }
    
    // 3. Mount the Manager profile
    setUser(parsed);
    // Request specifically their team's data from the Local Node.js API
    fetchData(parsed.Email);
  }, [router]);

  // Performs a GET request to /api/logs with the Manager variable appended onto the URL parameters
  const fetchData = async (managerEmail: string) => {
    try {
      const resLogs = await fetch(`/api/logs?managerEmail=${encodeURIComponent(managerEmail)}`);
      const dataLogs = await resLogs.json();
      if (dataLogs.success) setLogs(dataLogs.logs);

      const resUsers = await fetch(`/api/users?managerEmail=${encodeURIComponent(managerEmail)}`);
      const dataUsers = await resUsers.json();
      if (dataUsers.success) setTeamMembers(dataUsers.users);
    } finally {
      // Regardless of failure or success, unlock the screen
      setLoading(false);
    }
  };

  // --- MATHEMATICAL DATA REDUCTION (FILTERING) ---
  // This dynamically recreates the data array every time the Manager changes the 'timeframe' dropdown!
  const currentLogs = logs.filter((log) => {
    const checkIn = new Date(log.CheckInTime); // Parse the raw ISO string into a mathematical Date object
    const now = new Date(); // Current live time
    
    // Filter conditions using Date math:
    if (timeframe === 'Today') {
       return checkIn.toDateString() === now.toDateString();
    } else if (timeframe === 'This Week') {
       // Subtract 7 raw days in milliseconds from Right Now
       const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
       return checkIn >= weekAgo;
    } else if (timeframe === 'This Month') {
       return checkIn.getMonth() === now.getMonth() && checkIn.getFullYear() === now.getFullYear();
    } else if (timeframe === 'This Year') {
       return checkIn.getFullYear() === now.getFullYear();
    } else if (timeframe === 'Custom Range') {
       // If no dates are provided, default to showing everything in the range
       if (!customStart || !customEnd) return true;
       const start = new Date(customStart);
       const end = new Date(customEnd);
       // Force the "End Date" to include the absolute final millisecond of that day
       end.setHours(23, 59, 59);
       return checkIn >= start && checkIn <= end;
    }
    return true; // Fallback failsafe
  });

  // --- AUTOMATED KPI CALCULATOR ---
  const calculateKPIs = () => {
    const total = currentLogs.length; // Raw log count
    const completedShifts = currentLogs.filter(l => l.CheckOutTime); // Array of completed shifts
    let totalHours = 0;
    
    // Loop through every single completed shift
    completedShifts.forEach(l => {
       const inT = new Date(l.CheckInTime).getTime();
       const outT = new Date(l.CheckOutTime).getTime();
       // Add the duration in hours
       totalHours += (outT - inT) / 36e5;
    });
    
    // Mathematically average the hours, capped cleanly at 1 decimal place.
    const avgHours = completedShifts.length > 0 ? (totalHours / completedShifts.length).toFixed(1) : '0';
    return { total, avgHours, completed: completedShifts.length };
  };

  // --- PIE CHART DATA GENERATOR ---
  const generateChartData = () => {
    let officeCount = 0;
    let homeCount = 0;
    // Iterate over the filtered logs and tally up the categorical network strings
    currentLogs.forEach(log => {
      if (log.LocationStatus === 'Corporate Network') officeCount++;
      else homeCount++;
    });
    // Format the objects explicitly for the Recharts library logic
    return [
      { name: 'Corporate Network (WFO)', value: officeCount },
      { name: 'External Network (WFH)', value: homeCount }
    ];
  };

  const chartData = generateChartData();
  const COLORS = ['#a855f7', '#3b82f6']; // Array of custom Purple/Blue hex codes for the SVG pie slices

  // --- BINARY DATA EXTRACTION (EXCEL EXPORTER) ---
  const exportExcel = () => {
    // Re-map the raw computer database objects into human readable English columns
    const sheetData = currentLogs.map(log => {
      const u = teamMembers.find(m => m.UserEmail === log.UserEmail);
      return {
        "Employee Name": log.EmployeeName,
        "Email": log.UserEmail,
        "Project": u?.ProjectName || 'Unknown',
        "Shift": u?.Shift || 'Unknown',
        "Check In": new Date(log.CheckInTime).toLocaleString(),
        "Check Out": log.CheckOutTime ? new Date(log.CheckOutTime).toLocaleString() : 'Active',
        "Network/Location": log.LocationStatus,
        "IP Address": log.IPAddress,
        "Valid Shift (>4hrs)": log.ValidShift ? "Yes" : "No",
        "Manager Comment": log.ManagerComment
      };
    });

    // Convert the JavaScript array into an Excel Worksheet format
    const worksheet = xlsx.utils.json_to_sheet(sheetData);
    const workbook = xlsx.utils.book_new();
    
    // Safely append the sheet into the book memory
    xlsx.utils.book_append_sheet(workbook, worksheet, "AttendanceReport");
    
    // Physically trigger a browser download of the binary file dynamically named off the timeframe
    xlsx.writeFile(workbook, `Manager_Report_${timeframe}.xlsx`);
  };

  // --- DATABASE WRITING LOGIC ---
  const saveComment = async (logId: string) => {
     try {
        // Ping the PUT endpoint on our backend API
        const res = await fetch('/api/logs', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: logId,
            type: 'MANAGER_COMMENT', // Tell the backend we are NOT checking out, but commenting
            payload: { ManagerComment: commentText }
          })
        });
        const data = await res.json();
        if (data.success) {
           // Live update the React array state so the User Interface physically refreshes without needing a page reload
           setLogs(logs.map(l => l.id === logId ? { ...l, ManagerComment: commentText} : l));
           // Clear out the typing active states
           setEditingId(null);
           setCommentText('');
        }
     } catch (err) {
        alert('Failed to save comment');
     }
  };

  const handleShiftAction = async (email: string, actionType: string, payload: any = {}) => {
     try {
        const res = await fetch('/api/users', {
           method: 'PUT',
           headers: { 'Content-Type': 'application/json' },
           body: JSON.stringify({ email, type: actionType, payload })
        });
        const data = await res.json();
        if (data.success) {
           setTeamMembers(teamMembers.map(u => u.UserEmail === email ? data.user : u));
        }
     } catch (e) {
        alert('Failed to process request');
     }
  };

  const logout = () => {
    localStorage.removeItem('currentUser');
    router.push('/');
  };

  // Wait lock
  if (loading || !user) return <div className="auth-container">Loading...</div>;

  return (
    <div className="dashboard-container">
      {/* HEADER BLOCK */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h2 style={{ marginBottom: 0 }}>Manager Interface</h2>
          <p>DES Tracking System Analytics</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
           <button onClick={() => router.push('/dashboard')} className="glass-btn">Switch to Check-In</button>
           <button onClick={logout} className="glass-btn danger" style={{ padding: '0.5rem 1rem' }}>Logout</button>
        </div>
      </header>

      {/* KPI METRICS BLOCK */}
      {/* Utilizes auto-fit grid to perfectly scale across Mobile + Desktop without breaking */}
      <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
         <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
            <h4 style={{ opacity: 0.8, fontWeight: 500 }}>Total Records</h4>
            <h2 style={{ fontSize: '2.5rem', color: 'var(--primary-hover)', margin: '0.5rem 0 0 0' }}>{calculateKPIs().total}</h2>
         </div>
         <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
            <h4 style={{ opacity: 0.8, fontWeight: 500 }}>Completed Shifts</h4>
            <h2 style={{ fontSize: '2.5rem', color: 'var(--success-color)', margin: '0.5rem 0 0 0' }}>{calculateKPIs().completed}</h2>
         </div>
         <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
            <h4 style={{ opacity: 0.8, fontWeight: 500 }}>Average Duration</h4>
            {/* The span shrinks the "hrs" text smaller than the number naturally */}
            <h2 style={{ fontSize: '2.5rem', color: '#3b82f6', margin: '0.5rem 0 0 0' }}>{calculateKPIs().avgHours} <span style={{ fontSize: '1rem' }}>hrs</span></h2>
         </div>
      </div>

      <div className="grid-2">
        {/* LEFT COLUMN: Charts & Filters */}
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1rem' }}>
             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                 <h3>Network Distribution</h3>
                 {/* Controlled React HTML Select Dropdown bound rigidly to the 'timeframe' state */}
                 <select 
                   className="glass-input" 
                   style={{ width: 'auto', padding: '0.5rem' }}
                   value={timeframe} 
                   onChange={(e) => setTimeframe(e.target.value)}
                 >
                    <option value="Today">Daily</option>
                    <option value="This Week">Weekly</option>
                    <option value="This Month">Monthly</option>
                    <option value="This Year">Yearly</option>
                    <option value="Custom Range">Custom Date</option>
                 </select>
             </div>
             
             {/* If and ONLY IF 'Custom Range' is selected, mount these date pickers dynamically */}
             {timeframe === 'Custom Range' && (
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', background: 'rgba(255,255,255,0.05)', padding: '0.5rem', borderRadius: '8px' }}>
                   <input type="date" className="glass-input" style={{ padding: '0.5rem' }} value={customStart} onChange={e => setCustomStart(e.target.value)} />
                   <span>to</span>
                   <input type="date" className="glass-input" style={{ padding: '0.5rem' }} value={customEnd} onChange={e => setCustomEnd(e.target.value)} />
                </div>
             )}
          </div>
          
          {/* Recharts responsive wrapper mapping the chartData mathematical array into physical SVG slices */}
          <div style={{ height: '300px', width: '100%' }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={chartData} innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: 'rgba(0,0,0,0.8)', border: 'none', borderRadius: '8px' }} />
                <Legend verticalAlign="bottom" height={36}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
          
          {/* Triggers the xlsx Library extraction logic */}
          <button onClick={exportExcel} className="glass-btn success" style={{ marginTop: 'auto' }}>
            📥 Download Excel Report
          </button>
        </div>

        {/* RIGHT COLUMN: The live log list */}
        <div className="glass-panel" style={{ overflowY: 'auto', maxHeight: '500px' }}>
          <h3 style={{ marginBottom: '1rem' }}>Team Activity ({currentLogs.length})</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
             
             {/* Loop physically mapping over the React Array and generating a div card for every single shift */}
             {currentLogs.map(log => (
               <div key={log.id} style={{ background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '12px', borderLeft: log.ValidShift ? '4px solid var(--success-color)' : '4px solid orange' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                      <p style={{ fontWeight: 600, color: 'white' }}>{log.EmployeeName}</p>
                      <p style={{ fontSize: '0.8rem', opacity: 0.8, marginTop: '0.2rem' }}>
                         {(() => {
                           const u = teamMembers.find(m => m.UserEmail === log.UserEmail);
                           return u ? `${u.ProjectName} | ${u.Shift}` : '';
                         })()}
                      </p>
                    </div>
                    <span style={{ fontSize: '0.8rem', background: 'rgba(0,0,0,0.3)', padding: '0.2rem 0.6rem', borderRadius: '12px', height: 'fit-content' }}>
                       {log.LocationStatus}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>In: {new Date(log.CheckInTime).toLocaleTimeString()}</p>
                  <p style={{ fontSize: '0.9rem' }}>Out: {log.CheckOutTime ? new Date(log.CheckOutTime).toLocaleTimeString() : 'Active Shift'}</p>
                  
                  {/* Dynamic Inline Editor Logic */}
                  <div style={{ marginTop: '1rem' }}>
                    {editingId === log.id ? (
                      // If this specific card's ID matches the global editor state, show an input box
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input className="glass-input" style={{ padding: '0.5rem' }} value={commentText} onChange={e => setCommentText(e.target.value)} placeholder="Type comment..." />
                        <button onClick={() => saveComment(log.id)} className="glass-btn" style={{ padding: '0.5rem 1rem' }}>Save</button>
                      </div>
                    ) : (
                      // Otherwise, show the basic read-only view with an "Edit Note" button
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <p style={{ fontSize: '0.9rem', fontStyle: 'italic', opacity: 0.8 }}>{log.ManagerComment ? `Note: ${log.ManagerComment}` : 'No comment'}</p>
                        <button onClick={() => { setEditingId(log.id); setCommentText(log.ManagerComment); }} className="glass-btn" style={{ padding: '0.3rem 0.8rem', fontSize: '0.8rem' }}>Edit Note</button>
                      </div>
                    )}
                  </div>
               </div>
             ))}
             {currentLogs.length === 0 && <p style={{ textAlign: 'center', opacity: 0.5 }}>No logs found for this timeframe.</p>}
          </div>
        </div>
      </div>
      
      {/* PREMIUM VISUAL TEAM DIRECTORY */}
      <div style={{ marginTop: '3rem' }}>
        <h3>Team Directory & Assignments</h3>
        <p style={{ opacity: 0.8, marginBottom: '1.5rem' }}>View direct reports and hot-swap their shift assignments.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
           {teamMembers.map((member, idx) => (
             <div key={idx} className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', top: 0, left: 0, width: '4px', height: '100%', background: 'linear-gradient(180deg, var(--primary-hover) 0%, var(--success-color) 100%)' }}></div>
                
                <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.4rem' }}>{member.Title}</h3>
                <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.7)', marginBottom: '1rem' }}>{member.UserEmail}</p>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.8rem' }}>
                  <span style={{ fontWeight: '500' }}>Project:</span>
                  <span style={{ color: 'var(--primary-hover)' }}>{member.ProjectName}</span>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.9rem', fontWeight: '500' }}>Active Shift Schedule</label>
                  <select 
                    className="glass-input" 
                    style={{ padding: '0.8rem', outline: 'none', cursor: 'pointer', background: 'rgba(0,0,0,0.3)' }}
                    value={member.Shift}
                    onChange={(e) => handleShiftAction(member.UserEmail, 'MANAGER_ASSIGN_SHIFT', { Shift: e.target.value })}
                  >
                     <option value="Morning Shift">Morning Shift</option>
                     <option value="Afternoon Shift">Afternoon Shift</option>
                     <option value="Night Shift">Night Shift</option>
                     <option value="General Shift">General Shift</option>
                  </select>
                </div>
             </div>
           ))}
           {teamMembers.length === 0 && (
              <p style={{ opacity: 0.6 }}>No team members assigned.</p>
           )}
        </div>
      </div>

      {/* SHIFT MANAGEMENT APPROVAL HUB */}
      <div style={{ marginTop: '2rem' }}>
        <h3>Shift Change Requests</h3>
        <p style={{ opacity: 0.8, marginBottom: '1rem' }}>Pending reviews from your team</p>
        <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
          {teamMembers.filter(u => u.ShiftChangeRequest?.Status === 'Pending').map(member => (
             <div key={member.UserEmail} className="glass-panel" style={{ padding: '1.5rem', borderLeft: '4px solid #3b82f6' }}>
                <h4 style={{ marginBottom: '0.5rem' }}>{member.Title}</h4>
                <p style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}><strong>Current Shift:</strong> {member.Shift}</p>
                <p style={{ fontSize: '0.9rem', color: 'var(--primary-hover)' }}><strong>Requested:</strong> {member.ShiftChangeRequest.RequestedShift}</p>
                <div style={{ background: 'rgba(0,0,0,0.2)', padding: '0.8rem', borderRadius: '8px', margin: '1rem 0' }}>
                   <p style={{ fontSize: '0.85rem', fontStyle: 'italic' }}>"{member.ShiftChangeRequest.Comments || 'No comments provided'}"</p>
                </div>
                <div style={{ display: 'flex', gap: '0.8rem' }}>
                   <button onClick={() => handleShiftAction(member.UserEmail, 'APPROVE_SHIFT_CHANGE')} className="glass-btn success" style={{ flex: 1, padding: '0.6rem', fontSize: '0.9rem' }}>Approve</button>
                   <button onClick={() => handleShiftAction(member.UserEmail, 'REJECT_SHIFT_CHANGE')} className="glass-btn danger" style={{ flex: 1, padding: '0.6rem', fontSize: '0.9rem' }}>Reject</button>
                </div>
             </div>
          ))}
          {teamMembers.filter(u => u.ShiftChangeRequest?.Status === 'Pending').length === 0 && (
             <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', opacity: 0.6, gridColumn: '1 / -1' }}>
                🎉 No pending shift change requests.
             </div>
          )}
        </div>
      </div>
      
      {/* Background Orbs */}
      <div style={{ position: 'fixed', top: '50%', right: '-10%', width: '500px', height: '500px', background: '#3b82f6', filter: 'blur(200px)', opacity: 0.15, zIndex: -1, borderRadius: '50%' }}></div>
    </div>
  );
}
