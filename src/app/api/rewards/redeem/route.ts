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

    let rewardName = '';
    if (rewardType === 'late_pass') {
      rewardName = 'Late Check-in Pass';
    } else if (rewardType === 'friday_pass') {
      rewardName = 'Half-Day Friday Pass';
    } else if (rewardType === 'remote_day') {
      rewardName = 'No-Questions Remote Day Pass';
    } else {
      return NextResponse.json({ success: false, message: 'Invalid pass type requested.' }, { status: 400 });
    }

    // 2. Verify and consume from inventory
    const inventory = Array.isArray(user.inventory) ? [...user.inventory] : [];
    const index = inventory.indexOf(rewardType);
    
    if (index === -1) {
      return NextResponse.json({ 
        success: false, 
        message: `You do not have a ${rewardName} available in your inventory wallet.` 
      }, { status: 400 });
    }

    // Remove exactly one instance of the pass from the inventory
    inventory.splice(index, 1);

    // 3. Calculate target dates
    const now = new Date();
    let targetDateStr = now.toISOString().split('T')[0];

    if (rewardType === 'remote_day') {
      // Set to tomorrow (or next business day)
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);
      if (tomorrow.getDay() === 6) tomorrow.setDate(tomorrow.getDate() + 2); // Saturday -> Monday
      else if (tomorrow.getDay() === 0) tomorrow.setDate(tomorrow.getDate() + 1); // Sunday -> Monday
      targetDateStr = tomorrow.toISOString().split('T')[0];
    } else if (rewardType === 'friday_pass') {
      // Find upcoming Friday
      const friday = new Date(now);
      const day = friday.getDay();
      const diff = (day <= 5) ? (5 - day) : 6;
      friday.setDate(now.getDate() + diff);
      targetDateStr = friday.toISOString().split('T')[0];
    }

    // 4. Log in the redemptions table
    const newRedemption = {
      UserEmail: user.UserEmail,
      RewardType: rewardType,
      PointsSpent: 0, // No points are spent in the inventory economy
      RedeemedAt: now.toISOString(),
      TargetDate: targetDateStr,
      Status: 'Approved' // HR bypass is automatic
    };

    const { error: redError } = await supabase
      .from('redemptions')
      .insert([newRedemption]);

    if (redError) throw redError;

    // 5. Update user model (inventory array)
    const { error: updateError } = await supabase
      .from('users')
      .update({
        inventory: inventory,
        last_redemption: now.toISOString()
      })
      .eq('id', user.id);

    if (updateError) throw updateError;

    // 6. Handle specific pass backend side-effects
    let additionalInfo = '';
    if (rewardType === 'late_pass') {
      // Find today's log to waive late mark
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
        // Mark log as valid shift and record late waiver
        await supabase
          .from('logs')
          .update({
            ValidShift: true,
            ManagerComment: `${todayLog.ManagerComment || ''} [Late check-in waived automatically by Late Pass activation]`.trim()
          })
          .eq('id', todayLog.id);
        
        // Restore streak if it was reset to 0 in a previous run today
        if (user.current_streak === 0) {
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
            yesterdayStreak = 1;
          }
          const restoredStreak = Math.max(1, yesterdayStreak);
          
          await supabase
            .from('users')
            .update({ current_streak: restoredStreak })
            .eq('id', user.id);

          additionalInfo = ` Today's late check-in has been waived. Momentum streak restored to ${restoredStreak}!`;
        } else {
          additionalInfo = " Today's late check-in has been waived. Momentum streak preserved!";
        }
      } else {
        additionalInfo = " Late pass activated. It will be applied to today's shift log when created.";
      }
    }

    // 7. Notify employee
    await supabase.from('notifications').insert({
      UserEmail: user.UserEmail,
      Message: `🎉 Activated ${rewardName} for ${targetDateStr}.${additionalInfo} The AI Agent has bypassed HR and updated the scheduling system.`,
      IsRead: false
    });

    // 8. Notify manager
    if (user.ManagerEmail) {
      await supabase.from('notifications').insert({
        UserEmail: user.ManagerEmail,
        Message: `📢 System Notice: ${user.Title} (${user.UserEmail}) has activated a Micro-PTO pass: ${rewardName} for ${targetDateStr}. No approval required.`,
        IsRead: false
      });

      // 9. SIMULATED SLACK/TEAMS MANAGER INTEGRATION MESSAGE
      console.log('--------------------------------------------------');
      console.log(`🤖 AGENTIC HR BYPASS - OUTGOING WEBHOOK SIMULATION`);
      console.log(`To: Manager (${user.ManagerEmail})`);
      console.log(`Channel: Slack / MS Teams Direct Notification`);
      console.log(`Message: "System Notice: User ${user.Title} (${user.UserEmail}) has activated a Micro-PTO pass for a ${rewardName} scheduled on ${targetDateStr}. This transaction bypassed HR approval natively."`);
      console.log('--------------------------------------------------');
    }

    // Fetch updated profile
    const { data: updatedUsers } = await supabase.from('users').select('*').eq('id', user.id);
    const finalUser = updatedUsers && updatedUsers.length > 0 ? updatedUsers[0] : user;

    return NextResponse.json({
      success: true,
      message: `Successfully activated ${rewardName}!`,
      user: finalUser,
      redemption: newRedemption
    });

  } catch (error: any) {
    console.error('Activation Error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
