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
      className="fixed bottom-6 right-6 z-50 w-full max-w-sm overflow-hidden rounded-3xl bg-[#0b0f19]/80 backdrop-blur-xl border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.5)] p-5"
    >
      {/* Top light edge highlight */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
      
      {/* Card Header */}
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-purple-400" />
          <h3 className="text-xs font-bold uppercase tracking-widest text-purple-300">
            Action Required
          </h3>
        </div>
        <span className="flex h-2.5 w-2.5 relative">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
        </span>
      </div>

      {/* Missed Punch Context Card */}
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/[0.02] p-4 shadow-[0_0_15px_rgba(225,29,72,0.1)] mb-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-sm font-bold text-white">
            JB
          </div>
          <div>
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-gray-400" /> Jeevan Baliji
            </h4>
            <p className="text-[10px] text-gray-400 mt-0.5">Project: Autonomous Portal</p>
          </div>
        </div>
        
        <div className="bg-black/35 rounded-xl p-3 border border-white/5 font-mono text-[11px] text-gray-300 flex flex-col gap-1.5">
          <div className="flex justify-between">
            <span className="text-gray-500">Event:</span>
            <span className="font-semibold text-rose-400">Missed Checkout</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Target Date:</span>
            <span className="text-white">June 11, 2026</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Check-in:</span>
            <span className="text-emerald-400">09:05 AM (Office)</span>
          </div>
          <div className="flex justify-between border-t border-white/5 pt-1.5 mt-0.5">
            <span className="text-gray-500 flex items-center gap-1">
              <FileText className="w-3 h-3" /> Reason:
            </span>
            <span className="text-gray-300 italic">"Client call ran long..."</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <motion.button 
          whileTap={{ scale: 0.95 }}
          className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-xs font-bold text-white shadow-[0_4px_12px_rgba(16,185,129,0.2)] transition-all duration-200 border border-emerald-500/20"
          onClick={() => alert('Regularization request approved')}
        >
          <Check className="w-4 h-4" />
          Approve
        </motion.button>
        
        <motion.button 
          whileTap={{ scale: 0.95 }}
          className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 hover:to-yellow-500 text-xs font-bold text-white shadow-[0_4px_12px_rgba(245,158,11,0.2)] transition-all duration-200 border border-amber-500/20"
          onClick={() => alert('Context requested from employee')}
        >
          <HelpCircle className="w-4 h-4" />
          Request Context
        </motion.button>
      </div>
    </motion.div>
  );
}
