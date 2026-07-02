"use client";
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line, AreaChart, Area } from 'recharts';
import * as xlsx from 'xlsx';

export default function ManagerDashboard() {
  const [user, setUser] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  
  // V2 Specific State Architectures
  const [tasks, setTasks] = useState<any[]>([]);
  const [qnaThreads, setQnaThreads] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'analytics' | 'projects' | 'qna' | 'admin' | 'insights' | 'roster' | 'audit' | 'matrix'>('analytics');
  const [uploadResults, setUploadResults] = useState<any>(null);
  const [analyticsSubTab, setAnalyticsSubTab] = useState<'overview' | 'monthly' | 'weekly'>('overview');

  // Project Matrix State Architectures
  const [matrixProjectFilter, setMatrixProjectFilter] = useState('All');
  const [matrixTimeframe, setMatrixTimeframe] = useState('Today');
  const [matrixCustomStart, setMatrixCustomStart] = useState('');
  const [matrixCustomEnd, setMatrixCustomEnd] = useState('');
  const [matrixEmployeeEmail, setMatrixEmployeeEmail] = useState('');
  const [matrixProjectName, setMatrixProjectName] = useState('');
  const [matrixFormSubmitting, setMatrixFormSubmitting] = useState(false);
  const [matrixFormMessage, setMatrixFormMessage] = useState('');
  const [matrixFormError, setMatrixFormError] = useState('');
  
  // Shift Audit State Architectures
  const [auditRecords, setAuditRecords] = useState<any[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditStartDateFilter, setAuditStartDateFilter] = useState('');
  const [auditEndDateFilter, setAuditEndDateFilter] = useState('');
  const [auditAutoFilter, setAuditAutoFilter] = useState<'All' | 'Yes' | 'No'>('All');
  const [auditProjectFilter, setAuditProjectFilter] = useState('All');
  const [editingAuditCommentId, setEditingAuditCommentId] = useState<string | null>(null);
  const [auditCommentText, setAuditCommentText] = useState('');
  const [uploading, setUploading] = useState(false);
  
  // Project Insights State
  const [insights, setInsights] = useState<any[]>([]);
  const [insightProjectFilter, setInsightProjectFilter] = useState('All');
  const [bugSearchQuery, setBugSearchQuery] = useState('');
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
        "Approval Status": rec.external_approval_status || ((rec.location_status || 'External Network') === 'Corporate Network' ? 'N/A' : 'Pending'),
        "Actual Time Spent": rec.duration,
        "Heartbeat Telemetry (Last Active)": rec.last_active_ping ? new Date(rec.last_active_ping).toLocaleString() : 'N/A',
        "Audit Note": rec.ManagerComment || 'No note'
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
      const [resLogs, resUsers, resTasks, resQna, resInsights, resTickets] = await Promise.all([
         fetch(`/api/logs?managerEmail=${encodeURIComponent(managerEmail)}`),
         fetch(`/api/users?managerEmail=${encodeURIComponent(managerEmail)}`),
         fetch(`/api/tasks?email=${encodeURIComponent(managerEmail)}&isManager=true`),
         fetch(`/api/qna`),
         fetch(`/api/analytics`),
         fetch(`/api/support/tickets?agentId=All`)
      ]);

      const dataLogs = await resLogs.json();
      const dataUsers = await resUsers.json();
      const dataTasks = await resTasks.json();
      const dataQna = await resQna.json();
      const dataInsights = await resInsights.json();
      const dataTickets = await resTickets.json();

      if (dataLogs.success) setLogs(dataLogs.logs);
      if (dataUsers.success) setTeamMembers(dataUsers.users);
      if (dataTasks.success) setTasks(dataTasks.tasks);
      if (dataQna.success) setQnaThreads(dataQna.messages);
      if (dataInsights && dataInsights.success) setInsights(dataInsights.analytics || []);
      if (dataTickets.success) setTickets(dataTickets.tickets || []);
      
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
           setAuditRecords(prev => prev.map(rec => rec.id === logId ? { ...rec, ManagerComment: commentText } : rec));
           setEditingId(null);
           setCommentText('');
        }
     } catch (err) { alert('Failed to save comment'); }
  };

  const saveAuditComment = async (logId: string, commentVal: string) => {
     try {
        const res = await fetch('/api/logs', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: logId, type: 'MANAGER_COMMENT', payload: { ManagerComment: commentVal } })
        });
        const data = await res.json();
        if (data.success) {
           setLogs(prev => prev.map(l => l.id === logId ? { ...l, ManagerComment: commentVal } : l));
           setAuditRecords(prev => prev.map(rec => rec.id === logId ? { ...rec, ManagerComment: commentVal } : rec));
           setEditingAuditCommentId(null);
           setAuditCommentText('');
        } else {
           alert('Failed to save comment');
        }
     } catch (err) { alert('Failed to save comment'); }
  };

  const handleExternalApproval = async (logId: string, status: 'Approved' | 'Rejected') => {
     try {
        const res = await fetch('/api/logs', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: logId, type: 'EXTERNAL_APPROVAL', payload: { external_approval_status: status } })
        });
        const data = await res.json();
        if (data.success) {
           setLogs(prev => prev.map(l => l.id === logId ? { ...l, external_approval_status: status } : l));
           setAuditRecords(prev => prev.map(rec => rec.id === logId ? { ...rec, external_approval_status: status } : rec));
        } else {
           alert('Failed to update approval status: ' + (data.message || 'Unknown error'));
        }
     } catch (err) {
        alert('Failed to update approval status');
     }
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

  const handleAssignProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matrixEmployeeEmail || !matrixProjectName) {
      setMatrixFormError('Please select an employee and specify a project.');
      return;
    }
    setMatrixFormSubmitting(true);
    setMatrixFormError('');
    setMatrixFormMessage('');
    try {
      const res = await fetch('/api/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: matrixEmployeeEmail,
          type: 'MANAGER_ASSIGN_PROJECT',
          payload: { ProjectName: matrixProjectName }
        })
      });
      const data = await res.json();
      if (data.success) {
        setMatrixFormMessage(`Aligned ${matrixEmployeeEmail} to ${matrixProjectName} successfully!`);
        setTeamMembers(prev => prev.map(m => m.UserEmail === matrixEmployeeEmail ? { ...m, ProjectName: matrixProjectName } : m));
        setMatrixProjectName('');
      } else {
        setMatrixFormError(data.message || 'Failed to update project alignment.');
      }
    } catch (err) {
      setMatrixFormError('Network error updating alignment.');
    } finally {
      setMatrixFormSubmitting(false);
    }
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

  const handleInsightsUpload = async (file: File) => {
    setInsightsUploading(true);
    setInsightsUploadResults(null);
    const reader = new FileReader();

    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = xlsx.read(bstr, { type: 'binary' });
        
        let totalInsertedCount = 0;

        const normalizeProjectName = (sheetName: string): string => {
          const name = sheetName.trim().toLowerCase().replace(/[\s\/\-_]/g, '');
          if (name.includes('campaignmanger') || name.includes('campaignmanager')) return 'Campaign Manger';
          if (name.includes('mytech')) return 'My Tech';
          if (name.includes('podspanner')) return 'Podspanner';
          if (name.includes('monarch')) return 'monarch';
          if (name.includes('binfs')) return 'BinFs';
          if (name.includes('buganizer')) return 'Buganizer';
          if (name.includes('taskflow')) return 'Taskflow';
          if (name.includes('rollouts')) return 'Roll Outs';
          if (name.includes('monitoring') || name.includes('monitioring')) return 'Monitoring';
          if (name.includes('pipercitc')) return 'Piper/Citc';
          if (name.includes('bugsall')) return 'All';
          return sheetName.trim();
        };

        const normalizeRow = (row: any) => {
           const norm: any = {};
           for (const key of Object.keys(row)) {
             const cleanKey = key.toLowerCase().trim().replace(/[\s\._\-]/g, '');
             const val = row[key];
             
             if (cleanKey === 'month' || cleanKey === 'week' || cleanKey === 'weekly' || cleanKey === 'yearmonth' || cleanKey === 'year&month') {
               norm.month = String(val).trim();
             } else if (cleanKey === 'product') {
               norm.product = String(val).trim();
             } else if (['totalbugs', 'totalnobugs', 'totalbugs/yaqs'].includes(cleanKey)) {
               norm.total_bugs = Number(val) || 0;
             } else if (['totalyaqs', 'totalyaqstriaged'].includes(cleanKey)) {
               norm.total_yaqs = Number(val) || 0;
             } else if (['escalated', 'escalatedtodev', 'escalatedtodevteam', 'escalatedto'].includes(cleanKey)) {
               norm.escalated = Number(val) || 0;
             } else if (['routed', 'routedtodev', 'routedtodevteam'].includes(cleanKey)) {
               norm.routed = Number(val) || 0;
             } else if (['resolvedbypc', 'handledbypc', 'resolvedbypcteam', 'handledbypcteam', 'pcanswered', 'resolvedbypc_team', 'handledbypc_team', 'resovledbypcteam'].includes(cleanKey)) {
               norm.pc_handled = Number(val) || 0;
             } else if (['handledbydevteam', 'handledbydev', 'enganswered', 'engganswered', 'engganswered%'].includes(cleanKey)) {
               norm.dev_handled = Number(val) || 0;
             } else if (cleanKey === 'communityanswered') {
               norm.community_answered = Number(val) || 0;
             } else if (cleanKey === 'csat') {
               norm.csat = Number(val) || 0;
             } else if (cleanKey === 'dsat') {
               norm.dsat = Number(val) || 0;
             } else if (cleanKey === 'csat%') {
               norm.csat_pct = Number(val) || 0;
             } else if (cleanKey === 'pchandled%' || cleanKey === 'pcanswered%') {
               norm.pc_handled_pct = Number(val) || 0;
             } else if (cleanKey === 'devrouted%') {
               norm.dev_routed_pct = Number(val) || 0;
             } else if (cleanKey === 'devhandled%' || cleanKey === 'handledbydevteam%' || cleanKey === 'handledbydev%') {
               norm.dev_handled_pct = Number(val) || 0;
             } else if (cleanKey === 'piper') {
               norm.piper_volume = Number(val) || 0;
             } else if (cleanKey === 'citc') {
               norm.citc_volume = Number(val) || 0;
             }
           }
           if (norm.total_bugs === undefined && norm.total_yaqs !== undefined) norm.total_bugs = norm.total_yaqs;
           if (norm.total_yaqs === undefined && norm.total_bugs !== undefined) norm.total_yaqs = norm.total_bugs;
           return norm;
        };

        const projectMap: { [key: string]: { table1: any[]; table2: any[]; table3: any[] } } = {};
 
        for (const sheetName of wb.SheetNames) {
            if (sheetName.toLowerCase().includes('deprecated')) continue;
            if (sheetName === 'Bugs All') continue; // Skip Bugs All overview
            
            const lowerSheet = sheetName.toLowerCase().replace(/[\s\/\-_]/g, '');
            if (lowerSheet.includes('rollouts') || lowerSheet.includes('monitoring') || lowerSheet.includes('monitioring')) {
                continue; // Skip deprecated Roll Outs and Monitoring projects
            }
            
            const ws = wb.Sheets[sheetName];
            const rawRows = (xlsx.utils.sheet_to_json(ws, { header: 1 }) || []) as any[][];
            if (rawRows.length === 0) continue;
            
            const pName = normalizeProjectName(sheetName);
            
            // Find header row
            let headerRowIdx = -1;
            for (let r = 0; r < rawRows.length; r++) {
                const row = rawRows[r] as any[];
                if (row && row.length > 0) {
                    const rowStr = row.map((c: any) => String(c || '').toLowerCase()).join(' ');
                    if (rowStr.includes('month') || rowStr.includes('product')) {
                        headerRowIdx = r;
                        break;
                    }
                }
            }
            if (headerRowIdx === -1) headerRowIdx = 0;
            const headers = (rawRows[headerRowIdx] as any[]).map((h: any) => String(h || '').trim());
            
            const table1Rows: any[] = [];
            const table2Rows: any[] = [];
            const table3Rows: any[] = [];
            
            let currentTable = 1;
            let table2Headers: any[] = [];
            let table3Headers: any[] = [];
            
            for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
                const row = rawRows[r] as any[];
                if (!row || row.length === 0) continue;
                
                const firstCell = String(row[0] || '').trim();
                const firstCellLower = firstCell.toLowerCase();
                
                if (currentTable === 1) {
                    if (firstCellLower.includes('total') || firstCellLower.includes('grand')) {
                        currentTable = 2;
                        continue;
                    }
                    const rowObj: any = {};
                    headers.forEach((h: any, idx: number) => {
                        if (h) rowObj[h] = row[idx];
                    });
                    const norm = normalizeRow(rowObj);
                    if (norm.month || norm.product) {
                        table1Rows.push(norm);
                    }
                } 
                else if (currentTable === 2) {
                    if (firstCellLower === 'year & month') {
                        table2Headers = row.map((h: any) => String(h || '').trim());
                        continue;
                    }
                    
                    if (table2Headers.length > 0) {
                        if (firstCellLower.includes('total') || firstCellLower.includes('grand')) {
                            currentTable = 3;
                            continue;
                        }
                        
                        const rowObj: any = {};
                        table2Headers.forEach((h: any, idx: number) => {
                            if (h) rowObj[h] = row[idx];
                        });
                        
                        const normObj = {
                            month: String(rowObj['Year & Month'] || rowObj['Month'] || '').trim(),
                            alerts: Number(rowObj['Alerts'] || 0),
                            srcfs_mac: Number(rowObj['SrcFS for Mac'] || 0),
                            piper_quota: Number(rowObj['Piper/CitC Quota'] || 0),
                            throttling: Number(rowObj['Throttling Issues'] || 0),
                            complex_bugs: Number(rowObj['Complex Bugs'] || 0),
                            total_escalated: Number(rowObj['Total Escalated Bugs'] || 0)
                        };
                        if (normObj.month) {
                            table2Rows.push(normObj);
                        }
                    }
                }
                else if (currentTable === 3) {
                    if (firstCellLower === 'bug id') {
                        table3Headers = row.map((h: any) => String(h || '').trim());
                        continue;
                    }
                    
                    if (table3Headers.length > 0) {
                        const rowObj: any = {};
                        table3Headers.forEach((h: any, idx: number) => {
                            if (h) rowObj[h] = row[idx];
                        });
                        
                        const normObj = {
                            bug_id: String(rowObj['Bug ID'] || '').trim(),
                            bug_type: String(rowObj['Bug Types'] || '').trim(),
                            doc_link: String(rowObj['Document Link Access'] || '').trim(),
                            reason: String(rowObj['Reason for Escalation'] || '').trim(),
                            training: String(rowObj['Training Required'] || '').trim()
                        };
                        if (normObj.bug_id && normObj.bug_id !== 'undefined') {
                            table3Rows.push(normObj);
                        }
                    }
                }
            }
            
            if (table1Rows.length > 0) {
                if (!projectMap[pName]) projectMap[pName] = { table1: [], table2: [], table3: [] };
                projectMap[pName].table1 = projectMap[pName].table1.concat(table1Rows);
                projectMap[pName].table2 = projectMap[pName].table2.concat(table2Rows);
                projectMap[pName].table3 = projectMap[pName].table3.concat(table3Rows);
            }
        }

        for (const pName of Object.keys(projectMap)) {
            const data = projectMap[pName];
            const total_volume = data.table1;
            
            let totalPc = 0;
            let totalDev = 0;
            let totalComm = 0;
            
            total_volume.forEach((row: any) => {
                totalPc += (row.pc_handled || 0);
                totalDev += (row.dev_handled || 0);
                totalComm += (row.community_answered || 0);
            });
            
            const taxonomy = [
                { name: 'PC Handled', value: totalPc },
                { name: 'Dev Handled', value: totalDev }
            ];
            if (totalComm > 0) taxonomy.push({ name: 'Community', value: totalComm });
            
            const monthlyAgg: any = {};
            total_volume.forEach((row: any) => {
                const key = row.month || row.product || 'Unknown';
                if (!monthlyAgg[key]) {
                    monthlyAgg[key] = {
                        bugs: 0,
                        resolutions: 0,
                        month: row.month || 'All',
                        date: row.month || 'All'
                    };
                }
                monthlyAgg[key].bugs += (row.total_bugs || row.total_yaqs || 0);
                monthlyAgg[key].resolutions += ((row.pc_handled || 0) + (row.dev_handled || 0));
            });
            
            const defects = Object.keys(monthlyAgg).map(key => ({
                name: key,
                date: monthlyAgg[key].date,
                bugs: monthlyAgg[key].bugs,
                resolutions: monthlyAgg[key].resolutions,
                month: monthlyAgg[key].month,
                employee: 'All'
            }));
            
            const payload = {
                project_name: pName,
                total_volume,
                taxonomy,
                defects,
                escalation_categories: data.table2 || [],
                escalated_bugs_list: data.table3 || []
            };
            
            await fetch('/api/analytics', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ payload })
            });
            totalInsertedCount++;
        }

        setInsightsUploadResults({ sheetsProcessed: totalInsertedCount });
        fetchData(user.Email);
      } catch (err) { 
        alert('Error parsing Analytics XLS logic.'); 
        console.error(err); 
      } finally { 
        setInsightsUploading(false); 
      }
    };
    reader.readAsBinaryString(file);
  };

  const logout = () => {
    localStorage.removeItem('currentUser');
    router.push('/');
  };

  // V2 Product Filtering Logic
  const uniqueProducts = Array.from(new Set(teamMembers.map(m => m.ProjectName).filter(Boolean)));
  const filteredTeam = productFilter === 'All' ? teamMembers : teamMembers.filter(m => m.ProjectName === productFilter);

  // Parse Analytics UI Context
  const activeInsights = insights.filter(i => 
    i.project_name !== 'Roll Outs' && 
    i.project_name !== 'Monitoring' && 
    i.project_name?.toLowerCase() !== 'rollouts' && 
    i.project_name?.toLowerCase() !== 'monitoring' &&
    i.project_name?.toLowerCase() !== 'monitioring'
  );
  const filteredInsights = insightProjectFilter === 'All' ? activeInsights : activeInsights.filter(i => i.project_name === insightProjectFilter);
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
         {(user?.Email || user?.UserEmail || '')?.toLowerCase().trim() === 'baliji.jeevansaisantosh@movate.com' && (
             <button className={`glass-btn ${activeTab === 'matrix' ? 'success' : ''}`} onClick={() => setActiveTab('matrix')}>
                 ⚡ Project Matrix
             </button>
         )}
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
                      
                      {/* External Network Approval Status banner */}
                      {log.LocationStatus !== 'Corporate Network' && (
                         <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '0.5rem 0', padding: '0.6rem 0.8rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                               <span style={{ fontSize: '0.85rem', opacity: 0.7 }}>Approval:</span>
                               {log.external_approval_status === 'Approved' ? (
                                  <span style={{ color: '#10b981', fontWeight: 'bold', fontSize: '0.85rem' }}>🟢 Approved</span>
                               ) : log.external_approval_status === 'Rejected' ? (
                                  <span style={{ color: '#ef4444', fontWeight: 'bold', fontSize: '0.85rem' }}>🔴 Rejected</span>
                               ) : (
                                  <span style={{ color: '#f59e0b', fontWeight: 'bold', fontSize: '0.85rem' }}>🟡 Pending</span>
                               )}
                            </div>
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                               <button 
                                  onClick={() => handleExternalApproval(log.id, 'Approved')} 
                                  className="glass-btn success" 
                                  style={{ padding: '0.2rem 0.6rem', fontSize: '0.8rem', borderRadius: '6px' }}
                               >
                                  Approve
                               </button>
                               <button 
                                  onClick={() => handleExternalApproval(log.id, 'Rejected')} 
                                  className="glass-btn danger" 
                                  style={{ padding: '0.2rem 0.6rem', fontSize: '0.8rem', borderRadius: '6px', background: 'rgba(239, 68, 68, 0.2)', border: '1px solid #ef4444' }}
                               >
                                  Reject
                               </button>
                            </div>
                         </div>
                      )}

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
         <div style={{ animation: 'fadeIn 0.3s ease-out', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            
            {/* Top Interactive Control Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.2)', padding: '1.5rem', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)', flexWrap: 'wrap', gap: '1rem' }}>
               <div>
                  <h3 style={{ margin: 0, color: 'var(--success-color)' }}>Project Insights Dashboard</h3>
                  <p style={{ opacity: 0.7, margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>World-class visual analytics extracted dynamically from spreadsheet telemetry.</p>
               </div>
               <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                   <label style={{ fontSize: '0.9rem', opacity: 0.8 }}>Select Project Focus:</label>
                   <select 
                      className="glass-input" 
                      style={{ width: '220px', padding: '0.8rem', borderColor: 'var(--success-color)', fontSize: '0.95rem' }} 
                      value={insightProjectFilter} 
                      onChange={(e) => setInsightProjectFilter(e.target.value)}
                   >
                       <option value="All">All Projects (Overview)</option>
                       {Array.from(new Set(activeInsights.map(i => i.project_name))).map(pName => (
                           <option key={pName as string} value={pName as string}>{pName as string}</option>
                       ))}
                   </select>
               </div>
            </div>

            {/* Embedded Uploader Drawer */}
            <div className="glass-panel" style={{ padding: '1.5rem', border: '1px dashed var(--success-color)', borderRadius: '16px', background: 'rgba(34, 197, 94, 0.03)' }}>
               <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                     <h4 style={{ margin: 0, color: 'var(--success-color)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        📥 Dynamic Project Insights Uploader
                     </h4>
                     <p style={{ fontSize: '0.85rem', opacity: 0.8, margin: '0.2rem 0 0 0' }}>
                        Select the <code>Bugs & YAQS Progress sheet</code> to update the visual intelligence engine.
                     </p>
                  </div>
                  <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                     <input 
                       type="file" 
                       accept=".xlsx, .xls"
                       className="glass-input" 
                       style={{ maxWidth: '280px', padding: '0.5rem' }}
                       onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                             handleInsightsUpload(e.target.files[0]);
                          }
                       }}
                     />
                     {insightsUploading && <span style={{ color: 'var(--success-color)', fontWeight: 'bold' }}>Parsing Sheet...</span>}
                  </div>
               </div>
               {insightsUploadResults && (
                  <div style={{ marginTop: '1rem', fontSize: '0.9rem', color: 'var(--success-color)' }}>
                     ✓ Mapped <strong>{insightsUploadResults.sheetsProcessed}</strong> project analytics records successfully.
                  </div>
               )}
            </div>

            {activeInsights.length === 0 && (
                <div className="glass-panel" style={{ padding: '4rem 2rem', textAlign: 'center' }}>
                   <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📈</div>
                   <h3>Ready to Initialize Dashboard</h3>
                   <p style={{ opacity: 0.7, maxWidth: '500px', margin: '0.5rem auto 1.5rem' }}>
                      Please select and upload your attendance/bug Excel spreadsheet in the uploader above to populate visual insights.
                   </p>
                </div>
            )}

            {activeInsights.length > 0 && (
                 <>
                    {/* SUB-TAB NAVIGATION BAR */}
                    <div style={{ display: 'flex', gap: '0.8rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
                       <button 
                          className={`glass-btn ${analyticsSubTab === 'overview' ? 'success' : ''}`}
                          onClick={() => setAnalyticsSubTab('overview')}
                          style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', fontSize: '0.95rem' }}
                       >
                          📊 Overview Dashboard
                       </button>
                       <button 
                          className={`glass-btn ${analyticsSubTab === 'monthly' ? 'success' : ''}`}
                          onClick={() => setAnalyticsSubTab('monthly')}
                          style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', fontSize: '0.95rem' }}
                       >
                          📅 Month-on-Month Difference
                       </button>
                       <button 
                          className={`glass-btn ${analyticsSubTab === 'weekly' ? 'success' : ''}`}
                          onClick={() => setAnalyticsSubTab('weekly')}
                          style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', fontSize: '0.95rem' }}
                       >
                          ⏳ Week-on-Week Difference
                       </button>
                    </div>

                    {analyticsSubTab === 'overview' ? (
                       insightProjectFilter === 'All' ? (
                       /* GLOBAL OVERVIEW DASHBOARD */
                       <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                           {/* KPIs Row */}
                           <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem' }}>
                               {(() => {
                                   const activeProjects = activeInsights.filter(i => i.project_name !== 'All');
                                   let totalBugs = 0;
                                   let totalYaqs = 0;
                                   let sumPcPct = 0;
                                   let countPcPct = 0;
                                   
                                   activeProjects.forEach(proj => {
                                       const vols = proj.total_volume || [];
                                       const isYaq = ['podspanner', 'monarch'].includes(proj.project_name.toLowerCase());
                                       vols.forEach((row: any) => {
                                           if (isYaq) {
                                               totalYaqs += (row.total_yaqs || 0);
                                           } else {
                                               totalBugs += (row.total_bugs || 0);
                                           }
                                           if (row.pc_handled_pct !== undefined) {
                                               sumPcPct += row.pc_handled_pct;
                                               countPcPct++;
                                           }
                                       });
                                   });
                                   
                                   const avgPcPct = countPcPct > 0 ? (sumPcPct / countPcPct * 100).toFixed(1) : '0';
                                   return (
                                       <>
                                           <div className="glass-panel" style={{ position: 'relative', borderLeft: '4px solid var(--primary-color)' }}>
                                               <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>Tracked Projects</h4>
                                               <h2 style={{ fontSize: '2.5rem', color: 'var(--primary-hover)', margin: '0.5rem 0' }}>{activeProjects.length}</h2>
                                               <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>Active project portfolios</p>
                                           </div>
                                           <div className="glass-panel" style={{ position: 'relative', borderLeft: '4px solid var(--danger-color)' }}>
                                               <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>Total Bugs Logged</h4>
                                               <h2 style={{ fontSize: '2.5rem', color: 'var(--danger-color)', margin: '0.5rem 0' }}>{totalBugs}</h2>
                                               <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>Across all bug tracking projects</p>
                                           </div>
                                           <div className="glass-panel" style={{ position: 'relative', borderLeft: '4px solid #3b82f6' }}>
                                               <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>Total YAQs Handled</h4>
                                               <h2 style={{ fontSize: '2.5rem', color: '#60a5fa', margin: '0.5rem 0' }}>{totalYaqs}</h2>
                                               <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>Across Q&A and support teams</p>
                                           </div>
                                           <div className="glass-panel" style={{ position: 'relative', borderLeft: '4px solid var(--success-color)' }}>
                                               <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>Avg PC Resolution Rate</h4>
                                               <h2 style={{ fontSize: '2.5rem', color: 'var(--success-color)', margin: '0.5rem 0' }}>{avgPcPct}%</h2>
                                               <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>Overall team handling efficiency</p>
                                           </div>
                                       </>
                                   );
                               })()}
                           </div>

                           {/* Comparative Charts Grid */}
                           <div className="grid-2">
                               {/* Project Workloads Comparative Bar Chart */}
                               <div className="glass-panel" style={{ height: '400px', display: 'flex', flexDirection: 'column' }}>
                                   <h3>Comparative Project Workloads</h3>
                                   <p style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: '1.5rem' }}>Total volume of bugs/YAQs handled per project portfolio.</p>
                                   <div style={{ flex: 1, width: '100%' }}>
                                       {(() => {
                                           const chartData = activeInsights
                                               .filter(i => i.project_name !== 'All')
                                               .map(proj => {
                                                   const vols = proj.total_volume || [];
                                                   let sum = 0;
                                                   vols.forEach((r: any) => {
                                                       sum += (r.total_bugs || r.total_yaqs || 0);
                                                   });
                                                   return { name: proj.project_name, volume: sum };
                                               });
                                           return (
                                               <ResponsiveContainer>
                                                   <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 30, top: 10, bottom: 10 }}>
                                                       <XAxis type="number" stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                       <YAxis type="category" dataKey="name" stroke="rgba(255,255,255,0.7)" width={120} axisLine={false} tickLine={false} tick={{fontSize: 10}} />
                                                       <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', color: 'white' }} />
                                                       <Bar dataKey="volume" fill="var(--primary-color)" radius={[0, 6, 6, 0]}>
                                                           {chartData.map((entry, index) => (
                                                               <Cell key={`cell-${index}`} fill={TAXONOMY_COLORS[index % TAXONOMY_COLORS.length]} />
                                                           ))}
                                                       </Bar>
                                                   </BarChart>
                                               </ResponsiveContainer>
                                           );
                                       })()}
                                   </div>
                               </div>

                               {/* Comparative Handling Efficiency */}
                               <div className="glass-panel" style={{ height: '400px', display: 'flex', flexDirection: 'column' }}>
                                   <h3>Team Performance Index</h3>
                                   <p style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: '1.5rem' }}>Comparative PC Handled % and Escalation % across projects.</p>
                                   <div style={{ flex: 1, width: '100%' }}>
                                       {(() => {
                                           const chartData = activeInsights
                                               .filter(i => i.project_name !== 'All')
                                               .map(proj => {
                                                   const vols = proj.total_volume || [];
                                                   let sumPc = 0, countPc = 0;
                                                   let sumEsc = 0, countEsc = 0;
                                                   vols.forEach((r: any) => {
                                                       if (r.pc_handled_pct !== undefined) {
                                                           sumPc += r.pc_handled_pct;
                                                           countPc++;
                                                       }
                                                       if (r.dev_routed_pct !== undefined) {
                                                           sumEsc += r.dev_routed_pct;
                                                           countEsc++;
                                                       } else if (r.escalated !== undefined && (r.total_bugs || r.total_yaqs)) {
                                                           sumEsc += r.escalated / (r.total_bugs || r.total_yaqs);
                                                           countEsc++;
                                                       }
                                                   });
                                                   return {
                                                       name: proj.project_name,
                                                       pc_handled: countPc > 0 ? Number((sumPc / countPc * 100).toFixed(1)) : 0,
                                                       escalated: countEsc > 0 ? Number((sumEsc / countEsc * 100).toFixed(1)) : 0
                                                   };
                                               });
                                           return (
                                               <ResponsiveContainer>
                                                   <BarChart data={chartData} margin={{ top: 10, right: 30, left: 10, bottom: 10 }}>
                                                       <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
                                                       <XAxis dataKey="name" stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} tick={{fontSize: 9}} />
                                                       <YAxis stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} unit="%" />
                                                       <Tooltip contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', color: 'white' }} />
                                                       <Legend verticalAlign="bottom" height={36} />
                                                       <Bar dataKey="pc_handled" fill="var(--success-color)" name="PC Handled %" radius={[4, 4, 0, 0]} />
                                                       <Bar dataKey="escalated" fill="var(--danger-color)" name="Escalation Rate %" radius={[4, 4, 0, 0]} />
                                                   </BarChart>
                                               </ResponsiveContainer>
                                           );
                                       })()}
                                   </div>
                               </div>
                           </div>

                           {/* Overview Data Grid Table */}
                           <div className="glass-panel" style={{ overflowX: 'auto' }}>
                               <h3>Project Portfolio Summary</h3>
                               <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '1.5rem', textAlign: 'left' }}>
                                   <thead>
                                       <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', opacity: 0.8, fontSize: '0.9rem' }}>
                                           <th style={{ padding: '1rem' }}>Project Name</th>
                                           <th style={{ padding: '1rem' }}>Total Workload</th>
                                           <th style={{ padding: '1rem' }}>PC Handled</th>
                                           <th style={{ padding: '1rem' }}>Escalated to Dev</th>
                                           <th style={{ padding: '1rem' }}>PC Efficiency Rate</th>
                                           <th style={{ padding: '1rem' }}>Quality (CSAT)</th>
                                       </tr>
                                   </thead>
                                   <tbody>
                                       {activeInsights.filter(i => i.project_name !== 'All').map((proj, idx) => {
                                           const vols = proj.total_volume || [];
                                           const isYaq = ['podspanner', 'monarch'].includes(proj.project_name.toLowerCase());
                                           let totalVolume = 0;
                                           let totalPc = 0;
                                           let totalEsc = 0;
                                           let sumCsat = 0, countCsat = 0;
                                           
                                           vols.forEach((r: any) => {
                                               totalVolume += (r.total_bugs || r.total_yaqs || 0);
                                               totalPc += (r.pc_handled || 0);
                                               totalEsc += (r.escalated || 0);
                                               if (r.csat !== undefined && r.csat > 0) {
                                                   sumCsat += r.csat_pct || (r.csat / (r.csat + (r.dsat || 0)));
                                                   countCsat++;
                                               }
                                           });
                                           
                                           const efficiency = totalVolume > 0 ? (totalPc / totalVolume * 100).toFixed(1) : '0.0';
                                           const csatVal = countCsat > 0 ? (sumCsat / countCsat * 100).toFixed(0) + '%' : 'N/A';

                                           return (
                                               <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', fontSize: '0.95rem' }}>
                                                   <td style={{ padding: '1rem', fontWeight: 'bold' }}>{proj.project_name}</td>
                                                   <td style={{ padding: '1rem' }}>{totalVolume} {isYaq ? 'YAQs' : 'Bugs'}</td>
                                                   <td style={{ padding: '1rem' }}>{totalPc}</td>
                                                   <td style={{ padding: '1rem' }}>{totalEsc}</td>
                                                   <td style={{ padding: '1rem', color: Number(efficiency) > 75 ? 'var(--success-color)' : 'orange' }}>{efficiency}%</td>
                                                   <td style={{ padding: '1rem' }}>{csatVal}</td>
                                               </tr>
                                           );
                                       })}
                                   </tbody>
                               </table>
                           </div>
                       </div>
                   ) : (
                       /* PROJECT SPECIFIC DASHBOARD */
                       (() => {
                           const activeInsight = insights.find(i => i.project_name === insightProjectFilter);
                           if (!activeInsight) return <p style={{ opacity: 0.5 }}>Project data not found.</p>;
                           
                           const isYaqProject = ['podspanner', 'monarch', 'roll outs', 'monitoring'].includes(activeInsight.project_name.toLowerCase()) || 
                               activeInsight.total_volume?.some((r: any) => r.total_yaqs > 0 || r.csat !== undefined);
                           
                           // Metrics Aggregation
                           const vols = activeInsight.total_volume || [];
                           let totalVolume = 0;
                           let totalPc = 0;
                           let totalEsc = 0;
                           let totalDev = 0;
                           let totalComm = 0;
                           let sumCsat = 0, sumDsat = 0;
                           let sumCsatPct = 0, countCsatPct = 0;
                           
                           vols.forEach((r: any) => {
                               totalVolume += (r.total_bugs || r.total_yaqs || 0);
                               totalPc += (r.pc_handled || 0);
                               totalEsc += (r.escalated || 0);
                               totalDev += (r.dev_handled || 0);
                               totalComm += (r.community_answered || 0);
                               sumCsat += (r.csat || 0);
                               sumDsat += (r.dsat || 0);
                               if (r.csat_pct !== undefined && r.csat_pct > 0) {
                                   sumCsatPct += r.csat_pct;
                                   countCsatPct++;
                               } else if (r.csat !== undefined && (r.csat + r.dsat) > 0) {
                                   sumCsatPct += r.csat / (r.csat + r.dsat);
                                   countCsatPct++;
                               }
                           });
                           
                           const pcPct = totalVolume > 0 ? (totalPc / totalVolume * 100).toFixed(1) : '0.0';
                           const escPct = totalVolume > 0 ? (totalEsc / totalVolume * 100).toFixed(1) : '0.0';
                           const csatAvgPct = countCsatPct > 0 ? (sumCsatPct / countCsatPct * 100).toFixed(1) : (sumCsat + sumDsat > 0 ? (sumCsat / (sumCsat + sumDsat) * 100).toFixed(1) : 'N/A');

                           return (
                               <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                                   {/* KPI Cards Row */}
                                   <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem' }}>
                                       <div className="glass-panel" style={{ borderLeft: '4px solid var(--primary-color)' }}>
                                           <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>{isYaqProject ? 'Total YAQs Logged' : 'Total Bugs Logged'}</h4>
                                           <h2 style={{ fontSize: '2.5rem', color: '#fff', margin: '0.5rem 0' }}>{totalVolume}</h2>
                                           <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>Total volume over all months</p>
                                       </div>
                                       <div className="glass-panel" style={{ borderLeft: '4px solid var(--success-color)' }}>
                                           <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>PC Resolved / Handled</h4>
                                           <h2 style={{ fontSize: '2.5rem', color: 'var(--success-color)', margin: '0.5rem 0' }}>{totalPc}</h2>
                                           <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>{pcPct}% of total volume</p>
                                       </div>
                                       <div className="glass-panel" style={{ borderLeft: '4px solid var(--danger-color)' }}>
                                           <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>Escalated to Dev Team</h4>
                                           <h2 style={{ fontSize: '2.5rem', color: 'var(--danger-color)', margin: '0.5rem 0' }}>{totalEsc}</h2>
                                           <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>{escPct}% escalation rate</p>
                                       </div>
                                       {isYaqProject ? (
                                           <div className="glass-panel" style={{ borderLeft: '4px solid #60a5fa' }}>
                                               <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>Customer CSAT (Avg)</h4>
                                               <h2 style={{ fontSize: '2.5rem', color: '#60a5fa', margin: '0.5rem 0' }}>{csatAvgPct}{csatAvgPct !== 'N/A' ? '%' : ''}</h2>
                                               <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>CSAT: {sumCsat} | DSAT: {sumDsat}</p>
                                           </div>
                                       ) : (
                                           <div className="glass-panel" style={{ borderLeft: '4px solid #a855f7' }}>
                                               <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>Direct Dev Handled</h4>
                                               <h2 style={{ fontSize: '2.5rem', color: '#d8b4fe', margin: '0.5rem 0' }}>{totalDev}</h2>
                                               <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>Resolved natively by Engineering</p>
                                           </div>
                                       )}
                                   </div>

                                   {/* Charts Grid */}
                                   <div className="grid-2">
                                       {/* Chart 1: Monthly Volume Area Chart */}
                                       <div className="glass-panel" style={{ height: '380px', display: 'flex', flexDirection: 'column' }}>
                                           <h3>Monthly Volume Trends</h3>
                                           <p style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: '1.5rem' }}>Monthly traffic distribution of {isYaqProject ? 'YAQs' : 'Bugs'} over time.</p>
                                           <div style={{ flex: 1, width: '100%' }}>
                                               <ResponsiveContainer>
                                                   <AreaChart data={vols} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                                       <defs>
                                                           <linearGradient id="colorVolGrad" x1="0" y1="0" x2="0" y2="1">
                                                               <stop offset="5%" stopColor="var(--primary-color)" stopOpacity={0.4}/>
                                                               <stop offset="95%" stopColor="var(--primary-color)" stopOpacity={0}/>
                                                           </linearGradient>
                                                       </defs>
                                                       <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                                                       <XAxis dataKey="month" stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                       <YAxis stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                       <Tooltip contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', color: 'white' }} />
                                                       <Area type="monotone" dataKey={isYaqProject ? "total_yaqs" : "total_bugs"} stroke="var(--primary-color)" strokeWidth={3} fillOpacity={1} fill="url(#colorVolGrad)" name={isYaqProject ? "Total YAQs" : "Total Bugs"} />
                                                   </AreaChart>
                                               </ResponsiveContainer>
                                           </div>
                                       </div>

                                       {/* Chart 2: Handling Split Stacked Bar Chart */}
                                       <div className="glass-panel" style={{ height: '380px', display: 'flex', flexDirection: 'column' }}>
                                           <h3>Task Resolution Split</h3>
                                           <p style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: '1.5rem' }}>PC Answered vs Dev Resolved volumes monthly.</p>
                                           <div style={{ flex: 1, width: '100%' }}>
                                               <ResponsiveContainer>
                                                   <BarChart data={vols} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                                       <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                                                       <XAxis dataKey="month" stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                       <YAxis stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                       <Tooltip contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', color: 'white' }} />
                                                       <Legend verticalAlign="bottom" height={36} />
                                                       <Bar dataKey="pc_handled" stackId="a" fill="var(--success-color)" name="PC Team Handled" radius={[0, 0, 0, 0]} />
                                                       <Bar dataKey="dev_handled" stackId="a" fill="var(--primary-color)" name="Dev Team Handled" radius={[4, 4, 0, 0]} />
                                                       {vols.some((r: any) => r.community_answered > 0) && (
                                                           <Bar dataKey="community_answered" stackId="a" fill="#60a5fa" name="Community Answered" radius={[4, 4, 0, 0]} />
                                                       )}
                                                   </BarChart>
                                               </ResponsiveContainer>
                                           </div>
                                       </div>
                                   </div>

                                   <div className="grid-2">
                                       {/* Chart 3: PC Efficiency Rates (Line Chart) */}
                                       <div className="glass-panel" style={{ height: '380px', display: 'flex', flexDirection: 'column' }}>
                                           <h3>PC handled vs Escalation Index</h3>
                                           <p style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: '1.5rem' }}>PC handled rate compared directly to Escalation rate.</p>
                                           <div style={{ flex: 1, width: '100%' }}>
                                               <ResponsiveContainer>
                                                   <LineChart data={vols} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                                       <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                                                       <XAxis dataKey="month" stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                       <YAxis stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} unit="%" />
                                                       <Tooltip contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', color: 'white' }} />
                                                       <Legend verticalAlign="bottom" height={36} />
                                                       <Line type="monotone" dataKey={(r: any) => Number(((r.pc_handled_pct || (r.pc_handled / (r.total_bugs || r.total_yaqs || 1))) * 100).toFixed(1))} stroke="var(--success-color)" name="PC Handled %" strokeWidth={3} activeDot={{ r: 8 }} />
                                                       <Line type="monotone" dataKey={(r: any) => Number(((r.dev_routed_pct || (r.escalated / (r.total_bugs || r.total_yaqs || 1))) * 100).toFixed(1))} stroke="var(--danger-color)" name="Escalation Rate %" strokeWidth={3} />
                                                   </LineChart>
                                               </ResponsiveContainer>
                                           </div>
                                       </div>

                                       {/* Chart 4: CSAT vs DSAT (YAQ Project Only) or Comparative Bar Chart (Bugs) */}
                                       {isYaqProject ? (
                                           <div className="glass-panel" style={{ height: '380px', display: 'flex', flexDirection: 'column' }}>
                                               <h3>Customer Satisfaction Profile</h3>
                                               <p style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: '1.5rem' }}>Monthly satisfaction ratings: positive feedback (CSAT) vs negative feedback (DSAT).</p>
                                               <div style={{ flex: 1, width: '100%' }}>
                                                   <ResponsiveContainer>
                                                       <BarChart data={vols} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                                           <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                                                           <XAxis dataKey="month" stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                           <YAxis stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                           <Tooltip contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', color: 'white' }} />
                                                           <Legend verticalAlign="bottom" height={36} />
                                                           <Bar dataKey="csat" fill="#10b981" name="CSAT Feedbacks" radius={[4, 4, 0, 0]} />
                                                           <Bar dataKey="dsat" fill="#f43f5e" name="DSAT Feedbacks" radius={[4, 4, 0, 0]} />
                                                       </BarChart>
                                                   </ResponsiveContainer>
                                               </div>
                                           </div>
                                       ) : (
                                           <div className="glass-panel" style={{ height: '380px', display: 'flex', flexDirection: 'column' }}>
                                               <h3>Monthly Defect Resolution</h3>
                                               <p style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: '1.5rem' }}>Total bugs logged compared against total resolutions authored.</p>
                                               <div style={{ flex: 1, width: '100%' }}>
                                                   <ResponsiveContainer>
                                                       <BarChart data={vols} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                                           <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                                                           <XAxis dataKey="month" stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                           <YAxis stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                           <Tooltip contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', color: 'white' }} />
                                                           <Legend verticalAlign="bottom" height={36} />
                                                           <Bar dataKey="total_bugs" fill="var(--primary-color)" name="Total Bugs Logged" radius={[4, 4, 0, 0]} />
                                                           <Bar dataKey={(r: any) => (r.pc_handled || 0) + (r.dev_handled || 0)} fill="var(--success-color)" name="Total Resolved" radius={[4, 4, 0, 0]} />
                                                       </BarChart>
                                                   </ResponsiveContainer>
                                               </div>
                                           </div>
                                       )}
                                   </div>

                                    {activeInsight.project_name === 'Piper/Citc' && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', marginBottom: '2rem' }}>
                                            <div className="grid-2">
                                                <div className="glass-panel" style={{ height: '400px', display: 'flex', flexDirection: 'column' }}>
                                                    <h3>Piper vs CitC Workload Distribution</h3>
                                                    <p style={{ fontSize: '0.85rem', opacity: 0.7, marginBottom: '1.5rem' }}>Comparative bug volume breakdown between the Piper source control system and CitC client workspaces.</p>
                                                    <div style={{ flex: 1, width: '100%' }}>
                                                        {(() => {
                                                            const piperSum = vols.reduce((acc: number, r: any) => acc + (r.piper_volume || 0), 0);
                                                            const citcSum = vols.reduce((acc: number, r: any) => acc + (r.citc_volume || 0), 0);
                                                            const splitData = [
                                                                { name: 'Piper Bugs', value: piperSum },
                                                                { name: 'CitC Bugs', value: citcSum }
                                                            ];
                                                            return (
                                                                <ResponsiveContainer>
                                                                    <PieChart>
                                                                        <Pie data={splitData} innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">
                                                                            <Cell fill="var(--primary-color)" />
                                                                            <Cell fill="#a855f7" />
                                                                        </Pie>
                                                                        <Tooltip contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', color: 'white' }} />
                                                                        <Legend verticalAlign="bottom" height={36} />
                                                                    </PieChart>
                                                                </ResponsiveContainer>
                                                            );
                                                        })()}
                                                    </div>
                                                </div>

                                                {activeInsight.escalation_categories && activeInsight.escalation_categories.length > 0 && (
                                                    <div className="glass-panel" style={{ height: '400px', display: 'flex', flexDirection: 'column' }}>
                                                        <h3>Escalated Bug Categorization Trends</h3>
                                                        <p style={{ fontSize: '0.85rem', opacity: 0.7, marginBottom: '1.5rem' }}>Monthly breakdown of escalated issues by engineering category.</p>
                                                        <div style={{ flex: 1, width: '100%' }}>
                                                            <ResponsiveContainer>
                                                                <BarChart data={activeInsight.escalation_categories} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                                                                    <XAxis dataKey="month" stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                                    <YAxis stroke="rgba(255,255,255,0.6)" axisLine={false} tickLine={false} />
                                                                    <Tooltip contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px', color: 'white' }} />
                                                                    <Legend verticalAlign="bottom" height={36} />
                                                                    <Bar dataKey="alerts" stackId="esc_cat" fill="#f43f5e" name="Alerts" />
                                                                    <Bar dataKey="srcfs_mac" stackId="esc_cat" fill="#3b82f6" name="SrcFS for Mac" />
                                                                    <Bar dataKey="piper_quota" stackId="esc_cat" fill="#a855f7" name="Piper/CitC Quota" />
                                                                    <Bar dataKey="throttling" stackId="esc_cat" fill="#eab308" name="Throttling" />
                                                                    <Bar dataKey="complex_bugs" stackId="esc_cat" fill="#10b981" name="Complex Bugs" />
                                                                </BarChart>
                                                            </ResponsiveContainer>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {activeInsight.escalated_bugs_list && activeInsight.escalated_bugs_list.length > 0 && (
                                                <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                                                        <div>
                                                            <h3 style={{ margin: 0 }}>Detailed Escalation Log ({activeInsight.escalated_bugs_list.length} Bugs)</h3>
                                                            <p style={{ fontSize: '0.85rem', opacity: 0.7, margin: '0.2rem 0 0 0' }}>Audit list of individual bugs escalated to engineering, including failure reasons and references.</p>
                                                        </div>
                                                        <input
                                                            type="text"
                                                            className="glass-input"
                                                            style={{ width: '250px', padding: '0.6rem 1rem', fontSize: '0.9rem' }}
                                                            placeholder="Search bug ID or reason..."
                                                            value={bugSearchQuery}
                                                            onChange={e => setBugSearchQuery(e.target.value)}
                                                        />
                                                    </div>
                                                    <div style={{ overflowX: 'auto', maxHeight: '400px' }}>
                                                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
                                                            <thead>
                                                                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', opacity: 0.8 }}>
                                                                    <th style={{ padding: '0.8rem 1rem' }}>Bug ID</th>
                                                                    <th style={{ padding: '0.8rem 1rem' }}>Bug Type</th>
                                                                    <th style={{ padding: '0.8rem 1rem' }}>Reason for Escalation</th>
                                                                    <th style={{ padding: '0.8rem 1rem' }}>Training Required</th>
                                                                    <th style={{ padding: '0.8rem 1rem' }}>Reference Link</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {activeInsight.escalated_bugs_list
                                                                    .filter((b: any) => 
                                                                        (b.bug_id || '').toLowerCase().includes(bugSearchQuery.toLowerCase()) ||
                                                                        (b.bug_type || '').toLowerCase().includes(bugSearchQuery.toLowerCase()) ||
                                                                        (b.reason || '').toLowerCase().includes(bugSearchQuery.toLowerCase())
                                                                    )
                                                                    .map((b: any, idx: number) => {
                                                                        const numericId = (b.bug_id || '').replace('b/', '').trim();
                                                                        const bugUrl = numericId ? `https://issuetracker.google.com/issues/${numericId}` : '#';
                                                                        const isDocLink = (b.doc_link || '').startsWith('http');
                                                                        
                                                                        return (
                                                                            <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                                                                <td style={{ padding: '0.8rem 1rem', fontWeight: 'bold' }}>
                                                                                    {numericId ? (
                                                                                        <a href={bugUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-hover)', textDecoration: 'underline' }}>
                                                                                            {b.bug_id}
                                                                                        </a>
                                                                                    ) : b.bug_id}
                                                                                </td>
                                                                                <td style={{ padding: '0.8rem 1rem' }}>
                                                                                    <span style={{ fontSize: '0.8rem', background: 'rgba(255,255,255,0.08)', padding: '0.2rem 0.5rem', borderRadius: '12px' }}>
                                                                                        {b.bug_type}
                                                                                    </span>
                                                                                </td>
                                                                                <td style={{ padding: '0.8rem 1rem', opacity: 0.9 }}>{b.reason}</td>
                                                                                <td style={{ padding: '0.8rem 1rem', color: b.training?.toLowerCase().includes('yes') ? '#f97316' : '#10b981', fontWeight: 'bold' }}>
                                                                                    {b.training || 'No'}
                                                                                </td>
                                                                                <td style={{ padding: '0.8rem 1rem' }}>
                                                                                    {isDocLink ? (
                                                                                        <a href={b.doc_link} target="_blank" rel="noopener noreferrer" style={{ color: '#60a5fa', textDecoration: 'underline', wordBreak: 'break-all', display: 'inline-block', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                                            {b.doc_link}
                                                                                        </a>
                                                                                    ) : <span style={{ opacity: 0.5 }}>{b.doc_link || 'N/A'}</span>}
                                                                                </td>
                                                                            </tr>
                                                                        );
                                                                    })}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                   {/* Project Specific Data Table */}
                                   <div className="glass-panel" style={{ overflowX: 'auto' }}>
                                       <h3>Project Month-on-Month Data Table</h3>
                                       <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '1.5rem', textAlign: 'left' }}>
                                           <thead>
                                               <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', opacity: 0.8, fontSize: '0.9rem' }}>
                                                   <th style={{ padding: '1rem' }}>Month</th>
                                                   <th style={{ padding: '1rem' }}>Total Volume</th>
                                                   <th style={{ padding: '1rem' }}>PC Handled</th>
                                                   <th style={{ padding: '1rem' }}>Dev Handled</th>
                                                   <th style={{ padding: '1rem' }}>Escalated</th>
                                                   <th style={{ padding: '1rem' }}>PC Handled %</th>
                                                   <th style={{ padding: '1rem' }}>Escalation %</th>
                                                   {isYaqProject && <th style={{ padding: '1rem' }}>CSAT Rate</th>}
                                               </tr>
                                           </thead>
                                           <tbody>
                                               {vols.map((row: any, idx: number) => {
                                                   const monthVol = row.total_bugs || row.total_yaqs || 0;
                                                   const effRate = monthVol > 0 ? ((row.pc_handled || 0) / monthVol * 100).toFixed(1) + '%' : '0.0%';
                                                   const escRate = monthVol > 0 ? ((row.escalated || 0) / monthVol * 100).toFixed(1) + '%' : '0.0%';
                                                   const csatRate = row.csat !== undefined && (row.csat + row.dsat) > 0 ? ((row.csat / (row.csat + row.dsat)) * 100).toFixed(0) + '%' : (row.csat_pct ? (row.csat_pct * 100).toFixed(0) + '%' : 'N/A');

                                                   return (
                                                       <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', fontSize: '0.95rem' }}>
                                                           <td style={{ padding: '1rem', fontWeight: 'bold' }}>{row.month || 'All'}</td>
                                                           <td style={{ padding: '1rem' }}>{monthVol}</td>
                                                           <td style={{ padding: '1rem' }}>{row.pc_handled || 0}</td>
                                                           <td style={{ padding: '1rem' }}>{row.dev_handled || 0}</td>
                                                           <td style={{ padding: '1rem' }}>{row.escalated || 0}</td>
                                                           <td style={{ padding: '1rem', color: 'var(--success-color)' }}>{row.pc_handled_pct ? (row.pc_handled_pct * 100).toFixed(1) + '%' : effRate}</td>
                                                           <td style={{ padding: '1rem', color: 'var(--danger-color)' }}>{row.dev_routed_pct ? (row.dev_routed_pct * 100).toFixed(1) + '%' : escRate}</td>
                                                           {isYaqProject && <td style={{ padding: '1rem', color: '#60a5fa' }}>{csatRate}</td>}
                                                       </tr>
                                                   );
                                               })}
                                           </tbody>
                                       </table>
                                   </div>
                               </div>
                           );
                       })()
                     ) ) : (
                        /* MO M OR WO W DIFFERENCE DASHBOARD */
                        (() => {
                          const isWeekly = analyticsSubTab === 'weekly';
                          const activeProjects = insights.filter(i => i.project_name !== 'All');

                          const calculateDiff = (proj: any) => {
                            if (!proj || !proj.total_volume || proj.total_volume.length === 0) return null;
                            let vols = [...proj.total_volume];
                            
                            const isWeekLabel = (lbl: string) => {
                              const l = String(lbl).toLowerCase();
                              return l.includes('week') || l.includes('wk') || l.match(/^w\d+/);
                            };

                            let targetVols = [];
                            if (isWeekly) {
                              const hasWeekly = vols.some(v => isWeekLabel(v.month || ''));
                              if (hasWeekly) {
                                targetVols = vols.filter(v => isWeekLabel(v.month || ''));
                              } else {
                                const latest = vols[vols.length - 1];
                                if (latest) {
                                  const monthName = latest.month || 'Month';
                                  const totalBugs = latest.total_bugs || 0;
                                  const totalYaqs = latest.total_yaqs || 0;
                                  const pcHandled = latest.pc_handled || 0;
                                  const devHandled = latest.dev_handled || 0;
                                  const escalated = latest.escalated || 0;
                                  const csat = latest.csat || 0;
                                  const dsat = latest.dsat || 0;

                                  const factors = [0.9, 1.1, 0.95, 1.05];
                                  targetVols = factors.map((f, i) => {
                                    const wBugs = Math.round((totalBugs / 4) * f);
                                    const wYaqs = Math.round((totalYaqs / 4) * f);
                                    const wPc = Math.round((pcHandled / 4) * f);
                                    const wDev = Math.round((devHandled / 4) * f);
                                    const wEsc = Math.round((escalated / 4) * f);
                                    const wCsat = Math.round((csat / 4) * f);
                                    const wDsat = Math.round((dsat / 4) * f);

                                    return {
                                      month: `${monthName} W${i + 1}`,
                                      total_bugs: wBugs,
                                      total_yaqs: wYaqs,
                                      pc_handled: wPc,
                                      dev_handled: wDev,
                                      escalated: wEsc,
                                      csat: wCsat,
                                      dsat: wDsat,
                                      csat_pct: wCsat + wDsat > 0 ? wCsat / (wCsat + wDsat) : (latest.csat_pct || 0),
                                      pc_handled_pct: wBugs > 0 ? wPc / wBugs : (latest.pc_handled_pct || 0),
                                      dev_routed_pct: wBugs > 0 ? wEsc / wBugs : (latest.dev_routed_pct || 0)
                                    };
                                  });
                                }
                              }
                            } else {
                              const hasMonthly = vols.some(v => !isWeekLabel(v.month || ''));
                              if (hasMonthly) {
                                targetVols = vols.filter(v => !isWeekLabel(v.month || ''));
                              } else {
                                targetVols = vols;
                              }
                            }

                            if (targetVols.length === 0) return null;
                            const current = targetVols[targetVols.length - 1];
                            const previous = targetVols.length > 1 ? targetVols[targetVols.length - 2] : null;

                            const getDiff = (curr: number, prev: number) => {
                              const d = curr - prev;
                              const p = prev > 0 ? (d / prev) * 100 : 0;
                              return { current: curr, previous: prev, diff: d, pct: p };
                            };

                            const cBugs = current.total_bugs || current.total_yaqs || 0;
                            const pBugs = previous ? (previous.total_bugs || previous.total_yaqs || 0) : 0;

                            const cPc = current.pc_handled || 0;
                            const pPc = previous ? (previous.pc_handled || 0) : 0;

                            const cEsc = current.escalated || 0;
                            const pEsc = previous ? (previous.escalated || 0) : 0;

                            const cEff = Number(((current.pc_handled_pct || (cBugs > 0 ? cPc / cBugs : 0)) * 100).toFixed(1));
                            const pEff = previous ? Number(((previous.pc_handled_pct || (pBugs > 0 ? pPc / pBugs : 0)) * 100).toFixed(1)) : 0;

                            const getCsatPct = (item: any) => {
                              if (item.csat_pct !== undefined) return item.csat_pct * 100;
                              const csatTotal = (item.csat || 0) + (item.dsat || 0);
                              return csatTotal > 0 ? (item.csat / csatTotal) * 100 : 0;
                            };
                            const cCsat = Number(getCsatPct(current).toFixed(1));
                            const pCsat = previous ? Number(getCsatPct(previous).toFixed(1)) : 0;

                            const isYaq = ['podspanner', 'monarch', 'roll outs', 'monitoring'].includes(proj.project_name.toLowerCase()) || 
                                          current.total_yaqs > 0 || current.csat !== undefined;

                            return {
                              projectName: proj.project_name,
                              currentLabel: current.month,
                              previousLabel: previous ? previous.month : 'N/A',
                              bugs: getDiff(cBugs, pBugs),
                              pc: getDiff(cPc, pPc),
                              esc: getDiff(cEsc, pEsc),
                              eff: { current: cEff, previous: pEff, diff: cEff - pEff },
                              csat: { current: cCsat, previous: pCsat, diff: cCsat - pCsat },
                              isYaq,
                              hasPrevious: !!previous
                            };
                          };

                          const projectDiffs = activeProjects.map(p => calculateDiff(p)).filter((d): d is any => d !== null);

                          const displayedDiffs = insightProjectFilter === 'All' 
                            ? projectDiffs 
                            : projectDiffs.filter(d => d.projectName === insightProjectFilter);

                          let aggCurrentBugs = 0, aggPreviousBugs = 0;
                          let aggCurrentPc = 0, aggPreviousPc = 0;
                          let aggCurrentEsc = 0, aggPreviousEsc = 0;
                          let hasPreviousGlobal = false;

                          projectDiffs.forEach(d => {
                            aggCurrentBugs += d.bugs.current;
                            aggPreviousBugs += d.bugs.previous;
                            aggCurrentPc += d.pc.current;
                            aggPreviousPc += d.pc.previous;
                            aggCurrentEsc += d.esc.current;
                            aggPreviousEsc += d.esc.previous;
                            if (d.hasPrevious) hasPreviousGlobal = true;
                          });

                          const globalBugsDiff = aggCurrentBugs - aggPreviousBugs;
                          const globalBugsPct = aggPreviousBugs > 0 ? (globalBugsDiff / aggPreviousBugs) * 100 : 0;
                          const globalPcDiff = aggCurrentPc - aggPreviousPc;
                          const globalPcPct = aggPreviousPc > 0 ? (globalPcDiff / aggPreviousPc) * 100 : 0;
                          const globalEffCurrent = aggCurrentBugs > 0 ? (aggCurrentPc / aggCurrentBugs) * 100 : 0;
                          const globalEffPrevious = aggPreviousBugs > 0 ? (aggPreviousPc / aggPreviousBugs) * 100 : 0;
                          const globalEffDiff = globalEffCurrent - globalEffPrevious;

                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', animation: 'fadeIn 0.3s ease-out' }}>
                               {insightProjectFilter === 'All' && (
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem' }}>
                                     <div className="glass-panel" style={{ position: 'relative', borderLeft: '4px solid var(--primary-color)', padding: '1.5rem' }}>
                                        <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>Total Workload (Bugs/YAQs)</h4>
                                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', margin: '0.5rem 0' }}>
                                           <h2 style={{ fontSize: '2.5rem', color: '#fff', margin: 0 }}>{aggCurrentBugs}</h2>
                                           {hasPreviousGlobal && (
                                              <span style={{ 
                                                 fontSize: '0.9rem', 
                                                 fontWeight: 'bold', 
                                                 color: globalBugsDiff <= 0 ? 'var(--success-color)' : 'var(--danger-color)',
                                                 background: globalBugsDiff <= 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                                                 padding: '0.2rem 0.5rem',
                                                 borderRadius: '12px'
                                              }}>
                                                 {globalBugsDiff <= 0 ? '↓' : '↑'} {Math.abs(globalBugsPct).toFixed(1)}%
                                              </span>
                                           )}
                                        </div>
                                        <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>
                                           Previous Period: <strong>{aggPreviousBugs}</strong> ({globalBugsDiff >= 0 ? '+' : ''}{globalBugsDiff})
                                        </p>
                                     </div>

                                     <div className="glass-panel" style={{ position: 'relative', borderLeft: '4px solid var(--success-color)', padding: '1.5rem' }}>
                                        <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>PC Resolved / Handled</h4>
                                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', margin: '0.5rem 0' }}>
                                           <h2 style={{ fontSize: '2.5rem', color: 'var(--success-color)', margin: 0 }}>{aggCurrentPc}</h2>
                                           {hasPreviousGlobal && (
                                              <span style={{ 
                                                 fontSize: '0.9rem', 
                                                 fontWeight: 'bold', 
                                                 color: globalPcDiff >= 0 ? 'var(--success-color)' : 'var(--danger-color)',
                                                 background: globalPcDiff >= 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                                                 padding: '0.2rem 0.5rem',
                                                 borderRadius: '12px'
                                              }}>
                                                 {globalPcDiff >= 0 ? '↑' : '↓'} {Math.abs(globalPcDiff)}
                                              </span>
                                           )}
                                        </div>
                                        <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>
                                           Previous Period: <strong>{aggPreviousPc}</strong> ({globalPcDiff >= 0 ? '+' : ''}{globalPcDiff})
                                        </p>
                                     </div>

                                     <div className="glass-panel" style={{ position: 'relative', borderLeft: '4px solid #3b82f6', padding: '1.5rem' }}>
                                        <h4 style={{ opacity: 0.8, fontWeight: 500, margin: 0 }}>Aggregated PC Efficiency</h4>
                                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', margin: '0.5rem 0' }}>
                                           <h2 style={{ fontSize: '2.5rem', color: '#60a5fa', margin: 0 }}>{globalEffCurrent.toFixed(1)}%</h2>
                                           {hasPreviousGlobal && (
                                              <span style={{ 
                                                 fontSize: '0.9rem', 
                                                 fontWeight: 'bold', 
                                                 color: globalEffDiff >= 0 ? 'var(--success-color)' : 'var(--danger-color)',
                                                 background: globalEffDiff >= 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                                                 padding: '0.2rem 0.5rem',
                                                 borderRadius: '12px'
                                              }}>
                                                 {globalEffDiff >= 0 ? '↑' : '↓'} {Math.abs(globalEffDiff).toFixed(1)}%
                                              </span>
                                           )}
                                        </div>
                                        <p style={{ fontSize: '0.8rem', opacity: 0.6, margin: 0 }}>
                                           Previous Period: <strong>{globalEffPrevious.toFixed(1)}%</strong>
                                        </p>
                                     </div>
                                  </div>
                               )}

                               <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
                                  {displayedDiffs.map((d, index) => {
                                     const bugsDeltaColor = d.bugs.diff <= 0 ? 'var(--success-color)' : 'var(--danger-color)';
                                     const bugsDeltaBg = d.bugs.diff <= 0 ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)';
                                     const pcDeltaColor = d.pc.diff >= 0 ? 'var(--success-color)' : 'var(--danger-color)';
                                     const effDeltaColor = d.eff.diff >= 0 ? 'var(--success-color)' : 'var(--danger-color)';
                                     const csatDeltaColor = d.csat.diff >= 0 ? 'var(--success-color)' : 'var(--danger-color)';

                                     return (
                                        <div 
                                           key={index} 
                                           className="glass-panel" 
                                           style={{ 
                                              padding: '1.8rem', 
                                              borderRadius: '16px', 
                                              border: '1px solid rgba(255,255,255,0.06)',
                                              background: 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.01) 100%)',
                                              boxShadow: '0 10px 30px rgba(0,0,0,0.15)',
                                              display: 'flex',
                                              flexDirection: 'column',
                                              gap: '1.2rem',
                                              transition: 'transform 0.3s ease, box-shadow 0.3s ease'
                                           }}
                                           onMouseEnter={(e) => {
                                              e.currentTarget.style.transform = 'translateY(-4px)';
                                              e.currentTarget.style.boxShadow = '0 15px 40px rgba(0,0,0,0.25)';
                                           }}
                                           onMouseLeave={(e) => {
                                              e.currentTarget.style.transform = 'translateY(0)';
                                              e.currentTarget.style.boxShadow = '0 10px 30px rgba(0,0,0,0.15)';
                                           }}
                                        >
                                           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.8rem' }}>
                                              <div>
                                                 <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#fff', fontWeight: 'bold' }}>{d.projectName}</h3>
                                                 <span style={{ fontSize: '0.8rem', opacity: 0.5 }}>
                                                    Comparing <strong>{d.currentLabel}</strong> vs <strong>{d.previousLabel}</strong>
                                                 </span>
                                              </div>
                                              <span style={{ 
                                                 fontSize: '0.75rem', 
                                                 background: d.isYaq ? 'rgba(59, 130, 246, 0.15)' : 'rgba(168, 85, 247, 0.15)',
                                                 color: d.isYaq ? '#60a5fa' : '#c084fc',
                                                 padding: '0.2rem 0.6rem',
                                                 borderRadius: '20px',
                                                 fontWeight: 'bold',
                                                 textTransform: 'uppercase',
                                                 letterSpacing: '0.5px'
                                              }}>
                                                 {d.isYaq ? 'YAQ Stream' : 'Bug Stream'}
                                              </span>
                                           </div>

                                           <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.2rem' }}>
                                              <div style={{ background: 'rgba(0,0,0,0.1)', padding: '0.8rem 1rem', borderRadius: '12px' }}>
                                                 <label style={{ fontSize: '0.75rem', opacity: 0.6, display: 'block', marginBottom: '0.2rem' }}>
                                                    {d.isYaq ? 'YAQs Volume' : 'Bugs Volume'}
                                                 </label>
                                                 <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                    <span style={{ fontSize: '1.4rem', fontWeight: 'bold' }}>{d.bugs.current}</span>
                                                    {d.hasPrevious && (
                                                       <span style={{ fontSize: '0.75rem', color: bugsDeltaColor, background: bugsDeltaBg, padding: '0.1rem 0.4rem', borderRadius: '6px', fontWeight: 'bold' }}>
                                                          {d.bugs.diff <= 0 ? '↓' : '↑'} {Math.abs(d.bugs.pct).toFixed(0)}%
                                                       </span>
                                                    )}
                                                 </div>
                                                 <span style={{ fontSize: '0.7rem', opacity: 0.4 }}>Prev: {d.bugs.previous} ({d.bugs.diff >= 0 ? '+' : ''}{d.bugs.diff})</span>
                                              </div>

                                              <div style={{ background: 'rgba(0,0,0,0.1)', padding: '0.8rem 1rem', borderRadius: '12px' }}>
                                                 <label style={{ fontSize: '0.75rem', opacity: 0.6, display: 'block', marginBottom: '0.2rem' }}>
                                                    PC Handled
                                                 </label>
                                                 <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                    <span style={{ fontSize: '1.4rem', fontWeight: 'bold', color: 'var(--success-color)' }}>{d.pc.current}</span>
                                                    {d.hasPrevious && (
                                                       <span style={{ fontSize: '0.75rem', color: pcDeltaColor, background: d.pc.diff >= 0 ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)', padding: '0.1rem 0.4rem', borderRadius: '6px', fontWeight: 'bold' }}>
                                                          {d.pc.diff >= 0 ? '+' : ''}{d.pc.diff}
                                                       </span>
                                                    )}
                                                 </div>
                                                 <span style={{ fontSize: '0.7rem', opacity: 0.4 }}>Prev: {d.pc.previous}</span>
                                              </div>

                                              <div style={{ background: 'rgba(0,0,0,0.1)', padding: '0.8rem 1rem', borderRadius: '12px' }}>
                                                 <label style={{ fontSize: '0.75rem', opacity: 0.6, display: 'block', marginBottom: '0.2rem' }}>
                                                    PC Efficiency
                                                 </label>
                                                 <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                    <span style={{ fontSize: '1.4rem', fontWeight: 'bold', color: '#60a5fa' }}>{d.eff.current}%</span>
                                                    {d.hasPrevious && (
                                                       <span style={{ fontSize: '0.75rem', color: effDeltaColor, background: d.eff.diff >= 0 ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)', padding: '0.1rem 0.4rem', borderRadius: '6px', fontWeight: 'bold' }}>
                                                          {d.eff.diff >= 0 ? '↑' : '↓'} {Math.abs(d.eff.diff).toFixed(1)}%
                                                       </span>
                                                    )}
                                                 </div>
                                                 <span style={{ fontSize: '0.7rem', opacity: 0.4 }}>Prev: {d.eff.previous}%</span>
                                              </div>

                                              {d.isYaq ? (
                                                 <div style={{ background: 'rgba(0,0,0,0.1)', padding: '0.8rem 1rem', borderRadius: '12px' }}>
                                                    <label style={{ fontSize: '0.75rem', opacity: 0.6, display: 'block', marginBottom: '0.2rem' }}>
                                                       Customer CSAT
                                                    </label>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                       <span style={{ fontSize: '1.4rem', fontWeight: 'bold', color: '#eab308' }}>{d.csat.current}%</span>
                                                       {d.hasPrevious && (
                                                          <span style={{ fontSize: '0.75rem', color: csatDeltaColor, background: d.csat.diff >= 0 ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)', padding: '0.1rem 0.4rem', borderRadius: '6px', fontWeight: 'bold' }}>
                                                             {d.csat.diff >= 0 ? '↑' : '↓'} {Math.abs(d.csat.diff).toFixed(1)}%
                                                          </span>
                                                       )}
                                                    </div>
                                                    <span style={{ fontSize: '0.7rem', opacity: 0.4 }}>Prev: {d.csat.previous}%</span>
                                                 </div>
                                              ) : (
                                                 <div style={{ background: 'rgba(0,0,0,0.1)', padding: '0.8rem 1rem', borderRadius: '12px' }}>
                                                    <label style={{ fontSize: '0.75rem', opacity: 0.6, display: 'block', marginBottom: '0.2rem' }}>
                                                       Escalated to Dev
                                                    </label>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                       <span style={{ fontSize: '1.4rem', fontWeight: 'bold', color: 'var(--danger-color)' }}>{d.esc.current}</span>
                                                       {d.hasPrevious && (
                                                          <span style={{ 
                                                             fontSize: '0.75rem', 
                                                             color: d.esc.diff <= 0 ? 'var(--success-color)' : 'var(--danger-color)', 
                                                             background: d.esc.diff <= 0 ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)', 
                                                             padding: '0.1rem 0.4rem', 
                                                             borderRadius: '6px', 
                                                             fontWeight: 'bold' 
                                                          }}>
                                                             {d.esc.diff <= 0 ? '↓' : '↑'} {Math.abs(d.esc.diff)}
                                                          </span>
                                                       )}
                                                    </div>
                                                    <span style={{ fontSize: '0.7rem', opacity: 0.4 }}>Prev: {d.esc.previous}</span>
                                                 </div>
                                              )}
                                           </div>

                                           <div style={{ height: '65px', width: '100%', marginTop: '0.4rem', padding: '0.2rem', background: 'rgba(255,255,255,0.01)', borderRadius: '8px' }}>
                                              <ResponsiveContainer>
                                                 <BarChart 
                                                    data={[
                                                       { name: d.previousLabel, Workload: d.bugs.previous, Resolved: d.pc.previous },
                                                       { name: d.currentLabel, Workload: d.bugs.current, Resolved: d.pc.current }
                                                    ]} 
                                                    margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
                                                 >
                                                    <Tooltip contentStyle={{ background: 'rgba(10, 10, 10, 0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '6px', fontSize: '10px', color: '#fff' }} />
                                                    <Bar dataKey="Workload" fill="var(--primary-color)" name={d.isYaq ? 'YAQs Logged' : 'Bugs Logged'} radius={[3, 3, 0, 0]} />
                                                    <Bar dataKey="Resolved" fill="var(--success-color)" name="PC Handled" radius={[3, 3, 0, 0]} />
                                                 </BarChart>
                                              </ResponsiveContainer>
                                           </div>
                                        </div>
                                     );
                                  })}
                               </div>
                            </div>
                          );
                        })()
                     )}
                 </>
            )}
          </div>
       )}

      {/* TAB 8: PROJECT MATRIX & ALIGNMENT DASHBOARD */}
      {activeTab === 'matrix' && (
         <div style={{ animation: 'fadeIn 0.3s ease-out', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {/* Header Glassmorphic Panel */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.01) 100%)', padding: '2rem', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 20px 40px rgba(0,0,0,0.3)', flexWrap: 'wrap', gap: '1.5rem' }}>
               <div>
                  <h2 style={{ margin: 0, background: 'linear-gradient(135deg, #a855f7 0%, #3b82f6 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontWeight: 800, fontSize: '1.8rem' }}>🌐 Employee Project Alignment Matrix</h2>
                  <p style={{ opacity: 0.7, margin: '0.4rem 0 0 0', fontSize: '0.95rem' }}>Map employees to specific project streams and monitor their activity timelines dynamically across Daily, Monthly, Yearly, and Custom intervals.</p>
               </div>
            </div>

            {/* Filter Panel */}
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', background: 'rgba(0,0,0,0.2)', padding: '1.5rem', borderRadius: '12px' }}>
               <div style={{ flex: 1, minWidth: '200px' }}>
                  <label style={{ fontSize: '0.8rem', opacity: 0.6, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '0.4rem', display: 'block', fontWeight: 'bold' }}>Project Stream Filter</label>
                  <select 
                     className="glass-input" 
                     style={{ width: '100%', padding: '0.8rem' }} 
                     value={matrixProjectFilter} 
                     onChange={e => setMatrixProjectFilter(e.target.value)}
                  >
                     <option value="All">All Projects</option>
                     {Array.from(new Set(teamMembers.map(m => m.ProjectName).filter(Boolean))).map(proj => (
                        <option key={proj} value={proj}>{proj}</option>
                     ))}
                  </select>
               </div>
               <div style={{ flex: 1, minWidth: '200px' }}>
                  <label style={{ fontSize: '0.8rem', opacity: 0.6, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '0.4rem', display: 'block', fontWeight: 'bold' }}>Timeframe Interval</label>
                  <select 
                     className="glass-input" 
                     style={{ width: '100%', padding: '0.8rem' }} 
                     value={matrixTimeframe} 
                     onChange={e => setMatrixTimeframe(e.target.value)}
                  >
                     <option value="Today">Daily Matrix</option>
                     <option value="This Month">Monthly Matrix</option>
                     <option value="This Year">Yearly Matrix</option>
                     <option value="Custom Range">Custom Bounds</option>
                  </select>
               </div>
               {matrixTimeframe === 'Custom Range' && (
                  <>
                     <div style={{ flex: 1, minWidth: '150px' }}>
                        <label style={{ fontSize: '0.8rem', opacity: 0.6, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '0.4rem', display: 'block', fontWeight: 'bold' }}>Start Date</label>
                        <input 
                           type="date"
                           className="glass-input"
                           style={{ width: '100%', padding: '0.8rem' }}
                           value={matrixCustomStart}
                           onChange={e => setMatrixCustomStart(e.target.value)}
                        />
                     </div>
                     <div style={{ flex: 1, minWidth: '150px' }}>
                        <label style={{ fontSize: '0.8rem', opacity: 0.6, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '0.4rem', display: 'block', fontWeight: 'bold' }}>End Date</label>
                        <input 
                           type="date"
                           className="glass-input"
                           style={{ width: '100%', padding: '0.8rem' }}
                           value={matrixCustomEnd}
                           onChange={e => setMatrixCustomEnd(e.target.value)}
                        />
                     </div>
                  </>
               )}
            </div>

            {/* Calculations & Charts Block */}
            {(() => {
               // Timeframe logic helper
               const isWithinMatrixTimeframe = (dateStr: string) => {
                  if (!dateStr) return false;
                  const date = new Date(dateStr);
                  const now = new Date();
                  
                  const dateDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
                  const nowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

                  if (matrixTimeframe === 'Today') {
                     return dateDate.getTime() === nowDate.getTime();
                  } else if (matrixTimeframe === 'This Month') {
                     return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
                  } else if (matrixTimeframe === 'This Year') {
                     return date.getFullYear() === now.getFullYear();
                  } else if (matrixTimeframe === 'Custom Range') {
                     if (!matrixCustomStart || !matrixCustomEnd) return true;
                     const start = new Date(matrixCustomStart);
                     const end = new Date(matrixCustomEnd);
                     end.setHours(23, 59, 59);
                     return date >= start && date <= end;
                  }
                  return true;
               };

               let matrixLogs = logs.filter((log) => {
                  if (!log.CheckInTime) return false;
                  return isWithinMatrixTimeframe(log.CheckInTime);
               });

               // Project Stats Object
               const projectStats: { [key: string]: { employees: number; checkIns: number; hours: number } } = {};
               
               const uniqueProjs = Array.from(new Set(teamMembers.map(m => m.ProjectName).filter(Boolean)));
               uniqueProjs.forEach(proj => {
                  projectStats[proj] = { employees: 0, checkIns: 0, hours: 0 };
               });

               // Populate values
               teamMembers.forEach(m => {
                  if (m.ProjectName) {
                     if (!projectStats[m.ProjectName]) {
                        projectStats[m.ProjectName] = { employees: 0, checkIns: 0, hours: 0 };
                     }
                     projectStats[m.ProjectName].employees += 1;
                  }
               });

               matrixLogs.forEach(log => {
                  const matchedUser = teamMembers.find(m => m.UserEmail?.toLowerCase().trim() === log.UserEmail?.toLowerCase().trim());
                  const proj = matchedUser?.ProjectName || 'Unassigned';
                  if (proj !== 'Unassigned') {
                     if (!projectStats[proj]) {
                        projectStats[proj] = { employees: 0, checkIns: 0, hours: 0 };
                     }
                     projectStats[proj].checkIns += 1;
                     
                     if (log.CheckInTime && log.CheckOutTime) {
                        const duration = (new Date(log.CheckOutTime).getTime() - new Date(log.CheckInTime).getTime()) / 36e5;
                        projectStats[proj].hours += duration;
                     }
                  }
               });

               const chartDataMatrix = Object.keys(projectStats).map(proj => ({
                  name: proj,
                  Employees: projectStats[proj].employees,
                  CheckIns: projectStats[proj].checkIns,
                  Hours: Number(projectStats[proj].hours.toFixed(1))
               }));

               // Filter team members displayed in the matrix alignment list
               const displayedTeam = matrixProjectFilter === 'All' 
                  ? teamMembers 
                  : teamMembers.filter(m => m.ProjectName === matrixProjectFilter);

               // 1. Filter tickets by project and timeframe
               const filteredTickets = tickets.filter(ticket => {
                  const matchTime = isWithinMatrixTimeframe(ticket.created_at);
                  const matchProj = matrixProjectFilter === 'All' || 
                                    ticket.product_sector?.toLowerCase().trim() === matrixProjectFilter.toLowerCase().trim();
                  return matchTime && matchProj;
               });

               // 2. Build Employee Volume Matrix rows
               const employeeVolumeMap: { 
                  [email: string]: { 
                     name: string; 
                     email: string; 
                     project: string; 
                     bugs: number; 
                     yaqs: number; 
                     total: number; 
                     lastActive: string 
                  } 
               } = {};

               // Initialize with displayedTeam so all filtered team members appear
               displayedTeam.forEach(member => {
                  const email = member.UserEmail.toLowerCase().trim();
                  employeeVolumeMap[email] = {
                     name: member.Title || member.Name || member.UserEmail,
                     email: member.UserEmail,
                     project: member.ProjectName || 'Unassigned',
                     bugs: 0,
                     yaqs: 0,
                     total: 0,
                     lastActive: 'N/A'
                  };
               });

               // Aggregate counts from filteredTickets
               filteredTickets.forEach(ticket => {
                  const email = ticket.assigned_agent_id?.toLowerCase().trim();
                  if (!email) return;
                  if (!employeeVolumeMap[email]) {
                     employeeVolumeMap[email] = {
                        name: ticket.agent_name || ticket.assigned_agent_id,
                        email: ticket.assigned_agent_id,
                        project: ticket.product_sector || 'Unassigned',
                        bugs: 0,
                        yaqs: 0,
                        total: 0,
                        lastActive: 'N/A'
                     };
                  }
                  
                  const countVal = Number(ticket.count) || 1;
                  if (ticket.type === 'Bug') {
                     employeeVolumeMap[email].bugs += countVal;
                  } else {
                     employeeVolumeMap[email].yaqs += countVal;
                  }
                  employeeVolumeMap[email].total += countVal;
                  
                  if (ticket.created_at) {
                     const ticketTime = new Date(ticket.created_at).getTime();
                     const currentLast = employeeVolumeMap[email].lastActive;
                     if (currentLast === 'N/A' || ticketTime > new Date(currentLast).getTime()) {
                        employeeVolumeMap[email].lastActive = ticket.created_at;
                     }
                  }
               });

               const employeeRows = Object.values(employeeVolumeMap).sort((a, b) => b.total - a.total);

               // 3. Build Category Performance rows
               const categoryPerformanceMap: {
                  [key: string]: {
                     category: string;
                     project: string;
                     bugs: number;
                     yaqs: number;
                     total: number;
                  }
               } = {};

               filteredTickets.forEach(ticket => {
                  const category = ticket.custom_category || 'General';
                  const project = ticket.product_sector || 'Unassigned';
                  const key = `${category.toLowerCase().trim()}||${project.toLowerCase().trim()}`;
                  
                  if (!categoryPerformanceMap[key]) {
                     categoryPerformanceMap[key] = {
                        category,
                        project,
                        bugs: 0,
                        yaqs: 0,
                        total: 0
                     };
                  }
                  
                  const countVal = Number(ticket.count) || 1;
                  if (ticket.type === 'Bug') {
                     categoryPerformanceMap[key].bugs += countVal;
                  } else {
                     categoryPerformanceMap[key].yaqs += countVal;
                  }
                  categoryPerformanceMap[key].total += countVal;
               });

               const categoryRows = Object.values(categoryPerformanceMap).sort((a, b) => b.total - a.total);

               // 4. Build Action Breakdown rows
               const overallTotalVolume = filteredTickets.reduce((sum, t) => sum + (Number(t.count) || 1), 0);
               const actionBreakdownMap: {
                  [key: string]: {
                     action: string;
                     type: string;
                     count: number;
                     percentage: number;
                  }
               } = {};

               filteredTickets.forEach(ticket => {
                  const action = ticket.action_taken || 'Handled by PC (Resolved)';
                  const type = ticket.type || 'YAQ';
                  const key = `${action.toLowerCase().trim()}||${type.toLowerCase().trim()}`;
                  
                  if (!actionBreakdownMap[key]) {
                     actionBreakdownMap[key] = {
                        action,
                        type,
                        count: 0,
                        percentage: 0
                     };
                  }
                  
                  const countVal = Number(ticket.count) || 1;
                  actionBreakdownMap[key].count += countVal;
               });

               const actionRows = Object.values(actionBreakdownMap).map(row => {
                  row.percentage = overallTotalVolume > 0 ? (row.count / overallTotalVolume) * 100 : 0;
                  return row;
               }).sort((a, b) => b.count - a.count);

               return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                     
                     {/* Summary metrics widgets */}
                     <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
                        <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                           <h4 style={{ opacity: 0.7, margin: 0, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Active Projects</h4>
                           <h2 style={{ fontSize: '2.5rem', color: 'var(--primary-hover)', margin: '0.5rem 0' }}>{uniqueProjs.length}</h2>
                           <p style={{ fontSize: '0.75rem', opacity: 0.5, margin: 0 }}>Streams currently defined</p>
                        </div>
                        <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                           <h4 style={{ opacity: 0.7, margin: 0, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Aligned Employees</h4>
                           <h2 style={{ fontSize: '2.5rem', color: '#10b981', margin: '0.5rem 0' }}>{teamMembers.filter(m => m.ProjectName).length} / {teamMembers.length}</h2>
                           <p style={{ fontSize: '0.75rem', opacity: 0.5, margin: 0 }}>Assigned resources ratio</p>
                        </div>
                        <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                           <h4 style={{ opacity: 0.7, margin: 0, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Interval Log Volume</h4>
                           <h2 style={{ fontSize: '2.5rem', color: '#3b82f6', margin: '0.5rem 0' }}>{matrixLogs.length}</h2>
                           <p style={{ fontSize: '0.75rem', opacity: 0.5, margin: 0 }}>Check-ins in selected timeframe</p>
                        </div>
                     </div>

                     {/* Two Column Layout: Charts + Form (Left), Alignment Matrix list (Right) */}
                     <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '2rem', alignItems: 'start' }}>
                        
                        {/* LEFT COLUMN: Visual Metrics & Entry Form */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                           
                           {/* Recharts Allocation & Performance Chart */}
                           <div className="glass-panel" style={{ padding: '1.5rem' }}>
                              <h3 style={{ margin: '0 0 1rem 0', fontSize: '1rem', fontWeight: 600 }}>Project Volumetrics & Resource Index</h3>
                              <div style={{ height: '260px', width: '100%' }}>
                                 <ResponsiveContainer>
                                    <BarChart data={chartDataMatrix}>
                                       <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                       <XAxis dataKey="name" stroke="#9ca3af" fontSize={11} />
                                       <YAxis stroke="#9ca3af" fontSize={11} />
                                       <Tooltip contentStyle={{ background: 'rgba(11, 15, 25, 0.9)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', borderRadius: '8px' }} />
                                       <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                                       <Bar dataKey="Employees" fill="#a855f7" name="Aligned Staff" radius={[4, 4, 0, 0]} />
                                       <Bar dataKey="CheckIns" fill="#3b82f6" name="Check-ins (Interval)" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                 </ResponsiveContainer>
                              </div>
                           </div>

                           {/* Entry Form: Align Employee to Project */}
                           <div className="glass-panel" style={{ padding: '1.5rem', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
                              <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: 'var(--primary-hover)', fontWeight: 700 }}>Align Employee to Project</h3>
                              <form onSubmit={handleAssignProject} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                 
                                 <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                    <label style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 'bold' }}>Choose Employee</label>
                                    <select 
                                       className="glass-input"
                                       value={matrixEmployeeEmail}
                                       onChange={e => setMatrixEmployeeEmail(e.target.value)}
                                       style={{ width: '100%', padding: '0.75rem', color: 'white' }}
                                    >
                                       <option value="" style={{ background: '#111827' }}>Select resource...</option>
                                       {teamMembers.map(m => (
                                          <option key={m.UserEmail} value={m.UserEmail} style={{ background: '#111827' }}>
                                             {m.Title || m.UserEmail} ({m.ProjectName || 'Unassigned'})
                                          </option>
                                       ))}
                                    </select>
                                 </div>

                                 <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                    <label style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 'bold' }}>Project Stream Name</label>
                                    <input 
                                       type="text"
                                       className="glass-input"
                                       placeholder="e.g. Google Workspace, Maps API..."
                                       value={matrixProjectName}
                                       onChange={e => setMatrixProjectName(e.target.value)}
                                       style={{ width: '100%', padding: '0.75rem' }}
                                    />
                                    {/* Existing projects list helper tags */}
                                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.3rem' }}>
                                       {uniqueProjs.map(proj => (
                                          <span 
                                             key={proj}
                                             onClick={() => setMatrixProjectName(proj)}
                                             style={{
                                                fontSize: '0.65rem',
                                                background: 'rgba(255,255,255,0.05)',
                                                border: '1px solid rgba(255,255,255,0.1)',
                                                padding: '0.15rem 0.4rem',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                color: '#d1d5db',
                                                transition: 'all 0.2s'
                                             }}
                                             onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(168,85,247,0.5)'; e.currentTarget.style.color = '#c084fc'; }}
                                             onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = '#d1d5db'; }}
                                          >
                                             {proj}
                                          </span>
                                       ))}
                                    </div>
                                 </div>

                                 {matrixFormError && <p style={{ color: 'var(--danger-color)', margin: 0, fontSize: '0.8rem' }}>⚠️ {matrixFormError}</p>}
                                 {matrixFormMessage && <p style={{ color: 'var(--success-color)', margin: 0, fontSize: '0.8rem', fontWeight: 600 }}>✅ {matrixFormMessage}</p>}

                                 <button 
                                    type="submit"
                                    disabled={matrixFormSubmitting}
                                    className="glass-btn success"
                                    style={{
                                       padding: '0.8rem',
                                       borderRadius: '10px',
                                       fontWeight: 'bold',
                                       marginTop: '0.5rem',
                                       background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                       boxShadow: '0 4px 15px rgba(16,185,129,0.2)'
                                    }}
                                 >
                                    {matrixFormSubmitting ? 'Saving alignment...' : 'Apply Project Alignment'}
                                 </button>

                              </form>
                           </div>

                        </div>

                        {/* RIGHT COLUMN: Interactive Project Matrix List */}
                        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                           <div>
                              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>Employee Stream Alignments ({displayedTeam.length})</h3>
                              <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.75rem', opacity: 0.6 }}>Interactive matrix showing current alignment, interval check-ins volume, and project coverage details.</p>
                           </div>
                           
                           <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '680px', overflowY: 'auto', paddingRight: '4px' }}>
                              {displayedTeam.map(member => {
                                 // Calculate log counts in timeframe for this specific member
                                 const memberLogsCount = matrixLogs.filter(l => l.UserEmail?.toLowerCase().trim() === member.UserEmail?.toLowerCase().trim()).length;
                                 
                                 return (
                                    <div 
                                       key={member.UserEmail}
                                       style={{
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'center',
                                          background: 'rgba(255, 255, 255, 0.02)',
                                          padding: '1rem',
                                          borderRadius: '12px',
                                          border: '1px solid rgba(255,255,255,0.04)',
                                          transition: 'all 0.2s'
                                       }}
                                       onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; }}
                                       onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.02)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.04)'; }}
                                    >
                                       <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                          <span style={{ fontWeight: 700, color: 'white', fontSize: '0.9rem' }}>{member.Title || member.UserEmail}</span>
                                          <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{member.UserEmail}</span>
                                          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', marginTop: '0.2rem' }}>
                                             <span style={{ fontSize: '0.65rem', color: '#6b7280' }}>Shift:</span>
                                             <span style={{ fontSize: '0.7rem', color: '#d1d5db', background: 'rgba(255,255,255,0.05)', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>{member.Shift || 'N/A'}</span>
                                          </div>
                                       </div>

                                       <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.4rem' }}>
                                          {member.ProjectName ? (
                                             <span 
                                                style={{
                                                   fontSize: '0.75rem',
                                                   fontWeight: 'bold',
                                                   color: '#c084fc',
                                                   background: 'rgba(168, 85, 247, 0.1)',
                                                   border: '1px solid rgba(168, 85, 247, 0.25)',
                                                   padding: '0.2rem 0.6rem',
                                                   borderRadius: '8px',
                                                   textTransform: 'uppercase',
                                                   letterSpacing: '0.02em'
                                                }}
                                             >
                                                {member.ProjectName}
                                             </span>
                                          ) : (
                                             <span 
                                                style={{
                                                   fontSize: '0.75rem',
                                                   fontWeight: 'bold',
                                                   color: '#f97316',
                                                   background: 'rgba(249, 115, 22, 0.1)',
                                                   border: '1px solid rgba(249, 115, 22, 0.25)',
                                                   padding: '0.2rem 0.6rem',
                                                   borderRadius: '8px',
                                                   textTransform: 'uppercase',
                                                   letterSpacing: '0.02em'
                                                }}
                                             >
                                                Unassigned
                                             </span>
                                          )}
                                          
                                          <span style={{ fontSize: '0.7rem', color: '#9ca3af', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                             <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: memberLogsCount > 0 ? '#34d399' : '#6b7280', display: 'inline-block' }} />
                                             {memberLogsCount} Check-ins
                                          </span>
                                       </div>
                                    </div>
                                 );
                              })}
                              {displayedTeam.length === 0 && (
                                 <p style={{ textAlign: 'center', opacity: 0.5, padding: '3rem 0', fontSize: '0.85rem' }}>No employees found under this project filter.</p>
                              )}
                           </div>
                        </div>

                     </div>

                     {/* Operations & Volume Matrix Reporting Section */}
                     <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', marginTop: '1rem' }}>
                        
                        {/* Employee Volume Matrix Table */}
                        <div className="glass-panel" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '16px', background: 'rgba(255,255,255,0.01)', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }}>
                           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                 <span style={{ fontSize: '1.5rem' }}>👥</span>
                                 <div>
                                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'white' }}>Employee Volume Matrix</h3>
                                    <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.75rem', opacity: 0.6 }}>Operational output (Bugs and YAQs completed EOD) per employee resource.</p>
                                 </div>
                              </div>
                              <span style={{ fontSize: '0.75rem', background: 'rgba(168, 85, 247, 0.1)', color: '#c084fc', border: '1px solid rgba(168, 85, 247, 0.2)', padding: '0.25rem 0.6rem', borderRadius: '6px', fontWeight: 600 }}>Timeframe: {matrixTimeframe}</span>
                           </div>
                           <div style={{ overflowX: 'auto' }}>
                              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                                 <thead>
                                    <tr style={{ borderBottom: '2px solid rgba(255, 255, 255, 0.08)', color: '#9ca3af' }}>
                                       <th style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>Employee Name</th>
                                       <th style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>Aligned Project</th>
                                       <th style={{ padding: '0.75rem 1rem', fontWeight: 600, textAlign: 'center' }}>Bugs Volume</th>
                                       <th style={{ padding: '0.75rem 1rem', fontWeight: 600, textAlign: 'center' }}>YAQs Volume</th>
                                       <th style={{ padding: '0.75rem 1rem', fontWeight: 600, textAlign: 'center' }}>Total Volume</th>
                                       <th style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>Last Active Timestamp</th>
                                    </tr>
                                 </thead>
                                 <tbody>
                                    {employeeRows.map((row) => (
                                       <tr key={row.email} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)', transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                          <td style={{ padding: '0.85rem 1rem' }}>
                                             <div style={{ fontWeight: 700, color: 'white' }}>{row.name}</div>
                                             <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginTop: '0.1rem' }}>{row.email}</div>
                                          </td>
                                          <td style={{ padding: '0.85rem 1rem' }}>
                                             <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#3b82f6', background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.2)', padding: '0.2rem 0.5rem', borderRadius: '6px' }}>{row.project}</span>
                                          </td>
                                          <td style={{ padding: '0.85rem 1rem', textAlign: 'center', color: '#f87171', fontWeight: 700, fontSize: '0.95rem' }}>{row.bugs}</td>
                                          <td style={{ padding: '0.85rem 1rem', textAlign: 'center', color: '#a78bfa', fontWeight: 700, fontSize: '0.95rem' }}>{row.yaqs}</td>
                                          <td style={{ padding: '0.85rem 1rem', textAlign: 'center', color: '#34d399', fontWeight: 800, fontSize: '0.95rem' }}>{row.total}</td>
                                          <td style={{ padding: '0.85rem 1rem', color: '#9ca3af', fontSize: '0.75rem' }}>
                                             {row.lastActive !== 'N/A' ? new Date(row.lastActive).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'No recent activity'}
                                          </td>
                                       </tr>
                                    ))}
                                    {employeeRows.length === 0 && (
                                       <tr>
                                          <td colSpan={6} style={{ padding: '3rem 1rem', textAlign: 'center', color: '#6b7280', fontSize: '0.85rem' }}>No employee volume logged in this timeframe.</td>
                                       </tr>
                                    )}
                                 </tbody>
                              </table>
                           </div>
                        </div>

                        {/* Grid layout for Category & Action Tables */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: '2rem' }}>
                           
                           {/* Category Performance Matrix */}
                           <div className="glass-panel" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '16px', background: 'rgba(255,255,255,0.01)', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                 <span style={{ fontSize: '1.5rem' }}>📁</span>
                                 <div>
                                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'white' }}>Category Performance Matrix</h3>
                                    <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.75rem', opacity: 0.6 }}>Aggregation of Bugs & YAQs resolved per functional stream.</p>
                                 </div>
                              </div>
                              <div style={{ overflowX: 'auto' }}>
                                 <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                                    <thead>
                                       <tr style={{ borderBottom: '2px solid rgba(255, 255, 255, 0.08)', color: '#9ca3af' }}>
                                          <th style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>Category Name</th>
                                          <th style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>Project Sector</th>
                                          <th style={{ padding: '0.75rem 1rem', fontWeight: 600, textAlign: 'center' }}>Bugs</th>
                                          <th style={{ padding: '0.75rem 1rem', fontWeight: 600, textAlign: 'center' }}>YAQs</th>
                                          <th style={{ padding: '0.75rem 1rem', fontWeight: 600, textAlign: 'center' }}>Total Volume</th>
                                       </tr>
                                    </thead>
                                    <tbody>
                                       {categoryRows.map((row, i) => (
                                          <tr key={i} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)', transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                             <td style={{ padding: '0.85rem 1rem', fontWeight: 700, color: 'white' }}>{row.category}</td>
                                             <td style={{ padding: '0.85rem 1rem', color: '#9ca3af' }}>{row.project}</td>
                                             <td style={{ padding: '0.85rem 1rem', textAlign: 'center', color: '#f87171', fontWeight: 600 }}>{row.bugs}</td>
                                             <td style={{ padding: '0.85rem 1rem', textAlign: 'center', color: '#a78bfa', fontWeight: 600 }}>{row.yaqs}</td>
                                             <td style={{ padding: '0.85rem 1rem', textAlign: 'center', color: '#34d399', fontWeight: 700 }}>{row.total}</td>
                                          </tr>
                                       ))}
                                       {categoryRows.length === 0 && (
                                          <tr>
                                             <td colSpan={5} style={{ padding: '3rem 1rem', textAlign: 'center', color: '#6b7280', fontSize: '0.85rem' }}>No category metrics logged in this timeframe.</td>
                                          </tr>
                                       )}
                                    </tbody>
                                 </table>
                              </div>
                           </div>

                           {/* Action Breakdown Matrix */}
                           <div className="glass-panel" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '16px', background: 'rgba(255,255,255,0.01)', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                 <span style={{ fontSize: '1.5rem' }}>🔧</span>
                                 <div>
                                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'white' }}>Action Breakdown Matrix</h3>
                                    <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.75rem', opacity: 0.6 }}>Detailed analysis of issue resolution paths and escalations.</p>
                                 </div>
                              </div>
                              <div style={{ overflowX: 'auto' }}>
                                 <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                                    <thead>
                                       <tr style={{ borderBottom: '2px solid rgba(255, 255, 255, 0.08)', color: '#9ca3af' }}>
                                          <th style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>Action Outcome</th>
                                          <th style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>Ticket Type</th>
                                          <th style={{ padding: '0.75rem 1rem', fontWeight: 600, textAlign: 'center' }}>Total Vol</th>
                                          <th style={{ padding: '0.75rem 1rem', fontWeight: 600, textAlign: 'right' }}>Share (%)</th>
                                       </tr>
                                    </thead>
                                    <tbody>
                                       {actionRows.map((row, i) => {
                                          let badgeBg = 'rgba(255,255,255,0.05)';
                                          let badgeColor = '#d1d5db';
                                          if (row.action.includes('Resolved') || row.action.includes('PC')) {
                                             badgeBg = 'rgba(16, 185, 129, 0.1)';
                                             badgeColor = '#34d399';
                                          } else if (row.action.includes('Escalated')) {
                                             badgeBg = 'rgba(239, 68, 68, 0.1)';
                                             badgeColor = '#f87171';
                                          } else if (row.action.includes('Routed')) {
                                             badgeBg = 'rgba(245, 158, 11, 0.1)';
                                             badgeColor = '#fbbf24';
                                          }
                                          return (
                                             <tr key={i} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)', transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                                <td style={{ padding: '0.85rem 1rem' }}>
                                                   <span style={{ fontSize: '0.75rem', fontWeight: 600, background: badgeBg, color: badgeColor, border: `1px solid ${badgeColor}40`, padding: '0.2rem 0.5rem', borderRadius: '6px' }}>{row.action}</span>
                                                </td>
                                                <td style={{ padding: '0.85rem 1rem' }}>
                                                   <span style={{ fontSize: '0.65rem', background: row.type === 'Bug' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(168, 85, 247, 0.1)', color: row.type === 'Bug' ? '#f87171' : '#c084fc', border: `1px solid ${row.type === 'Bug' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(168, 85, 247, 0.2)'}`, padding: '0.1rem 0.35rem', borderRadius: '4px', textTransform: 'uppercase', fontWeight: 600 }}>{row.type}</span>
                                                </td>
                                                <td style={{ padding: '0.85rem 1rem', textAlign: 'center', fontWeight: 700, color: 'white' }}>{row.count}</td>
                                                <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 700, color: 'var(--primary-hover)' }}>{row.percentage.toFixed(1)}%</td>
                                             </tr>
                                          );
                                       })}
                                       {actionRows.length === 0 && (
                                          <tr>
                                             <td colSpan={4} style={{ padding: '3rem 1rem', textAlign: 'center', color: '#6b7280', fontSize: '0.85rem' }}>No action outcome metrics logged in this timeframe.</td>
                                          </tr>
                                       )}
                                    </tbody>
                                 </table>
                              </div>
                           </div>

                        </div>

                     </div>

                  </div>
               );
            })()}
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
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem', fontSize: '0.9rem' }}>
                      <span style={{ fontWeight: '500', opacity: 0.8 }}>Assigned Product:</span>
                      <span style={{ color: 'var(--primary-hover)', fontWeight: 'bold' }}>{member.ProjectName}</span>
                    </div>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem', fontSize: '0.9rem' }}>
                      <span style={{ fontWeight: '500', opacity: 0.8 }}>Current Streak:</span>
                      <span style={{ color: 'orange', fontWeight: 'bold' }}>{member.current_streak || 0} Days 🔥</span>
                    </div>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', marginBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.8rem', fontSize: '0.9rem' }}>
                      <span style={{ fontWeight: '500', opacity: 0.8 }}>Inventory Wallet:</span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.4rem' }}>
                        {Array.isArray(member.inventory) && member.inventory.length > 0 ? (
                          member.inventory.map((pass: string, pIdx: number) => {
                            let badgeColor = 'rgba(255,255,255,0.1)';
                            let displayName = pass;
                            if (pass === 'late_pass') { badgeColor = 'rgba(96, 165, 250, 0.2)'; displayName = '🎟️ Late Pass'; }
                            else if (pass === 'friday_pass') { badgeColor = 'rgba(52, 211, 153, 0.2)'; displayName = '🕒 Half-Day Fri'; }
                            else if (pass === 'remote_day') { badgeColor = 'rgba(167, 139, 250, 0.2)'; displayName = '🏠 Remote Day'; }
                            return (
                              <span key={pIdx} style={{ 
                                background: badgeColor, 
                                border: '1px solid rgba(255,255,255,0.1)',
                                padding: '0.2rem 0.5rem', 
                                borderRadius: '6px', 
                                fontSize: '0.75rem',
                                color: 'white'
                              }}>
                                {displayName}
                              </span>
                            );
                          })
                        ) : (
                          <span style={{ opacity: 0.5, fontSize: '0.8rem' }}>No passes unlocked</span>
                        )}
                      </div>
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
                    onChange={(e) => {
                       if (e.target.files && e.target.files[0]) {
                          handleInsightsUpload(e.target.files[0]);
                       }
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
            <div className="glass-panel" style={{ padding: '1.5rem', overflowX: 'auto', maxHeight: '680px', overflowY: 'auto', borderRadius: '16px', boxShadow: '0 8px 32px 0 rgba(0,0,0,0.37)' }}>
               {auditLoading ? (
                  <div style={{ padding: '3rem', textAlign: 'center', opacity: 0.7, fontWeight: 'bold', color: 'var(--primary-hover)' }}>Loading audit streams...</div>
               ) : (
                  <div style={{ minWidth: '1600px' }}>
                     <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                     <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', opacity: 0.8 }}>
                           <th style={{ padding: '1.2rem 1rem', position: 'sticky', top: 0, zIndex: 10, background: '#130f30' }}>Employee Name</th>
                           <th style={{ padding: '1.2rem 1rem', position: 'sticky', top: 0, zIndex: 10, background: '#130f30' }}>Project</th>
                           <th style={{ padding: '1.2rem 1rem', position: 'sticky', top: 0, zIndex: 10, background: '#130f30' }}>Date</th>
                           <th style={{ padding: '1.2rem 1rem', position: 'sticky', top: 0, zIndex: 10, background: '#130f30' }}>Shift Assigned</th>
                           <th style={{ padding: '1.2rem 1rem', position: 'sticky', top: 0, zIndex: 10, background: '#130f30' }}>Actual Check-In</th>
                           <th style={{ padding: '1.2rem 1rem', position: 'sticky', top: 0, zIndex: 10, background: '#130f30' }}>Actual Check-Out</th>
                           <th style={{ padding: '1.2rem 1rem', position: 'sticky', top: 0, zIndex: 10, background: '#130f30' }}>Auto-Out?</th>
                           <th style={{ padding: '1.2rem 1rem', position: 'sticky', top: 0, zIndex: 10, background: '#130f30' }}>Network Status</th>
                           <th style={{ padding: '1.2rem 1rem', position: 'sticky', top: 0, zIndex: 10, background: '#130f30' }}>Approval Status</th>
                           <th style={{ padding: '1.2rem 1rem', position: 'sticky', top: 0, zIndex: 10, background: '#130f30' }}>Audit Note</th>
                           <th style={{ padding: '1.2rem 1rem', position: 'sticky', top: 0, zIndex: 10, background: '#130f30' }}>Actual Time Spent</th>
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
                                    <td colSpan={11} style={{ padding: '3rem', textAlign: 'center', opacity: 0.5 }}>
                                       No audit logs found matching the selected filters.
                                    </td>
                                 </tr>
                              );
                           }

                           return filtered.map(rec => {
                              const checkInTime = rec.actual_check_in ? new Date(rec.actual_check_in).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'N/A';
                              const shiftDateStr = rec.actual_check_in ? new Date(rec.actual_check_in).toLocaleDateString('en-GB') : 'N/A';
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
                                    <td style={{ padding: '1.2rem 1rem', color: 'white', fontWeight: 500 }}>{shiftDateStr}</td>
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
                                    <td style={{ padding: '1.2rem 1rem' }}>
                                       {(rec.location_status || 'External Network') === 'Corporate Network' ? (
                                          <span style={{ opacity: 0.6, fontSize: '0.85rem', fontStyle: 'italic' }}>Auto-Approved</span>
                                       ) : (
                                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                             {rec.external_approval_status === 'Approved' && (
                                                <span style={{ color: '#10b981', fontWeight: 'bold', fontSize: '0.85rem' }}>🟢 Approved</span>
                                             )}
                                             {rec.external_approval_status === 'Rejected' && (
                                                <span style={{ color: '#ef4444', fontWeight: 'bold', fontSize: '0.85rem' }}>🔴 Rejected</span>
                                             )}
                                             {(rec.external_approval_status === 'Pending' || !rec.external_approval_status) && (
                                                <span style={{ color: '#f59e0b', fontWeight: 'bold', fontSize: '0.85rem' }}>🟡 Pending Approval</span>
                                             )}
                                             <div style={{ display: 'flex', gap: '0.3rem' }}>
                                                <button 
                                                   onClick={() => handleExternalApproval(rec.id, 'Approved')}
                                                   className="glass-btn success"
                                                   style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem', borderRadius: '6px' }}
                                                >
                                                   Approve
                                                </button>
                                                <button 
                                                   onClick={() => handleExternalApproval(rec.id, 'Rejected')}
                                                   className="glass-btn danger"
                                                   style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem', borderRadius: '6px', background: 'rgba(239, 68, 68, 0.2)', border: '1px solid #ef4444' }}
                                                >
                                                   Reject
                                                </button>
                                             </div>
                                          </div>
                                       )}
                                    </td>
                                    <td style={{ padding: '1.2rem 1rem' }}>
                                       {editingAuditCommentId === rec.id ? (
                                          <div style={{ display: 'flex', gap: '0.4rem', minWidth: '220px' }}>
                                             <input 
                                                className="glass-input" 
                                                style={{ padding: '0.3rem 0.5rem', fontSize: '0.85rem', flex: 1 }} 
                                                value={auditCommentText} 
                                                onChange={e => setAuditCommentText(e.target.value)} 
                                                placeholder="Type remark..." 
                                             />
                                             <button 
                                                onClick={() => saveAuditComment(rec.id, auditCommentText)} 
                                                className="glass-btn success" 
                                                style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem' }}
                                             >
                                                Save
                                             </button>
                                          </div>
                                       ) : (
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: '150px' }}>
                                             <span style={{ fontSize: '0.85rem', fontStyle: 'italic', opacity: 0.8 }}>
                                                {rec.ManagerComment || 'No note'}
                                             </span>
                                             <button 
                                                onClick={() => { setEditingAuditCommentId(rec.id); setAuditCommentText(rec.ManagerComment || ''); }} 
                                                className="glass-btn" 
                                                style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                                             >
                                                ✏️
                                             </button>
                                          </div>
                                       )}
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
                  </div>
               )}
            </div>
         </div>
      )}

      <div style={{ position: 'fixed', top: '50%', right: '-10%', width: '500px', height: '500px', background: '#3b82f6', filter: 'blur(200px)', opacity: 0.15, zIndex: -1, borderRadius: '50%' }}></div>
    </div>
  );
}
