"use client";
import React from 'react';
import { AlertCircle, Flame, Gift, TrendingUp } from 'lucide-react';

interface EmployeeNode {
  id: string;
  name: string;
  projectName: string;
  burnoutIndex: number;
  sparklineData: string; // SVG path data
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
    projectName: 'Core Engine Engine V2',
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
        return 'border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.2)] bg-amber-500/[0.02]';
      case 'critical':
        return 'border-rose-500/50 shadow-[0_0_15px_rgba(225,29,72,0.2)] bg-rose-500/[0.02]';
      case 'normal':
      default:
        return 'border-white/10 hover:border-white/20';
    }
  };

  const getBurnoutBadgeColor = (score: number) => {
    if (score >= 90) return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
    if (score >= 80) return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    return 'text-sky-400 bg-sky-500/10 border-sky-500/20';
  };

  return (
    <div className="relative overflow-hidden rounded-3xl bg-white/[0.03] backdrop-blur-xl border border-white/[0.08] shadow-2xl p-6 transition-all duration-300 w-full max-w-md">
      {/* Top light highlight */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />

      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-rose-500 animate-pulse" />
          <h3 className="text-sm font-semibold tracking-widest text-gray-300 uppercase">
            Resource Burnout Matrix
          </h3>
        </div>
        <span className="px-2 py-0.5 rounded text-[10px] font-semibold font-mono bg-white/5 text-gray-400 border border-white/10 uppercase">
          14d Telemetry
        </span>
      </div>

      <div className="flex flex-col gap-4 overflow-y-auto max-h-[550px] pr-1">
        {mockEmployees.map((emp) => (
          <div
            key={emp.id}
            className={`rounded-2xl border p-4 transition-all duration-300 ${getBorderClass(emp.status)}`}
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <h4 className="text-sm font-bold text-white">{emp.name}</h4>
                <p className="text-[11px] text-gray-400 tracking-wide mt-0.5">{emp.projectName}</p>
              </div>

              {/* Burnout Score Badge */}
              <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-bold ${getBurnoutBadgeColor(emp.burnoutIndex)}`}>
                <span>{emp.burnoutIndex}%</span>
                {emp.burnoutIndex >= 80 && <AlertCircle className="w-3.5 h-3.5" />}
              </div>
            </div>

            {/* Sparkline & Details */}
            <div className="flex items-center justify-between gap-4 mt-2">
              <div className="flex flex-col">
                <span className="text-[10px] text-gray-500 uppercase font-semibold font-mono">14d Hour Density</span>
                <span className="text-xs text-white font-mono font-medium mt-0.5">8.4h average</span>
              </div>
              
              {/* Sparkline SVG */}
              <div className="w-[100px] h-[30px]">
                <svg className="w-full h-full" viewBox="0 0 100 30">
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
              <button className="w-full mt-4 flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-gradient-to-r from-purple-600/30 to-indigo-600/30 border border-purple-500/30 hover:from-purple-600/40 hover:to-indigo-600/40 hover:border-purple-500/50 text-xs text-purple-200 font-bold transition-all duration-200 shadow-[0_4px_12px_rgba(168,85,247,0.1)] active:scale-[0.98]">
                <Gift className="w-3.5 h-3.5 text-purple-400" />
                Suggest 4-Hour Friday Pass
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
