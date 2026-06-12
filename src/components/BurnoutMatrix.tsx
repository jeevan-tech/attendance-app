"use client";
import React from 'react';
import { AlertCircle, Flame, Gift } from 'lucide-react';

interface EmployeeNode {
  id: string;
  name: string;
  projectName: string;
  burnoutIndex: number;
  sparklineData: string;
  status: 'normal' | 'warning' | 'critical';
}

const mockEmployees: EmployeeNode[] = [
  {
    id: '1',
    name: 'Jeevan Baliji',
    projectName: 'Autonomous Attendance System',
    burnoutIndex: 88,
    sparklineData: 'M0,15 L10,8 L20,22 L30,5 L40,18 L50,12 L60,25 L70,8 L80,18 L90,6 L100,14',
    status: 'warning',
  },
  {
    id: '2',
    name: 'John Doe',
    projectName: 'Core Engine V2',
    burnoutIndex: 92,
    sparklineData: 'M0,22 L10,18 L20,25 L30,22 L40,28 L50,24 L60,29 L70,22 L80,27 L90,26 L100,28',
    status: 'critical',
  },
  {
    id: '3',
    name: 'Jane Smith',
    projectName: 'UX Redesign Interface',
    burnoutIndex: 45,
    sparklineData: 'M0,5 L10,12 L20,8 L30,15 L40,9 L50,11 L60,7 L70,12 L80,8 L90,14 L100,10',
    status: 'normal',
  },
  {
    id: '4',
    name: 'Bob Johnson',
    projectName: 'Telemetry Integrations',
    burnoutIndex: 68,
    sparklineData: 'M0,10 L10,18 L20,12 L30,20 L40,15 L50,18 L60,12 L70,22 L80,14 L90,18 L100,15',
    status: 'normal',
  }
];

export default function BurnoutMatrix() {
  const getBorderClass = (status: EmployeeNode['status']) => {
    switch (status) {
      case 'warning':
        return 'hud-border-warning';
      case 'critical':
        return 'hud-border-critical';
      case 'normal':
      default:
        return 'hud-border-normal';
    }
  };

  const getBurnoutBadgeStyle = (score: number): React.CSSProperties => {
    if (score >= 90) return { color: '#f87171', background: 'rgba(239, 68, 68, 0.1)', borderColor: 'rgba(239, 68, 68, 0.2)' };
    if (score >= 80) return { color: '#fbbf24', background: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.2)' };
    return { color: '#38bdf8', background: 'rgba(56, 189, 248, 0.1)', borderColor: 'rgba(56, 189, 248, 0.2)' };
  };

  return (
    <div className="hud-glass-card" style={{ width: '100%', maxWidth: '380px' }}>
      {/* Top light highlight */}
      <div 
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '1px',
          background: 'linear-gradient(to right, transparent, rgba(255, 255, 255, 0.15), transparent)',
          pointerEvents: 'none'
        }} 
      />

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Flame className="w-5 h-5 text-rose-500 animate-pulse" />
          <h3 style={{ fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.1em', color: '#d1d5db', textTransform: 'uppercase', margin: 0 }}>
            Resource Burnout Matrix
          </h3>
        </div>
        <span 
          style={{
            padding: '0.15rem 0.4rem',
            borderRadius: '4px',
            fontSize: '10px',
            fontWeight: 600,
            fontFamily: 'monospace',
            background: 'rgba(255, 255, 255, 0.05)',
            color: '#9ca3af',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            textTransform: 'uppercase'
          }}
        >
          14d Telemetry
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto', maxHeight: '550px', paddingRight: '4px' }}>
        {mockEmployees.map((emp) => (
          <div
            key={emp.id}
            className={getBorderClass(emp.status)}
            style={{
              borderRadius: '16px',
              padding: '1rem',
              transition: 'all 0.3s ease'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.875rem', fontWeight: 700, color: 'white' }}>{emp.name}</h4>
                <p style={{ margin: '0.1rem 0 0 0', fontSize: '11px', color: '#9ca3af', letterSpacing: '0.02em' }}>{emp.projectName}</p>
              </div>

              {/* Burnout Score Badge */}
              <div 
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  padding: '0.25rem 0.65rem',
                  borderRadius: '9999px',
                  border: '1px solid',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  ...getBurnoutBadgeStyle(emp.burnoutIndex)
                }}
              >
                <span>{emp.burnoutIndex}%</span>
                {emp.burnoutIndex >= 80 && <AlertCircle className="w-3.5 h-3.5" />}
              </div>
            </div>

            {/* Sparkline & Details */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginTop: '0.5rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '10px', color: '#6b7280', textTransform: 'uppercase', fontWeight: 600, fontFamily: 'monospace' }}>14d Hour Density</span>
                <span style={{ fontSize: '0.75rem', color: 'white', fontWeight: 500, fontFamily: 'monospace', marginTop: '0.1rem' }}>8.4h average</span>
              </div>
              
              {/* Sparkline SVG */}
              <div style={{ width: '100px', height: '30px' }}>
                <svg width="100%" height="100%" viewBox="0 0 100 30" style={{ overflow: 'visible' }}>
                  <path
                    d={emp.sparklineData}
                    fill="none"
                    stroke={emp.burnoutIndex >= 80 ? '#f59e0b' : '#38bdf8'}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            {/* Conditional Action Button */}
            {emp.burnoutIndex > 80 && (
              <button 
                className="hud-purple-btn"
                style={{ marginTop: '1rem' }}
                onClick={() => alert(`Friday Pass suggested for ${emp.name}`)}
              >
                <Gift className="w-3.5 h-3.5" />
                Suggest 4-Hour Friday Pass
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
