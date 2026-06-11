import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return processDailyAttendance(request);
}

export async function POST(request: Request) {
  return processDailyAttendance(request);
}

async function processDailyAttendance(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get('date'); // Allow processing a specific date for backfills/testing
    const isDev = process.env.NODE_ENV === 'development';
    
    // Security check: Only allow development bypass or valid CRON_SECRET token
    if (!isDev && process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const now = dateParam ? new Date(dateParam) : new Date();
    
    // We calculate "today" in India Standard Time (IST, UTC+5:30)
    // Create UTC date bounds representing the selected day in IST
    const localTodayStr = now.toLocaleDateString("en-US", { timeZone: "Asia/Kolkata" });
    const localToday = new Date(localTodayStr);
    
    const todayStart = new Date(localToday.getFullYear(), localToday.getMonth(), localToday.getDate(), 0, 0, 0);
    const todayEnd = new Date(localToday.getFullYear(), localToday.getMonth(), localToday.getDate(), 23, 59, 59);

    // 1. Fetch all active users
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('*');

    if (usersError) throw usersError;
    if (!users || users.length === 0) {
      return NextResponse.json({ success: true, message: 'No users found to process.' });
    }

    // 2. Fetch all logs for today
    const { data: logs, error: logsError } = await supabase
      .from('logs')
      .select('*')
      .gte('CheckInTime', todayStart.toISOString())
      .lte('CheckInTime', todayEnd.toISOString());

    if (logsError) throw logsError;

    // 3. Fetch all redemptions for today to check for approved remote days/leaves
    const { data: redemptions, error: redemptionsError } = await supabase
      .from('redemptions')
      .select('*')
      .eq('Status', 'Approved');

    // Create maps for efficient lookup
    const logsByUser = new Map<string, any>();
    if (logs) {
      logs.forEach(log => {
        if (log.UserEmail) {
          logsByUser.set(log.UserEmail.toLowerCase().trim(), log);
        }
      });
    }

    // Redemptions map keyed by UserEmail + RewardType
    const redemptionsByUser = new Map<string, any[]>();
    if (redemptions) {
      redemptions.forEach(red => {
        const email = red.UserEmail.toLowerCase().trim();
        const existing = redemptionsByUser.get(email) || [];
        existing.push(red);
        redemptionsByUser.set(email, existing);
      });
    }

    const results = [];
    const isWeekend = localToday.getDay() === 0 || localToday.getDay() === 6; // Sunday = 0, Saturday = 6

    for (const user of users) {
      const email = user.UserEmail.toLowerCase().trim();
      const log = logsByUser.get(email);
      const userRedemptions = redemptionsByUser.get(email) || [];

      // Check if user redeemed a Remote Day or a Friday Pass for today
      const hasRemotePass = userRedemptions.some(r => r.RewardType === 'remote_day');
      const hasFridayPass = userRedemptions.some(r => r.RewardType === 'friday_pass');
      const hasLatePass = userRedemptions.some(r => r.RewardType === 'late_pass');

      let streakAction: 'increment' | 'reset' | 'keep' = 'keep';
      let pointsEarned = 0;
      let reason = '';

      if (log) {
        // Evaluate check-in time against scheduled shift
        const checkIn = new Date(log.CheckInTime);
        const shiftStart = log.scheduled_shift?.start || '09:00';
        const [shiftHour, shiftMin] = shiftStart.split(':').map(Number);
        
        // Convert check-in to IST hours and minutes
        const localCheckInStr = checkIn.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
        const localCheckIn = new Date(localCheckInStr);
        const checkInHour = localCheckIn.getHours();
        const checkInMin = localCheckIn.getMinutes();

        const checkInMinutesTotal = checkInHour * 60 + checkInMin;
        const shiftMinutesTotal = shiftHour * 60 + shiftMin;
        
        // Late mark: 15 minutes grace period
        let isLate = checkInMinutesTotal > shiftMinutesTotal + 15;
        
        // If they checked in late but have a Late Pass redemption for today, waive it
        if (isLate && hasLatePass) {
          isLate = false;
          reason += '[Late check-in waived by Late Pass] ';
        }

        // Shift duration fulfilled
        let completedShift = false;
        if (log.CheckOutTime) {
          const checkOut = new Date(log.CheckOutTime);
          const durationHours = (checkOut.getTime() - checkIn.getTime()) / 36e5;
          
          // General and Afternoon Shifts are 9 hours, Morning and Night are 8 hours
          const shiftName = (user.Shift || '').toLowerCase();
          const requiredHours = (shiftName.includes('morning') || shiftName.includes('night')) ? 8 : 9;

          // If Friday pass is active, they only need 4 hours check-out
          const finalRequiredHours = (hasFridayPass && localToday.getDay() === 5) ? 4 : requiredHours;

          completedShift = durationHours >= finalRequiredHours;
        }

        const isAutoCheckedOut = log.is_auto_checked_out || false;

        // Check if all operational excellence criteria met
        if (!isLate && completedShift && !isAutoCheckedOut) {
          streakAction = 'increment';
          pointsEarned = 10; // Base points
          reason += 'Perfect Attendance Day';
        } else {
          streakAction = 'reset';
          if (isLate) reason += 'Late Check-in ';
          if (!completedShift) reason += 'Incomplete Shift duration ';
          if (isAutoCheckedOut) reason += 'System Auto-checkout triggered ';
        }

      } else {
        // No log found for today
        if (isWeekend) {
          // Do not reset streak on weekends
          streakAction = 'keep';
          reason = 'Weekend (No Reset)';
        } else if (hasRemotePass) {
          // User had an approved Remote Day, so we keep their streak (or increment it as working remote)
          streakAction = 'keep';
          reason = 'Approved Work From Anywhere (WFA)';
        } else {
          // Weekday absence without WFA pass resets streak
          streakAction = 'reset';
          reason = 'Absent (No Check-in Log)';
        }
      }

      // Apply streak mutations
      let newStreak = user.current_streak_days || 0;
      let newStage = user.core_evolution_stage || 1;
      let finalPoints = user.flow_points_balance || 0;

      if (streakAction === 'increment') {
        newStreak += 1;
        
        // Apply milestone bonuses
        let bonus = 0;
        if (newStreak === 5) bonus = 15;
        else if (newStreak === 10) bonus = 30;
        else if (newStreak === 20) bonus = 50;
        else if (newStreak === 30) bonus = 100;

        pointsEarned += bonus;
        finalPoints += pointsEarned;

        // Stage evolution logic
        if (newStreak >= 30) newStage = 4;      // Plasma State
        else if (newStreak >= 15) newStage = 3; // Particle Orbits
        else if (newStreak >= 8) newStage = 2;  // Glassmorphic
        else newStage = 1;                      // Wireframe

        // Create positive notification
        await supabase.from('notifications').insert({
          UserEmail: user.UserEmail,
          Message: bonus > 0 
            ? `🔥 INCREDIBLE! You hit a ${newStreak}-day streak and reached Stage ${newStage}! +${pointsEarned} Flow Points deposited (includes milestone bonus).`
            : `⚡ Perfect shift completed! Current streak: ${newStreak} days. +10 Flow Points deposited.`,
          IsRead: false
        });

      } else if (streakAction === 'reset' && newStreak > 0) {
        newStreak = 0;
        newStage = 1;

        // Create negative notification
        await supabase.from('notifications').insert({
          UserEmail: user.UserEmail,
          Message: `⚠️ Attendance Streak Reset: Your streak was reset today because of: ${reason.trim()}.`,
          IsRead: false
        });
      }

      // Update database
      const updateData: any = {
        current_streak_days: newStreak,
        core_evolution_stage: newStage,
        flow_points_balance: finalPoints
      };

      await supabase
        .from('users')
        .update(updateData)
        .eq('id', user.id);

      results.push({
        email,
        streakAction,
        reason,
        streak: newStreak,
        stage: newStage,
        pointsAwarded: pointsEarned,
        totalPoints: finalPoints
      });
    }

    return NextResponse.json({ success: true, date: localTodayStr, processedCount: users.length, results });

  } catch (error: any) {
    console.error('Cron Error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
