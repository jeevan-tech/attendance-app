"use client";
import React from 'react';
import { motion } from 'framer-motion';
import { Check, HelpCircle, Clock, User, FileText } from 'lucide-react';

export default function ActionQueue() {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 50, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="hud-glass-card"
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 50,
        width: '100%',
        maxWidth: '360px',
        background: 'rgba(11, 15, 25, 0.85)',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)'
      }}
    >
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
      
      {/* Card Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Clock className="w-4 h-4 text-purple-400" />
          <h3 style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.1em', color: '#c084fc', textTransform: 'uppercase', margin: 0 }}>
            Action Required
          </h3>
        </div>
        <span style={{ display: 'flex', height: '10px', width: '10px', position: 'relative' }}>
          <span 
            style={{
              position: 'absolute',
              height: '100%',
              width: '100%',
              borderRadius: '50%',
              background: '#f43f5e',
              animation: 'ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite',
              opacity: 0.75
            }} 
          />
          <span style={{ position: 'relative', borderRadius: '50%', height: '10px', width: '10px', background: '#f43f5e' }} />
        </span>
      </div>

      {/* Missed Punch Context Card */}
      <div className="hud-border-critical" style={{ borderRadius: '16px', padding: '1rem', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.875rem', fontWeight: 700, color: 'white' }}>
            JB
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700, color: 'white', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <User className="w-3.5 h-3.5 text-gray-400" /> Jeevan Baliji
            </h4>
            <p style={{ margin: 0, fontSize: '10px', color: '#9ca3af' }}>Project: Autonomous Portal</p>
          </div>
        </div>
        
        <div style={{ background: 'rgba(0,0,0,0.35)', borderRadius: '12px', padding: '0.75rem', border: '1px solid rgba(255, 255, 255, 0.05)', fontFamily: 'monospace', fontSize: '11px', color: '#d1d5db', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: '#6b7280' }}>Event:</span>
            <span style={{ fontWeight: 600, color: '#f43f5e' }}>Missed Checkout</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: '#6b7280' }}>Target Date:</span>
            <span style={{ color: 'white' }}>June 11, 2026</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: '#6b7280' }}>Check-in:</span>
            <span style={{ color: '#34d399' }}>09:05 AM (Office)</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '0.4rem', marginTop: '0.2rem' }}>
            <span style={{ color: '#6b7280', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <FileText className="w-3 h-3" /> Reason:
            </span>
            <span style={{ color: '#d1d5db', fontStyle: 'italic' }}>"Client call ran long..."</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
        <motion.button 
          whileTap={{ scale: 0.95 }}
          className="hud-green-btn"
          onClick={() => alert('Regularization request approved')}
        >
          <Check className="w-4 h-4" />
          Approve
        </motion.button>
        
        <motion.button 
          whileTap={{ scale: 0.95 }}
          className="hud-amber-btn"
          onClick={() => alert('Context requested from employee')}
        >
          <HelpCircle className="w-4 h-4" />
          Request Context
        </motion.button>
      </div>
    </motion.div>
  );
}
