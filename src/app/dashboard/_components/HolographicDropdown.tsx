"use client";
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Plus, Search, Check } from 'lucide-react';

interface HolographicDropdownProps {
  options: string[];
  selected: string;
  onChange: (value: string) => void;
  onCreateOption?: (value: string) => Promise<void>;
  placeholder?: string;
  searchPlaceholder?: string;
  createLabel?: string;
}

export default function HolographicDropdown({
  options,
  selected,
  onChange,
  onCreateOption,
  placeholder = "Select category...",
  searchPlaceholder = "Search or add category...",
  createLabel = "Create category"
}: HolographicDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown if clicked outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredOptions = options.filter(option =>
    option.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const showCreateOption = searchQuery.trim().length > 0 && 
    !options.some(opt => opt.toLowerCase() === searchQuery.trim().toLowerCase());

  const handleSelect = (value: string) => {
    onChange(value);
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleCreate = async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    if (onCreateOption) {
      await onCreateOption(trimmed);
    }
    handleSelect(trimmed);
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', width: '100%', zIndex: isOpen ? 50 : 30 }}>
      {/* Dropdown Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.75rem 1rem',
          borderRadius: '12px',
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          color: selected ? 'white' : '#9ca3af',
          fontSize: '0.875rem',
          textAlign: 'left',
          cursor: 'pointer',
          outline: 'none',
          boxShadow: isOpen ? '0 0 15px rgba(168, 85, 247, 0.25)' : 'none',
          borderColor: isOpen ? 'rgba(168, 85, 247, 0.5)' : 'rgba(255, 255, 255, 0.1)',
          transition: 'all 0.3s ease'
        }}
      >
        <span>{selected || placeholder}</span>
        <ChevronDown 
          className="w-4 h-4 text-gray-400" 
          style={{ 
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0)',
            transition: 'transform 0.3s ease' 
          }} 
        />
      </button>

      {/* Floating Options Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 4, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              right: 0,
              borderRadius: '16px',
              background: 'rgba(11, 15, 25, 0.95)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              backdropFilter: 'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(168, 85, 247, 0.1)',
              overflow: 'hidden',
              padding: '0.5rem'
            }}
          >
            {/* Search Input */}
            <div 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.5rem', 
                padding: '0.5rem 0.75rem',
                borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                marginBottom: '0.25rem'
              }}
            >
              <Search className="w-3.5 h-3.5 text-gray-500" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'white',
                  fontSize: '0.8rem',
                  padding: '0.2rem 0'
                }}
              />
            </div>

            {/* Options List */}
            <div style={{ maxHeight: '160px', overflowY: 'auto' }}>
              {filteredOptions.map((option, idx) => (
                <div
                  key={idx}
                  onClick={() => handleSelect(option)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px',
                    fontSize: '0.8rem',
                    color: selected === option ? '#c084fc' : '#d1d5db',
                    background: selected === option ? 'rgba(168, 85, 247, 0.1)' : 'transparent',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (selected !== option) e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                  }}
                  onMouseLeave={(e) => {
                    if (selected !== option) e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <span>{option}</span>
                  {selected === option && <Check className="w-3.5 h-3.5 text-purple-400" />}
                </div>
              ))}

              {/* No matches & Creation Option */}
              {filteredOptions.length === 0 && !showCreateOption && (
                <div style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.75rem', color: '#6b7280' }}>
                  No categories found.
                </div>
              )}

              {showCreateOption && (
                <div
                  onClick={handleCreate}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px',
                    fontSize: '0.8rem',
                    color: '#a855f7',
                    background: 'rgba(168, 85, 247, 0.05)',
                    border: '1px dashed rgba(168, 85, 247, 0.2)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    marginTop: '0.25rem'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(168, 85, 247, 0.15)';
                    e.currentTarget.style.borderColor = 'rgba(168, 85, 247, 0.4)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(168, 85, 247, 0.05)';
                    e.currentTarget.style.borderColor = 'rgba(168, 85, 247, 0.2)';
                  }}
                >
                  <Plus className="w-3.5 h-3.5 text-purple-400" />
                  <span>{createLabel}: "{searchQuery.trim()}"</span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
