import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

// Helper function to resolve the absolute path to the local database file.
// process.cwd() gets the runtime root directory of the server.
const getDbPath = () => path.resolve(process.cwd(), 'db.json');

// Helper function to synchronously read the db.json file and convert the text into a Javascript object.
const readDb = () => JSON.parse(fs.readFileSync(getDbPath(), 'utf8'));

// Helper function to synchronously convert the Javascript object back into text and overwrite db.json.
// The `null, 2` arguments format the JSON beautifully with 2-space indentation.
const writeDb = (data: any) => fs.writeFileSync(getDbPath(), JSON.stringify(data, null, 2));

// ==========================================
// GET METHOD: Fetching Logs
// ==========================================
export async function GET(request: Request) {
  // Extract URL queries mathematically, e.g., /api/logs?managerEmail=x
  const { searchParams } = new URL(request.url);
  const managerEmail = searchParams.get('managerEmail');
  const userEmail = searchParams.get('userEmail');

  const db = readDb();
  let logs = db.logs || [];

  // FILTER LOGIC: If a Manager requests their dashboard, we drop all logs that don't belong to their direct team.
  if (managerEmail) {
    logs = logs.filter((log: any) => log.ManagerEmail.toLowerCase() === managerEmail.toLowerCase());
  }
  
  // FILTER LOGIC: If an Employee requests their dashboard, we drop all logs except their own so they can see their active shift.
  if (userEmail) {
      logs = logs.filter((log: any) => log.UserEmail?.toLowerCase() === userEmail.toLowerCase());
  }

  // Return the filtered array back to the frontend.
  return NextResponse.json({ success: true, logs });
}

// ==========================================
// POST METHOD: Checking In (Creating a new shift)
// ==========================================
export async function POST(request: Request) {
  try {
    const body = await request.json();
    // Destructure the massive payload sent by the frontend camera and IP trackers
    const { UserEmail, EmployeeName, ManagerEmail, LocationStatus, Selfie, IPAddress } = body;

    const db = readDb();
    if (!db.logs) db.logs = [];

    // SECURITY CHECK: Strictly prevent Dual Check-Ins / Duplicate logs on the backend
    const todayStr = new Date().toDateString();
    const existingLogToday = db.logs.find((l: any) => 
       l.UserEmail?.toLowerCase() === UserEmail?.toLowerCase() && 
       new Date(l.CheckInTime).toDateString() === todayStr
    );

    if (existingLogToday) {
       return NextResponse.json({ success: false, message: 'You have already checked in or completed a shift today.' }, { status: 409 });
    }
    
    // Construct the brand new attendance record.
    const newLog = {
      id: Date.now().toString(),          // Generate a unique ID using the current millisecond timestamp
      UserEmail,                          // Employee identifier
      EmployeeName,                       // Display name
      ManagerEmail,                       // For routing to the correct Manager dashboard
      LocationStatus,                     // "Corporate Network" or "External Network"
      IPAddress,                          // Exact recorded IP string
      CheckInTime: new Date().toISOString(), // The exact server time of check-in, blocking client-side time manipulation
      CheckOutTime: null,                 // Initially null as the shift just started
      ManagerComment: "",                 // Blank until a manager edits it
      SelfieIn: Selfie,                   // The Base64 image string from the camera canvas
      SelfieOut: null,
      ValidShift: false                   // Defaults to false until they hit the 4-hour mark
    };
    
    // Push the newest record to the back of the array.
    db.logs.push(newLog);
    
    // Lock the data back onto the hard drive.
    writeDb(db);
    return NextResponse.json({ success: true, log: newLog });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}

// ==========================================
// PUT METHOD: Altering an active shift (Checking Out / Manager Comments)
// ==========================================
export async function PUT(request: Request) {
    try {
      const body = await request.json();
      // 'type' dictates if the user is checking out, or if the manager is adding a comment.
      const { id, type, payload } = body;
  
      const db = readDb();
      // Find the specific array position of the target record using its unique ID
      const logIndex = db.logs.findIndex((l: any) => l.id === id);
  
      if (logIndex === -1) return NextResponse.json({ success: false, message: 'Log not found' }, { status: 404 });
  
      if (type === 'CHECKOUT') {
        // SECURITY ENFORCEMENT: 4 hour minimum logic
        // We pull the CheckInTime directly from the database (so hackers cannot manipulate frontend variables)
        const checkInTime = new Date(db.logs[logIndex].CheckInTime);
        const checkOutTime = new Date();
        
        // Calculate the difference in milliseconds, and divide by 36e5 (3,600,000) to get absolute Hours.
        const diffHours = Math.abs(checkOutTime.getTime() - checkInTime.getTime()) / 36e5;
  
        // If they try to bypass the frontend and hit the API directly under 4 hours, physically reject the request.
        if (diffHours < 4) {
             return NextResponse.json({ success: false, message: 'Minimum 4 hours required before checkout.' }, { status: 400 });
        }
  
        // If valid, stamp out the shift.
        db.logs[logIndex].CheckOutTime = checkOutTime.toISOString();
        db.logs[logIndex].SelfieOut = payload.SelfieOut;
        db.logs[logIndex].ValidShift = true; // Mark as eligible for payroll/credit
        
      } else if (type === 'MANAGER_COMMENT') {
        // If a Manager is just updating a comment, cleanly inject string data without touching timestamps.
        db.logs[logIndex].ManagerComment = payload.ManagerComment;
      }
  
      writeDb(db);
      return NextResponse.json({ success: true, log: db.logs[logIndex] });
    } catch (error) {
      return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
    }
}
