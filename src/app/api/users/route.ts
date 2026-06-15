import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const managerEmail = searchParams.get('managerEmail');
    const email = searchParams.get('email');

    const superAdmins = ['kanwar.manish@movate.com', 'rajsekhar.komaravelly@movate.com', 'venkat.singamareddy@movate.com', 'baliji.jeevansaisantosh@movate.com'];

    // 1. Manager filtering returning all nested arrays of subordinates
    if (managerEmail) {
      const isSuperAdmin = superAdmins.includes(managerEmail.toLowerCase());
      let query = supabase.from('users').select('*');
      if (!isSuperAdmin) {
          query = query.ilike('ManagerEmail', managerEmail);
      }

      const { data: users, error } = await query;
         
      if (error) throw error;
      return NextResponse.json({ success: true, users: users || [] });
    }

    // 2. Exact User isolation mapping
    if (email) {
      const { data: users, error } = await supabase
         .from('users')
         .select('*')
         .ilike('UserEmail', email);

      if (error) throw error;
      const user = users && users.length > 0 ? users[0] : null;
      if (user) return NextResponse.json({ success: true, user });
      
      return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });
    }

    // Fallback: Dump everything (Useful for Global Admin dashboards inherently bypassing RLS)
    const { data: users, error } = await supabase.from('users').select('*');
    if (error) throw error;
    return NextResponse.json({ success: true, users: users || [] });
    
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { email, type, payload } = body;

    // Securely pull mapping from the Postgres Users Table
    const { data: users, error: findError } = await supabase
      .from('users')
      .select('*')
      .ilike('UserEmail', email);

    if (findError) throw findError;
    const user = users && users.length > 0 ? users[0] : null;

    if (!user) {
      return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });
    }

    let updateDoc: any = {};

    // Standard Shift Change workflows logic utilizing native JSONb updates
    if (type === 'REQUEST_SHIFT_CHANGE') {
      updateDoc = { 
        ShiftChangeRequest: {
          RequestedShift: payload.RequestedShift,
          Comments: payload.Comments,
          Status: 'Pending'
        }
      };
    } else if (type === 'APPROVE_SHIFT_CHANGE') {
      if (user.ShiftChangeRequest) {
        updateDoc = {
          Shift: user.ShiftChangeRequest.RequestedShift,
          ShiftChangeRequest: { ...user.ShiftChangeRequest, Status: 'Approved' }
        };
      }
    } else if (type === 'REJECT_SHIFT_CHANGE') {
      if (user.ShiftChangeRequest) {
        updateDoc = {
          ShiftChangeRequest: { ...user.ShiftChangeRequest, Status: 'Rejected' }
        };
      }
    } else if (type === 'CLEAR_SHIFT_REQUEST') {
       updateDoc = { ShiftChangeRequest: null };
    } else if (type === 'MANAGER_ASSIGN_SHIFT') {
       updateDoc = { Shift: payload.Shift };
    } else if (type === 'MANAGER_ASSIGN_PROJECT') {
       updateDoc = { ProjectName: payload.ProjectName };
    }

    // Mathematically trigger the database mutation exclusively firing if payload logic triggered
    if (Object.keys(updateDoc).length > 0) {
       const { error: updateError } = await supabase
          .from('users')
          .update(updateDoc)
          .eq('id', user.id);
          
       if (updateError) throw updateError;
    }
    
    // Perform a clean query re-verifying the structural payload that was updated mathematically
    const { data: updatedUsers } = await supabase.from('users').select('*').eq('id', user.id);
    const finalUser = updatedUsers && updatedUsers.length > 0 ? updatedUsers[0] : user;
    
    return NextResponse.json({ success: true, user: finalUser });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}
