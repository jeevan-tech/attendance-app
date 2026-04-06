import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, password } = body;

    // Validate absolute minimum requirements
    if (!name || !email || !password) {
       return NextResponse.json({ success: false, message: 'Name, Email, and Password are strictly required.' }, { status: 400 });
    }

    // Query Postgres scanning securely for an exact match ensuring case insensitivity using ilike
    const { data: users, error } = await supabase
       .from('users')
       .select('*')
       .ilike('UserEmail', email);

    if (error) throw error;
    
    // Mathematically resolve the object array into the isolated profile
    const user = users && users.length > 0 ? users[0] : null;

    if (user) {
       // Legacy User Flow check:
       if (user.Password) {
           return NextResponse.json({ success: false, message: 'This email is already registered with a password.' }, { status: 409 });
       }
       
       // Update Password rigidly resolving by their Postgres generated UUID primary key
       const { error: updateError } = await supabase
           .from('users')
           .update({ Password: password })
           .eq('id', user.id);
           
       if (updateError) throw updateError;
       
       return NextResponse.json({ success: true, message: 'Legacy profile successfully secured with a new password.' });
    }

    // STRICT REGISTRATION LOCKDOWN:
    return NextResponse.json({ success: false, message: 'Unauthorized Email. Please contact your IT administrator to be added to the system before setting up a password.' }, { status: 403 });

  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Internal Server Error during registration.' }, { status: 500 });
  }
}
