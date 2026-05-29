import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const managerEmail = searchParams.get('managerEmail');
    const userEmail = searchParams.get('userEmail');

    const superAdmins = ['kanwar.manish@movate.com', 'rajsekhar.komaravelly@movate.com', 'venkat.singamareddy@movate.com', 'baliji.jeevansaisantosh@movate.com'];
    let query = supabase.from('logs').select('*').order('CheckInTime', { ascending: false });

    if (managerEmail) {
      const isSuperAdmin = superAdmins.includes(managerEmail.toLowerCase());
      if (!isSuperAdmin) {
         query = query.ilike('ManagerEmail', managerEmail);
      }
    } else if (userEmail) {
      query = query.ilike('UserEmail', userEmail);
    }

    const { data: logs, error } = await query;
    if (error) throw error;

    return NextResponse.json({ success: true, logs: logs || [] });
  } catch (error) {
    console.error(error);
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
      ValidShift: false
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
    console.error(error);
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
           ValidShift: true
        };
      } else if (type === 'MANAGER_COMMENT') {
        updateDoc = {
           ManagerComment: payload.ManagerComment
        };
      }
      
      if (Object.keys(updateDoc).length > 0) {
         const { error: updateError } = await supabase
            .from('logs')
            .update(updateDoc)
            .eq('id', id);
            
         if (updateError) throw updateError;
      }
      
      // Perform a clean query re-verifying the structural payload explicitly grabbing the row once again
      const { data: updatedLogs } = await supabase.from('logs').select('*').eq('id', id);
      const finalLog = updatedLogs && updatedLogs.length > 0 ? updatedLogs[0] : log;

      return NextResponse.json({ success: true, log: finalLog });
    } catch (error) {
      console.error(error);
      return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
    }
}
