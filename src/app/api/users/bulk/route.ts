import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, data } = body;

    // Strict validation: Only allow the specific super admin
    if (!email || email.toLowerCase().trim() !== 'baliji.jeevansaisantosh@movate.com') {
      return NextResponse.json({ success: false, message: 'Unauthorized. Only specific Super Admins can bulk upload.' }, { status: 403 });
    }

    if (!Array.isArray(data) || data.length === 0) {
      return NextResponse.json({ success: false, message: 'Invalid or empty data payload.' }, { status: 400 });
    }

    const results = { created: 0, updated: 0, failed: 0 };

    for (const row of data) {
      // Row format intelligently extracted structurally map
      const { Title, UserEmail, ManagerEmail, ProjectName, Shift } = row;

      if (!UserEmail) {
        results.failed++;
        continue;
      }

      // Check if user exists definitively 
      const { data: users, error: findError } = await supabase
        .from('users')
        .select('id')
        .ilike('UserEmail', UserEmail.trim());

      if (findError) {
        results.failed++;
        continue;
      }

      const existingUser = users && users.length > 0 ? users[0] : null;

      if (existingUser) {
        // Graceful update merging properties seamlessly
        const updateDoc: any = {
          Title: Title || undefined,
          ManagerEmail: ManagerEmail || '',
          ProjectName: ProjectName || ''
        };
        
        if (Shift !== undefined && Shift !== null && Shift !== '') {
          updateDoc.Shift = Shift;
        }

        const { error: updateError } = await supabase
          .from('users')
          .update(updateDoc)
          .eq('id', existingUser.id);

        if (updateError) results.failed++;
        else results.updated++;
      } else {
        // Create new user initialized robustly bridging the gap
        const { error: insertError } = await supabase
          .from('users')
          .insert([{
            Title: Title || 'Unknown',
            UserEmail: UserEmail.trim(),
            Password: 'Movate@123',
            ManagerEmail: ManagerEmail || '',
            ProjectName: ProjectName || '',
            Shift: Shift || 'General Shift'
          }]);

        if (insertError) results.failed++;
        else results.created++;
      }
    }

    return NextResponse.json({ success: true, results });
  } catch (error) {
    console.error('Bulk upload error:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}
