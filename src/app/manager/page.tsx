"use client";
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import * as xlsx from 'xlsx';

export default function ManagerDashboard() {
  const [user, setUser] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState('Today');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const router = useRouter();

  useEffect(() => {
    const storedUser = localStorage.getItem('currentUser');
    if (!storedUser) {
      router.push('/');
      return;
    }
    const parsed = JSON.parse(storedUser);
    if (!parsed.IsManager) {
       router.push('/dashboard');
       return;
    }
    setUser(parsed);
    fetchData(parsed.Email);
  }, [router]);

  const fetchData = async (managerEmail: string) => {
    try {
      const res = await fetch(`/api/logs?managerEmail=${encodeURIComponent(managerEmail)}`);
      const data = await res.json();
      if (data.success) {
        setLogs(data.logs);
      }
    } finally {
      setLoading(false);
    }
  };

  const currentLogs = logs.filter((log) => {
    const checkIn = new Date(log.CheckInTime);
    const now = new Date();
    if (timeframe === 'Today') {
       return checkIn.toDateString() === now.toDateString();
    } else if (timeframe === 'This Week') {
       const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
       return checkIn >= weekAgo;
    } else if (timeframe === 'This Month') {
       return checkIn.getMonth() === now.getMonth() && checkIn.getFullYear() === now.getFullYear();
    } else if (timeframe === 'This Year') {
       return checkIn.getFullYear() === now.getFullYear();
    } else if (timeframe === 'Custom Range') {
       if (!customStart || !customEnd) return true;
       const start = new Date(customStart);
       const end = new Date(customEnd);
       end.setHours(23, 59, 59);
       return checkIn >= start && checkIn <= end;
    }
    return true;
  });

  const calculateKPIs = () => {
    const total = currentLogs.length;
    const completedShifts = currentLogs.filter(l => l.CheckOutTime);
    let totalHours = 0;
    completedShifts.forEach(l => {
       const inT = new Date(l.CheckInTime).getTime();
       const outT = new Date(l.CheckOutTime).getTime();
       totalHours += (outT - inT) / 36e5;
    });
    const avgHours = completedShifts.length > 0 ? (totalHours / completedShifts.length).toFixed(1) : '0';
    return { total, avgHours, completed: completedShifts.length };
  };

  const generateChartData = () => {
    let officeCount = 0;
    let homeCount = 0;
    currentLogs.forEach(log => {
      if (log.LocationStatus === 'Corporate Network') officeCount++;
      else homeCount++;
    });
    return [
      { name: 'Corporate Network (WFO)', value: officeCount },
      { name: 'External Network (WFH)', value: homeCount }
    ];
  };

  const chartData = generateChartData();
  const COLORS = ['#a855f7', '#3b82f6'];

  const exportExcel = () => {
    const sheetData = currentLogs.map(log => ({
      "Employee Name": log.EmployeeName,
      "Email": log.UserEmail,
      "Check In": new Date(log.CheckInTime).toLocaleString(),
      "Check Out": log.CheckOutTime ? new Date(log.CheckOutTime).toLocaleString() : 'Active',
      "Network/Location": log.LocationStatus,
      "IP Address": log.IPAddress,
      "Valid Shift (>4hrs)": log.ValidShift ? "Yes" : "No",
      "Manager Comment": log.ManagerComment
    }));

    const worksheet = xlsx.utils.json_to_sheet(sheetData);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, "AttendanceReport");
    xlsx.writeFile(workbook, `Manager_Report_${timeframe}.xlsx`);
  };

  const saveComment = async (logId: string) => {
     try {
        const res = await fetch('/api/logs', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: logId,
            type: 'MANAGER_COMMENT',
            payload: { ManagerComment: commentText }
          })
        });
        const data = await res.json();
        if (data.success) {
           setLogs(logs.map(l => l.id === logId ? { ...l, ManagerComment: commentText} : l));
           setEditingId(null);
           setCommentText('');
        }
     } catch (err) {
        alert('Failed to save comment');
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
          <h2 style={{ marginBottom: 0 }}>Manager Interface</h2>
          <p>Global Connect Analytics</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
           <button onClick={() => router.push('/dashboard')} className="glass-btn">Switch to Check-In</button>
           <button onClick={logout} className="glass-btn danger" style={{ padding: '0.5rem 1rem' }}>Logout</button>
        </div>
      </header>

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
            <h2 style={{ fontSize: '2.5rem', color: '#3b82f6', margin: '0.5rem 0 0 0' }}>{calculateKPIs().avgHours} <span style={{ fontSize: '1rem' }}>hrs</span></h2>
         </div>
      </div>

      <div className="grid-2">
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1rem' }}>
             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                 <h3>Network Distribution</h3>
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
             {timeframe === 'Custom Range' && (
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', background: 'rgba(255,255,255,0.05)', padding: '0.5rem', borderRadius: '8px' }}>
                   <input type="date" className="glass-input" style={{ padding: '0.5rem' }} value={customStart} onChange={e => setCustomStart(e.target.value)} />
                   <span>to</span>
                   <input type="date" className="glass-input" style={{ padding: '0.5rem' }} value={customEnd} onChange={e => setCustomEnd(e.target.value)} />
                </div>
             )}
          </div>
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
          <button onClick={exportExcel} className="glass-btn success" style={{ marginTop: 'auto' }}>
            📥 Download Excel Report
          </button>
        </div>

        <div className="glass-panel" style={{ overflowY: 'auto', maxHeight: '500px' }}>
          <h3 style={{ marginBottom: '1rem' }}>Team Activity ({currentLogs.length})</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
             {currentLogs.map(log => (
               <div key={log.id} style={{ background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '12px', borderLeft: log.ValidShift ? '4px solid var(--success-color)' : '4px solid orange' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <p style={{ fontWeight: 600, color: 'white' }}>{log.EmployeeName}</p>
                    <span style={{ fontSize: '0.8rem', background: 'rgba(0,0,0,0.3)', padding: '0.2rem 0.6rem', borderRadius: '12px' }}>
                       {log.LocationStatus}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>In: {new Date(log.CheckInTime).toLocaleTimeString()}</p>
                  <p style={{ fontSize: '0.9rem' }}>Out: {log.CheckOutTime ? new Date(log.CheckOutTime).toLocaleTimeString() : 'Active Shift'}</p>
                  
                  <div style={{ marginTop: '1rem' }}>
                    {editingId === log.id ? (
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input className="glass-input" style={{ padding: '0.5rem' }} value={commentText} onChange={e => setCommentText(e.target.value)} placeholder="Type comment..." />
                        <button onClick={() => saveComment(log.id)} className="glass-btn" style={{ padding: '0.5rem 1rem' }}>Save</button>
                      </div>
                    ) : (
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
      
      {/* Background Orbs */}
      <div style={{ position: 'fixed', top: '50%', right: '-10%', width: '500px', height: '500px', background: '#3b82f6', filter: 'blur(200px)', opacity: 0.15, zIndex: -1, borderRadius: '50%' }}></div>
    </div>
  );
}
