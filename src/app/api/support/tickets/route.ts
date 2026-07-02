import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const agentId = searchParams.get('agentId'); // employee email

    const { data: users, error } = await supabase
      .from('users')
      .select('*')
      .like('UserEmail', 'SYSTEM_TICKET_%');

    if (error) throw error;

    let tickets = users ? users.map(u => u.ShiftChangeRequest).filter(Boolean) : [];

    if (agentId && agentId !== 'All') {
      const cleanAgentId = agentId.toLowerCase().trim();
      tickets = tickets.filter((t: any) => t.assigned_agent_id === cleanAgentId);
    }

    // Sort descending by created_at
    tickets.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return NextResponse.json({ success: true, tickets });
  } catch (error: any) {
    console.error('Tickets GET error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { 
      assigned_agent_id, 
      agent_name,
      product_sector, 
      type = 'YAQ', 
      custom_category, 
      action_taken = 'Handled by PC (Resolved)',
      count = 1,
      note = '',
      status = 'Active' 
    } = body;

    if (!assigned_agent_id || !product_sector || !custom_category) {
      return NextResponse.json({ success: false, message: 'Missing required ticket fields' }, { status: 400 });
    }

    // Generate unique Ticket ID: YAQ-[4 digit ID]
    const ticketId = `YAQ-${Math.floor(1000 + Math.random() * 9000)}`;

    const newTicket = {
      ticket_id: ticketId,
      assigned_agent_id: assigned_agent_id.toLowerCase().trim(),
      agent_name: agent_name || 'Agent',
      product_sector,
      type,
      custom_category,
      action_taken,
      count: Number(count) || 1,
      note,
      status,
      created_at: new Date().toISOString()
    };

    const dummyEmail = `SYSTEM_TICKET_${ticketId}`.toUpperCase();

    const dummyUser = {
      Title: 'SYSTEM TICKET STORE',
      UserEmail: dummyEmail,
      ManagerEmail: 'SYSTEM',
      ProjectName: 'SYSTEM_TICKET',
      Shift: 'TICKET_HACK',
      ShiftChangeRequest: newTicket
    };

    const { error: insertError } = await supabase.from('users').insert(dummyUser);
    if (insertError) throw insertError;

    return NextResponse.json({ success: true, ticket: newTicket });
  } catch (error: any) {
    console.error('Ticket creation error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
