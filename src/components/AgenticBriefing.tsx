"use client";
import React from 'react';
import { Cpu, Sparkles } from 'lucide-react';

export default function AgenticBriefing() {
  return (
    <div className="hud-glass-card" style={{ width: '100%' }}>
      {/* Top light edge highlight */}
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
      
      <div 
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1.5rem',
          position: 'relative',
          zIndex: 10
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          {/* AI Active Glowing Chip */}
          <div className="hud-ai-chip">
            <span 
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: '#34d399',
                display: 'inline-block',
                position: 'relative'
              }}
            >
              <span 
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  background: '#34d399',
                  animation: 'ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite',
                  opacity: 0.75
                }} 
              />
            </span>
            <Cpu className="w-3.5 h-3.5" style={{ animation: 'spin 4s linear infinite' }} />
            AI Active
          </div>
          
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}>
              <Sparkles className="w-4 h-4 text-purple-400" />
              <h2 style={{ fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.1em', color: '#c084fc', textTransform: 'uppercase', margin: 0 }}>
                Autonomous Briefing Coordinator
              </h2>
            </div>
            <p style={{ fontSize: '0.95rem', color: '#f3f4f6', fontWeight: 500, margin: 0, lineHeight: 1.5 }}>
              System Summary: <span style={{ color: '#34d399', fontWeight: 700 }}>94% of the team is online</span>. 2 members are running late due to logged traffic delays. <span style={{ color: '#fbbf24', fontWeight: 700 }}>1 regularization request</span> requires your approval.
            </p>
          </div>
        </div>

        {/* Telemetry info widget */}
        <div 
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '1.5rem',
            borderLeft: '1px solid rgba(255, 255, 255, 0.1)',
            paddingLeft: '1.5rem',
            fontSize: '0.7rem',
            fontFamily: 'monospace',
            color: '#9ca3af'
          }}
        >
          <div>
            <div style={{ color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.1rem' }}>Response SLA</div>
            <div style={{ color: 'white', fontWeight: 600 }}>99.8% (Target)</div>
          </div>
          <div>
            <div style={{ color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.1rem' }}>Anomaly Rate</div>
            <div style={{ color: '#f87171', fontWeight: 600 }}>0.4%</div>
          </div>
        </div>
      </div>
    </div>
  );
}
