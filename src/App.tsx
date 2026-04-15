import React, { useState, useEffect } from 'react';
import AuthWrapper from './components/AuthWrapper';
import MapComponent from './components/MapComponent';
import RoughnessLegend from './components/RoughnessLegend';
import HardwareStatus from './components/HardwareStatus';
import ComplaintForm from './components/ComplaintForm';
import { AlertTriangle, Plus, Map as MapIcon, Settings, BarChart3, Sparkles } from 'lucide-react';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { getDocFromServer, doc } from 'firebase/firestore';
import { analyzeRoadHealth } from './services/geminiService';
import { RoadData } from './types';

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log("Firestore connection successful");
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration. The client is offline.");
    }
    // Skip logging for other errors, as this is simply a connection test.
  }
}

export default function App() {
  const [showComplaintForm, setShowComplaintForm] = useState(false);
  const [activeTab, setActiveTab] = useState<'map' | 'analytics' | 'settings'>('map');
  const [stats, setStats] = useState({ distance: 0, nodes: 0, resolved: 0 });
  const [recentComplaints, setRecentComplaints] = useState<any[]>([]);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    testConnection();
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setIsAuthenticated(!!user);
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;

    // Fetch real stats
    const unsubRoad = onSnapshot(collection(db, 'road_data'), (snapshot) => {
      const uniqueNodes = new Set(snapshot.docs.map(doc => doc.data().source || 'default')).size;
      setStats(prev => ({ ...prev, nodes: uniqueNodes, distance: Math.floor(snapshot.size * 0.05) }));
      
      // Trigger AI analysis on new data
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as RoadData));
      if (data.length > 0) {
        handleAiAnalysis(data);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'road_data');
    });

    const unsubComplaints = onSnapshot(collection(db, 'complaints'), (snapshot) => {
      const resolved = snapshot.docs.filter(doc => doc.data().status === 'resolved').length;
      const recent = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .sort((a: any, b: any) => (b.timestamp?.toMillis?.() || 0) - (a.timestamp?.toMillis?.() || 0))
        .slice(0, 5);
      
      setStats(prev => ({ ...prev, resolved }));
      setRecentComplaints(recent);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'complaints');
    });

    return () => {
      unsubRoad();
      unsubComplaints();
    };
  }, []);

  const handleAiAnalysis = async (data: RoadData[]) => {
    setIsAnalyzing(true);
    const insight = await analyzeRoadHealth(data);
    setAiInsight(insight);
    setIsAnalyzing(false);
  };

  return (
    <AuthWrapper>
      <div className="relative h-full w-full bg-dark-bg overflow-hidden flex flex-col">
        {/* Main Content Area */}
        <div className="flex-1 relative overflow-hidden">
          {activeTab === 'map' && (
            <>
              {/* Actual Map Background */}
              <div className="absolute inset-0">
                <MapComponent />
              </div>

              {/* Overlays - Responsive adjustments */}
              <div className="absolute top-24 md:top-4 right-4 left-4 md:left-auto md:w-72 pointer-events-none flex flex-col gap-3 z-[2000]">
                {/* Hardware Status */}
                <div className="pointer-events-auto">
                  <HardwareStatus />
                </div>
                
                {/* AI Insights Panel */}
                <div className="glass-dark p-3 rounded-[20px] border border-ocean-teal/20 shadow-2xl pointer-events-auto">
                  <div className="flex items-center justify-between mb-1.5">
                    <h3 className="text-[9px] font-black text-ocean-cyan uppercase tracking-widest flex items-center gap-2">
                      <Sparkles className={`w-2.5 h-2.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                      AI Insights
                    </h3>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-relaxed font-medium">
                    {aiInsight || 'Analyzing road patterns...'}
                  </p>
                </div>
              </div>

              <div className="absolute bottom-24 md:bottom-10 left-4 pointer-events-auto z-[2000]">
                <RoughnessLegend />
              </div>

              <div className="absolute bottom-4 md:bottom-32 right-4 md:right-6 pointer-events-auto z-[2000]">
                <button
                  onClick={() => setShowComplaintForm(true)}
                  className="bg-ocean-emerald text-white px-4 py-3 md:px-6 md:py-4 rounded-xl md:rounded-2xl font-black flex items-center gap-2 md:gap-3 hover:bg-emerald-600 transition-all shadow-2xl shadow-emerald-900/20 group text-[10px] md:text-base"
                >
                  <Plus className="w-4 h-4 md:w-5 md:h-5 group-hover:rotate-90 transition-transform" />
                  REPORT POTHOLE
                </button>
              </div>
            </>
          )}

          {activeTab === 'analytics' && (
            <div className="p-10 bg-dark-bg h-full overflow-y-auto pb-32">
              <h1 className="text-4xl font-black text-white mb-8 neon-text">Hyderabad Road Analytics</h1>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
                <div className="glass-dark p-8 rounded-3xl shadow-xl border border-white/5">
                  <div className="text-slate-500 font-bold text-xs uppercase tracking-widest mb-2">Estimated Distance Scanned</div>
                  <div className="text-4xl font-black text-ocean-cyan">{stats.distance} km</div>
                </div>
                <div className="glass-dark p-8 rounded-3xl shadow-xl border border-white/5">
                  <div className="text-slate-500 font-bold text-xs uppercase tracking-widest mb-2">Active Data Nodes</div>
                  <div className="text-4xl font-black text-ocean-teal">{stats.nodes} Nodes</div>
                </div>
                <div className="glass-dark p-8 rounded-3xl shadow-xl border border-white/5">
                  <div className="text-slate-500 font-bold text-xs uppercase tracking-widest mb-2">Resolved Issues</div>
                  <div className="text-4xl font-black text-white">{stats.resolved}</div>
                </div>
              </div>
              
              <div className="glass-dark p-10 rounded-[40px] shadow-2xl border border-white/5">
                <h2 className="text-2xl font-black mb-6 text-white">Recent City Reports</h2>
                <div className="space-y-4">
                  {recentComplaints.length === 0 ? (
                    <div className="text-slate-600 italic py-10 text-center">No reports filed yet.</div>
                  ) : (
                    recentComplaints.map((complaint) => (
                      <div key={complaint.id} className="flex items-center justify-between p-6 bg-black/40 rounded-2xl border border-white/5 hover:border-ocean-cyan/30 transition-all cursor-pointer group">
                        <div className="flex items-center gap-6">
                          <div className="w-14 h-14 bg-emerald-900/20 rounded-2xl flex items-center justify-center text-emerald-500 group-hover:bg-emerald-600 group-hover:text-white transition-all">
                            <AlertTriangle className="w-7 h-7" />
                          </div>
                          <div>
                            <div className="font-black text-white text-lg">{complaint.description}</div>
                            <div className="text-sm text-slate-500 font-medium">
                              Reported at {complaint.lat.toFixed(4)}, {complaint.lng.toFixed(4)} • {complaint.timestamp?.toDate().toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                        <div className={`px-5 py-2 rounded-full text-xs font-black uppercase tracking-widest ${
                          complaint.status === 'pending' ? 'bg-amber-900/20 text-amber-500' :
                          complaint.status === 'in-progress' ? 'bg-sky-900/20 text-sky-500' :
                          'bg-emerald-900/20 text-emerald-500'
                        }`}>
                          {complaint.status}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="p-10 bg-dark-bg h-full pb-32">
              <h1 className="text-4xl font-black text-white mb-8 neon-text">Settings</h1>
              <div className="max-w-2xl glass-dark p-10 rounded-[40px] shadow-2xl border border-white/5">
                <div className="space-y-8">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-black text-lg text-white">Real-time Notifications</div>
                      <div className="text-sm text-slate-500 font-medium">Get alerts for dangerous roads in your area</div>
                    </div>
                    <div className="w-14 h-8 bg-ocean-teal rounded-full relative">
                      <div className="absolute right-1 top-1 w-6 h-6 bg-white rounded-full shadow-md" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-black text-lg text-white">ESP32 Auto-Sync</div>
                      <div className="text-sm text-slate-500 font-medium">Automatically pull data from your hardware node</div>
                    </div>
                    <div className="w-14 h-8 bg-white/10 rounded-full relative">
                      <div className="absolute left-1 top-1 w-6 h-6 bg-white rounded-full shadow-md" />
                    </div>
                  </div>
                  <div className="pt-8 border-t border-white/5">
                    <h3 className="text-white font-black text-lg mb-4 uppercase tracking-tight">Arduino Integration Guide</h3>
                    <div className="bg-black/40 p-6 rounded-2xl border border-white/5 space-y-4">
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-ocean-cyan uppercase tracking-widest">1. Hardware Setup</p>
                        <p className="text-[11px] text-slate-400">Connect an MPU6050 Accelerometer and a GPS module (NEO-6M) to your ESP32/Arduino. Use the <code className="text-white">HTTPClient</code> library to send data.</p>
                      </div>
                      
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-ocean-cyan uppercase tracking-widest">2. API Endpoint</p>
                        <div className="bg-dark-bg p-3 rounded-xl border border-white/5 font-mono text-[10px] text-ocean-teal break-all">
                          {window.location.origin}/api/sensor-data
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-bold text-ocean-cyan uppercase tracking-widest">3. Arduino Code Snippet</p>
                        <pre className="bg-dark-bg p-3 rounded-xl border border-white/5 font-mono text-[9px] text-slate-300 overflow-x-auto">
{`HTTPClient http;
http.begin(serverUrl);
http.addHeader("Content-Type", "application/json");

String jsonPayload = "{\\"lat\\":17.38,\\"lng\\":78.48,\\"roughness\\":4.5,\\"apiKey\\":\\"YOUR_KEY\\"}";
int httpResponseCode = http.POST(jsonPayload);`}
                        </pre>
                      </div>

                      <div className="p-3 bg-ocean-teal/10 rounded-xl border border-ocean-teal/20">
                        <p className="text-[10px] text-ocean-teal font-medium">
                          <strong>Pro Tip:</strong> Calculate "Roughness" by measuring the standard deviation of Z-axis acceleration over a 1-second window.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="pt-8 border-t border-white/5">
                    <button className="w-full bg-ocean-teal text-white py-4 rounded-2xl font-black hover:bg-ocean-emerald transition-all shadow-lg shadow-ocean-teal/20">
                      SAVE PREFERENCES
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Floating Dock Navigation */}
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50">
          <nav className="glass-dark px-4 py-3 rounded-[32px] border border-white/10 shadow-2xl flex items-center gap-2">
            <button 
              onClick={() => setActiveTab('map')}
              className={`flex items-center gap-3 px-6 py-3 rounded-2xl transition-all ${activeTab === 'map' ? 'bg-ocean-teal text-white shadow-lg shadow-ocean-teal/20' : 'text-slate-500 hover:bg-white/5'}`}
            >
              <MapIcon className="w-5 h-5" />
              {activeTab === 'map' && <span className="text-xs font-black uppercase tracking-widest">Map View</span>}
            </button>
            <button 
              onClick={() => setActiveTab('analytics')}
              className={`flex items-center gap-3 px-6 py-3 rounded-2xl transition-all ${activeTab === 'analytics' ? 'bg-ocean-teal text-white shadow-lg shadow-ocean-teal/20' : 'text-slate-500 hover:bg-white/5'}`}
            >
              <BarChart3 className="w-5 h-5" />
              {activeTab === 'analytics' && <span className="text-xs font-black uppercase tracking-widest">Analytics</span>}
            </button>
            <button 
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-3 px-6 py-3 rounded-2xl transition-all ${activeTab === 'settings' ? 'bg-ocean-teal text-white shadow-lg shadow-ocean-teal/20' : 'text-slate-500 hover:bg-white/5'}`}
            >
              <Settings className="w-5 h-5" />
              {activeTab === 'settings' && <span className="text-xs font-black uppercase tracking-widest">Settings</span>}
            </button>
          </nav>
        </div>

        {/* Modals */}
        {showComplaintForm && (
          <ComplaintForm onClose={() => setShowComplaintForm(false)} />
        )}
      </div>
    </AuthWrapper>
  );
}
