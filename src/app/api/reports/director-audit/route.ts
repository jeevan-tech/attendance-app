import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// Enforce dynamic routing to bypass aggressive Next.js App Router caching
export const dynamic = 'force-dynamic';

const superAdmins = [
  'kanwar.manish@movate.com',
  'baliji.jeevansaisantosh@movate.com'
];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');

    // SECURITY CHECK: Verify Managing Director or Super Admin privileges
    if (!email || !superAdmins.includes(email.toLowerCase().trim())) {
      return NextResponse.json(
        { success: false, message: 'Forbidden: Access restricted to Managing Director and Admins.' },
        { status: 403 }
      );
    }

    // Parallel fetch logs and users to resolve legacy logs without scheduled_shift fields
    const [resLogs, resUsers] = await Promise.all([
      supabase.from('logs').select('*').order('CheckInTime', { ascending: false }),
      supabase.from('users').select('UserEmail, Shift')
    ]);

    if (resLogs.error) throw resLogs.error;
    const logs = resLogs.data;
    const users = resUsers.data;

    // Scan for and auto-resolve any open shifts > 9 hours
    const now = new Date();
    const processedLogs = logs ? [...logs] : [];
    
    for (let i = 0; i < processedLogs.length; i++) {
      const log = processedLogs[i];
      if (!log.CheckOutTime) {
        const checkInTime = new Date(log.CheckInTime);
        const diffHours = (now.getTime() - checkInTime.getTime()) / 36e5;
        
        if (diffHours >= 9) {
          const autoCheckOutTime = new Date(checkInTime.getTime() + 9 * 36e5).toISOString();
          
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
      if (!scheduledShift) {
        const matchedUser = users ? users.find(u => u.UserEmail?.toLowerCase().trim() === log.UserEmail?.toLowerCase().trim()) : null;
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
      let durationStr = 'Unknown (Max 9h)';
      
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
        date: log.CheckInTime ? log.CheckInTime.substring(0, 10) : 'N/A',
        scheduled_shift: scheduledShift,
        actual_check_in: log.CheckInTime,
        actual_check_out: log.CheckOutTime,
        is_auto_checked_out: !!log.is_auto_checked_out,
        last_active_ping: log.last_active_ping || log.CheckInTime,
        duration: durationStr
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
