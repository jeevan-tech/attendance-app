import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// Enforce dynamic routing to bypass aggressive Next.js App Router caching
export const dynamic = 'force-dynamic';

const superAdmins = [
  'kanwar.manish@movate.com',
  'baliji.jeevansaisantosh@movate.com',
  'rajsekhar.komaravelly@movate.com',
  'venkat.singamareddy@movate.com'
];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');

    if (!email) {
      return NextResponse.json(
        { success: false, message: 'Forbidden: Email parameter is required.' },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    const isSuperAdmin = superAdmins.includes(normalizedEmail);

    // Fetch all users to check manager credentials and resolve legacy properties
    const resUsers = await supabase.from('users').select('UserEmail, Shift, ProjectName, ManagerEmail');
    if (resUsers.error) throw resUsers.error;
    const users = resUsers.data || [];

    // Verify if the user is a manager or a superAdmin
    const isManager = users.some(u => u.ManagerEmail?.toLowerCase().trim() === normalizedEmail);

    if (!isSuperAdmin && !isManager) {
      return NextResponse.json(
        { success: false, message: 'Forbidden: Access restricted to Managers and Admins.' },
        { status: 403 }
      );
    }

    // Fetch all logs, excluding large base64 selfie blobs to avoid memory and transfer limits
    let logs: any[] = [];
    
    const resLogs = await supabase
      .from('logs')
      .select('id, UserEmail, EmployeeName, ManagerEmail, LocationStatus, CheckInTime, CheckOutTime, ValidShift, scheduled_shift, is_auto_checked_out, last_active_ping, external_approval_status, ManagerComment')
      .order('CheckInTime', { ascending: false });
      
    if (resLogs.error && resLogs.error.message.includes('external_approval_status')) {
      // Graceful fallback if database column does not exist yet
      const fallbackRes = await supabase
        .from('logs')
        .select('id, UserEmail, EmployeeName, ManagerEmail, LocationStatus, CheckInTime, CheckOutTime, ValidShift, scheduled_shift, is_auto_checked_out, last_active_ping, ManagerComment')
        .order('CheckInTime', { ascending: false });
        
      if (fallbackRes.error) throw fallbackRes.error;
      
      // Parse approval status from ManagerComment if database column doesn't exist
      logs = (fallbackRes.data || []).map((log: any) => {
        let status = (log.LocationStatus || 'External Network') === 'Corporate Network' ? 'N/A' : 'Pending';
        let comment = log.ManagerComment || '';
        const match = comment.match(/\[EXTERNAL_APPROVAL:\s*(Approved|Rejected)\]/);
        if (match) {
          status = match[1];
          comment = comment.replace(/\[EXTERNAL_APPROVAL:\s*(Approved|Rejected)\]/, '').trim();
        }
        return {
          ...log,
          external_approval_status: status,
          ManagerComment: comment
        };
      });
    } else {
      if (resLogs.error) throw resLogs.error;
      logs = resLogs.data || [];
    }

    // If regular manager, filter logs to only their subordinates' emails
    if (!isSuperAdmin) {
      const subordinateEmails = users
        .filter(u => u.ManagerEmail?.toLowerCase().trim() === normalizedEmail)
        .map(u => u.UserEmail?.toLowerCase().trim())
        .filter(Boolean);

      logs = logs.filter(log => log.UserEmail && subordinateEmails.includes(log.UserEmail.toLowerCase().trim()));
    }

    // Scan for and auto-resolve any open shifts > 11 hours
    const now = new Date();
    const processedLogs = logs ? [...logs] : [];
    
    for (let i = 0; i < processedLogs.length; i++) {
      const log = processedLogs[i];
      if (!log.CheckOutTime) {
        const checkInTime = new Date(log.CheckInTime);
        const diffHours = (now.getTime() - checkInTime.getTime()) / 36e5;
        
        if (diffHours >= 11) {
          const autoCheckOutTime = new Date(checkInTime.getTime() + 11 * 36e5).toISOString();
          
          await supabase
            .from('logs')
            .update({
              CheckOutTime: autoCheckOutTime,
              is_auto_checked_out: true,
              ValidShift: false
            })
            .eq('id', log.id);
            
          // Update the local representation
          processedLogs[i] = {
            ...log,
            CheckOutTime: autoCheckOutTime,
            is_auto_checked_out: true,
            ValidShift: false
          };
        }
      }
    }

    // Process records with mapped schema and duration math
    const records = processedLogs.map(log => {
      // Dynamic shift mapping for legacy logs that don't have scheduled_shift populated
      let scheduledShift = log.scheduled_shift;
      const matchedUser = users ? users.find(u => u.UserEmail?.toLowerCase().trim() === log.UserEmail?.toLowerCase().trim()) : null;
      const projectName = matchedUser?.ProjectName || 'Unassigned';

      if (!scheduledShift) {
        const shiftName = matchedUser?.Shift?.toLowerCase() || '';

        if (shiftName.includes('morning')) {
          scheduledShift = { start: '05:30', end: '13:30' };
        } else if (shiftName.includes('afternoon')) {
          scheduledShift = { start: '13:30', end: '22:30' };
        } else if (shiftName.includes('night')) {
          scheduledShift = { start: '21:30', end: '05:30' };
        } else {
          scheduledShift = { start: '09:00', end: '18:00' }; // General fallback
        }
      }

      // Calculate actual time spent
      let durationStr = 'Unknown (Max 11h)';
      
      if (!log.is_auto_checked_out && log.CheckInTime && log.CheckOutTime) {
        const checkIn = new Date(log.CheckInTime).getTime();
        const checkOut = new Date(log.CheckOutTime).getTime();
        const totalMinutes = (checkOut - checkIn) / 60000;
        
        if (totalMinutes > 0) {
          const hrs = Math.floor(totalMinutes / 60);
          const mins = Math.round(totalMinutes % 60);
          durationStr = `${hrs} hrs ${mins} mins`;
        } else {
          durationStr = '0 hrs 0 mins';
        }
      } else if (!log.CheckOutTime) {
        durationStr = 'Active';
      }

      return {
        id: log.id,
        employee_name: log.EmployeeName || log.UserEmail || 'Unknown',
        email: log.UserEmail,
        project_name: projectName,
        location_status: log.LocationStatus || 'External Network',
        date: log.CheckInTime ? log.CheckInTime.substring(0, 10) : 'N/A',
        scheduled_shift: scheduledShift,
        actual_check_in: log.CheckInTime,
        actual_check_out: log.CheckOutTime,
        is_auto_checked_out: !!log.is_auto_checked_out,
        last_active_ping: log.last_active_ping || log.CheckInTime,
        duration: durationStr,
        external_approval_status: log.external_approval_status || ((log.LocationStatus || 'External Network') === 'Corporate Network' ? 'N/A' : 'Pending'),
        ManagerComment: log.ManagerComment || ''
      };
    });

    return NextResponse.json({ success: true, records });
  } catch (error: any) {
    console.error('Director Audit Report GET Error:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Server Error' },
      { status: 500 }
    );
  }
}
