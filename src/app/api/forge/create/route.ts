import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantId = searchParams.get('tenantId') || 'ORG_01';

    const { data: users, error } = await supabase
      .from('users')
      .select('*')
      .eq('UserEmail', `SYSTEM_TAXONOMY_${tenantId}`.toUpperCase());

    if (error) throw error;

    let taxonomy = users && users.length > 0 ? users[0].ShiftChangeRequest : null;
    
    // Seed default values if collection is empty
    if (!taxonomy) {
      const defaultTaxonomy = {
        tenant_id: tenantId,
        manager_id: 'MGR_02',
        custom_products: ['Google Workspace', 'Google Ads', 'Maps API'],
        custom_categories: ['Auth-Token-Refresh', 'Billing Glitch', 'UI Freeze']
      };

      const dummyUser = {
        Title: 'SYSTEM TAXONOMY STORE',
        UserEmail: `SYSTEM_TAXONOMY_${tenantId}`.toUpperCase(),
        ManagerEmail: 'SYSTEM',
        ProjectName: 'SYSTEM_TAXONOMY',
        Shift: 'TAXONOMY_HACK',
        ShiftChangeRequest: defaultTaxonomy
      };

      const { error: insertError } = await supabase.from('users').insert(dummyUser);
      if (insertError) throw insertError;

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

    const { data: users, error } = await supabase
      .from('users')
      .select('*')
      .eq('UserEmail', `SYSTEM_TAXONOMY_${tenantId}`.toUpperCase());

    if (error) throw error;

    let taxonomy = users && users.length > 0 ? users[0].ShiftChangeRequest : null;

    if (!taxonomy) {
      taxonomy = {
        tenant_id: tenantId,
        manager_id: 'MGR_02',
        custom_products: ['Google Workspace', 'Google Ads', 'Maps API'],
        custom_categories: ['Auth-Token-Refresh', 'Billing Glitch', 'UI Freeze']
      };
    }

    const updateField = type === 'product' ? 'custom_products' : 'custom_categories';
    if (!taxonomy[updateField]) {
      taxonomy[updateField] = [];
    }

    // Push uniquely into the array
    if (!taxonomy[updateField].includes(value)) {
      taxonomy[updateField].push(value);
    }

    if (users && users.length > 0) {
      const { error: updateError } = await supabase
        .from('users')
        .update({ ShiftChangeRequest: taxonomy })
        .eq('id', users[0].id);
      if (updateError) throw updateError;
    } else {
      const dummyUser = {
        Title: 'SYSTEM TAXONOMY STORE',
        UserEmail: `SYSTEM_TAXONOMY_${tenantId}`.toUpperCase(),
        ManagerEmail: 'SYSTEM',
        ProjectName: 'SYSTEM_TAXONOMY',
        Shift: 'TAXONOMY_HACK',
        ShiftChangeRequest: taxonomy
      };
      const { error: insertError } = await supabase.from('users').insert(dummyUser);
      if (insertError) throw insertError;
    }

    return NextResponse.json({ success: true, taxonomy });
  } catch (error: any) {
    console.error('Forge create error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
