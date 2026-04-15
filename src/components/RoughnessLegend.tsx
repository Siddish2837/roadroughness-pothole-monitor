import React from 'react';
import { ROUGHNESS_COLORS } from '../types';

export default function RoughnessLegend() {
  const levels = [
    { name: 'Excellent', range: '0 - 2', color: ROUGHNESS_COLORS.excellent, desc: 'Calm waters' },
    { name: 'Good', range: '2 - 4', color: ROUGHNESS_COLORS.good, desc: 'Coastal flow' },
    { name: 'Fair', range: '4 - 6', color: ROUGHNESS_COLORS.fair, desc: 'Open ocean' },
    { name: 'Poor', range: '6 - 8', color: ROUGHNESS_COLORS.poor, desc: 'Deep swell' },
    { name: 'Critical', range: '8 - 10', color: ROUGHNESS_COLORS.critical, desc: 'Abyssal' },
  ];

  return (
    <div className="glass-dark p-2.5 rounded-[16px] shadow-2xl border border-ocean-teal/20 flex items-center gap-4">
      <div className="flex flex-col border-r border-white/10 pr-3">
        <h3 className="text-[8px] font-black text-ocean-cyan uppercase tracking-widest flex items-center gap-1.5">
          <div className="w-1 h-1 bg-ocean-cyan rounded-full animate-pulse" />
          Road Health
        </h3>
        <p className="text-[6px] text-slate-500 font-medium whitespace-nowrap">HYD Calibration</p>
      </div>

      <div className="flex items-center gap-4">
        {levels.map((level) => (
          <div key={level.name} className="flex flex-col items-center gap-1">
            <div 
              className="w-8 h-1.5 rounded-full shadow-lg" 
              style={{ 
                backgroundColor: level.color,
                boxShadow: `0 0 6px ${level.color}44`
              }} 
            />
            <div className="flex flex-col items-center">
              <span className="text-[8px] font-bold text-white leading-none">{level.name}</span>
              <span className="text-[6px] text-slate-500 uppercase font-bold tracking-tighter">{level.range}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
