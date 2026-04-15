import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { LogIn, LogOut, Loader2, Map as MapIcon } from 'lucide-react';

interface AuthWrapperProps {
  children: React.ReactNode;
}

export default function AuthWrapper({ children }: AuthWrapperProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Login failed:', error);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-dark-bg">
        <Loader2 className="w-12 h-12 text-ocean-cyan animate-spin mb-4" />
        <p className="text-ocean-teal font-medium font-mono tracking-widest uppercase text-xs">Initializing HYD-ROADS Grid...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-dark-bg p-6">
        <div className="max-w-md w-full glass-dark rounded-[40px] p-12 shadow-2xl border border-white/5">
          <div className="w-24 h-24 bg-ocean-teal rounded-3xl flex items-center justify-center mb-10 shadow-2xl shadow-ocean-teal/30 mx-auto transform -rotate-6">
            <Activity className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-4xl font-black text-white text-center mb-3 tracking-tighter neon-text">HYD-ROADS</h1>
          <p className="text-slate-500 text-center mb-12 leading-relaxed font-medium">
            Next-gen road quality monitoring for <span className="text-ocean-cyan">Hyderabad City</span>.
          </p>
          
          <button
            onClick={handleLogin}
            className="w-full bg-white text-black py-5 rounded-2xl font-black flex items-center justify-center gap-3 hover:bg-ocean-cyan transition-all shadow-xl shadow-white/5"
          >
            <LogIn className="w-5 h-5" />
            ACCESS CITY GRID
          </button>
          
          <div className="mt-12 pt-8 border-t border-white/5 grid grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-ocean-cyan font-black text-xl">24</div>
              <div className="text-[9px] text-slate-500 uppercase font-black tracking-widest">Nodes</div>
            </div>
            <div className="text-center border-x border-white/5">
              <div className="text-ocean-teal font-black text-xl">100%</div>
              <div className="text-[9px] text-slate-500 uppercase font-black tracking-widest">Uptime</div>
            </div>
            <div className="text-center">
              <div className="text-white font-black text-xl">0.05s</div>
              <div className="text-[9px] text-slate-500 uppercase font-black tracking-widest">Latency</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-dark-bg overflow-hidden">
      <header className="bg-dark-surface border-b border-white/5 h-20 flex items-center justify-between px-8 shrink-0 z-10">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-ocean-teal rounded-xl flex items-center justify-center shadow-lg shadow-ocean-teal/20">
            <Activity className="w-6 h-6 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-black text-xl tracking-tighter text-white neon-text">HYD-ROADS</span>
            <span className="text-[9px] text-slate-500 font-black uppercase tracking-[0.2em]">Hyderabad Command Center</span>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-sm font-black text-white">{user.displayName}</span>
            <span className="text-[9px] text-ocean-cyan uppercase font-black tracking-widest">Authorized City Engineer</span>
          </div>
          <img src={user.photoURL || ''} className="w-12 h-12 rounded-2xl border-2 border-ocean-teal/30 shadow-xl" referrerPolicy="no-referrer" />
          <button 
            onClick={() => signOut(auth)}
            className="p-3 text-slate-500 hover:text-red-500 hover:bg-red-500/10 rounded-2xl transition-all"
          >
            <LogOut className="w-6 h-6" />
          </button>
        </div>
      </header>
      
      <main className="flex-1 relative overflow-hidden">
        {children}
      </main>
    </div>
  );
}

// Helper icons for the Auth page
function Activity(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  )
}
