import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// GET: Bring back solely UNREAD notifications explicitly tied to their identity via Email mapping
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');

    if (!email) return NextResponse.json({ success: false, message: 'Email required' }, { status: 400 });

    const { data: notifications, error } = await supabase
       .from('notifications')
       .select('*')
       .ilike('UserEmail', email)
       .eq('IsRead', false)
       .order('CreatedAt', { ascending: false });

    if (error) throw error;
    return NextResponse.json({ success: true, notifications: notifications || [] });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}

// PUT: When a user clicks the bell, securely update the specific ID (or all of them) safely transitioning them to Read state
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, email, markAll } = body;

    let errorOutput = null;

    if (markAll && email) {
        // Mathematically wipe all pending notifications matching their string clearing the board globally
        const { error } = await supabase
           .from('notifications')
           .update({ IsRead: true })
           .ilike('UserEmail', email);
        errorOutput = error;
    } else if (id) {
        // Target an explicit singular notification visually
        const { error } = await supabase
           .from('notifications')
           .update({ IsRead: true })
           .eq('id', id);
        errorOutput = error;
    }

    if (errorOutput) throw errorOutput;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}
