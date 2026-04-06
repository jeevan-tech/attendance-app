import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

// Helper functions for reading and writing to the local db.json file
const getDbPath = () => path.resolve(process.cwd(), 'db.json');
const readDb = () => JSON.parse(fs.readFileSync(getDbPath(), 'utf8'));
const writeDb = (data: any) => fs.writeFileSync(getDbPath(), JSON.stringify(data, null, 2));

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, password, managerEmail, projectName, shift } = body;

    // Validate absolute minimum requirements
    if (!name || !email || !password) {
       return NextResponse.json({ success: false, message: 'Name, Email, and Password are strictly required.' }, { status: 400 });
    }

    const db = readDb();
    if (!db.users) db.users = [];

    // Check if the user already exists
    const userIndex = db.users.findIndex((u: any) => u.UserEmail.toLowerCase() === email.toLowerCase());

    if (userIndex !== -1) {
       // Legacy User Flow: They exist, but let's check if they already have a password.
       if (db.users[userIndex].Password) {
           return NextResponse.json({ success: false, message: 'This email is already registered with a password.' }, { status: 409 });
       }
       
       // Inject the password into the legacy profile
       db.users[userIndex].Password = password;
       writeDb(db);
       
       return NextResponse.json({ success: true, message: 'Legacy profile successfully secured with a new password.' });
    }

    // New Employee Flow: Build a completely fresh Employee record
    const newUser = {
       Title: name,
       UserEmail: email,
       ManagerEmail: managerEmail || "Unassigned",
       ProjectName: projectName || "Unassigned",
       Shift: shift || "Morning Shift",
       ShiftChangeRequest: null,
       Password: password
    };

    db.users.push(newUser);
    writeDb(db);

    return NextResponse.json({ success: true, message: 'New employee registered successfully!' });

  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Internal Server Error during registration.' }, { status: 500 });
  }
}
