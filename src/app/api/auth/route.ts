import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email } = body;

    const dbPath = path.resolve(process.cwd(), 'db.json');
    const data = JSON.parse(fs.readFileSync(dbPath, 'utf8'));

    // Check if the user exists in our DB
    const user = data.users.find((u: any) => u.UserEmail.toLowerCase() === email.toLowerCase());

    if (user) {
      // Is this person also a Manager for anyone? Let's check!
      const isManager = data.users.some((u: any) => u.ManagerEmail.toLowerCase() === email.toLowerCase());
      
      return NextResponse.json({
        success: true,
        user: {
          Name: user.Title,
          Email: user.UserEmail,
          ManagerEmail: user.ManagerEmail,
          IsManager: isManager
        }
      });
    }

    // Since the instruction says "Manager login vs User login", let's also allow a manager who might not be in the direct users list but manages someone.
    const hasDirectReports = data.users.some((u: any) => u.ManagerEmail.toLowerCase() === email.toLowerCase());
    if (hasDirectReports) {
      return NextResponse.json({
        success: true,
        user: {
          Name: "Manager",
          Email: email,
          ManagerEmail: email,
          IsManager: true
        }
      });
    }

    return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}
