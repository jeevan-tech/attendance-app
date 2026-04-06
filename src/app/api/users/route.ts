import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const getDbPath = () => path.resolve(process.cwd(), 'db.json');
const readDb = () => JSON.parse(fs.readFileSync(getDbPath(), 'utf8'));
const writeDb = (data: any) => fs.writeFileSync(getDbPath(), JSON.stringify(data, null, 2));

// GET /api/users
// Supports:
// ?managerEmail=someone -> returns all users under this manager
// ?email=someone -> returns a specific user profile
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const managerEmail = searchParams.get('managerEmail');
  const email = searchParams.get('email');

  const db = readDb();
  let users = db.users || [];

  if (managerEmail) {
    users = users.filter((u: any) => u.ManagerEmail?.toLowerCase() === managerEmail?.toLowerCase());
    return NextResponse.json({ success: true, users });
  }

  if (email) {
    const user = users.find((u: any) => u.UserEmail?.toLowerCase() === email?.toLowerCase());
    if (user) return NextResponse.json({ success: true, user });
    return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, users });
}

// PUT /api/users
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { email, type, payload } = body;

    const db = readDb();
    const userIndex = db.users.findIndex((u: any) => u.UserEmail?.toLowerCase() === email?.toLowerCase());

    if (userIndex === -1) {
      return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });
    }

    if (type === 'REQUEST_SHIFT_CHANGE') {
      db.users[userIndex].ShiftChangeRequest = {
        RequestedShift: payload.RequestedShift,
        Comments: payload.Comments,
        Status: 'Pending'
      };
    } else if (type === 'APPROVE_SHIFT_CHANGE') {
      if (db.users[userIndex].ShiftChangeRequest) {
        db.users[userIndex].Shift = db.users[userIndex].ShiftChangeRequest.RequestedShift;
        db.users[userIndex].ShiftChangeRequest.Status = 'Approved';
      }
    } else if (type === 'REJECT_SHIFT_CHANGE') {
      if (db.users[userIndex].ShiftChangeRequest) {
        db.users[userIndex].ShiftChangeRequest.Status = 'Rejected';
      }
    } else if (type === 'CLEAR_SHIFT_REQUEST') {
       db.users[userIndex].ShiftChangeRequest = null;
    } else if (type === 'MANAGER_ASSIGN_SHIFT') {
       // Direct override triggered directly from the Manager Directory Grid
       db.users[userIndex].Shift = payload.Shift;
    }

    writeDb(db);
    return NextResponse.json({ success: true, user: db.users[userIndex] });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Server Error' }, { status: 500 });
  }
}
