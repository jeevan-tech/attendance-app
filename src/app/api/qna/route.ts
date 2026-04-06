import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET() {
  try {
    // Blast out the most recent 100 global messages across the team board mapping top-down
    const { data: messages, error } = await supabase
       .from('qna')
       .select('*')
       .order('CreatedAt', { ascending: true }) // Oldest at top, newest at bottom (chat view)
       .limit(100);

    if (error) throw error;
    return NextResponse.json({ success: true, messages: messages || [] });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { SenderEmail, SenderName, Message } = body;

    // Securely push the new mathematical thread directly into the Cloud
    const { data: newMessage, error } = await supabase
       .from('qna')
       .insert([{ SenderEmail, SenderName, Message }])
       .select()
       .single();

    if (error) throw error;
    return NextResponse.json({ success: true, message: newMessage });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}
