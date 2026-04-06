// Import NextResponse to handle HTTP responses back to the browser in Next.js
import { NextResponse } from 'next/server';
// Import the native filesystem module to read our local database file
import fs from 'fs';
// Import the path module to securely resolve file paths regardless of OS
import path from 'path';

// We export the POST function to handle incoming login requests safely
export async function POST(request: Request) {
  try {
    // Parse the JSON payload sent from the frontend login form
    const body = await request.json();
    
    // Extract the email address and password that the user typed in
    const { email, password } = body;

    // Securely construct the absolute path to our local db.json file
    // process.cwd() gets the root directory of the Next.js application
    const dbPath = path.resolve(process.cwd(), 'db.json');
    
    // Read the text from the db.json file and parse it into a live Javascript Object
    const data = JSON.parse(fs.readFileSync(dbPath, 'utf8'));

    // SECURITY CHECK: Scan the 'users' array to see if the requested email matches an Employee record.
    // We convert both to lower case to ensure "Email@movate.com" matches "email@movate.com"
    const userIndex = data.users.findIndex((u: any) => u.UserEmail?.toLowerCase() === email?.toLowerCase());
    const user = userIndex !== -1 ? data.users[userIndex] : null;

    // If an employee identity was found in the database...
    if (user) {
      // MANAGER DETECTION: We scan the entire database again. 
      // If ANY employee lists THIS user as their specific ManagerEmail, we upgrade this user's privileges to Manager.
      const isManager = data.users.some((u: any) => u.ManagerEmail?.toLowerCase() === email?.toLowerCase());
      
      // PASSWORD SECURITY BINDING
      // Validate that the provided password matches. If the user doesn't have a password yet, we block them and force them to sign up.
      if (!user.Password) {
         return NextResponse.json({ success: false, message: 'Your account requires a password update. Please use the Sign Up page to set your password.' }, { status: 403 });
      }
      
      if (user.Password !== password) {
         return NextResponse.json({ success: false, message: 'Invalid password. Please try again.' }, { status: 401 });
      }
      
      // Return a successful HTTP 200 JSON object with their constructed profile, passing the frontend gate.
      return NextResponse.json({
        success: true,
        user: {
          Name: user.Title,          // Their formal name
          Email: user.UserEmail,     // Their login email
          ManagerEmail: user.ManagerEmail, // The email of THEIR boss
          IsManager: isManager,      // Their Boolean dashboard privilege
          ProjectName: user.ProjectName,
          Shift: user.Shift,
          ShiftChangeRequest: user.ShiftChangeRequest
        }
      });
    }

    // EXTRA SAFEGUARD: The user might be a high-level manager who doesn't have an Employee record themselves.
    // They must sign up to establish a secure password before logging in.
    const hasDirectReports = data.users.some((u: any) => u.ManagerEmail?.toLowerCase() === email?.toLowerCase());
    if (hasDirectReports) {
        return NextResponse.json({ success: false, message: 'Manager Profile detected without a secure password. Please Sign Up to register your password.' }, { status: 403 });
    }

    // If the email is neither an Employee nor a Manager, violently reject the login attempt with 404.
    return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });
    
  } catch (error) {
    // Catch any system errors (like a corrupted db.json file) to prevent server crashes
    console.error(error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}
