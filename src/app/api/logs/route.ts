import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// Enforce dynamic routing to bypass aggressive Next.js App Router caching
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const managerEmail = searchParams.get('managerEmail');
    const userEmail = searchParams.get('userEmail');
    const limit = searchParams.get('limit');

    const superAdmins = ['kanwar.manish@movate.com', 'rajsekhar.komaravelly@movate.com', 'venkat.singamareddy@movate.com', 'baliji.jeevansaisantosh@movate.com'];
    
    // Exclude large base64 JPEG strings (SelfieIn/SelfieOut) to dramatically speed up data transit
    const selectFields = 'id, UserEmail, EmployeeName, ManagerEmail, LocationStatus, IPAddress, CheckInTime, CheckOutTime, ManagerComment, ValidShift, scheduled_shift, is_auto_checked_out, last_active_ping, external_approval_status';
    let query = supabase.from('logs').select(selectFields).order('CheckInTime', { ascending: false });

    if (managerEmail) {
      const isSuperAdmin = superAdmins.includes(managerEmail.toLowerCase().trim());
      if (!isSuperAdmin) {
         query = query.ilike('ManagerEmail', managerEmail);
      }
    } else if (userEmail) {
      query = query.ilike('UserEmail', userEmail);
    }

    if (limit) {
      const parsedLimit = parseInt(limit, 10);
      if (!isNaN(parsedLimit)) {
        query = query.limit(parsedLimit);
      }
    }

    let logsRes = await query;
    let logs: any[] = logsRes.data || [];

    if (logsRes.error) {
      if (logsRes.error.message.includes('external_approval_status')) {
        // Fallback if schema migration hasn't run yet
        const fallbackFields = 'id, UserEmail, EmployeeName, ManagerEmail, LocationStatus, IPAddress, CheckInTime, CheckOutTime, ManagerComment, ValidShift, scheduled_shift, is_auto_checked_out, last_active_ping';
        let fallbackQuery = supabase.from('logs').select(fallbackFields).order('CheckInTime', { ascending: false });
        if (managerEmail) {
          const isSuperAdmin = superAdmins.includes(managerEmail.toLowerCase().trim());
          if (!isSuperAdmin) {
             fallbackQuery = fallbackQuery.ilike('ManagerEmail', managerEmail);
          }
        } else if (userEmail) {
          fallbackQuery = fallbackQuery.ilike('UserEmail', userEmail);
        }
        if (limit) {
          const parsedLimit = parseInt(limit, 10);
          if (!isNaN(parsedLimit)) {
            fallbackQuery = fallbackQuery.limit(parsedLimit);
          }
        }
        const fallbackRes = await fallbackQuery;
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
        throw logsRes.error;
      }
    }

    // Self-Healing "Just-in-Time" Auto-Checkout Scan
    const nowTime = new Date().getTime();
    const processedLogs = logs ? [...logs] : [];

    for (let i = 0; i < processedLogs.length; i++) {
      const log = processedLogs[i];
      if (!log.CheckOutTime) {
        const checkInTime = new Date(log.CheckInTime).getTime();
        const diffHours = (nowTime - checkInTime) / 36e5;
        
        if (diffHours >= 11) {
          const autoCheckOutTime = new Date(checkInTime + 11 * 36e5).toISOString();
          
          // Persist the auto-checkout in the database
          await supabase
            .from('logs')
            .update({
              CheckOutTime: autoCheckOutTime,
              is_auto_checked_out: true,
              ValidShift: false
            })
            .eq('id', log.id);

          // Update the local log object in the return array
          processedLogs[i] = {
            ...log,
            CheckOutTime: autoCheckOutTime,
            is_auto_checked_out: true,
            ValidShift: false
          };
        }
      }
    }

    return NextResponse.json({ success: true, logs: processedLogs });
  } catch (error) {
    console.error('Logs GET Error:', error);
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { UserEmail, EmployeeName, ManagerEmail, LocationStatus, Selfie, IPAddress } = body;

    // SECURITY CHECK: Strictly prevent Dual Check-Ins / Duplicate logs on the backend
    const { data: recentLogs, error: findError } = await supabase
       .from('logs')
       .select('id, CheckInTime, CheckOutTime')
       .ilike('UserEmail', UserEmail)
       .order('CheckInTime', { ascending: false })
       .limit(1);

    if (findError) throw findError;

    if (recentLogs && recentLogs.length > 0) {
        const lastLog = recentLogs[0];
        const now = new Date().getTime();

        if (!lastLog.CheckOutTime) {
            const checkInTime = new Date(lastLog.CheckInTime).getTime();
            const diffHours = (now - checkInTime) / 36e5;
            if (diffHours < 24) {
               return NextResponse.json({ success: false, message: 'You are currently checked in. Please check out before starting a new shift.' }, { status: 409 });
            }
        } else {
            const checkOutTime = new Date(lastLog.CheckOutTime).getTime();
            const diffHoursFromOut = (now - checkOutTime) / 36e5;
            if (diffHoursFromOut < 10) {
               return NextResponse.json({ success: false, message: 'You have recently completed a shift. Please wait before starting a new shift.' }, { status: 409 });
            }
        }
    }

    // RESOLVE USER'S ASSIGNED SHIFT TIMINGS
    const { data: users, error: userError } = await supabase
       .from('users')
       .select('Shift')
       .ilike('UserEmail', UserEmail)
       .limit(1);

    let scheduledShift = { start: '09:00', end: '18:00' }; // Default fallback
    if (users && users.length > 0 && users[0].Shift) {
      const shiftName = users[0].Shift.toLowerCase();
      if (shiftName.includes('morning')) {
        scheduledShift = { start: '05:30', end: '13:30' };
      } else if (shiftName.includes('afternoon')) {
        scheduledShift = { start: '13:30', end: '22:30' };
      } else if (shiftName.includes('night')) {
        scheduledShift = { start: '21:30', end: '05:30' };
      } else if (shiftName.includes('general')) {
        scheduledShift = { start: '09:00', end: '18:00' };
      }
    }
    
    // Inject the exact structure mapping to Postgres schemas
    const newLog = {
      UserEmail,
      EmployeeName,
      ManagerEmail,
      LocationStatus,
      IPAddress,
      CheckInTime: new Date().toISOString(),
      CheckOutTime: null,
      ManagerComment: "",
      SelfieIn: Selfie,
      SelfieOut: null,
      ValidShift: false,
      scheduled_shift: scheduledShift,
      is_auto_checked_out: false,
      last_active_ping: new Date().toISOString()
    };
    
    // Native array mapping pushes exactly 1 row into the Supabase database returning it beautifully
    const { data: insertedLog, error: insertError } = await supabase
       .from('logs')
       .insert([newLog])
       .select()
       .single();

    if (insertError) throw insertError;

    return NextResponse.json({ success: true, log: insertedLog });
  } catch (error) {
    console.error('Logs POST Error:', error);
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
    try {
      const body = await request.json();
      const { id, type, payload } = body;
  
      // Extract the singular isolated UUID corresponding structurally to their exact Log Request
      const { data: logs, error: findError } = await supabase
         .from('logs')
         .select('*')
         .eq('id', id);

      if (findError) throw findError;
      const log = logs && logs.length > 0 ? logs[0] : null;
  
      if (!log) return NextResponse.json({ success: false, message: 'Log not found' }, { status: 404 });
  
      let updateDoc: any = {};
 
      // Security Protocol logic calculating minimum mathematically acceptable parameters mapped directly across
      if (type === 'CHECKOUT') {
        const checkInTime = new Date(log.CheckInTime);
        const checkOutTime = new Date();
        const diffHours = Math.abs(checkOutTime.getTime() - checkInTime.getTime()) / 36e5;
  
        if (diffHours < 4) {
             return NextResponse.json({ success: false, message: 'Minimum 4 hours required before checkout.' }, { status: 400 });
        }
  
        updateDoc = {
           CheckOutTime: checkOutTime.toISOString(),
           SelfieOut: payload.SelfieOut,
           ValidShift: true,
           is_auto_checked_out: false // Explicitly ensure organic
        };
      } else if (type === 'MANAGER_COMMENT') {
        updateDoc = {
           ManagerComment: payload.ManagerComment
        };
      } else if (type === 'EXTERNAL_APPROVAL') {
        updateDoc = {
           external_approval_status: payload.external_approval_status
        };
      } else if (type === 'HEARTBEAT') {
        // CLIENT TELEMETRY HEARTBEAT PROTOCOL
        const checkInTime = new Date(log.CheckInTime);
        const now = new Date();
        const diffHours = Math.abs(now.getTime() - checkInTime.getTime()) / 36e5;

        if (diffHours >= 11) {
          // Force automatic checkout at exactly 11 hours
          updateDoc = {
             CheckOutTime: new Date(checkInTime.getTime() + 11 * 36e5).toISOString(),
             is_auto_checked_out: true,
             ValidShift: false
          };
        } else {
          updateDoc = {
             last_active_ping: now.toISOString()
          };
        }
      }
      
      if (Object.keys(updateDoc).length > 0) {
         const { error: updateError } = await supabase
            .from('logs')
            .update(updateDoc)
            .eq('id', id);
            
         if (updateError) {
            // Check if the error is due to missing external_approval_status column
            if (type === 'EXTERNAL_APPROVAL' && updateError.message.includes('external_approval_status')) {
               // Fallback: append the approval status to ManagerComment
               const { data: currentLogs, error: fetchErr } = await supabase
                  .from('logs')
                  .select('ManagerComment')
                  .eq('id', id);
                  
               if (fetchErr) throw fetchErr;
               
               const currentComment = currentLogs && currentLogs[0] ? currentLogs[0].ManagerComment || '' : '';
               let cleanedComment = currentComment.replace(/\[EXTERNAL_APPROVAL:\s*(Approved|Rejected)\]/, '').trim();
               const newComment = `${cleanedComment} [EXTERNAL_APPROVAL: ${payload.external_approval_status}]`.trim();
               
               const { error: fallbackUpdateError } = await supabase
                  .from('logs')
                  .update({ ManagerComment: newComment })
                  .eq('id', id);
                  
               if (fallbackUpdateError) throw fallbackUpdateError;
            } else {
               throw updateError;
            }
         }
      }
      
      // Perform a clean query re-verifying the structural payload explicitly grabbing the row once again
      const { data: updatedLogs } = await supabase.from('logs').select('*').eq('id', id);
      let finalLog = updatedLogs && updatedLogs.length > 0 ? updatedLogs[0] : log;

      // Extract external_approval_status if missing from query result schema
      if (finalLog && !('external_approval_status' in finalLog)) {
         let status = (finalLog.LocationStatus || 'External Network') === 'Corporate Network' ? 'N/A' : 'Pending';
         let comment = finalLog.ManagerComment || '';
         const match = comment.match(/\[EXTERNAL_APPROVAL:\s*(Approved|Rejected)\]/);
         if (match) {
           status = match[1];
           comment = comment.replace(/\[EXTERNAL_APPROVAL:\s*(Approved|Rejected)\]/, '').trim();
         }
         finalLog = {
           ...finalLog,
           external_approval_status: status,
           ManagerComment: comment
         };
      }

      return NextResponse.json({ success: true, log: finalLog });
    } catch (error) {
      console.error('Logs PUT Error:', error);
      return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
    }
}
