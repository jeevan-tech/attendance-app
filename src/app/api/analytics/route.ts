import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import fs from 'fs';
import path from 'path';

const FALLBACK_FILE = path.join(process.cwd(), 'analytics-fallback.json');

export async function GET(request: Request) {
  let projectName: string | null = null;
  try {
    const { searchParams } = new URL(request.url);
    projectName = searchParams.get('project');

    let query = supabase.from('project_analytics').select('*').order('uploaded_at', { ascending: false });
    if (projectName && projectName !== 'All') {
        query = query.eq('project_name', projectName);
    }
    
    const { data: analytics, error } = await query;
    if (error) throw error;

    return NextResponse.json({ success: true, analytics: analytics || [] });
  } catch (error) {
    console.warn('Analytics GET Error (Supabase failed, checking fallback):', error);
    // Fallback logic
    if (fs.existsSync(FALLBACK_FILE)) {
       try {
           const fileData = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf-8'));
           const filtered = projectName && projectName !== 'All' ? fileData.filter((d:any) => d.project_name === projectName) : fileData;
           return NextResponse.json({ success: true, analytics: filtered.reverse() });
       } catch (e) {
           return NextResponse.json({ success: true, analytics: [] });
       }
    }
    return NextResponse.json({ success: true, analytics: [] });
  }
}

export async function POST(request: Request) {
  let payload: any = null;
  try {
    const body = await request.json();
    payload = body.payload;

    const { data, error } = await supabase
       .from('project_analytics')
       .insert(payload);

    if (error) throw error;
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.warn('Analytics POST Error (Falling back to local disk persistence):', error);
    
    // Auto-Healing Strategy: Save locally if DB schema missing
    try {
        let currentData = [];
        if (fs.existsSync(FALLBACK_FILE)) {
            currentData = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf-8'));
        }
        currentData.push({ ...payload, uploaded_at: new Date().toISOString() });
        fs.writeFileSync(FALLBACK_FILE, JSON.stringify(currentData, null, 2));
        return NextResponse.json({ success: true, data: payload, disclaimer: 'Saved locally. Create project_analytics table in Supabase for cloud.' });
    } catch (fsError) {
        return NextResponse.json({ success: false, message: 'Total Failure to save analytics' }, { status: 500 });
    }
  }
}
