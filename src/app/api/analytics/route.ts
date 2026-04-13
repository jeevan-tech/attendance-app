import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const projectName = searchParams.get('project');

    let query = supabase.from('project_analytics').select('*');
    
    if (projectName && projectName !== 'All') {
        query = query.eq('project_name', projectName);
    }
    
    query = query.order('uploaded_at', { ascending: false });

    const { data: analytics, error } = await query;
    if (error) throw error;

    return NextResponse.json({ success: true, analytics: analytics || [] });
  } catch (error) {
    console.error('Analytics GET Error:', error);
    // Fallback if table doesn't exist yet to prevent crashing UI
    return NextResponse.json({ success: true, analytics: [], warning: 'Table might not exist' });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { payload } = body;

    const { data, error } = await supabase
       .from('project_analytics')
       .insert(payload);

    if (error) throw error;

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Analytics POST Error:', error);
    return NextResponse.json({ success: false, message: 'Failed to upload analytics' }, { status: 500 });
  }
}
