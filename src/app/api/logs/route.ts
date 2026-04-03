import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const getDbPath = () => path.resolve(process.cwd(), 'db.json');

const readDb = () => JSON.parse(fs.readFileSync(getDbPath(), 'utf8'));

const writeDb = (data: any) => fs.writeFileSync(getDbPath(), JSON.stringify(data, null, 2));

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const managerEmail = searchParams.get('managerEmail');
  const userEmail = searchParams.get('userEmail');

  const db = readDb();
  let logs = db.logs || [];

  if (managerEmail) {
    logs = logs.filter((log: any) => log.ManagerEmail.toLowerCase() === managerEmail.toLowerCase());
  }
  
  if (userEmail) {
      logs = logs.filter((log: any) => log.UserEmail.toLowerCase() === userEmail.toLowerCase());
  }

  return NextResponse.json({ success: true, logs });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { UserEmail, EmployeeName, ManagerEmail, LocationStatus, Selfie, IPAddress } = body;

    const db = readDb();
    
    // Create new log record
    const newLog = {
      id: Date.now().toString(),
      UserEmail,
      EmployeeName,
      ManagerEmail,
      LocationStatus, 
      IPAddress,
      CheckInTime: new Date().toISOString(),
      CheckOutTime: null,
      ManagerComment: "",
      SelfieIn: Selfie, // Store base64 image
      SelfieOut: null,
      ValidShift: false
    };

    if (!db.logs) db.logs = [];
    db.logs.push(newLog);
    
    writeDb(db);
    return NextResponse.json({ success: true, log: newLog });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
    try {
      const body = await request.json();
      const { id, type, payload } = body;
  
      const db = readDb();
      const logIndex = db.logs.findIndex((l: any) => l.id === id);
  
      if (logIndex === -1) return NextResponse.json({ success: false, message: 'Log not found' }, { status: 404 });
  
      if (type === 'CHECKOUT') {
        // Enforce 4 hour minimum logic
        const checkInTime = new Date(db.logs[logIndex].CheckInTime);
        const checkOutTime = new Date();
        const diffHours = Math.abs(checkOutTime.getTime() - checkInTime.getTime()) / 36e5;
  
        if (diffHours < 4) {
             return NextResponse.json({ success: false, message: 'Minimum 4 hours required before checkout.' }, { status: 400 });
        }
  
        db.logs[logIndex].CheckOutTime = checkOutTime.toISOString();
        db.logs[logIndex].SelfieOut = payload.SelfieOut;
        db.logs[logIndex].ValidShift = true;
      } else if (type === 'MANAGER_COMMENT') {
        db.logs[logIndex].ManagerComment = payload.ManagerComment;
      }
  
      writeDb(db);
      return NextResponse.json({ success: true, log: db.logs[logIndex] });
    } catch (error) {
      return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
    }
  }
