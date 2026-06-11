import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    // Securely pull mapping from the Postgres Users Table (case-insensitive filter dynamically structured inside Postgrest)
    const { data: users, error } = await supabase
      .from('users')
      .select('*')
      .ilike('UserEmail', email);

    if (error) throw error;
    
    // Explicitly grab the first user safely resolving it mathematically
    const user = users && users.length > 0 ? users[0] : null;

    if (user) {
      // MANAGER DETECTION: Check if ANY employee lists THIS user as their specific ManagerEmail.
      const { data: directReports, error: managerErr } = await supabase
        .from('users')
        .select('id')
        .ilike('ManagerEmail', email)
        .limit(1);
        
      if (managerErr) throw managerErr;
      const isManager = directReports && directReports.length > 0;
      
      // PASSWORD SECURITY BINDING
      if (!user.Password) {
         return NextResponse.json({ success: false, message: 'Your account requires a password update. Please use the Sign Up page to set your password.' }, { status: 403 });
      }
      
      if (user.Password !== password) {
         return NextResponse.json({ success: false, message: 'Invalid password. Please try again.' }, { status: 401 });
      }
      
      // Return a successfully authorized login mapping directly.
      return NextResponse.json({
        success: true,
        user: {
          Name: user.Title,          
          Email: user.UserEmail,     
          ManagerEmail: user.ManagerEmail, 
          IsManager: isManager,      
          ProjectName: user.ProjectName,
          Shift: user.Shift,
          ShiftChangeRequest: user.ShiftChangeRequest,
          current_streak_days: user.current_streak_days || 0,
          flow_points_balance: user.flow_points_balance || 0,
          core_evolution_stage: user.core_evolution_stage || 1,
          last_redemption: user.last_redemption || null
        }
      });
    }

    // EXTRA SAFEGUARD: High-level manager validation explicitly preventing unregistered passwords.
    const { data: managerCheck } = await supabase
      .from('users')
      .select('id')
      .ilike('ManagerEmail', email)
      .limit(1);
      
    if (managerCheck && managerCheck.length > 0) {
        return NextResponse.json({ success: false, message: 'Manager Profile detected without a secure password. Please Sign Up to register your password.' }, { status: 403 });
    }

    return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });
    
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Internal Server Error (Database Connection Failed)' }, { status: 500 });
  }
}
