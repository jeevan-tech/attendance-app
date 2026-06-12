"use client";
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { LayoutDashboard, LogOut, Terminal, Users, RefreshCw } from 'lucide-react';
import AgenticBriefing from '@/components/AgenticBriefing';
import BurnoutMatrix from '@/components/BurnoutMatrix';
import ActionQueue from '@/components/ActionQueue';

// Dynamically import 3D Canvas with ssr: false to prevent hydration failures on Next.js server compilation
const IsometricTeamGrid = dynamic(() => import('@/components/IsometricTeamGrid'), { 
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-screen bg-[#0b0f19] flex items-center justify-center text-gray-500 font-mono text-sm">
      <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Initializing 3D Telemetry Grid...
    </div>
  )
});

export default function ManagerDashboard() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [systemTime, setSystemTime] = useState<string>('');

  useEffect(() => {
    // Read user session from localStorage
    const storedUser = localStorage.getItem('currentUser');
    if (!storedUser) {
      router.push('/');
      return;
    }
    const parsed = JSON.parse(storedUser);
    if (!parsed.IsManager) {
      router.push('/dashboard');
      return;
    }
    setCurrentUser(parsed);

    // Dynamic Clock updating
    const updateTime = () => {
      const now = new Date();
      setSystemTime(now.toLocaleTimeString('en-US', { hour12: false }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('currentUser');
    router.push('/');
  };

  if (!currentUser) return null;

  return (
    <div className="relative w-full min-h-screen overflow-x-hidden bg-[#0b0f19] text-white font-sans selection:bg-purple-500/30">
      
      {/* BACKGROUND: 3D React Three Fiber Isometric Grid */}
      <div className="absolute inset-0 w-full h-full z-0">
        <IsometricTeamGrid />
      </div>

      {/* FOREGROUND: Interactive HUD Dashboard Elements */}
      <div className="relative z-10 w-full min-h-screen pointer-events-none flex flex-col justify-between p-6">
        
        {/* HEADER BAR (Interactive) */}
        <header className="pointer-events-auto flex items-center justify-between w-full rounded-2xl bg-white/[0.02] backdrop-blur-md border border-white/5 p-4 mb-6 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
              <Terminal className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-widest uppercase bg-gradient-to-r from-white via-purple-300 to-purple-400 bg-clip-text text-transparent">
                Overwatch Manager Core
              </h1>
              <p className="text-[10px] text-gray-400 tracking-wider uppercase font-mono mt-0.5">
                Secure Telemetry Terminal / Node HUD
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            {/* Real-time System Clock */}
            <div className="hidden md:flex flex-col items-end font-mono">
              <span className="text-[9px] text-gray-500 uppercase tracking-widest">Local System Time</span>
              <span className="text-sm font-bold text-gray-200">{systemTime || '00:00:00'}</span>
            </div>

            {/* Manager identity badge */}
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10">
              <div className="w-6 h-6 rounded-full bg-purple-600/80 flex items-center justify-center text-[10px] font-bold text-white uppercase shadow-[0_0_10px_rgba(168,85,247,0.3)]">
                {currentUser.Name?.substring(0, 2) || 'MG'}
              </div>
              <div className="text-left">
                <div className="text-xs font-bold text-white">{currentUser.Name}</div>
                <div className="text-[9px] text-gray-500 font-mono tracking-wider">Manager Node</div>
              </div>
            </div>

            {/* Control buttons */}
            <div className="flex items-center gap-2">
              <button 
                onClick={() => router.push('/dashboard')}
                className="p-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 text-gray-300 hover:text-white transition-all duration-200 tooltip" 
                title="Employee Dashboard"
              >
                <LayoutDashboard className="w-4 h-4" />
              </button>
              <button 
                onClick={handleLogout}
                className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 hover:border-rose-500/30 text-rose-400 hover:text-rose-300 transition-all duration-200"
                title="Disconnect Terminal"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* MAIN HUD INTERACTION VIEW */}
        <main className="flex-1 w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT SECTION: Burnout Matrix Side Panel (Interactive) */}
          <section className="pointer-events-auto lg:col-span-4 xl:col-span-3 flex flex-col gap-6">
            <BurnoutMatrix />
          </section>

          {/* MIDDLE SECTION: Empty spacing to reveal the 3D Canvas Layer in central viewport */}
          <section className="hidden lg:block lg:col-span-8 xl:col-span-9 h-[500px]" />
          
        </main>

        {/* BOTTOM HUD SECTION: Agentic Briefing & Action Queue (Interactive) */}
        <footer className="w-full flex flex-col md:flex-row justify-between items-end gap-6 mt-6">
          <div className="pointer-events-auto w-full md:max-w-2xl lg:max-w-3xl">
            <AgenticBriefing />
          </div>
          
          <div className="pointer-events-auto">
            <ActionQueue />
          </div>
        </footer>

      </div>
    </div>
  );
}
