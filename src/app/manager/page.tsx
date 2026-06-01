"use client";
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import * as xlsx from 'xlsx';

export default function ManagerDashboard() {
  const [user, setUser] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  
  // V2 Specific State Architectures
  const [tasks, setTasks] = useState<any[]>([]);
  const [qnaThreads, setQnaThreads] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'analytics' | 'projects' | 'qna' | 'admin' | 'insights' | 'roster' | 'audit'>('analytics');
  const [uploadResults, setUploadResults] = useState<any>(null);
  
  // Shift Audit State Architectures
  const [auditRecords, setAuditRecords] = useState<any[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditStartDateFilter, setAuditStartDateFilter] = useState('');
  const [auditEndDateFilter, setAuditEndDateFilter] = useState('');
  const [auditAutoFilter, setAuditAutoFilter] = useState<'All' | 'Yes' | 'No'>('All');
  const [auditProjectFilter, setAuditProjectFilter] = useState('All');
  const [uploading, setUploading] = useState(false);
  
  // Project Insights State
  const [insights, setInsights] = useState<any[]>([]);
  const [insightProjectFilter, setInsightProjectFilter] = useState('All');
  const [insightsUploading, setInsightsUploading] = useState(false);
  const [insightsUploadResults, setInsightsUploadResults] = useState<any>(null);
  
  // V2 Filters
  const [productFilter, setProductFilter] = useState('All');
  const [employeeFilter, setEmployeeFilter] = useState('All');
  const [attendanceProjectFilter, setAttendanceProjectFilter] = useState('All');
  const [rosterProjectFilter, setRosterProjectFilter] = useState('All');
  
  // V2 Forms
  const [insightTimeFilter, setInsightTimeFilter] = useState('All');
  const [insightEmployeeFilter, setInsightEmployeeFilter] = useState('All');
  const [defectDateFilter, setDefectDateFilter] = useState('All');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [qnaMessage, setQnaMessage] = useState('');
  const [taskMenuOpenFor, setTaskMenuOpenFor] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState('Today');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const router = useRouter();

  // Shift Audit Data Fetch Pipeline
  const fetchAuditData = async () => {
    if (!user) return;
    setAuditLoading(true);
    try {
      const res = await fetch(`/api/reports/director-audit?email=${encodeURIComponent(user.Email)}&t=${Date.now()}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (data.success) {
        setAuditRecords(data.records);
      } else {
        console.error('Audit Fetch Error:', data.message);
      }
    } catch (e) {
      console.error('Audit Network Error:', e);
    } finally {
      setAuditLoading(false);
    }
  };

  const exportAuditExcel = () => {
    const filtered = auditRecords.filter(rec => {
      const matchSearch = rec.employee_name.toLowerCase().includes(auditSearch.toLowerCase());
      const matchProject = auditProjectFilter === 'All' || rec.project_name === auditProjectFilter;
      
      const recordDate = new Date(rec.date);
      let matchDate = true;
      if (auditStartDateFilter) {
        const start = new Date(auditStartDateFilter);
        matchDate = matchDate && recordDate >= start;
      }
      if (auditEndDateFilter) {
        const end = new Date(auditEndDateFilter);
        end.setHours(23, 59, 59);
        matchDate = matchDate && recordDate <= end;
      }

      const matchAuto = auditAutoFilter === 'All' || 
         (auditAutoFilter === 'Yes' && rec.is_auto_checked_out) ||
         (auditAutoFilter === 'No' && !rec.is_auto_checked_out);

      return matchSearch && matchProject && matchDate && matchAuto;
    });

    const sheetData = filtered.map(rec => {
      const checkInTime = rec.actual_check_in ? new Date(rec.actual_check_in).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'N/A';
      let checkOutTimeStr = 'N/A';
      if (rec.actual_check_out) {
         const timeStr = new Date(rec.actual_check_out).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
         checkOutTimeStr = rec.is_auto_checked_out ? `${timeStr} (Forced)` : timeStr;
      } else {
         checkOutTimeStr = 'Active';
      }

      return {
        "Employee Name": rec.employee_name,
        "Email Address": rec.email,
        "Project": rec.project_name || 'Unassigned',
        "Date": rec.date,
        "Shift Assigned": rec.scheduled_shift ? `${rec.scheduled_shift.start} - ${rec.scheduled_shift.end}` : 'N/A',
        "Actual Check-In": checkInTime,
        "Actual Check-Out": checkOutTimeStr,
        "Auto-Out?": rec.is_auto_checked_out ? "Yes (System-Forced)" : "No (Organic)",
        "Network Status": rec.location_status || 'External Network',
        "Actual Time Spent": rec.duration,
        "Heartbeat Telemetry (Last Active)": rec.last_active_ping ? new Date(rec.last_active_ping).toLocaleString() : 'N/A'
      };
    });

    const worksheet = xlsx.utils.json_to_sheet(sheetData);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, "ShiftAuditReport");
    xlsx.writeFile(workbook, `Shift_Audit_Report_${new Date().toLocaleDateString('en-GB').replace(/\//g,'-')}.xlsx`);
  };

  useEffect(() => {
    if (activeTab === 'audit') {
      fetchAuditData();
    }
  }, [activeTab]);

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
      // Parallelize extreme network load natively querying PostgreSQL tables simultaneously
      const [resLogs, resUsers, resTasks, resQna, resInsights] = await Promise.all([
         fetch(`/api/logs?managerEmail=${encodeURIComponent(managerEmail)}`),
         fetch(`/api/users?managerEmail=${encodeURIComponent(managerEmail)}`),
         fetch(`/api/tasks?email=${encodeURIComponent(managerEmail)}&isManager=true`),
         fetch(`/api/qna`),
         fetch(`/api/analytics`)
      ]);

      const dataLogs = await resLogs.json();
      const dataUsers = await resUsers.json();
      const dataTasks = await resTasks.json();
      const dataQna = await resQna.json();
      const dataInsights = await resInsights.json();

      if (dataLogs.success) setLogs(dataLogs.logs);
      if (dataUsers.success) setTeamMembers(dataUsers.users);
      if (dataTasks.success) setTasks(dataTasks.tasks);
      if (dataQna.success) setQnaThreads(dataQna.messages);
      if (dataInsights && dataInsights.success) setInsights(dataInsights.analytics || []);
      
    } finally {
      setLoading(false);
    }
  };

  // --- ANALYTICS MODULE ---
  let currentLogs = logs.filter((log) => {
    if (!log.CheckInTime) return false;
    const checkIn = new Date(log.CheckInTime);
    const now = new Date();
    
    // Normalize to calendar dates in local time to prevent timezone mismatch
    const checkInDate = new Date(checkIn.getFullYear(), checkIn.getMonth(), checkIn.getDate());
    const nowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (timeframe === 'Today') {
       return checkInDate.getTime() === nowDate.getTime();
    } else if (timeframe === 'This Week') {
       const weekAgo = new Date(nowDate.getTime() - 7 * 24 * 60 * 60 * 1000);
       return checkInDate >= weekAgo;
    } else if (timeframe === 'Past 1.5 Weeks') {
       const periodAgo = new Date(nowDate.getTime() - 11 * 24 * 60 * 60 * 1000);
       return checkInDate >= periodAgo;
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

  // Apply Granular Employee Filter with case insensitivity
  if (employeeFilter !== 'All') {
      currentLogs = currentLogs.filter(log => log.UserEmail?.toLowerCase().trim() === employeeFilter.toLowerCase().trim());
  }

  // Apply Granular Project Filter for Attendance Tracker with case insensitivity
  if (attendanceProjectFilter !== 'All') {
      currentLogs = currentLogs.filter(log => {
          const u = teamMembers.find(m => m.UserEmail?.toLowerCase().trim() === log.UserEmail?.toLowerCase().trim());
          return u?.ProjectName === attendanceProjectFilter;
      });
  }

  const filteredEmployeesForTracker = attendanceProjectFilter === 'All'
      ? teamMembers
      : teamMembers.filter(m => m.ProjectName === attendanceProjectFilter);

  const calculateKPIs = () => {
    // Unique days checked in grouping checkIns by date string
    const uniqueDays = new Set(currentLogs.map(l => new Date(l.CheckInTime).toDateString())).size;
    
    const total = currentLogs.length;
    const completedShifts = currentLogs.filter(l => l.CheckOutTime);
    
    let officeCount = 0; let homeCount = 0;
    let officeHours = 0; let homeHours = 0;
    let totalHours = 0;
    
    completedShifts.forEach(l => {
       const inT = new Date(l.CheckInTime).getTime();
       const outT = new Date(l.CheckOutTime).getTime();
       const h = (outT - inT) / 36e5;
       totalHours += h;
       
       if (l.LocationStatus === 'Corporate Network') { officeHours += h; officeCount++; }
       else { homeHours += h; homeCount++; }
    });
    
    // Incomplete shifts still count towards the visit tally
    currentLogs.filter(l => !l.CheckOutTime).forEach(l => {
       if (l.LocationStatus === 'Corporate Network') officeCount++;
       else homeCount++;
    });
    
    const avgHours = completedShifts.length > 0 ? (totalHours / completedShifts.length).toFixed(1) : '0';
    return { uniqueDays, total, avgHours, completed: completedShifts.length, officeCount, homeCount, officeHours: officeHours.toFixed(1), homeHours: homeHours.toFixed(1) };
  };

  const KPIs = calculateKPIs();

  const chartData = [
      { name: 'Corporate Network', value: KPIs.officeCount },
      { name: 'External Network', value: KPIs.homeCount }
  ];

  const COLORS = ['#a855f7', '#3b82f6'];
  const TAXONOMY_COLORS = ['#ff7300', '#387908', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

  const exportExcel = () => {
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
          body: JSON.stringify({ id: logId, type: 'MANAGER_COMMENT', payload: { ManagerComment: commentText } })
        });
        const data = await res.json();
        if (data.success) {
           setLogs(logs.map(l => l.id === logId ? { ...l, ManagerComment: commentText} : l));
           setEditingId(null);
           setCommentText('');
        }
     } catch (err) { alert('Failed to save comment'); }
  };

  // --- V2 MODULE NETWORKING LOGIC ---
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
     } catch (e) { alert('Failed to process shift request'); }
  };

  const handleCreateTask = async (assigneeEmail: string, projectName: string) => {
      if (!newTaskTitle) return;
      try {
         const res = await fetch('/api/tasks', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({
                 AssigneeEmail: assigneeEmail,
                 ManagerEmail: user.Email,
                 ProductFilter: projectName,
                 Title: newTaskTitle
             })
         });
         const data = await res.json();
         if (data.success) {
             setTasks([data.task, ...tasks]);
             setNewTaskTitle('');
             setTaskMenuOpenFor(null);
             alert("Task securely broadcasted! Notification pushed to employee.");
         }
      } catch(e) { alert('Failed to broadcast task.'); }
  };

  const submitQna = async () => {
      if (!qnaMessage) return;
      try {
         const res = await fetch('/api/qna', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({
                 SenderEmail: user.Email,
                 SenderName: user.Name,
                 Message: qnaMessage
             })
         });
         const data = await res.json();
         if (data.success) {
             setQnaThreads([...qnaThreads, data.message]);
             setQnaMessage('');
         }
      } catch(e) { alert('Failed to post message.'); }
  };

  const logout = () => {
    localStorage.removeItem('currentUser');
    router.push('/');
  };

  // V2 Product Filtering Logic
  const uniqueProducts = Array.from(new Set(teamMembers.map(m => m.ProjectName).filter(Boolean)));
  const filteredTeam = productFilter === 'All' ? teamMembers : teamMembers.filter(m => m.ProjectName === productFilter);

  // Parse Analytics UI Context
  const filteredInsights = insightProjectFilter === 'All' ? insights : insights.filter(i => i.project_name === insightProjectFilter);
  const activeInsight = filteredInsights[0]; // the most recent upload for that filter or latest naturally

  if (loading || !user) return <div className="auth-container">Loading...</div>;

  return (
    <div className="dashboard-container">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h2 style={{ marginBottom: 0 }}>Welcome, {user?.Name} - Manager Interface</h2>
          <p>DES complete tracking & project management suite</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
           <button onClick={() => router.push('/dashboard')} className="glass-btn">Switch to Employee Mode</button>
           <button onClick={logout} className="glass-btn danger" style={{ padding: '0.5rem 1rem' }}>Logout</button>
        </div>
      </header>

      {/* V2 TABBED NAVIGATION BAR */}
      <div style={{ display: 'flex', gap: '0.8rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
         <button className={`glass-btn ${activeTab === 'analytics' ? 'success' : ''}`} onClick={() => setActiveTab('analytics')}>
             📊 Attendance Tracker
         </button>
         <button className={`glass-btn ${activeTab === 'insights' ? 'success' : ''}`} onClick={() => setActiveTab('insights')}>
             📈 Visual Analytics
         </button>
         <button className={`glass-btn ${activeTab === 'projects' ? 'success' : ''}`} onClick={() => setActiveTab('projects')}>
             🚀 Project Board
         </button>
         <button className={`glass-btn ${activeTab === 'roster' ? 'success' : ''}`} onClick={() => setActiveTab('roster')}>
             📅 Project Roster
         </button>
         <button className={`glass-btn ${activeTab === 'qna' ? 'success' : ''}`} onClick={() => setActiveTab('qna')}>
             💬 Q&A Forum
         </button>
         {(user?.Email || user?.UserEmail || '')?.toLowerCase().trim() === 'baliji.jeevansaisantosh@movate.com' && (
           <button className={`glass-btn ${activeTab === 'admin' ? 'success' : ''}`} onClick={() => setActiveTab('admin')}>
               ⚙️ System Admin
           </button>
         )}
         {user && (user.IsManager || ['kanwar.manish@movate.com', 'baliji.jeevansaisantosh@movate.com', 'rajsekhar.komaravelly@movate.com', 'venkat.singamareddy@movate.com'].includes((user.Email || '').toLowerCase().trim())) && (
            <button className={`glass-btn ${activeTab === 'audit' ? 'success' : ''}`} onClick={() => setActiveTab('audit')}>
                🔍 Shift Audit
            </button>
         )}
      </div>

      {/* TAB 1: LEGACY ANALYTICS & GRANULAR TRACKER */}
      {activeTab === 'analytics' && (
         <div style={{ animation: 'fadeIn 0.3s ease-out' }}>
          
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap', alignItems: 'center', background: 'rgba(0,0,0,0.2)', padding: '1.5rem', borderRadius: '12px' }}>
              <div style={{ flex: 1, minWidth: '200px' }}>
                 <label style={{ fontSize: '0.8rem', opacity: 0.8, marginBottom: '0.2rem', display: 'block' }}>Project Filter</label>
                 <select className="glass-input" style={{ width: '100%', padding: '0.8rem' }} value={attendanceProjectFilter} onChange={(e) => {
                    setAttendanceProjectFilter(e.target.value);
                    setEmployeeFilter('All');
                 }}>
                     <option value="All">All Projects</option>
                     {uniqueProducts.map(p => <option key={p} value={p}>{p}</option>)}
                 </select>
              </div>
              <div style={{ flex: 1, minWidth: '200px' }}>
                 <label style={{ fontSize: '0.8rem', opacity: 0.8, marginBottom: '0.2rem', display: 'block' }}>Granular Employee Tracker Filter</label>
                 <select className="glass-input" style={{ width: '100%', padding: '0.8rem' }} value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)}>
                     <option value="All">All Project Employees</option>
                     {filteredEmployeesForTracker.map(m => <option key={m.UserEmail} value={m.UserEmail}>{m.Title} ({m.UserEmail})</option>)}
                 </select>
              </div>
              <div style={{ flex: 1, minWidth: '200px' }}>
                 <label style={{ fontSize: '0.8rem', opacity: 0.8, marginBottom: '0.2rem', display: 'block' }}>Date Range Profile</label>
                 <select className="glass-input" style={{ width: '100%', padding: '0.8rem' }} value={timeframe} onChange={(e) => setTimeframe(e.target.value)}>
                     <option value="Today">Daily Timeline</option>
                     <option value="This Week">Weekly Timeline</option>
                     <option value="Past 1.5 Weeks">Past 1.5 Weeks</option>
                     <option value="This Month">Monthly Timeline</option>
                     <option value="This Year">Yearly Timeline</option>
                     <option value="Custom Range">Custom Bounds</option>
                 </select>
              </div>
               {timeframe === 'Custom Range' && (
                   <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', padding: '0.5rem' }}>
                     <input type="date" className="glass-input" style={{ padding: '0.7rem' }} value={customStart} onChange={e => setCustomStart(e.target.value)} />
                     <span style={{ opacity: 0.5 }}>to</span>
                     <input type="date" className="glass-input" style={{ padding: '0.7rem' }} value={customEnd} onChange={e => setCustomEnd(e.target.value)} />
                   </div>
               )}
           </div>

          <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
             <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                 <h4 style={{ opacity: 0.8, fontWeight: 500 }}>Total Days Active</h4>
                 <h2 style={{ fontSize: '2.5rem', color: 'var(--primary-hover)', margin: '0.5rem 0 0 0' }}>{KPIs.uniqueDays}</h2>
                 <p style={{ fontSize: '0.8rem', opacity: 0.6, marginTop: '0.5rem' }}>Distinct Check-in Days</p>
             </div>
            <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                <h4 style={{ opacity: 0.8, fontWeight: 500 }}>Corpo Network Logs</h4>
                <h2 style={{ fontSize: '2.5rem', color: '#a855f7', margin: '0.5rem 0 0 0' }}>{KPIs.officeCount}</h2>
                <p style={{ fontSize: '0.8rem', opacity: 0.6, marginTop: '0.5rem' }}>Accruing {KPIs.officeHours} Hrs</p>
            </div>
            <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                <h4 style={{ opacity: 0.8, fontWeight: 500 }}>External Network Logs</h4>
                <h2 style={{ fontSize: '2.5rem', color: '#3b82f6', margin: '0.5rem 0 0 0' }}>{KPIs.homeCount}</h2>
                <p style={{ fontSize: '0.8rem', opacity: 0.6, marginTop: '0.5rem' }}>Accruing {KPIs.homeHours} Hrs</p>
            </div>
          </div>

          <div className="grid-2">
            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column' }}>
              <h3 style={{ marginBottom: '1rem' }}>Network Intelligence Ratio</h3>
              <div style={{ height: '300px', width: '100%', marginBottom: '2rem' }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={chartData} innerRadius={70} outerRadius={110} paddingAngle={5} dataKey="value">
                      {chartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />))}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'rgba(0,0,0,0.8)', border: 'none', borderRadius: '8px', color: 'white' }} itemStyle={{ color: 'white' }} />
                    <Legend verticalAlign="bottom" height={36}/>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <button onClick={exportExcel} className="glass-btn success" style={{ marginTop: 'auto', padding: '1rem' }}>📥 Download Full CSV Report</button>
            </div>

            <div className="glass-panel" style={{ overflowY: 'auto', maxHeight: '600px', display: 'flex', flexDirection: 'column' }}>
              <h3 style={{ marginBottom: '1.5rem' }}>Team Activity Intelligence ({currentLogs.length} Events)</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                {currentLogs.map(log => {
                  const checkInDate = new Date(log.CheckInTime);
                  const checkOutDate = log.CheckOutTime ? new Date(log.CheckOutTime) : null;
                  const isOvernight = checkOutDate && checkOutDate.getDate() !== checkInDate.getDate();

                  return (
                  <div key={log.id} style={{ background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '12px', borderLeft: log.ValidShift ? '4px solid var(--success-color)' : '4px solid orange', position: 'relative' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <p style={{ fontWeight: 600, color: 'white', fontSize: '1.1rem', margin: 0 }}>{log.EmployeeName}</p>
                          <p style={{ fontSize: '0.8rem', opacity: 0.8, marginTop: '0.2rem' }}>
                            {teamMembers.find(m => m.UserEmail === log.UserEmail)?.ProjectName || 'Root Pool'}
                          </p>
                        </div>
                        <span style={{ fontSize: '0.8rem', background: log.LocationStatus === 'Corporate Network' ? 'rgba(168,85,247,0.3)' : 'rgba(59,130,246,0.3)', border: `1px solid ${log.LocationStatus === 'Corporate Network' ? '#a855f7' : '#3b82f6'}`, padding: '0.3rem 0.6rem', borderRadius: '12px', height: 'fit-content' }}>
                          {log.LocationStatus}
                        </span>
                      </div>
                      
                      <div style={{ margin: '1rem 0', background: 'rgba(0,0,0,0.2)', padding: '0.8rem', borderRadius: '8px' }}>
                          <p style={{ fontSize: '0.9rem', margin: '0 0 0.4rem 0' }}>
                            <span style={{ fontWeight: 'bold', color: 'var(--success-color)' }}>IN:</span> {checkInDate.toLocaleTimeString()} 
                            <span style={{ opacity: 0.6, fontSize: '0.85rem', marginLeft: '0.5rem' }}>({checkInDate.toLocaleDateString('en-GB')})</span>
                          </p>
                          
                          <p style={{ fontSize: '0.9rem', margin: 0 }}>
                            <span style={{ fontWeight: 'bold', color: 'rgba(255,255,255,0.7)' }}>OUT:</span> {checkOutDate ? (
                               <>
                                 {checkOutDate.toLocaleTimeString()} 
                                 <span style={{ opacity: 0.6, fontSize: '0.85rem', marginLeft: '0.5rem' }}>({checkOutDate.toLocaleDateString('en-GB')})</span>
                                 {isOvernight && <span style={{ color: 'orange', fontSize: '0.75rem', marginLeft: '0.8rem', background: 'rgba(255,165,0,0.1)', padding: '0.2rem 0.4rem', borderRadius: '4px', border: '1px solid orange' }}>⏳ Overnight Shift Logic Appended</span>}
                               </>
                            ) : <span style={{ fontStyle: 'italic', color: '#3b82f6' }}>Active Stream</span>}
                          </p>
                      </div>
                      
                      <div>
                        {editingId === log.id ? (
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <input className="glass-input" style={{ padding: '0.5rem' }} value={commentText} onChange={e => setCommentText(e.target.value)} placeholder="Type manager audit remark..." />
                            <button onClick={() => saveComment(log.id)} className="glass-btn success" style={{ padding: '0.5rem 1rem' }}>Save Note</button>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <p style={{ fontSize: '0.85rem', fontStyle: 'italic', opacity: 0.8, margin: 0, padding: log.ManagerComment ? '0.4rem 0.6rem' : '0', background: log.ManagerComment ? 'rgba(255,255,255,0.08)' : 'transparent', borderRadius: '4px' }}>
                               {log.ManagerComment ? `Audit Note: ${log.ManagerComment}` : ''}
                            </p>
                            <button onClick={() => { setEditingId(log.id); setCommentText(log.ManagerComment || ''); }} className="glass-btn" style={{ padding: '0.3rem 0.8rem', fontSize: '0.8rem' }}>Record Audit Note</button>
                          </div>
                        )}
                      </div>
                  </div>
                )})}
                {currentLogs.length === 0 && <p style={{ opacity: 0.5, textAlign: 'center', marginTop: '2rem' }}>No telemetry found for parameters.</p>}
              </div>
            </div>
          </div>
         </div>
      )}

      {/* TAB: VISUAL ANALYTICS */}
      {activeTab === 'insights' && (
         <div style={{ animation: 'fadeIn 0.3s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', background: 'rgba(0,0,0,0.2)', padding: '1.5rem', borderRadius: '12px', flexWrap: 'wrap', gap: '1rem' }}>
               <div>
                  <h3 style={{ margin: 0, color: '#00C49F' }}>Data Visualization Matrix</h3>
                  <p style={{ opacity: 0.7, margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>Aggregate and inspect macro performance data piped automatically from Admin Excel ingest.</p>
               </div>
               <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                   <select className="glass-input" style={{ width: '180px', padding: '0.8rem' }} value={insightTimeFilter} onChange={(e) => setInsightTimeFilter(e.target.value)}>
                       <option value="All">All Months</option>
                       {Array.from(new Set(activeInsight?.defects?.map((d:any) => d.month).filter(Boolean))).map(m => <option key={m as string} value={m as string}>{m as string}</option>)}
                   </select>
                   <select className="glass-input" style={{ width: '180px', padding: '0.8rem' }} value={insightEmployeeFilter} onChange={(e) => setInsightEmployeeFilter(e.target.value)}>
                       <option value="All">All Personnel</option>
                       {Array.from(new Set(activeInsight?.defects?.map((d:any) => d.employee).filter(Boolean))).map(emp => <option key={emp as string} value={emp as string}>{emp as string}</option>)}
                   </select>
                   <select className="glass-input" style={{ width: '180px', padding: '0.8rem', borderColor: '#00C49F' }} value={insightProjectFilter} onChange={(e) => setInsightProjectFilter(e.target.value)}>
                       <option value="All">All Projects</option>
                       {Array.from(new Set(insights.map(i => i.project_name))).map(pName => <option key={pName as string} value={pName as string}>{pName as string}</option>)}
                   </select>
               </div>
            </div>

            {insights.length === 0 && (
                <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center' }}>
                   <p style={{ fontSize: '1.1rem', opacity: 0.7 }}>No Project Insights uploaded yet.</p>
                   {((user?.Email || user?.UserEmail || '')?.toLowerCase().trim() === 'baliji.jeevansaisantosh@movate.com') && (
                      <button onClick={() => setActiveTab('admin')} className="glass-btn success" style={{ marginTop: '1rem', padding: '0.8rem 2rem' }}>Go to Uploader</button>
                   )}
                </div>
            )}

            {activeInsight && insights.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                    <div className="grid-2">
                        {/* TOTAL VOLUME BOX */}
                        <div className="glass-panel">
                            <h3>High-Level Volume Metric</h3>
                            <p style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: '2rem' }}>Summation of overarching task workloads assigned structurally.</p>
                            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                                {(() => {
                                    const filteredVolumeArr = Array.isArray(activeInsight.total_volume) 
                                        ? activeInsight.total_volume.filter((v:any) => insightTimeFilter === 'All' || v.month === insightTimeFilter) 
                                        : [];
                                        
                                    const aggregatedStats: any = {};
                                    filteredVolumeArr.forEach((v:any) => {
                                        Object.keys(v.stats || {}).forEach(k => {
                                            aggregatedStats[k] = (aggregatedStats[k] || 0) + v.stats[k];
                                        });
                                    });
                                    
                                    // Fallback for legacy JSONB objects previously uploaded before the table 1 fix
                                    const activeStats = Object.keys(aggregatedStats).length > 0 ? aggregatedStats : (!Array.isArray(activeInsight.total_volume) ? activeInsight.total_volume : {});
                                    
                                    const keys = Object.keys(activeStats || {});
                                    if (keys.length === 0) return <p style={{ opacity: 0.5 }}>No volume keys parsed from Excel sheet matching filter.</p>;
                                    return keys.map((key, idx) => (
                                        <div key={idx} style={{ padding: '2rem', background: 'rgba(255,255,255,0.05)', borderRadius: '16px', minWidth: '150px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem', color: Object.values(TAXONOMY_COLORS)[idx % TAXONOMY_COLORS.length] }}>
                                                {typeof activeStats[key] === 'number' ? '🔥' : '📈'}
                                            </div>
                                            <h2 style={{ margin: 0, fontSize: '2.2rem' }}>{activeStats[key]}</h2>
                                            <span style={{ opacity: 0.7, fontSize: '0.9rem', marginTop: '0.5rem', textAlign: 'center' }}>{key}</span>
                                        </div>
                                    ));
                                })()}
                            </div>
                        </div>

                        {/* TAXONOMY DISTRIBUTION */}
                        <div className="glass-panel">
                            <h3>Classification Taxonomy</h3>
                            <p style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: '1rem' }}>Task categorization proportions directly extrapolated.</p>
                            <div style={{ height: '350px', width: '100%', paddingTop: '1rem' }}>
                              {(() => {
                                const taxonomyArr = activeInsight.taxonomy?.filter((t:any) => insightTimeFilter === 'All' || String(t.month).includes(insightTimeFilter) || t.month === 'All' || !t.month) || [];
                                if (taxonomyArr.length > 0) {
                                  return (
                                    <ResponsiveContainer>
                                      <PieChart>
                                        <defs>
                                          {TAXONOMY_COLORS.map((color, index) => (
                                            <linearGradient key={`grad-${index}`} id={`colorUv-${index}`} x1="0" y1="0" x2="0" y2="1">
                                              <stop offset="5%" stopColor={color} stopOpacity={1}/>
                                              <stop offset="95%" stopColor={color} stopOpacity={0.6}/>
                                            </linearGradient>
                                          ))}
                                        </defs>
                                        <Pie 
                                           data={taxonomyArr} dataKey="value" nameKey="name" 
                                           cx="50%" cy="40%" innerRadius={40} outerRadius={80} 
                                           label={{ fill: 'rgba(255,255,255,0.9)', fontSize: 11, fontWeight: 'bold' }} 
                                           labelLine={{ stroke: 'rgba(255,255,255,0.4)', strokeWidth: 1 }}
                                           paddingAngle={4}
                                           stroke="rgba(0,0,0,0)"
                                           isAnimationActive={true} animationBegin={200} animationDuration={1500} animationEasing="ease-out"
                                        >
                                          {taxonomyArr.map((entry: any, index: number) => (
                                            <Cell key={`cell-${index}`} fill={`url(#colorUv-${index % TAXONOMY_COLORS.length})`} />
                                          ))}
                                        </Pie>
                                        <Tooltip contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', boxShadow: '0 8px 32px rgba(0,0,0,0.5)', color: 'white' }} itemStyle={{ fontWeight: 'bold' }} />
                                        <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '0.8rem' }} iconType="circle" />
                                      </PieChart>
                                    </ResponsiveContainer>
                                  );
                                }
                                return <p style={{ opacity: 0.5, textAlign: 'center' }}>Taxonomy matrix arrays undetectable from Excel structure.</p>;
                              })()}
                            </div>
                        </div>
                    </div>

                     {/* DEFECT AND PERFORMANCE GRAPH */}
                    <div className="glass-panel">
                         <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
                             <div>
                               <h3 style={{ margin: 0 }}>Defect Lifecycle Breakdown</h3>
                               <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: '0.2rem 0 0 0' }}>Performance pipeline bug detection vs actual assigned resolution counts.</p>
                             </div>
                             <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                                 <select className="glass-input" style={{ width: '150px', padding: '0.6rem', fontSize: '0.9rem' }} value={defectDateFilter} onChange={(e) => setDefectDateFilter(e.target.value)}>
                                     <option value="All">All Dates</option>
                                     {Array.from(new Set(activeInsight?.defects?.map((d:any) => d.date).filter(Boolean))).map(d => <option key={d as string} value={d as string}>{d as string}</option>)}
                                 </select>
                             </div>
                         </div>
                         <div style={{ height: '350px', width: '100%' }}>
                            {(() => {
                               const defectArr = activeInsight.defects?.filter((d:any) => {
                                  const matchMonth = insightTimeFilter === 'All' || d.month === insightTimeFilter;
                                  const matchEmp = insightEmployeeFilter === 'All' || d.employee === insightEmployeeFilter;
                                  const matchDate = defectDateFilter === 'All' || d.date === defectDateFilter;
                                  return matchMonth && matchEmp && matchDate;
                               }) || [];
                               
                               if (defectArr.length > 0) {
                                   return (
                                       <ResponsiveContainer>
                                          <BarChart data={defectArr} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                            <defs>
                                              <linearGradient id="colorBugs" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.9}/>
                                                <stop offset="95%" stopColor="#b91c1c" stopOpacity={0.7}/>
                                              </linearGradient>
                                              <linearGradient id="colorRes" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.9}/>
                                                <stop offset="95%" stopColor="#047857" stopOpacity={0.7}/>
                                              </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="4 4" stroke="rgba(255,255,255,0.08)" vertical={false} />
                                            <XAxis dataKey={insightEmployeeFilter !== 'All' ? "date" : "name"} stroke="rgba(255,255,255,0.7)" axisLine={false} tickLine={false} dy={10} tick={{fontSize: 10}} />
                                            <YAxis stroke="rgba(255,255,255,0.7)" axisLine={false} tickLine={false} dx={-10} />
                                            <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', boxShadow: '0 8px 32px rgba(0,0,0,0.4)', color: 'white' }} />
                                            <Legend wrapperStyle={{ paddingTop: '20px' }} iconType="circle" />
                                            <Bar dataKey="bugs" fill="url(#colorBugs)" name="Bug Count" radius={[6, 6, 0, 0]} isAnimationActive={true} animationBegin={300} animationDuration={1200} />
                                            {/* We only render resolution if it's different to prevent overlapping bars natively */}
                                            {defectArr.some((d:any) => d.resolutions && d.resolutions !== d.bugs) && (
                                                <Bar dataKey="resolutions" fill="url(#colorRes)" name="Resolutions Authored" radius={[6, 6, 0, 0]} isAnimationActive={true} animationBegin={600} animationDuration={1200} />
                                            )}
                                          </BarChart>
                                       </ResponsiveContainer>
                                   );
                               }
                               return <p style={{ opacity: 0.5, textAlign: 'center' }}>Defect/Bug metrics absent structurally from upload or removed via filter.</p>;
                            })()}
                         </div>
                    </div>
                </div>
            )}
         </div>
      )}

      {/* TAB 2: V2 PROJECT & TEAM BOARD */}
      {activeTab === 'projects' && (
         <div style={{ animation: 'fadeIn 0.3s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', background: 'rgba(0,0,0,0.2)', padding: '1.5rem', borderRadius: '12px' }}>
               <div>
                  <h3 style={{ margin: 0, color: 'var(--primary-hover)' }}>Product Line Filter</h3>
                  <p style={{ opacity: 0.7, margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>Isolate your engineering teams down to specific product deliverables to assign tasks.</p>
               </div>
               <select className="glass-input" style={{ width: '250px', padding: '0.8rem' }} value={productFilter} onChange={(e) => setProductFilter(e.target.value)}>
                   <option value="All">Show All Products</option>
                   {uniqueProducts.map(p => <option key={p} value={p}>{p}</option>)}
               </select>
            </div>

            <h3 style={{ marginBottom: '1.5rem' }}>Interactive Team Board ({filteredTeam.length})</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
              {filteredTeam.map((member, idx) => {
                 const shiftRequest = member.ShiftChangeRequest;
                 const activeTasks = tasks.filter(t => t.AssigneeEmail === member.UserEmail && t.Status === 'Pending');

                 return (
                 <div key={idx} className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'visible' }}>
                    <div style={{ position: 'absolute', top: 0, left: 0, width: '4px', height: '100%', background: 'linear-gradient(180deg, var(--primary-hover) 0%, var(--success-color) 100%)' }}></div>
                    
                    <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.4rem' }}>{member.Title}</h3>
                    <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.7)', marginBottom: '1rem' }}>{member.UserEmail}</p>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.8rem' }}>
                      <span style={{ fontWeight: '500' }}>Assigned Product:</span>
                      <span style={{ color: 'var(--primary-hover)', fontWeight: 'bold' }}>{member.ProjectName}</span>
                    </div>
                    
                    {/* MONTHLY SHIFT ALLOCATOR SYSTEM */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1rem', marginBottom: '1rem' }}>
                      <label style={{ fontSize: '0.9rem', fontWeight: '500', display: 'flex', justifyContent: 'space-between' }}>
                         Monthly Shift Allocation 
                         {shiftRequest && shiftRequest.Status === 'Pending' && <span style={{ color: 'orange', fontSize: '0.8rem' }}>⚠️ Change Requested</span>}
                      </label>
                      <select 
                        className="glass-input" 
                        style={{ padding: '0.8rem', background: shiftRequest?.Status === 'Pending' ? 'rgba(255, 165, 0, 0.1)' : 'rgba(0,0,0,0.3)', borderColor: shiftRequest?.Status === 'Pending' ? 'orange' : '' }}
                        value={member.Shift}
                        onChange={async (e) => {
                           await handleShiftAction(member.UserEmail, 'MANAGER_ASSIGN_SHIFT', { Shift: e.target.value });
                           if (shiftRequest?.Status === 'Pending') await handleShiftAction(member.UserEmail, 'CLEAR_SHIFT_REQUEST');
                        }}
                      >
                         <optgroup label="This Month">
                           <option value="Morning Shift (Current Month)">Morning Shift (Current Month | 05:30 - 13:30)</option>
                           <option value="Afternoon Shift (Current Month)">Afternoon Shift (Current Month | 13:30 - 22:30)</option>
                           <option value="Night Shift (Current Month)">Night Shift (Current Month | 21:30 - 05:30)</option>
                         </optgroup>
                         <optgroup label="Next Month Rotation">
                           <option value="Morning Shift (Next Month)">Morning Shift (Next Month | 05:30 - 13:30)</option>
                           <option value="Afternoon Shift (Next Month)">Afternoon Shift (Next Month | 13:30 - 22:30)</option>
                           <option value="Night Shift (Next Month)">Night Shift (Next Month | 21:30 - 05:30)</option>
                         </optgroup>
                         <optgroup label="Standard Timelines">
                           <option value="Morning Shift">Morning Shift (Static | 05:30 - 13:30)</option>
                           <option value="Afternoon Shift">Afternoon Shift (Static | 13:30 - 22:30)</option>
                           <option value="Night Shift">Night Shift (Static | 21:30 - 05:30)</option>
                           <option value="General Shift">General Shift (Static | 09:00 - 18:00)</option>
                         </optgroup>
                      </select>

                      {shiftRequest && shiftRequest.Status === 'Pending' && (
                         <div style={{ background: 'rgba(0,0,0,0.4)', padding: '0.8rem', borderRadius: '8px', marginTop: '0.5rem' }}>
                             <p style={{ fontSize: '0.8rem', color: 'orange' }}>Wants: <strong>{shiftRequest.RequestedShift}</strong></p>
                             <p style={{ fontSize: '0.8rem', fontStyle: 'italic', margin: '0.5rem 0' }}>"{shiftRequest.Comments}"</p>
                             <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <button onClick={() => handleShiftAction(member.UserEmail, 'APPROVE_SHIFT_CHANGE')} className="glass-btn success" style={{ padding: '0.4rem', fontSize: '0.8rem', flex: 1 }}>Approve</button>
                                <button onClick={() => handleShiftAction(member.UserEmail, 'REJECT_SHIFT_CHANGE')} className="glass-btn danger" style={{ padding: '0.4rem', fontSize: '0.8rem', flex: 1 }}>Reject</button>
                             </div>
                         </div>
                      )}
                    </div>

                    {/* V2 TASK GENERATOR */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                       <span style={{ fontSize: '0.9rem', color: activeTasks.length > 0 ? 'var(--primary-hover)' : 'rgba(255,255,255,0.5)' }}>
                           {activeTasks.length} Active Tasks
                       </span>
                       <button onClick={() => setTaskMenuOpenFor(taskMenuOpenFor === member.UserEmail ? null : member.UserEmail)} className="glass-btn" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
                           + Assign Task
                       </button>
                    </div>

                    {taskMenuOpenFor === member.UserEmail && (
                        <div style={{ marginTop: '1rem', background: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '8px' }}>
                           <input 
                              type="text" 
                              className="glass-input" 
                              style={{ width: '100%', marginBottom: '0.5rem' }} 
                              placeholder="Action item..." 
                              value={newTaskTitle}
                              onChange={(e) => setNewTaskTitle(e.target.value)}
                           />
                           <button onClick={() => handleCreateTask(member.UserEmail, member.ProjectName)} className="glass-btn success" style={{ width: '100%', padding: '0.6rem' }}>
                               Push to Board & Notify
                           </button>
                        </div>
                    )}
                 </div>
              )})}
              {filteredTeam.length === 0 && <p style={{ opacity: 0.6, gridColumn: '1/-1' }}>No engineers attached to this product.</p>}
            </div>
         </div>
      )}

      {/* TAB 3: Q&A FORUM */}
      {activeTab === 'qna' && (
         <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', height: '600px', animation: 'fadeIn 0.3s ease-out' }}>
            <div className="glass-panel" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {qnaThreads.map(msg => {
                   const isMe = msg.SenderEmail === user.Email;
                   return (
                     <div key={msg.id} style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '70%', background: isMe ? 'var(--primary-color)' : 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '16px', borderBottomRightRadius: isMe ? '2px' : '16px', borderBottomLeftRadius: !isMe ? '2px' : '16px' }}>
                         <div style={{ display: 'flex', justifyContent: 'space-between', gap: '2rem', marginBottom: '0.5rem', opacity: 0.8, fontSize: '0.8rem' }}>
                            <span style={{ fontWeight: 600 }}>{msg.SenderName} {isMe ? '(You)' : ''}</span>
                            <span>{new Date(msg.CreatedAt).toLocaleTimeString()}</span>
                         </div>
                         <p style={{ margin: 0, lineHeight: 1.5 }}>{msg.Message}</p>
                     </div>
                   );
                })}
                {qnaThreads.length === 0 && <p style={{ textAlign: 'center', opacity: 0.5, marginTop: '2rem' }}>No discussion started yet. Broadcast a message to your team entirely.</p>}
            </div>
            <div style={{ display: 'flex', gap: '1rem' }}>
               <input 
                  className="glass-input" 
                  style={{ flex: 1, padding: '1rem' }} 
                  placeholder="Ask a question or mandate a wide announcement..." 
                  value={qnaMessage}
                  onChange={(e) => setQnaMessage(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submitQna()}
               />
               <button onClick={submitQna} className="glass-btn success" style={{ padding: '0 2rem' }}>Broadcast</button>
            </div>
         </div>
      )}

      {/* TAB 4: SUPER ADMIN BULK IMPORT SYSTEM */}
      {activeTab === 'admin' && (user?.Email || user?.UserEmail || '')?.toLowerCase().trim() === 'baliji.jeevansaisantosh@movate.com' && (
         <div style={{ animation: 'fadeIn 0.3s ease-out', maxWidth: '1000px', margin: '0 auto', marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            
            {/* COMPONENT: BULK USER PROVISIONING */}
            <div className="glass-panel" style={{ padding: '2rem' }}>
               <h3 style={{ marginBottom: '1rem', color: '#a855f7' }}>A. Employee User Provisioning Module</h3>
               <p style={{ opacity: 0.8, marginBottom: '2rem' }}>Upload an Excel (.xlsx/.xls) file mapping core strings: Name, Email, Project, Manager.</p>
               
               <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  <input 
                    type="file" 
                    accept=".xlsx, .xls"
                    className="glass-input" 
                    onChange={async (e) => {
                       if (!e.target.files || e.target.files.length === 0) return;
                       setUploading(true); setUploadResults(null);
                       const file = e.target.files[0];
                       const reader = new FileReader();

                       reader.onload = async (evt) => {
                           try {
                               const bstr = evt.target?.result;
                               const wb = xlsx.read(bstr, { type: 'binary' });
                               const wsname = wb.SheetNames[0];
                               const ws = wb.Sheets[wsname];
                               const data = xlsx.utils.sheet_to_json(ws);
                               
                               const mappedData = data.map((row: any) => {
                                   const getVal = (possibleKeys: string[]) => {
                                       const key = Object.keys(row).find(k => possibleKeys.some(pK => k.toLowerCase().replace(/\s+/g,'').replace(/\./g,'') === pK.toLowerCase().replace(/\s+/g,'').replace(/\./g,'')));
                                       return key ? row[key] : '';
                                   };
                                   const Title = getVal(['Emp. Name', 'Emp Name', 'Employee Name', 'EmployeeName', 'Name', 'Title']);
                                   const UserEmail = getVal(['User emails', 'user email', 'UserEmail', 'Email']);
                                   const ManagerEmail = getVal(['Manager Email', 'Manger email', 'ManagerEmail', 'Manager']);
                                   const ProjectName = getVal(['Project Name', 'ProjectName', 'Project']);
                                   
                                   const rawShift = getVal(['Shift']);
                                   const Shift = rawShift ? rawShift : undefined;
                                   
                                   // As requested, if the user explicitly provided Manager Name but not email, we can capture it or pass it.
                                   const ManagerName = getVal(['Manager Name', 'ManagerName']);
                                   const FinalManagerEmail = ManagerEmail || ManagerName || '';

                                   return { Title, UserEmail, ManagerEmail: FinalManagerEmail, ProjectName, Shift };
                               }).filter(r => r.UserEmail);

                               if (mappedData.length === 0) {
                                  alert('No valid user columns logic detected in sheet.'); setUploading(false); return;
                               }

                               const res = await fetch('/api/users/bulk', {
                                   method: 'POST',
                                   headers: { 'Content-Type': 'application/json' },
                                   body: JSON.stringify({ email: user.Email, data: mappedData })
                               });
                               
                               const serverData = await res.json();
                               if (serverData.success) {
                                   setUploadResults(serverData.results);
                                   fetchData(user.Email);
                               } else { alert('Failed push: ' + serverData.message); }
                           } catch (err) { alert('Error unmarshaling XLS data.'); } finally { setUploading(false); }
                       };
                       reader.readAsBinaryString(file);
                    }}
                  />
                  {uploading && <span style={{ color: '#3b82f6', fontWeight: 'bold' }}>Executing User Import Sync...</span>}
               </div>

               {uploadResults && (
                  <div style={{ marginTop: '2rem', padding: '1rem', background: 'rgba(0,0,0,0.3)', borderRadius: '8px' }}>
                     <h4 style={{ color: 'var(--success-color)', marginBottom: '0.5rem' }}>Users Registered Successfully!</h4>
                     <p>Created: <strong>{uploadResults.created}</strong> new records.</p>
                     <p>Updated: <strong>{uploadResults.updated}</strong> existing records dynamically.</p>
                  </div>
               )}
            </div>

            {/* COMPONENT: VISUAL ANALYTICS EXCEL PARSER */}
            <div className="glass-panel" style={{ padding: '2rem', border: '1px solid rgba(0, 196, 159, 0.4)' }}>
               <h3 style={{ marginBottom: '1rem', color: '#00C49F' }}>B. Dynamic Project Insights Uploader</h3>
               <p style={{ opacity: 0.8, marginBottom: '2rem' }}>Push project analytics macros. This algorithm automatically groups by Excel Sheet Names (as Project Identifiers), parsing Total Volume, Taxonomy, and Defect charts via row aggregations globally.</p>
               
               <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  <input 
                    type="file" 
                    accept=".xlsx, .xls"
                    className="glass-input" 
                    onChange={async (e) => {
                       if (!e.target.files || e.target.files.length === 0) return;
                       setInsightsUploading(true); setInsightsUploadResults(null);
                       const file = e.target.files[0];
                       const reader = new FileReader();

                       reader.onload = async (evt) => {
                           try {
                               const bstr = evt.target?.result;
                               const wb = xlsx.read(bstr, { type: 'binary' });
                               
                               let totalInsertedCount = 0;
                               
                               // Loop over all sheets universally mapping to UI
                               for (const sheetName of wb.SheetNames) {
                                   const ws = wb.Sheets[sheetName];
                                   const rawRows: any[] = xlsx.utils.sheet_to_json(ws, { header: 1 }) || [];
                                   
                                   // Attempt heuristics to find the 3 core logical blocks
                                   let total_volume: any[] = [];
                                   let taxonomy: any[] = [];
                                   let defects: any[] = [];
                                   
                                   // Very robust heuristic block loop custom-trained for specific Table headers
                                   for (let r=0; r<rawRows.length; r++) {
                                       const rowArr = rawRows[r];
                                       if (!rowArr || rowArr.length === 0) continue;
                                       
                                       const rowStr = rowArr.join(' ').toLowerCase();
                                       
                                       // 1. Total Volume Heuristic (Table 1)
                                       if (rowStr.includes('total no bugs') || rowStr.includes('routed to dev') || rowStr.includes('handled by pc')) {
                                           let checkRow = r+1;
                                           let monthIdx = rowArr.findIndex((c:any) => String(c).toLowerCase().includes('month') || String(c).toLowerCase().includes('date') || String(c).toLowerCase().includes('week'));
                                           if (monthIdx === -1) monthIdx = 0; // Default first col
                                           
                                           while (checkRow < rawRows.length && rawRows[checkRow]) {
                                               const statsRow = rawRows[checkRow];
                                               const monthName = String(statsRow[monthIdx] || '');
                                               if (!monthName || monthName.toLowerCase().includes('grand total') || String(statsRow[monthIdx + 1] || '').toLowerCase().includes('category')) break;
                                               
                                               let statsObj: any = {};
                                               rowArr.forEach((colStr: any, cIdx: number) => {
                                                  const cName = String(colStr || '').trim();
                                                  if (cName && cName.toLowerCase() !== 'month' && cName.toLowerCase() !== 'date') {
                                                      const val = statsRow[cIdx];
                                                      statsObj[cName] = typeof val === 'number' ? val : (parseInt(val) || 0);
                                                  }
                                               });
                                               
                                               total_volume.push({ month: monthName, stats: statsObj });
                                               checkRow++;
                                           }
                                           r = checkRow;
                                           continue;
                                       }
                                       
                                       // 2. Taxonomy Array Heuristic (Table 2)
                                       if (rowStr.includes('issue category') || rowStr.includes('taxonomy')) {
                                           let checkRow = r+1;
                                           let categoryIdx = rowArr.findIndex((c:any) => String(c).toLowerCase().includes('category') || String(c).toLowerCase().includes('taxonomy'));
                                           let countIdx = rowArr.findIndex((c:any) => String(c).toLowerCase().includes('counta') || String(c).toLowerCase().includes('bugid'));
                                           let monthIdx = rowArr.findIndex((c:any) => String(c).toLowerCase().includes('month') || String(c).toLowerCase().includes('date'));
                                           
                                           if (categoryIdx === -1) categoryIdx = 0;
                                           if (countIdx === -1) countIdx = 1;
                                       
                                           while (checkRow < rawRows.length && rawRows[checkRow]) {
                                               const name = String(rawRows[checkRow][categoryIdx] || '');
                                               if (!name || name.toLowerCase().includes('grand total') || name.toLowerCase().includes('count of bug')) break;
                                               
                                               const value = parseInt(rawRows[checkRow][countIdx]) || parseInt(rawRows[checkRow][categoryIdx + 1]) || 0;
                                               const monthString = monthIdx !== -1 ? String(rawRows[checkRow][monthIdx] || '') : 'All';
                                               
                                               if (value > 0) taxonomy.push({ name, value, month: monthString });
                                               checkRow++;
                                           }
                                           r = checkRow;
                                           continue;
                                       }
                                       
                                       // 3. Defect/Performance Array Heuristic (Table 3)
                                       if (rowStr.includes('addressed by') || rowStr.includes('count of bug') || rowStr.includes('date')) {
                                           let checkRow = r+1;
                                           
                                           let dateIdx = rowArr.findIndex((c:any) => String(c).toLowerCase().includes('date'));
                                           let addressedIdx = rowArr.findIndex((c:any) => String(c).toLowerCase().includes('addressed'));
                                           let countIdx = rowArr.findIndex((c:any) => String(c).toLowerCase().includes('count'));
                                           
                                           if (dateIdx === -1) dateIdx = 0;
                                           if (addressedIdx === -1) addressedIdx = 1;
                                           if (countIdx === -1) countIdx = 2;
                                       
                                           while (checkRow < rawRows.length && rawRows[checkRow]) {
                                               let rawDate = rawRows[checkRow][dateIdx];
                                               let addressedName = String(rawRows[checkRow][addressedIdx] || '');
                                               
                                               if (addressedName.toLowerCase().includes('grand total') || String(rawDate).toLowerCase().includes('grand total')) break;
                                               if (!rawDate && !addressedName) { checkRow++; continue; }
                                               
                                               // Excel numeric date normalization!
                                               let jsDate = null;
                                               if (typeof rawDate === 'number' && rawDate > 40000) {
                                                   jsDate = new Date(Math.round((rawDate - 25569) * 86400 * 1000));
                                               } else if (typeof rawDate === 'string' && !isNaN(Date.parse(rawDate))) {
                                                   jsDate = new Date(rawDate);
                                               }
                                               
                                               // We normalize custom months for filtering logic natively
                                               const monthString = jsDate && !isNaN(jsDate.getTime()) ? jsDate.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : 'All';
                                               const cleanDate = jsDate && !isNaN(jsDate.getTime()) ? jsDate.toLocaleDateString('en-GB') : String(rawDate || '');
                                               
                                               const finalName = addressedName ? `${cleanDate ? cleanDate + ' | ' : ''}${addressedName}` : String(cleanDate);
                                               const bugs = parseInt(rawRows[checkRow][countIdx]) || parseInt(rawRows[checkRow][addressedIdx + 1]) || 0;
                                               
                                               if (bugs > 0) {
                                                  defects.push({ name: finalName, date: cleanDate, bugs: bugs, resolutions: bugs, month: monthString, employee: addressedName });
                                               }
                                               checkRow++;
                                           }
                                           r = checkRow;
                                           continue;
                                       }
                                   }

                                   // Payload structure targeting `/api/analytics`
                                   const payload = {
                                       project_name: sheetName,
                                       total_volume,
                                       taxonomy,
                                       defects
                                   };
                                   
                                   // Post natively to analytics API endpoint to route properly to Postgres JSONB natively
                                   await fetch('/api/analytics', {
                                       method: 'POST',
                                       headers: { 'Content-Type': 'application/json' },
                                       body: JSON.stringify({ payload })
                                   });
                                   totalInsertedCount++;
                               }
                               setInsightsUploadResults({ sheetsProcessed: totalInsertedCount });
                               // Refresh active arrays immediately
                               fetchData(user.Email);
                           } catch (err) { alert('Error unmarshaling multi-sheet Analytics XLS logic.'); console.error(err); } finally { setInsightsUploading(false); }
                       };
                       reader.readAsBinaryString(file);
                    }}
                  />
                  {insightsUploading && <span style={{ color: '#00C49F', fontWeight: 'bold' }}>Executing Macro Parsing...</span>}
               </div>

               {insightsUploadResults && (
                  <div style={{ marginTop: '2rem', padding: '1rem', background: 'rgba(0,0,0,0.3)', borderRadius: '8px' }}>
                     <h4 style={{ color: 'var(--success-color)', marginBottom: '0.5rem' }}>Insights Successfully Generated!</h4>
                     <p>Mapped <strong>{insightsUploadResults.sheetsProcessed}</strong> explicit Excel sheets mapped universally to discrete projects into visualizations.</p>
                  </div>
               )}
            </div>
            
         </div>
      )}

      {/* TAB 5: PROJECT ROSTER MATRIX */}
      {activeTab === 'roster' && (
         <div style={{ animation: 'fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1)', display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
            
            {/* Top Interactive Banner */}
            <div style={{ 
               display: 'flex', 
               justifyContent: 'space-between', 
               alignItems: 'center', 
               background: 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.01) 100%)', 
               padding: '2rem', 
               borderRadius: '16px', 
               border: '1px solid rgba(255,255,255,0.08)',
               boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
               flexWrap: 'wrap', 
               gap: '1.5rem' 
            }}>
               <div>
                  <h2 style={{ margin: 0, background: 'linear-gradient(135deg, #a855f7 0%, #3b82f6 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontWeight: 800, fontSize: '1.8rem' }}>📅 Project Roster Matrix</h2>
                  <p style={{ opacity: 0.7, margin: '0.4rem 0 0 0', fontSize: '0.95rem' }}>Comprehensive shift overview grouped by team, project lines, and live counters.</p>
               </div>
               <button 
                 onClick={() => {
                   const sheetData = teamMembers.map(m => ({
                     "Employee Name": m.Title,
                     "Email": m.UserEmail,
                     "Project": m.ProjectName || 'Unassigned',
                     "Assigned Shift": m.Shift || 'General Shift',
                     "Manager": m.ManagerEmail
                   }));
                   const worksheet = xlsx.utils.json_to_sheet(sheetData);
                   const workbook = xlsx.utils.book_new();
                   xlsx.utils.book_append_sheet(workbook, worksheet, "ProjectRoster");
                   xlsx.writeFile(workbook, `Project_Roster_${new Date().toLocaleDateString('en-GB').replace(/\//g,'-')}.xlsx`);
                 }} 
                 className="glass-btn success" 
                 style={{ 
                    padding: '0.8rem 1.8rem', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.6rem',
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    border: '1px solid rgba(16, 185, 129, 0.4)',
                    boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)',
                    borderRadius: '12px',
                    fontWeight: 'bold',
                    transition: 'transform 0.2s ease'
                 }}
                 onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.03)'}
                 onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
               >
                 <span>📥</span> Export Roster Excel
               </button>
            </div>

            {/* Premium Project Selector Pills */}
            <div>
               <label style={{ fontSize: '0.85rem', opacity: 0.6, letterSpacing: '1px', textTransform: 'uppercase', marginBottom: '0.8rem', display: 'block', fontWeight: 'bold' }}>Filter Roster By Project</label>
               <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', paddingBottom: '0.5rem' }}>
                  <button 
                     onClick={() => setRosterProjectFilter('All')} 
                     className="glass-btn"
                     style={{
                       padding: '0.6rem 1.4rem',
                       borderRadius: '30px',
                       fontWeight: 'bold',
                       fontSize: '0.9rem',
                       background: rosterProjectFilter === 'All' ? 'linear-gradient(135deg, #a855f7 0%, #3b82f6 100%)' : 'rgba(255,255,255,0.04)',
                       color: 'white',
                       border: '1px solid rgba(255,255,255,0.1)',
                       boxShadow: rosterProjectFilter === 'All' ? '0 0 20px rgba(59, 130, 246, 0.4)' : 'none',
                       transition: 'all 0.3s ease',
                       transform: rosterProjectFilter === 'All' ? 'scale(1.05)' : 'none'
                     }}
                  >
                     🌐 All Projects
                  </button>
                  {uniqueProducts.map(proj => (
                     <button 
                        key={proj}
                        onClick={() => setRosterProjectFilter(proj)} 
                        className="glass-btn"
                        style={{
                          padding: '0.6rem 1.4rem',
                          borderRadius: '30px',
                          fontWeight: 'bold',
                          fontSize: '0.9rem',
                          background: rosterProjectFilter === proj ? 'linear-gradient(135deg, #10b981 0%, #3b82f6 100%)' : 'rgba(255,255,255,0.04)',
                          color: 'white',
                          border: '1px solid rgba(255,255,255,0.1)',
                          boxShadow: rosterProjectFilter === proj ? '0 0 20px rgba(16, 185, 129, 0.4)' : 'none',
                          transition: 'all 0.3s ease',
                          transform: rosterProjectFilter === proj ? 'scale(1.05)' : 'none'
                        }}
                     >
                        🚀 {proj}
                     </button>
                  ))}
               </div>
            </div>

            {/* Shift Summary KPI Counters */}
            <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.2rem' }}>
               {(() => {
                  const filteredMembers = rosterProjectFilter === 'All' 
                     ? teamMembers 
                     : teamMembers.filter(m => m.ProjectName === rosterProjectFilter);

                  const shiftCounts: any = {};
                  filteredMembers.forEach(m => {
                     const s = m.Shift || 'General Shift';
                     shiftCounts[s] = (shiftCounts[s] || 0) + 1;
                  });

                  const activeShifts = Object.keys(shiftCounts).sort();
                  if (activeShifts.length === 0) return <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem', gridColumn: '1/-1', textAlign: 'center' }}>No shifts recorded for this selection.</div>;

                  return activeShifts.map(shiftName => {
                     let color = '#3b82f6';
                     let grad = 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(59, 130, 246, 0.02) 100%)';
                     if (shiftName.includes('Morning')) {
                        color = '#10b981';
                        grad = 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.02) 100%)';
                     } else if (shiftName.includes('Afternoon')) {
                        color = '#f97316';
                        grad = 'linear-gradient(135deg, rgba(249, 115, 22, 0.1) 0%, rgba(249, 115, 22, 0.02) 100%)';
                     } else if (shiftName.includes('Night')) {
                        color = '#a855f7';
                        grad = 'linear-gradient(135deg, rgba(168, 85, 247, 0.1) 0%, rgba(168, 85, 247, 0.02) 100%)';
                     }
                     
                     return (
                        <div 
                           key={shiftName} 
                           className="glass-panel" 
                           style={{ 
                              padding: '1.5rem', 
                              textAlign: 'center', 
                              borderTop: `4px solid ${color}`,
                              background: grad,
                              borderRadius: '12px',
                              boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                              transition: 'all 0.3s ease'
                           }}
                        >
                           <h4 style={{ opacity: 0.7, fontWeight: 600, fontSize: '0.85rem', letterSpacing: '0.5px', textTransform: 'uppercase', margin: 0 }}>{shiftName}</h4>
                           <h2 style={{ fontSize: '2.5rem', color: color, fontWeight: 800, margin: '0.6rem 0 0 0', textShadow: `0 0 10px ${color}33` }}>
                              {shiftCounts[shiftName]}
                           </h2>
                        </div>
                     );
                  });
               })()}
            </div>

            {/* Premium Team Profile Cards Grid */}
            {(() => {
               const filteredMembers = rosterProjectFilter === 'All' 
                  ? teamMembers 
                  : teamMembers.filter(m => m.ProjectName === rosterProjectFilter);

               if (filteredMembers.length === 0) {
                  return (
                     <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center', borderRadius: '16px' }}>
                        <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>🔍</span>
                        <h4 style={{ opacity: 0.8, margin: 0 }}>No Team Members Found</h4>
                        <p style={{ opacity: 0.5, fontSize: '0.9rem', margin: '0.5rem 0 0 0' }}>There are currently no members mapped to this project selection.</p>
                     </div>
                  );
               }

               return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
                     <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <h3 style={{ margin: 0, fontWeight: 700, fontSize: '1.3rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                           👥 Active Roster Profiles <span style={{ fontSize: '0.85rem', background: 'rgba(255,255,255,0.08)', padding: '0.2rem 0.7rem', borderRadius: '20px', color: 'white', fontWeight: 600 }}>{filteredMembers.length} Members</span>
                        </h3>
                     </div>

                     <div style={{ 
                        display: 'grid', 
                        gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', 
                        gap: '1.5rem', 
                        animation: 'fadeIn 0.5s ease-out' 
                     }}>
                        {filteredMembers.map((m, mIdx) => {
                           const s = m.Shift || 'General Shift';
                           let badgeBg = 'rgba(59, 130, 246, 0.15)';
                           let badgeColor = '#3b82f6';
                           let badgeBorder = 'rgba(59, 130, 246, 0.4)';
                           let glowColor = 'rgba(59, 130, 246, 0.2)';
                           let icon = '📅';
                           let avatarGrad = 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)';
                           
                           if (s.includes('Morning')) {
                              badgeBg = 'rgba(16, 185, 129, 0.15)';
                              badgeColor = '#10b981';
                              badgeBorder = 'rgba(16, 185, 129, 0.4)';
                              glowColor = 'rgba(16, 185, 129, 0.2)';
                              icon = '☀️';
                              avatarGrad = 'linear-gradient(135deg, #10b981 0%, #047857 100%)';
                           } else if (s.includes('Afternoon')) {
                              badgeBg = 'rgba(249, 115, 22, 0.15)';
                              badgeColor = '#f97316';
                              badgeBorder = 'rgba(249, 115, 22, 0.4)';
                              glowColor = 'rgba(249, 115, 22, 0.2)';
                              icon = '🌇';
                              avatarGrad = 'linear-gradient(135deg, #f97316 0%, #c2410c 100%)';
                           } else if (s.includes('Night')) {
                              badgeBg = 'rgba(168, 85, 247, 0.15)';
                              badgeColor = '#a855f7';
                              badgeBorder = 'rgba(168, 85, 247, 0.4)';
                              glowColor = 'rgba(168, 85, 247, 0.2)';
                              icon = '🌙';
                              avatarGrad = 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)';
                           }

                           const initials = m.Title 
                              ? m.Title.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase() 
                              : 'EE';

                           return (
                              <div 
                                 key={mIdx} 
                                 className="glass-panel" 
                                 style={{ 
                                    padding: '1.5rem', 
                                    borderRadius: '16px', 
                                    boxShadow: `0 8px 32px 0 rgba(0,0,0,0.37), 0 0 10px ${glowColor}`, 
                                    border: `1px solid rgba(255,255,255,0.06)`, 
                                    display: 'flex', 
                                    flexDirection: 'column', 
                                    gap: '1.2rem',
                                    position: 'relative',
                                    overflow: 'hidden',
                                    transition: 'transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1), box-shadow 0.3s ease, border-color 0.3s ease'
                                 }}
                                 onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = 'translateY(-6px)';
                                    e.currentTarget.style.boxShadow = `0 15px 45px 0 rgba(0,0,0,0.5), 0 0 25px ${glowColor}`;
                                    e.currentTarget.style.borderColor = badgeColor;
                                 }}
                                 onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = 'translateY(0)';
                                    e.currentTarget.style.boxShadow = `0 8px 32px 0 rgba(0,0,0,0.37), 0 0 10px ${glowColor}`;
                                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)';
                                 }}
                              >
                                 {/* Glowing subtle background glow pattern */}
                                 <div style={{ 
                                    position: 'absolute', 
                                    top: '-20%', 
                                    right: '-20%', 
                                    width: '100px', 
                                    height: '100px', 
                                    background: badgeColor, 
                                    filter: 'blur(45px)', 
                                    opacity: 0.1, 
                                    borderRadius: '50%',
                                    pointerEvents: 'none'
                                 }} />

                                 {/* Profile Row */}
                                 <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem' }}>
                                    <div style={{ 
                                       width: '52px', 
                                       height: '52px', 
                                       borderRadius: '50%', 
                                       background: avatarGrad, 
                                       display: 'flex', 
                                       alignItems: 'center', 
                                       justifyContent: 'center', 
                                       color: 'white', 
                                       fontWeight: 800, 
                                       fontSize: '1.1rem',
                                       boxShadow: '0 4px 15px rgba(0,0,0,0.4)',
                                       border: '1px solid rgba(255,255,255,0.1)'
                                    }}>
                                       {initials}
                                    </div>
                                    <div style={{ flex: 1, overflow: 'hidden' }}>
                                       <h4 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'white', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                                          {m.Title}
                                       </h4>
                                       <span style={{ 
                                          display: 'inline-flex', 
                                          alignItems: 'center', 
                                          gap: '0.35rem', 
                                          padding: '0.25rem 0.7rem', 
                                          borderRadius: '30px', 
                                          fontSize: '0.75rem', 
                                          fontWeight: 800, 
                                          background: badgeBg, 
                                          color: badgeColor, 
                                          border: `1px solid ${badgeBorder}`,
                                          marginTop: '0.4rem',
                                          textTransform: 'uppercase',
                                          letterSpacing: '0.3px'
                                       }}>
                                          {icon} {s}
                                       </span>
                                    </div>
                                 </div>

                                 {/* Sleek Stats divider */}
                                 <div style={{ height: '1px', background: 'linear-gradient(90deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 100%)' }} />

                                 {/* Detailed Metadata fields */}
                                 <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', fontSize: '0.85rem', opacity: 0.9 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                       <span style={{ fontSize: '1rem' }}>📧</span>
                                       <span style={{ color: 'rgba(255,255,255,0.8)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={m.UserEmail}>{m.UserEmail}</span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                       <span style={{ fontSize: '1rem' }}>🚀</span>
                                       <span style={{ color: 'rgba(255,255,255,0.8)' }}>Project: <strong style={{ color: 'var(--primary-hover)' }}>{m.ProjectName || 'Unassigned'}</strong></span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                       <span style={{ fontSize: '1rem' }}>👤</span>
                                       <span style={{ color: 'rgba(255,255,255,0.7)' }}>Reporting Manager: <strong style={{ fontSize: '0.8rem', opacity: 0.9 }}>{m.ManagerEmail || 'N/A'}</strong></span>
                                    </div>
                                 </div>
                              </div>
                           );
                        })}
                     </div>
                  </div>
               );
            })()}
         </div>
      )}

      {/* TAB 6: SHIFT AUDIT & TRACKING DASHBOARD */}
      {activeTab === 'audit' && (
         <div style={{ animation: 'fadeIn 0.3s ease-out', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.01) 100%)', padding: '2rem', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 20px 40px rgba(0,0,0,0.3)', flexWrap: 'wrap', gap: '1.5rem' }}>
               <div>
                  <h2 style={{ margin: 0, background: 'linear-gradient(135deg, #a855f7 0%, #3b82f6 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontWeight: 800, fontSize: '1.8rem' }}>🔍 Shift Audit & Tracking Dashboard</h2>
                  <p style={{ opacity: 0.7, margin: '0.4rem 0 0 0', fontSize: '0.95rem' }}>Secure Managing Director console to audit shift compliance, auto-checkout telemetry, and duration math.</p>
               </div>
               <button 
                  onClick={exportAuditExcel}
                  className="glass-btn success"
                  style={{
                     padding: '0.8rem 1.8rem',
                     display: 'flex',
                     alignItems: 'center',
                     gap: '0.6rem',
                     background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                     border: '1px solid rgba(16, 185, 129, 0.4)',
                     boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)',
                     borderRadius: '12px',
                     fontWeight: 'bold',
                     transition: 'transform 0.2s ease'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.03)'}
                  onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
               >
                  <span>📥</span> Export Audit Excel
               </button>
            </div>

            {/* Filter Panel */}
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', background: 'rgba(0,0,0,0.2)', padding: '1.5rem', borderRadius: '12px' }}>
               <div style={{ flex: 1, minWidth: '200px' }}>
                  <label style={{ fontSize: '0.8rem', opacity: 0.6, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '0.4rem', display: 'block', fontWeight: 'bold' }}>Search Employee</label>
                  <input 
                     type="text"
                     className="glass-input"
                     style={{ width: '100%', padding: '0.8rem' }}
                     placeholder="Search by name..."
                     value={auditSearch}
                     onChange={e => setAuditSearch(e.target.value)}
                  />
               </div>
               <div style={{ flex: 1, minWidth: '200px' }}>
                  <label style={{ fontSize: '0.8rem', opacity: 0.6, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '0.4rem', display: 'block', fontWeight: 'bold' }}>Project Filter</label>
                  <select 
                     className="glass-input" 
                     style={{ width: '100%', padding: '0.8rem' }} 
                     value={auditProjectFilter} 
                     onChange={e => setAuditProjectFilter(e.target.value)}
                  >
                     <option value="All">All Projects</option>
                     {Array.from(new Set(auditRecords.map(rec => rec.project_name).filter(Boolean))).map(proj => (
                        <option key={proj} value={proj}>{proj}</option>
                     ))}
                  </select>
               </div>
               <div style={{ flex: 1, minWidth: '150px' }}>
                  <label style={{ fontSize: '0.8rem', opacity: 0.6, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '0.4rem', display: 'block', fontWeight: 'bold' }}>Start Date</label>
                  <input 
                     type="date"
                     className="glass-input"
                     style={{ width: '100%', padding: '0.8rem' }}
                     value={auditStartDateFilter}
                     onChange={e => setAuditStartDateFilter(e.target.value)}
                  />
               </div>
               <div style={{ flex: 1, minWidth: '150px' }}>
                  <label style={{ fontSize: '0.8rem', opacity: 0.6, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '0.4rem', display: 'block', fontWeight: 'bold' }}>End Date</label>
                  <input 
                     type="date"
                     className="glass-input"
                     style={{ width: '100%', padding: '0.8rem' }}
                     value={auditEndDateFilter}
                     onChange={e => setAuditEndDateFilter(e.target.value)}
                  />
               </div>
               <div style={{ flex: 1, minWidth: '180px' }}>
                  <label style={{ fontSize: '0.8rem', opacity: 0.6, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '0.4rem', display: 'block', fontWeight: 'bold' }}>Auto-Checkout Status</label>
                  <select 
                     className="glass-input" 
                     style={{ width: '100%', padding: '0.8rem' }} 
                     value={auditAutoFilter} 
                     onChange={e => setAuditAutoFilter(e.target.value as any)}
                  >
                     <option value="All">All Shifts</option>
                     <option value="Yes">🟢 Yes (System-Forced)</option>
                     <option value="No">🔴 No (Organic)</option>
                  </select>
               </div>
            </div>

            {/* Table Container */}
            <div className="glass-panel" style={{ padding: '1.5rem', overflowX: 'auto', borderRadius: '16px', boxShadow: '0 8px 32px 0 rgba(0,0,0,0.37)' }}>
               {auditLoading ? (
                  <div style={{ padding: '3rem', textAlign: 'center', opacity: 0.7, fontWeight: 'bold', color: 'var(--primary-hover)' }}>Loading audit streams...</div>
               ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                     <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', opacity: 0.8 }}>
                           <th style={{ padding: '1.2rem 1rem' }}>Employee Name</th>
                           <th style={{ padding: '1.2rem 1rem' }}>Project</th>
                           <th style={{ padding: '1.2rem 1rem' }}>Shift Assigned</th>
                           <th style={{ padding: '1.2rem 1rem' }}>Actual Check-In</th>
                           <th style={{ padding: '1.2rem 1rem' }}>Actual Check-Out</th>
                           <th style={{ padding: '1.2rem 1rem' }}>Auto-Out?</th>
                           <th style={{ padding: '1.2rem 1rem' }}>Network Status</th>
                           <th style={{ padding: '1.2rem 1rem' }}>Actual Time Spent</th>
                        </tr>
                     </thead>
                     <tbody>
                        {(() => {
                           const filtered = auditRecords.filter(rec => {
                              const matchSearch = rec.employee_name.toLowerCase().includes(auditSearch.toLowerCase());
                              const matchProject = auditProjectFilter === 'All' || rec.project_name === auditProjectFilter;
                              
                              const recordDate = new Date(rec.date);
                              let matchDate = true;
                              if (auditStartDateFilter) {
                                 const start = new Date(auditStartDateFilter);
                                 matchDate = matchDate && recordDate >= start;
                              }
                              if (auditEndDateFilter) {
                                 const end = new Date(auditEndDateFilter);
                                 end.setHours(23, 59, 59);
                                 matchDate = matchDate && recordDate <= end;
                              }

                              const matchAuto = auditAutoFilter === 'All' || 
                                 (auditAutoFilter === 'Yes' && rec.is_auto_checked_out) ||
                                 (auditAutoFilter === 'No' && !rec.is_auto_checked_out);

                              return matchSearch && matchProject && matchDate && matchAuto;
                           });

                           if (filtered.length === 0) {
                              return (
                                 <tr>
                                    <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', opacity: 0.5 }}>
                                       No audit logs found matching the selected filters.
                                    </td>
                                 </tr>
                              );
                           }

                           return filtered.map(rec => {
                              const checkInTime = rec.actual_check_in ? new Date(rec.actual_check_in).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'N/A';
                              let checkOutTimeStr = 'N/A';
                              
                              if (rec.actual_check_out) {
                                 const timeStr = new Date(rec.actual_check_out).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                                 checkOutTimeStr = rec.is_auto_checked_out ? `${timeStr} (Forced)` : timeStr;
                              } else {
                                 checkOutTimeStr = 'Active';
                              }

                              return (
                                 <tr key={rec.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', transition: 'background 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                    <td style={{ padding: '1.2rem 1rem', fontWeight: 700, color: 'white' }}>{rec.employee_name}</td>
                                    <td style={{ padding: '1.2rem 1rem', fontWeight: '600', color: 'var(--primary-hover)' }}>{rec.project_name || 'Unassigned'}</td>
                                    <td style={{ padding: '1.2rem 1rem', opacity: 0.9 }}>
                                       {rec.scheduled_shift ? `${rec.scheduled_shift.start} - ${rec.scheduled_shift.end}` : 'N/A'}
                                    </td>
                                    <td style={{ padding: '1.2rem 1rem' }}>{checkInTime}</td>
                                    <td style={{ padding: '1.2rem 1rem' }}>{checkOutTimeStr}</td>
                                    <td style={{ padding: '1.2rem 1rem' }}>
                                       {rec.is_auto_checked_out ? (
                                          <span style={{ color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800 }}>
                                             🟢 Yes
                                          </span>
                                       ) : (
                                          <span style={{ color: '#ef4444', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800 }}>
                                             🔴 No
                                          </span>
                                       )}
                                    </td>
                                    <td style={{ padding: '1.2rem 1rem' }}>
                                       <span style={{ fontSize: '0.8rem', background: rec.location_status === 'Corporate Network' ? 'rgba(168,85,247,0.3)' : 'rgba(59,130,246,0.3)', border: `1px solid ${rec.location_status === 'Corporate Network' ? '#a855f7' : '#3b82f6'}`, padding: '0.3rem 0.6rem', borderRadius: '12px', whiteSpace: 'nowrap' }}>
                                          {rec.location_status === 'Corporate Network' ? '🏢 Corporate' : '🏠 External'}
                                       </span>
                                    </td>
                                    <td style={{ padding: '1.2rem 1rem', fontWeight: 800, color: rec.is_auto_checked_out ? '#f97316' : '#3b82f6' }}>
                                       {rec.duration}
                                    </td>
                                 </tr>
                              );
                           });
                        })()}
                     </tbody>
                  </table>
               )}
            </div>
         </div>
      )}

      <div style={{ position: 'fixed', top: '50%', right: '-10%', width: '500px', height: '500px', background: '#3b82f6', filter: 'blur(200px)', opacity: 0.15, zIndex: -1, borderRadius: '50%' }}></div>
    </div>
  );
}
