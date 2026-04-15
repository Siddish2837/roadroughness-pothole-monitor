import React, { useState, useEffect, useRef } from 'react';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { RoadData, Complaint, getRoughnessColor } from '../types';
import { AlertTriangle, Map as MapIcon, Info } from 'lucide-react';

// College Map Configuration
// We'll map GPS coordinates to a custom image coordinate system
const COLLEGE_BOUNDS = {
  north: 28.6150,
  south: 28.6120,
  east: 77.2110,
  west: 77.2070
};

export default function CollegeMap() {
  const [roadData, setRoadData] = useState<RoadData[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selectedItem, setSelectedItem] = useState<{ type: 'road' | 'complaint', data: any } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const qRoad = query(collection(db, 'road_data'), orderBy('timestamp', 'desc'), limit(200));
    const unsubRoad = onSnapshot(qRoad, (snapshot) => {
      setRoadData(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as RoadData)));
    });

    const qComp = query(collection(db, 'complaints'), orderBy('timestamp', 'desc'), limit(50));
    const unsubComp = onSnapshot(qComp, (snapshot) => {
      setComplaints(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Complaint)));
    });

    return () => {
      unsubRoad();
      unsubComp();
    };
  }, []);

  // Convert GPS to % coordinates on the map image
  const getMapPos = (lat: number, lng: number) => {
    const x = ((lng - COLLEGE_BOUNDS.west) / (COLLEGE_BOUNDS.east - COLLEGE_BOUNDS.west)) * 100;
    const y = ((COLLEGE_BOUNDS.north - lat) / (COLLEGE_BOUNDS.north - COLLEGE_BOUNDS.south)) * 100;
    return { x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) };
  };

  return (
    <div className="relative w-full h-full bg-gray-100 overflow-hidden flex items-center justify-center p-8">
      <div 
        ref={containerRef}
        className="relative aspect-video w-full max-w-5xl bg-white rounded-[40px] shadow-2xl border-8 border-white overflow-hidden"
      >
        {/* Custom College Map Image Placeholder */}
        <img 
          src="https://picsum.photos/seed/campus/1920/1080?blur=2" 
          className="w-full h-full object-cover opacity-40 grayscale"
          alt="College Campus Map"
          referrerPolicy="no-referrer"
        />
        
        {/* Grid Overlay for technical feel */}
        <div className="absolute inset-0 grid grid-cols-12 grid-rows-8 pointer-events-none">
          {Array.from({ length: 96 }).map((_, i) => (
            <div key={i} className="border-[0.5px] border-gray-200/50" />
          ))}
        </div>

        {/* Road Data Points */}
        {roadData.map((point) => {
          const pos = getMapPos(point.lat, point.lng);
          return (
            <div
              key={point.id}
              className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full cursor-pointer transition-transform hover:scale-150 z-10"
              style={{ 
                left: `${pos.x}%`, 
                top: `${pos.y}%`,
                backgroundColor: getRoughnessColor(point.roughness),
                boxShadow: `0 0 10px ${getRoughnessColor(point.roughness)}`
              }}
              onClick={() => setSelectedItem({ type: 'road', data: point })}
            />
          );
        })}

        {/* Complaints */}
        {complaints.map((complaint) => {
          const pos = getMapPos(complaint.lat, complaint.lng);
          return (
            <div
              key={complaint.id}
              className="absolute w-6 h-6 -ml-3 -mt-3 bg-red-600 rounded-full cursor-pointer flex items-center justify-center shadow-lg animate-bounce z-20"
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              onClick={() => setSelectedItem({ type: 'complaint', data: complaint })}
            >
              <AlertTriangle className="w-3 h-3 text-white" />
            </div>
          );
        })}

        {/* Selected Item Info Overlay */}
        {selectedItem && (
          <div className="absolute bottom-8 left-8 right-8 bg-white/90 backdrop-blur-md p-6 rounded-3xl shadow-2xl border border-white/50 z-30 flex justify-between items-center animate-in fade-in slide-in-from-bottom-4">
            <div>
              <h4 className="font-black text-gray-900 uppercase tracking-wider flex items-center gap-2">
                {selectedItem.type === 'road' ? <Info className="w-4 h-4 text-blue-600" /> : <AlertTriangle className="w-4 h-4 text-red-600" />}
                {selectedItem.type === 'road' ? 'Road Quality Reading' : 'Reported Pothole'}
              </h4>
              <p className="text-sm text-gray-500 mt-1">
                {selectedItem.type === 'road' 
                  ? `Roughness Score: ${selectedItem.data.roughness.toFixed(1)}/10 (Source: ${selectedItem.data.source})`
                  : selectedItem.data.description}
              </p>
            </div>
            <button 
              onClick={() => setSelectedItem(null)}
              className="px-6 py-2 bg-gray-900 text-white rounded-xl text-xs font-bold hover:bg-black transition-all"
            >
              DISMISS
            </button>
          </div>
        )}

        {/* Map Legend/Controls */}
        <div className="absolute top-8 left-8 bg-white/80 backdrop-blur-sm px-4 py-2 rounded-full border border-white/50 flex items-center gap-4 shadow-lg">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-600" />
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-900">College Campus Node</span>
          </div>
          <div className="w-px h-4 bg-gray-300" />
          <div className="text-[10px] font-bold text-gray-400">
            BOUNDS: {COLLEGE_BOUNDS.north}N, {COLLEGE_BOUNDS.west}E
          </div>
        </div>
      </div>
    </div>
  );
}
