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
    const dateParam = searchParams.get('date'); // Allow processing a specific date for testing
    const isDev = process.env.NODE_ENV === 'development';
    
    // Security check
    if (!isDev && process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const now = dateParam ? new Date(dateParam) : new Date();
    
    // IST Timezone (India Standard Time)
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

    // 2. Fetch today's logs
    const { data: logs, error: logsError } = await supabase
      .from('logs')
      .select('*')
      .gte('CheckInTime', todayStart.toISOString())
      .lte('CheckInTime', todayEnd.toISOString());

    if (logsError) throw logsError;

    // 3. Fetch approved redemptions to check for remote day exemptions
    const { data: redemptions, error: redemptionsError } = await supabase
      .from('redemptions')
      .select('*')
      .eq('Status', 'Approved');

    const logsByUser = new Map<string, any>();
    if (logs) {
      logs.forEach(log => {
        if (log.UserEmail) {
          logsByUser.set(log.UserEmail.toLowerCase().trim(), log);
        }
      });
    }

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

      // Exemptions
      const hasRemotePass = userRedemptions.some(r => r.RewardType === 'remote_day');
      const hasFridayPass = userRedemptions.some(r => r.RewardType === 'friday_pass');
      const hasLatePass = userRedemptions.some(r => r.RewardType === 'late_pass');

      let streakAction: 'increment' | 'reset' | 'keep' = 'keep';
      let reason = '';

      if (log) {
        // Evaluate check-in time against scheduled shift
        const checkIn = new Date(log.CheckInTime);
        const shiftStart = log.scheduled_shift?.start || '09:00';
        const [shiftHour, shiftMin] = shiftStart.split(':').map(Number);
        
        // Convert to local IST
        const localCheckInStr = checkIn.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
        const localCheckIn = new Date(localCheckInStr);
        const checkInHour = localCheckIn.getHours();
        const checkInMin = localCheckIn.getMinutes();

        const checkInMinutesTotal = checkInHour * 60 + checkInMin;
        const shiftMinutesTotal = shiftHour * 60 + shiftMin;
        
        // Late mark: 15 min grace period
        let isLate = checkInMinutesTotal > shiftMinutesTotal + 15;
        
        if (isLate && hasLatePass) {
          isLate = false;
          reason += '[Late check-in waived by Late Pass] ';
        }

        // Shift duration fulfilled
        let completedShift = false;
        if (log.CheckOutTime) {
          const checkOut = new Date(log.CheckOutTime);
          const durationHours = (checkOut.getTime() - checkIn.getTime()) / 36e5;
          
          const shiftName = (user.Shift || '').toLowerCase();
          const requiredHours = (shiftName.includes('morning') || shiftName.includes('night')) ? 8 : 9;

          // Friday Pass only requires 4 hours
          const finalRequiredHours = (hasFridayPass && localToday.getDay() === 5) ? 4 : requiredHours;

          completedShift = durationHours >= finalRequiredHours;
        }

        const isAutoCheckedOut = log.is_auto_checked_out || false;

        if (!isLate && completedShift && !isAutoCheckedOut) {
          streakAction = 'increment';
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
          streakAction = 'keep';
          reason = 'Weekend';
        } else if (hasRemotePass) {
          streakAction = 'keep';
          reason = 'Approved Work From Anywhere (WFA)';
        } else {
          streakAction = 'reset';
          reason = 'Absent (No Check-in Log)';
        }
      }

      // Apply streak modifications
      let newStreak = user.current_streak || 0;
      let inventory = Array.isArray(user.inventory) ? [...user.inventory] : [];
      let newRewardAdded = null;

      if (streakAction === 'increment') {
        newStreak += 1;
        
        // Milestone drops
        if (newStreak === 10) {
          inventory.push('late_pass');
          newRewardAdded = 'Late Pass Waiver';
        } else if (newStreak === 20) {
          inventory.push('friday_pass');
          newRewardAdded = 'Half-Day Friday';
        } else if (newStreak === 30) {
          inventory.push('remote_day');
          newRewardAdded = 'No-Questions Remote Day';
        }

        // Create positive notification
        await supabase.from('notifications').insert({
          UserEmail: user.UserEmail,
          Message: newRewardAdded
            ? `🎁 MILESTONE UNLOCKED! You reached a ${newStreak}-day perfect streak. Unlocked: "${newRewardAdded}" dropped into your inventory!`
            : `🔥 Perfect shift completed! Current streak: ${newStreak} days. Keep it up!`,
          IsRead: false
        });

      } else if (streakAction === 'reset' && newStreak > 0) {
        newStreak = 0;

        // Create negative notification
        await supabase.from('notifications').insert({
          UserEmail: user.UserEmail,
          Message: `⚠️ Momentum Streak Reset: Your streak was reset today because of: ${reason.trim()}. Your inventory wallet is safe.`,
          IsRead: false
        });
      }

      // Update user model
      await supabase
        .from('users')
        .update({
          current_streak: newStreak,
          inventory: inventory
        })
        .eq('id', user.id);

      results.push({
        email,
        streakAction,
        reason,
        streak: newStreak,
        rewardAdded: newRewardAdded,
        inventorySize: inventory.length
      });
    }

    return NextResponse.json({ success: true, date: localTodayStr, processedCount: users.length, results });

  } catch (error: any) {
    console.error('Cron Error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
