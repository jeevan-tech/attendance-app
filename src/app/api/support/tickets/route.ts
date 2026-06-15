import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const agentId = searchParams.get('agentId'); // employee email

    if (!agentId) {
      return NextResponse.json({ success: false, message: 'Missing agentId parameter' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('attendance');

    const tickets = await db.collection('Support_Tickets')
      .find({ assigned_agent_id: agentId.toLowerCase().trim() })
      .sort({ created_at: -1 })
      .toArray();

    return NextResponse.json({ success: true, tickets });
  } catch (error: any) {
    console.error('Tickets GET error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { assigned_agent_id, product_sector, type = 'YAQ', custom_category, status = 'Active' } = body;

    if (!assigned_agent_id || !product_sector || !custom_category) {
      return NextResponse.json({ success: false, message: 'Missing required ticket fields' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('attendance');

    // Generate unique Ticket ID: YAQ-[4 digit ID]
    const ticketId = `YAQ-${Math.floor(1000 + Math.random() * 9000)}`;

    const newTicket = {
      ticket_id: ticketId,
      assigned_agent_id: assigned_agent_id.toLowerCase().trim(),
      product_sector,
      type,
      custom_category,
      status,
      created_at: new Date().toISOString()
    };

    await db.collection('Support_Tickets').insertOne(newTicket);
    return NextResponse.json({ success: true, ticket: newTicket });
  } catch (error: any) {
    console.error('Ticket creation error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
