import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantId = searchParams.get('tenantId') || 'ORG_01';

    const client = await clientPromise;
    const db = client.db('attendance');

    let taxonomy = await db.collection('Dynamic_Taxonomy').findOne({ tenant_id: tenantId });
    
    // Seed default values if collection is empty
    if (!taxonomy) {
      const defaultTaxonomy = {
        tenant_id: tenantId,
        manager_id: 'MGR_02',
        custom_products: ['Google Workspace', 'Google Ads', 'Maps API'],
        custom_categories: ['Auth-Token-Refresh', 'Billing Glitch', 'UI Freeze']
      };
      await db.collection('Dynamic_Taxonomy').insertOne(defaultTaxonomy);
      return NextResponse.json({ success: true, taxonomy: defaultTaxonomy });
    }

    return NextResponse.json({ success: true, taxonomy });
  } catch (error: any) {
    console.error('Forge GET error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { tenantId = 'ORG_01', type, value } = body;

    if (!type || !value) {
      return NextResponse.json({ success: false, message: 'Missing type or value' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('attendance');

    const updateField = type === 'product' ? 'custom_products' : 'custom_categories';

    // Push uniquely into the array
    await db.collection('Dynamic_Taxonomy').updateOne(
      { tenant_id: tenantId },
      { $addToSet: { [updateField]: value } } as any,
      { upsert: true }
    );

    const updatedTaxonomy = await db.collection('Dynamic_Taxonomy').findOne({ tenant_id: tenantId });
    return NextResponse.json({ success: true, taxonomy: updatedTaxonomy });
  } catch (error: any) {
    console.error('Forge create error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
