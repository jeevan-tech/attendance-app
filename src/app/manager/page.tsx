"use client";
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { LayoutDashboard, LogOut, Terminal, RefreshCw } from 'lucide-react';
import AgenticBriefing from '@/components/AgenticBriefing';
import BurnoutMatrix from '@/components/BurnoutMatrix';
import ActionQueue from '@/components/ActionQueue';

// Dynamically import 3D Canvas with ssr: false to prevent hydration failures on Next.js server compilation
const IsometricTeamGrid = dynamic(() => import('@/components/IsometricTeamGrid'), { 
  ssr: false,
  loading: () => (
    <div 
      style={{
        width: '100%',
        height: '100%',
        minHeight: '100vh',
        background: '#0b0f19',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#6b7280',
        fontFamily: 'monospace',
        fontSize: '0.875rem'
      }}
    >
      <RefreshCw className="w-5 h-5 mr-2" style={{ animation: 'spin 1.5s linear infinite' }} />
      Initializing 3D Telemetry Grid...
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
    <div 
      style={{
        position: 'relative',
        width: '100%',
        minHeight: '100vh',
        overflowX: 'hidden',
        background: '#0b0f19',
        color: 'white'
      }}
    >
      
      {/* BACKGROUND: 3D React Three Fiber Isometric Grid */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
        <IsometricTeamGrid />
      </div>

      {/* FOREGROUND: Interactive HUD Dashboard Elements */}
      <div 
        className="hud-container" 
        style={{ 
          position: 'relative', 
          zIndex: 10, 
          pointerEvents: 'none' 
        }}
      >
        
        {/* HEADER BAR (Interactive) */}
        <header className="hud-header" style={{ pointerEvents: 'auto', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div 
              style={{
                padding: '0.65rem',
                borderRadius: '12px',
                background: 'rgba(168, 85, 247, 0.1)',
                border: '1px solid rgba(168, 85, 247, 0.2)',
                color: '#c084fc',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <Terminal className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h1 
                style={{
                  margin: 0,
                  fontSize: '0.875rem',
                  fontWeight: 800,
                  letterSpacing: '0.15em',
                  textTransform: 'uppercase',
                  background: 'linear-gradient(to right, white, #d8b4fe, #a855f7)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent'
                }}
              >
                Overwatch Manager Core
              </h1>
              <p style={{ margin: '0.1rem 0 0 0', fontSize: '10px', color: '#9ca3af', letterSpacing: '0.1em', textTransform: 'uppercase', fontFamily: 'monospace' }}>
                Secure Telemetry Terminal / Node HUD
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
            {/* Real-time System Clock */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', fontFamily: 'monospace' }}>
              <span style={{ fontSize: '9px', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Local System Time</span>
              <span style={{ fontSize: '0.875rem', fontWeight: 700, color: '#e5e7eb' }}>{systemTime || '00:00:00'}</span>
            </div>

            {/* Manager identity badge */}
            <div 
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.35rem 0.75rem',
                borderRadius: '12px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)'
              }}
            >
              <div 
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  background: 'rgba(168, 85, 247, 0.8)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '10px',
                  fontWeight: 700,
                  color: 'white',
                  textTransform: 'uppercase',
                  boxShadow: '0 0 10px rgba(168, 85, 247, 0.3)'
                }}
              >
                {currentUser.Name?.substring(0, 2) || 'MG'}
              </div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'white' }}>{currentUser.Name}</div>
                <div style={{ fontSize: '9px', color: '#6b7280', fontFamily: 'monospace', textTransform: 'uppercase' }}>Manager Node</div>
              </div>
            </div>

            {/* Control buttons */}
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button 
                onClick={() => router.push('/dashboard')}
                style={{
                  padding: '0.65rem',
                  borderRadius: '12px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#d1d5db',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title="Employee Dashboard"
              >
                <LayoutDashboard className="w-4 h-4" />
              </button>
              <button 
                onClick={handleLogout}
                style={{
                  padding: '0.65rem',
                  borderRadius: '12px',
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  color: '#f87171',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title="Disconnect Terminal"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* MAIN HUD INTERACTION VIEW */}
        <main 
          style={{
            flex: 1,
            width: '100%',
            display: 'grid',
            gridTemplateColumns: 'repeat(12, 1fr)',
            gap: '1.5rem',
            alignItems: 'start'
          }}
        >
          {/* LEFT SECTION: Burnout Matrix Side Panel (Interactive) */}
          <div className="pointer-events-auto" style={{ gridColumn: 'span 4' }}>
            <BurnoutMatrix />
          </div>

          {/* MIDDLE SECTION: Empty spacing to reveal the 3D Canvas Layer in central viewport */}
          <div style={{ gridColumn: 'span 8', height: '500px' }} />
          
        </main>

        {/* BOTTOM HUD SECTION: Agentic Briefing & Action Queue (Interactive) */}
        <footer 
          style={{
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: '1.5rem',
            width: '100%',
            marginTop: '1.5rem'
          }}
        >
          <div className="pointer-events-auto" style={{ flex: 1, maxWidth: 'calc(100% - 380px)' }}>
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
