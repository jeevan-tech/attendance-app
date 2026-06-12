"use client";
import React from 'react';
import { Cpu, Sparkles } from 'lucide-react';

export default function AgenticBriefing() {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-white/[0.03] backdrop-blur-xl border border-white/[0.08] shadow-2xl p-6 transition-all duration-300 hover:bg-white/[0.05] hover:border-white/[0.12] w-full">
      {/* Subtle top highlights */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
      <div className="absolute -top-12 -left-12 w-24 h-24 bg-purple-500/10 rounded-full blur-2xl" />
      
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
        <div className="flex items-start gap-4">
          {/* AI Active Glowing Chip */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold uppercase tracking-widest shadow-[0_0_15px_rgba(16,185,129,0.15)] animate-pulse">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 relative">
              <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-75" />
            </span>
            <Cpu className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
            AI Active
          </div>
          
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <h2 className="text-sm font-semibold tracking-wider text-purple-300 uppercase">
                Autonomous Briefing Coordinator
              </h2>
            </div>
            <p className="text-base text-gray-200 font-medium leading-relaxed">
              System Summary: <span className="text-emerald-400 font-bold">94% of the team is online</span>. 2 members are running late due to logged traffic delays. <span className="text-amber-400 font-bold">1 regularization request</span> requires your approval.
            </p>
          </div>
        </div>

        {/* Telemetry Indicator widget */}
        <div className="flex items-center gap-6 border-t md:border-t-0 md:border-l border-white/10 pt-4 md:pt-0 md:pl-6 text-xs text-gray-400 font-mono">
          <div>
            <div className="text-gray-500 uppercase tracking-wider mb-0.5">Response SLA</div>
            <div className="text-white font-semibold">99.8% (Target)</div>
          </div>
          <div>
            <div className="text-gray-500 uppercase tracking-wider mb-0.5">Anomaly Rate</div>
            <div className="text-rose-400 font-semibold">0.4%</div>
          </div>
        </div>
      </div>
    </div>
  );
}
