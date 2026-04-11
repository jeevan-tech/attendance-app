"use client";
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import * as xlsx from 'xlsx';

export default function ManagerDashboard() {
  const [user, setUser] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  
  // V2 Specific State Architectures
  const [tasks, setTasks] = useState<any[]>([]);
  const [qnaThreads, setQnaThreads] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'analytics' | 'projects' | 'qna' | 'admin'>('analytics');
  const [uploadResults, setUploadResults] = useState<any>(null);
  const [uploading, setUploading] = useState(false);
  
  // V2 Filters
  const [productFilter, setProductFilter] = useState('All');
  
  // V2 Forms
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
      // Parallelize extreme network load natively querying 4 PostgreSQL tables simultaneously
      const [resLogs, resUsers, resTasks, resQna] = await Promise.all([
         fetch(`/api/logs?managerEmail=${encodeURIComponent(managerEmail)}`),
         fetch(`/api/users?managerEmail=${encodeURIComponent(managerEmail)}`),
         fetch(`/api/tasks?email=${encodeURIComponent(managerEmail)}&isManager=true`),
         fetch(`/api/qna`)
      ]);

      const dataLogs = await resLogs.json();
      const dataUsers = await resUsers.json();
      const dataTasks = await resTasks.json();
      const dataQna = await resQna.json();

      if (dataLogs.success) setLogs(dataLogs.logs);
      if (dataUsers.success) setTeamMembers(dataUsers.users);
      if (dataTasks.success) setTasks(dataTasks.tasks);
      if (dataQna.success) setQnaThreads(dataQna.messages);
      
    } finally {
      setLoading(false);
    }
  };

  // --- ANALYTICS MODULE ---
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

  const chartData = (() => {
    let officeCount = 0;
    let homeCount = 0;
    currentLogs.forEach(log => {
      if (log.LocationStatus === 'Corporate Network') officeCount++;
      else homeCount++;
    });
    return [
      { name: 'Corporate Network', value: officeCount },
      { name: 'External Network', value: homeCount }
    ];
  })();

  const COLORS = ['#a855f7', '#3b82f6'];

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

  // V2 Product Filtering Logic dynamically culling arrays
  const uniqueProducts = Array.from(new Set(teamMembers.map(m => m.ProjectName).filter(Boolean)));
  const filteredTeam = productFilter === 'All' ? teamMembers : teamMembers.filter(m => m.ProjectName === productFilter);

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
      <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1rem', marginBottom: '2rem' }}>
         <button className={`glass-btn ${activeTab === 'analytics' ? 'success' : ''}`} onClick={() => setActiveTab('analytics')}>
             📊 Attendance Analytics
         </button>
         <button className={`glass-btn ${activeTab === 'projects' ? 'success' : ''}`} onClick={() => setActiveTab('projects')}>
             🚀 Project & Team Board
         </button>
         <button className={`glass-btn ${activeTab === 'qna' ? 'success' : ''}`} onClick={() => setActiveTab('qna')}>
             💬 Q&A Forum
         </button>
         {(user?.Email || user?.UserEmail || '')?.toLowerCase().trim() === 'baliji.jeevansaisantosh@movate.com' && (
           <button className={`glass-btn ${activeTab === 'admin' ? 'success' : ''}`} onClick={() => setActiveTab('admin')}>
               ⚙️ System Admin
           </button>
         )}
      </div>

      {/* TAB 1: LEGACY ANALYTICS & LOGVIEWER */}
      {activeTab === 'analytics' && (
         <>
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
                    <select className="glass-input" style={{ width: 'auto', padding: '0.5rem' }} value={timeframe} onChange={(e) => setTimeframe(e.target.value)}>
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
                      {chartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />))}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'rgba(0,0,0,0.8)', border: 'none', borderRadius: '8px' }} />
                    <Legend verticalAlign="bottom" height={36}/>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <button onClick={exportExcel} className="glass-btn success" style={{ marginTop: 'auto' }}>📥 Download Excel Report</button>
            </div>

            <div className="glass-panel" style={{ overflowY: 'auto', maxHeight: '500px' }}>
              <h3 style={{ marginBottom: '1rem' }}>Team Activity ({currentLogs.length})</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {currentLogs.map(log => (
                  <div key={log.id} style={{ background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '12px', borderLeft: log.ValidShift ? '4px solid var(--success-color)' : '4px solid orange' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <div>
                          <p style={{ fontWeight: 600, color: 'white' }}>{log.EmployeeName}</p>
                          <p style={{ fontSize: '0.8rem', opacity: 0.8, marginTop: '0.2rem' }}>
                            {teamMembers.find(m => m.UserEmail === log.UserEmail)?.ProjectName || ''}
                          </p>
                        </div>
                        <span style={{ fontSize: '0.8rem', background: 'rgba(0,0,0,0.3)', padding: '0.2rem 0.6rem', borderRadius: '12px', height: 'fit-content' }}>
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
              </div>
            </div>
          </div>
         </>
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
                 // Identify if this user has requested a shift change actively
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
                           // If allocating a new shift mathematically wipe their requests.
                           await handleShiftAction(member.UserEmail, 'MANAGER_ASSIGN_SHIFT', { Shift: e.target.value });
                           if (shiftRequest?.Status === 'Pending') await handleShiftAction(member.UserEmail, 'CLEAR_SHIFT_REQUEST');
                        }}
                      >
                         <optgroup label="This Month">
                           <option value="Morning Shift (Current Month)">Morning Shift (Current Month)</option>
                           <option value="Afternoon Shift (Current Month)">Afternoon Shift (Current Month)</option>
                           <option value="Night Shift (Current Month)">Night Shift (Current Month)</option>
                         </optgroup>
                         <optgroup label="Next Month Rotation">
                           <option value="Morning Shift (Next Month)">Morning Shift (Next Month)</option>
                           <option value="Afternoon Shift (Next Month)">Afternoon Shift (Next Month)</option>
                           <option value="Night Shift (Next Month)">Night Shift (Next Month)</option>
                         </optgroup>
                         <optgroup label="Standard Timelines">
                           <option value="Morning Shift">Morning Shift (Static)</option>
                           <option value="Afternoon Shift">Afternoon Shift (Static)</option>
                           <option value="Night Shift">Night Shift (Static)</option>
                           <option value="General Shift">General Shift (Static)</option>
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

      {/* TAB 4: SUPER ADMIN BULK IMPORT */}
      {activeTab === 'admin' && (user?.Email || user?.UserEmail || '')?.toLowerCase().trim() === 'baliji.jeevansaisantosh@movate.com' && (
         <div style={{ animation: 'fadeIn 0.3s ease-out', maxWidth: '800px', margin: '0 auto', marginBottom: '2rem' }}>
            <div className="glass-panel" style={{ padding: '2rem' }}>
               <h3 style={{ marginBottom: '1rem', color: '#a855f7' }}>Employee Bulk Provisioning System</h3>
               <p style={{ opacity: 0.8, marginBottom: '2rem' }}>Upload an Excel (.xlsx or .xls) file to instantly assign new engineers and shift parameters. Ensure standard columns loosely match Name, Email, Manager Email, Project, and Shift.</p>
               
               <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  <input 
                    type="file" 
                    accept=".xlsx, .xls"
                    className="glass-input" 
                    onChange={async (e) => {
                       if (!e.target.files || e.target.files.length === 0) return;
                       
                       setUploading(true);
                       setUploadResults(null);
                       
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
                                  // Normalize casing to confidently capture keys like "Manger Name" or "Employee  Name"
                                  const getVal = (possibleKeys: string[]) => {
                                      const key = Object.keys(row).find(k => possibleKeys.some(pK => k.toLowerCase().replace(/\s+/g,'') === pK.toLowerCase().replace(/\s+/g,'')));
                                      return key ? row[key] : '';
                                  };

                                  const Title = getVal(['Employee Name', 'EmployeeName', 'Name', 'Title']);
                                  const UserEmail = getVal(['user email', 'UserEmail', 'Email']);
                                  const ManagerEmail = getVal(['Manger email', 'Manager Email', 'ManagerEmail', 'Manager']);
                                  const ProjectName = getVal(['Project Name', 'ProjectName', 'Project']);
                                  const Shift = getVal(['Shift']) || 'General Shift';

                                  return { Title, UserEmail, ManagerEmail, ProjectName, Shift };
                               }).filter(r => r.UserEmail);

                               if (mappedData.length === 0) {
                                  alert('No valid rows with emails found.');
                                  setUploading(false);
                                  return;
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
                               } else {
                                   alert('Failed to process bulk upload: ' + serverData.message);
                               }
                           } catch (err) {
                               alert('Error parsing or pushing sheet data.');
                           } finally {
                               setUploading(false);
                           }
                       };
                       reader.readAsBinaryString(file);
                    }}
                  />
                  {uploading && <span style={{ color: '#3b82f6', fontWeight: 'bold' }}>Processing Database Push...</span>}
               </div>

               {uploadResults && (
                  <div style={{ marginTop: '2rem', padding: '1rem', background: 'rgba(0,0,0,0.3)', borderRadius: '8px' }}>
                     <h4 style={{ color: 'var(--success-color)', marginBottom: '0.5rem' }}>Network Sync Successful!</h4>
                     <p>Created: <strong>{uploadResults.created}</strong> new records (Default initialized with 'Movate@123')</p>
                     <p>Updated: <strong>{uploadResults.updated}</strong> existing records safely.</p>
                     {uploadResults.failed > 0 && <p style={{ color: 'orange' }}>Failed/Skipped: {uploadResults.failed}</p>}
                  </div>
               )}
            </div>
         </div>
      )}

      <div style={{ position: 'fixed', top: '50%', right: '-10%', width: '500px', height: '500px', background: '#3b82f6', filter: 'blur(200px)', opacity: 0.15, zIndex: -1, borderRadius: '50%' }}></div>
    </div>
  );
}
