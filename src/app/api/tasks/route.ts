import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// GET: Bring back tasks for a specific Employee OR a specific Manager
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');
    const isManagerFilter = searchParams.get('isManager') === 'true'; // Switch checking if they are querying their own assignments or their subordinates.

    if (!email) return NextResponse.json({ success: false, message: 'Email required' }, { status: 400 });

    const superAdmins = ['kanwar.manish@movate.com', 'rajsekhar.komaravelly@movate.com', 'venkat.singamareddy@movate.com', 'baliji.jeevansaisantosh@movate.com'];
    const filterKey = isManagerFilter ? 'ManagerEmail' : 'AssigneeEmail';
    
    // Mathematically sort so the newest tasks are perfectly rendered at the top of the interface
    let query = supabase.from('tasks').select('*');
    
    if (isManagerFilter && superAdmins.includes(email.toLowerCase())) {
        // Bypass filter for global admins
    } else {
        query = query.ilike(filterKey, email);
    }
    
    const { data: tasks, error } = await query.order('CreatedAt', { ascending: false });

    if (error) throw error;
    return NextResponse.json({ success: true, tasks: tasks || [] });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}

// POST: Manager creates a new task natively inserting its row and firing the In-App Push Notification payload!
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { AssigneeEmail, ManagerEmail, ProductFilter, Title } = body;

    if (!AssigneeEmail || !Title) {
      return NextResponse.json({ success: false, message: 'Assignee and Title required.' }, { status: 400 });
    }

    const { data: task, error: taskError } = await supabase
       .from('tasks')
       .insert([{ AssigneeEmail, ManagerEmail, ProductFilter, Title }])
       .select()
       .single();

    if (taskError) throw taskError;

    // Instantly inject a high-priority "Push Notification" directly into the assignee's queue
    const { error: notifyError } = await supabase
       .from('notifications')
       .insert([{
          UserEmail: AssigneeEmail,
          Message: `New Task Assigned: "${Title}"`
       }]);
       
    if (notifyError) console.error("Notification broadcast error:", notifyError);

    return NextResponse.json({ success: true, task });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}

// PUT: Modify an existing task explicitly grabbing the Row's exact UUID
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, Status } = body;

    const { data: changedTask, error } = await supabase
       .from('tasks')
       .update({ Status })
       .eq('id', id)
       .select()
       .single();

    if (error) throw error;
    return NextResponse.json({ success: true, task: changedTask });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}
