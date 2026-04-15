import React, { useState } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { AlertTriangle, MapPin, Send, X, Loader2 } from 'lucide-react';

interface ComplaintFormProps {
  onClose: () => void;
}

export default function ComplaintForm({ onClose }: ComplaintFormProps) {
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);

  const handleGetLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((position) => {
        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        });
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !location) return;

    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'complaints'), {
        lat: location.lat,
        lng: location.lng,
        description,
        status: 'pending',
        timestamp: serverTimestamp(),
        userId: auth.currentUser.uid
      });
      onClose();
    } catch (error) {
      console.error('Error submitting complaint:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="glass-dark rounded-[40px] w-full max-w-md overflow-hidden shadow-2xl border border-white/5">
        <div className="p-8 border-b border-white/5 flex justify-between items-center bg-ocean-teal/10">
          <h2 className="text-xl font-black text-white flex items-center gap-3 tracking-tight">
            <AlertTriangle className="w-6 h-6 text-ocean-cyan" />
            Report Road Issue
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <div>
            <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-3">Issue Description</label>
            <textarea
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-black/40 px-5 py-4 rounded-2xl border border-white/5 focus:border-ocean-teal/50 transition-all outline-none min-h-[140px] text-white placeholder:text-slate-600"
              placeholder="Describe the pothole or road damage..."
            />
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleGetLocation}
              className="flex-1 flex items-center justify-center gap-3 px-5 py-4 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all text-sm font-bold text-slate-300"
            >
              <MapPin className="w-4 h-4 text-ocean-cyan" />
              {location ? (
                <span className="font-mono text-xs">{location.lat.toFixed(4)}, {location.lng.toFixed(4)}</span>
              ) : (
                'Get My Location'
              )}
            </button>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !location}
            className="w-full bg-ocean-teal text-white py-5 rounded-2xl font-black flex items-center justify-center gap-3 hover:bg-ocean-emerald transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-xl shadow-ocean-teal/20"
          >
            {isSubmitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <Send className="w-5 h-5" />
                SUBMIT COMPLAINT
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
