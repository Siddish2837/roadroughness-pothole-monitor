import React, { useState, useEffect } from 'react';
import { Cpu, Wifi, Activity, RefreshCw, Zap } from 'lucide-react';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { RoadData } from '../types';

export default function HardwareStatus() {
  const [status, setStatus] = useState<'online' | 'offline' | 'syncing'>('offline');
  const [recentLogs, setRecentLogs] = useState<RoadData[]>([]);

  useEffect(() => {
    // Listen for the most recent 5 readings to show in the telemetry stream
    const q = query(collection(db, 'road_data'), orderBy('timestamp', 'desc'), limit(5));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const logs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as RoadData));
      setRecentLogs(logs);
      
      if (logs.length > 0) {
        setStatus('syncing');
        setTimeout(() => setStatus('online'), 1000);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'road_data');
    });

    return () => unsubscribe();
  }, []);

  const simulateData = async () => {
    setStatus('syncing');
    const localities = [
      { lat: 17.5389, lng: 78.3863 }, // Bachupally
      { lat: 17.4156, lng: 78.4347 }, // Banjara Hills
      { lat: 17.4483, lng: 78.3915 }, // Hitech City
    ];
    const loc = localities[Math.floor(Math.random() * localities.length)];
    
    const payload = {
      lat: loc.lat + (Math.random() - 0.5) * 0.01,
      lng: loc.lng + (Math.random() - 0.5) * 0.01,
      roughness: Math.random() * 10,
      accel: {
        x: (Math.random() - 0.5) * 2,
        y: (Math.random() - 0.5) * 2,
        z: 9.8 + (Math.random() - 0.5) * 4
      },
      source: 'simulator',
      apiKey: 'SIMULATED_KEY' // In a real app, this would be the actual key
    };

    try {
      // We'll call the API directly if we're in dev, or just log it
      console.log("Simulating sensor data...", payload);
      // For the sake of this demo, we'll just add it to Firestore directly if we can, 
      // but since we're in the client, we'll use the server route
      await fetch('/api/sensor-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, apiKey: import.meta.env.VITE_GEMINI_API_KEY || 'PROTOTYPE_SIM_KEY' })
      });
      setTimeout(() => setStatus('online'), 1000);
    } catch (err) {
      console.error("Simulation failed:", err);
      setStatus('online');
    }
  };

  const simulateCityData = async () => {
    setStatus('syncing');
    const localities = [
      { lat: 17.5389, lng: 78.3863, name: 'Bachupally' },
      { lat: 17.4156, lng: 78.4347, name: 'Banjara Hills' },
      { lat: 17.4401, lng: 78.3489, name: 'Gachibowli' },
      { lat: 17.4483, lng: 78.3915, name: 'Hitech City' },
      { lat: 17.3616, lng: 78.4747, name: 'Charminar' },
      { lat: 17.4399, lng: 78.4983, name: 'Secunderabad' }
    ];

    try {
      // Generate 5 different "trips"
      for (let trip = 0; trip < 5; trip++) {
        const startLoc = localities[Math.floor(Math.random() * localities.length)];
        const endLoc = localities[Math.floor(Math.random() * localities.length)];
        
        let currentLat = startLoc.lat;
        let currentLng = startLoc.lng;
        
        // Determine step size to reach destination in ~20 steps
        const latStep = (endLoc.lat - startLoc.lat) / 20;
        const lngStep = (endLoc.lng - startLoc.lng) / 20;
        
        const tripId = `trip-${Date.now()}-${trip}`;
        
        // Base roughness for this "road"
        const baseRoughness = Math.random() * 6;

        for (let i = 0; i < 20; i++) {
          currentLat += latStep + (Math.random() - 0.5) * 0.001;
          currentLng += lngStep + (Math.random() - 0.5) * 0.001;
          
          // Add some "potholes" (spikes in roughness)
          const isPothole = Math.random() > 0.85;
          const roughness = isPothole ? 8 + Math.random() * 2 : baseRoughness + (Math.random() * 2);
          
          await fetch('/api/sensor-data', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              lat: currentLat,
              lng: currentLng,
              roughness: Math.min(10, roughness),
              accel: {
                x: (Math.random() - 0.5) * (isPothole ? 10 : 2),
                y: (Math.random() - 0.5) * (isPothole ? 10 : 2),
                z: 9.8 + (Math.random() - 0.5) * (isPothole ? 20 : 4)
              },
              source: tripId,
              apiKey: import.meta.env.VITE_GEMINI_API_KEY || 'PROTOTYPE_SIM_KEY'
            })
          });
          
          // Small delay to avoid overwhelming the server
          await new Promise(resolve => setTimeout(resolve, 50));
        }
      }
      
      // Also seed some complaints (potholes)
      const complaintTypes = ['Large Pothole', 'Road Crack', 'Water Logging', 'Unfinished Patch'];
      for (let i = 0; i < 5; i++) {
        const loc = localities[Math.floor(Math.random() * localities.length)];
        await fetch('/api/complaints', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lat: loc.lat + (Math.random() - 0.5) * 0.02,
            lng: loc.lng + (Math.random() - 0.5) * 0.02,
            description: complaintTypes[Math.floor(Math.random() * complaintTypes.length)] + " detected by AI vision.",
            type: 'pothole',
            apiKey: import.meta.env.VITE_GEMINI_API_KEY || 'PROTOTYPE_SIM_KEY'
          })
        });
      }

      setStatus('online');
    } catch (err) {
      console.error("Simulation failed:", err);
      setStatus('online');
    }
  };

  return (
    <div className="glass-dark rounded-[20px] p-4 shadow-2xl border border-ocean-teal/20 text-white">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-ocean-teal rounded-lg flex items-center justify-center shadow-lg shadow-ocean-teal/20">
            <Cpu className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-xs font-black tracking-tight neon-text uppercase">HYD-NODE-01</h2>
            <div className="flex items-center gap-1">
              <div className={`w-1 h-1 rounded-full ${status === 'online' ? 'bg-ocean-cyan shadow-[0_0_8px_#06b6d4]' : status === 'syncing' ? 'bg-sky-500 animate-pulse' : 'bg-red-500'}`} />
              <span className="text-[7px] font-black uppercase tracking-widest text-slate-500">{status}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-1">
          <button 
            onClick={simulateData}
            title="Simulate Single Point"
            className="p-1 bg-white/5 rounded-md hover:bg-ocean-teal/20 transition-all group"
          >
            <Activity className="w-3 h-3 text-ocean-teal group-hover:scale-110 transition-transform" />
          </button>
          <button 
            onClick={simulateCityData}
            title="Generate Prototype Data"
            className="px-2 py-1 bg-ocean-teal/20 rounded-md hover:bg-ocean-teal/40 transition-all group flex items-center gap-1.5"
          >
            <Zap className="w-3 h-3 text-ocean-cyan group-hover:scale-110 transition-transform" />
            <span className="text-[7px] font-black uppercase tracking-widest text-ocean-cyan">Seed Prototype</span>
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-black/40 p-2 rounded-lg border border-white/5">
            <div className="text-[7px] text-slate-500 font-black uppercase tracking-widest mb-0.5 flex items-center gap-1">
              <Wifi className="w-2 h-2 text-ocean-cyan" /> Signal
            </div>
            <div className="text-xs font-black font-mono">-64 dBm</div>
          </div>
          <div className="bg-black/40 p-2 rounded-lg border border-white/5">
            <div className="text-[7px] text-slate-500 font-black uppercase tracking-widest mb-0.5 flex items-center gap-1">
              <Activity className="w-2 h-2 text-ocean-teal" /> MPU6050
            </div>
            <div className="text-xs font-black font-mono">ACTIVE</div>
          </div>
        </div>

        <div className="bg-black/60 p-2 rounded-lg border border-white/5 font-mono text-[8px] leading-relaxed h-20 overflow-y-auto custom-scrollbar">
          <div className="text-ocean-cyan mb-1 tracking-widest uppercase font-bold border-b border-white/10 pb-1">Live Telemetry</div>
          {recentLogs.length === 0 ? (
            <div className="text-slate-600 italic py-1 text-center">Waiting...</div>
          ) : (
            recentLogs.map((log) => (
              <div key={log.id} className="mb-0.5 border-l-2 border-ocean-teal/30 pl-2 py-0.5">
                <div className="text-ocean-teal font-bold text-[7px]">[{log.timestamp?.toDate().toLocaleTimeString()}] R: {log.roughness.toFixed(1)}</div>
              </div>
            ))
          )}
        </div>

        <div className="pt-1 border-t border-white/5">
          <div className="flex justify-between items-center mb-1">
            <span className="text-[8px] font-bold text-slate-400 uppercase">Location</span>
            <span className="text-[8px] font-mono text-ocean-cyan">
              {recentLogs[0] ? `${recentLogs[0].lat.toFixed(2)}, ${recentLogs[0].lng.toFixed(2)}` : 'HYD, IN'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
