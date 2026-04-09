import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, newPassword } = body;

    if (!email || !newPassword) {
       return NextResponse.json({ success: false, message: 'Email and new password are required.' }, { status: 400 });
    }

    const { data: users, error } = await supabase
       .from('users')
       .select('*')
       .ilike('UserEmail', email);

    if (error) throw error;
    
    const user = users && users.length > 0 ? users[0] : null;

    if (!user) {
        return NextResponse.json({ success: false, message: 'User email not found in the system.' }, { status: 404 });
    }

    const { error: updateError } = await supabase
        .from('users')
        .update({ Password: newPassword })
        .eq('id', user.id);
        
    if (updateError) throw updateError;
    
    return NextResponse.json({ success: true, message: 'Password has been reset successfully. You can now login.' });

  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}
