import { Timestamp } from 'firebase/firestore';

export type RoughnessLevel = 'excellent' | 'good' | 'fair' | 'poor' | 'critical';

export interface RoadData {
  id?: string;
  lat: number;
  lng: number;
  roughness: number; // 0-10 scale
  accel?: { x: number; y: number; z: number };
  timestamp: Timestamp;
  source: 'esp32' | 'mobile' | 'simulator';
  userId?: string;
}

export interface Complaint {
  id?: string;
  lat: number;
  lng: number;
  description: string;
  status: 'pending' | 'in-progress' | 'resolved';
  timestamp: Timestamp;
  userId: string;
  photoUrl?: string;
}

// Ocean-themed color palette for road health
// Excellent: Bright Cyan (Calm shallow water)
// Good: Seafoam/Teal (Coastal water)
// Fair: Deep Sky Blue (Open ocean)
// Poor: Royal Blue (Deep sea)
// Critical: Midnight Navy (Abyssal zone)
export const ROUGHNESS_COLORS = {
  excellent: '#22d3ee', // Cyan 400
  good: '#2dd4bf',      // Teal 400
  fair: '#3b82f6',      // Blue 500
  poor: '#1d4ed8',      // Blue 700
  critical: '#1e3a8a'   // Blue 900
};

export function getRoughnessLevel(score: number): RoughnessLevel {
  if (score < 2) return 'excellent';
  if (score < 4) return 'good';
  if (score < 6) return 'fair';
  if (score < 8) return 'poor';
  return 'critical';
}

export function getRoughnessColor(score: number): string {
  return ROUGHNESS_COLORS[getRoughnessLevel(score)];
}
