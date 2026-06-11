import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { UserEmail, rewardType } = body;

    if (!UserEmail || !rewardType) {
      return NextResponse.json({ success: false, message: 'Email and Reward Type are strictly required.' }, { status: 400 });
    }

    // 1. Fetch user profile
    const { data: users, error: findError } = await supabase
      .from('users')
      .select('*')
      .ilike('UserEmail', UserEmail.trim());

    if (findError) throw findError;
    const user = users && users.length > 0 ? users[0] : null;

    if (!user) {
      return NextResponse.json({ success: false, message: 'User profile not found.' }, { status: 404 });
    }

    // 2. Validate costs
    let cost = 0;
    let rewardName = '';
    
    if (rewardType === 'late_pass') {
      cost = 20;
      rewardName = 'Late Check-in Pass';
    } else if (rewardType === 'friday_pass') {
      cost = 100;
      rewardName = '4-Hour Friday Pass';
    } else if (rewardType === 'remote_day') {
      cost = 250;
      rewardName = 'No-Questions Remote Day Pass';
    } else {
      return NextResponse.json({ success: false, message: 'Invalid reward type requested.' }, { status: 400 });
    }

    const currentPoints = user.flow_points_balance || 0;
    if (currentPoints < cost) {
      return NextResponse.json({ success: false, message: `Insufficient Flow Points balance. Cost: ${cost} FP, Balance: ${currentPoints} FP.` }, { status: 400 });
    }

    // 3. Calculate target dates if applicable
    const now = new Date();
    let targetDateStr = now.toISOString().split('T')[0]; // Default to today

    if (rewardType === 'remote_day') {
      // Set to tomorrow (or next business day)
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);
      // Skip weekend if tomorrow is Saturday (6) or Sunday (0)
      if (tomorrow.getDay() === 6) tomorrow.setDate(tomorrow.getDate() + 2); // To Mon
      else if (tomorrow.getDay() === 0) tomorrow.setDate(tomorrow.getDate() + 1); // To Mon
      
      targetDateStr = tomorrow.toISOString().split('T')[0];
    } else if (rewardType === 'friday_pass') {
      // Find upcoming Friday
      const friday = new Date(now);
      const day = friday.getDay();
      const diff = (day <= 5) ? (5 - day) : 6; // If Sat/Sun, find next Fri
      friday.setDate(now.getDate() + diff);
      targetDateStr = friday.toISOString().split('T')[0];
    }

    // 4. Log in the redemptions table
    const newRedemption = {
      UserEmail: user.UserEmail,
      RewardType: rewardType,
      PointsSpent: cost,
      RedeemedAt: now.toISOString(),
      TargetDate: targetDateStr,
      Status: 'Approved' // HR bypass is automated and instant
    };

    const { data: insertedRed, error: redError } = await supabase
      .from('redemptions')
      .insert([newRedemption])
      .select()
      .single();

    if (redError) throw redError;

    // 5. Update user point balance
    const updatedPoints = currentPoints - cost;
    const { error: updateError } = await supabase
      .from('users')
      .update({
        flow_points_balance: updatedPoints,
        last_redemption: now.toISOString()
      })
      .eq('id', user.id);

    if (updateError) throw updateError;

    // 6. Handle specific reward backend side-effects
    let additionalInfo = '';
    if (rewardType === 'late_pass') {
      // Find today's log to waive the late mark
      const localTodayStr = now.toLocaleDateString("en-US", { timeZone: "Asia/Kolkata" });
      const localToday = new Date(localTodayStr);
      const todayStart = new Date(localToday.getFullYear(), localToday.getMonth(), localToday.getDate(), 0, 0, 0);
      const todayEnd = new Date(localToday.getFullYear(), localToday.getMonth(), localToday.getDate(), 23, 59, 59);

      const { data: logs, error: logFetchErr } = await supabase
        .from('logs')
        .select('*')
        .ilike('UserEmail', user.UserEmail)
        .gte('CheckInTime', todayStart.toISOString())
        .lte('CheckInTime', todayEnd.toISOString())
        .order('CheckInTime', { ascending: false })
        .limit(1);

      if (!logFetchErr && logs && logs.length > 0) {
        const todayLog = logs[0];
        // Mark the log as a valid shift and waive late mark
        await supabase
          .from('logs')
          .update({
            ValidShift: true,
            ManagerComment: `${todayLog.ManagerComment || ''} [Late check-in waived automatically by Late Pass redemption]`.trim()
          })
          .eq('id', todayLog.id);
        
        // Restore streak if it was reset to 0 in a previous run
        if (user.current_streak_days === 0) {
          // Find yesterday's streak
          const yesterday = new Date(localToday);
          yesterday.setDate(localToday.getDate() - 1);
          const yesterdayStart = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 0, 0, 0);
          const yesterdayEnd = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 23, 59, 59);

          const { data: pastLogs } = await supabase
            .from('logs')
            .select('*')
            .ilike('UserEmail', user.UserEmail)
            .gte('CheckInTime', yesterdayStart.toISOString())
            .lte('CheckInTime', yesterdayEnd.toISOString());

          let yesterdayStreak = 0;
          if (pastLogs && pastLogs.length > 0 && pastLogs[0].ValidShift) {
            // Restore streak to yesterday's streak + 1
            // For simplicity, let's query the logs or just set user's streak to 1 or pull from database audit
            // Since we can't easily traverse the full chain, let's set streak to 1 as default recovery or yesterday's streak if available
            yesterdayStreak = 1;
          }
          const restoredStreak = Math.max(1, yesterdayStreak);
          
          await supabase
            .from('users')
            .update({ current_streak_days: restoredStreak })
            .eq('id', user.id);

          additionalInfo = ` Today's check-in late mark waived. Attendance streak restored to ${restoredStreak}!`;
        } else {
          additionalInfo = " Today's check-in late mark waived. Attendance streak preserved!";
        }
      } else {
        additionalInfo = " Late pass logged. It will be automatically applied to today's shift log when created.";
      }
    }

    // 7. Inject into Notification list for Employee
    await supabase.from('notifications').insert({
      UserEmail: user.UserEmail,
      Message: `🎉 Redeemed ${rewardName} for ${cost} FP.${additionalInfo} The AI Agent has bypassed HR and updated the scheduling system.`,
      IsRead: false
    });

    // 8. Inject into Notification list for Manager
    if (user.ManagerEmail) {
      await supabase.from('notifications').insert({
        UserEmail: user.ManagerEmail,
        Message: `📢 System Notice: ${user.Title} (${user.UserEmail}) has redeemed a Micro-PTO pass for: ${rewardName} on ${targetDateStr}. No approval required.`,
        IsRead: false
      });

      // 9. SIMULATED SLACK/TEAMS MANAGER INTEGRATION MESSAGE
      console.log('--------------------------------------------------');
      console.log(`🤖 AGENTIC HR BYPASS - OUTGOING WEBHOOK SIMULATION`);
      console.log(`To: Manager (${user.ManagerEmail})`);
      console.log(`Channel: Slack / MS Teams Direct Notification`);
      console.log(`Message: "System Notice: User ${user.Title} (${user.UserEmail}) has redeemed a Micro-PTO pass for a ${rewardName} scheduled on ${targetDateStr}. This transaction bypassed HR approval natively via the Autonomy Core Ledger."`);
      console.log('--------------------------------------------------');
    }

    // Perform a fresh query to get the updated user profile
    const { data: updatedUsers } = await supabase.from('users').select('*').eq('id', user.id);
    const finalUser = updatedUsers && updatedUsers.length > 0 ? updatedUsers[0] : user;

    return NextResponse.json({
      success: true,
      message: `Successfully redeemed ${rewardName}!`,
      pointsSpent: cost,
      remainingPoints: finalUser.flow_points_balance,
      user: finalUser,
      redemption: insertedRed
    });

  } catch (error: any) {
    console.error('Redemption Error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
