import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Timestamp } from 'firebase/firestore';
import { RoadData, Complaint, getRoughnessColor, getRoughnessLevel } from '../types';
import { MapPin, AlertTriangle, Download, CloudOff, CheckCircle2, Search, Navigation, X } from 'lucide-react';
import { saveRegionData, getOfflineData, getDownloadedRegions } from '../services/offlineService';

// Fix Leaflet default icon issue
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const defaultCenter: [number, number] = [17.3850, 78.4867]; // Hyderabad

const LOCALITIES = [
  { name: 'Bachupally (VNRVJIET)', lat: 17.5389, lng: 78.3863 },
  { name: 'Banjara Hills', lat: 17.4156, lng: 78.4347 },
  { name: 'Jubilee Hills', lat: 17.4299, lng: 78.4077 },
  { name: 'Gachibowli', lat: 17.4401, lng: 78.3489 },
  { name: 'Hitech City', lat: 17.4483, lng: 78.3915 },
  { name: 'Secunderabad', lat: 17.4399, lng: 78.4983 },
  { name: 'Charminar', lat: 17.3616, lng: 78.4747 }
];

// Helper component to pan map
function MapController({ center, zoom }: { center: [number, number], zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

export default function MapComponent() {
  const [roadData, setRoadData] = useState<RoadData[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selectedPoint, setSelectedPoint] = useState<RoadData | null>(null);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [currentCenter, setCurrentCenter] = useState<[number, number]>(defaultCenter);
  const [currentZoom, setCurrentZoom] = useState(13);
  const [currentLocality, setCurrentLocality] = useState(LOCALITIES[0].name);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [downloadedRegions, setDownloadedRegions] = useState<string[]>([]);
  
  // Routing & Search State
  const [searchMode, setSearchMode] = useState<'locality' | 'route'>('locality');
  const [localitySearch, setLocalitySearch] = useState<string>('');
  const [origin, setOrigin] = useState<string>('');
  const [destination, setDestination] = useState<string>('');
  const [routePolyline, setRoutePolyline] = useState<[number, number][] | null>(null);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [originResults, setOriginResults] = useState<any[]>([]);
  const [destResults, setDestResults] = useState<any[]>([]);

  // Filters
  const [showPotholes, setShowPotholes] = useState(true);
  const [showSensorData, setShowSensorData] = useState(true);
  const [healthFilters, setHealthFilters] = useState<string[]>(['excellent', 'good', 'fair', 'poor', 'critical']);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    getDownloadedRegions().then(regions => {
      setDownloadedRegions(regions.map(r => r.name));
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    let unsubscribeRoads = () => {};
    let unsubscribeComplaints = () => {};

    if (!isOffline) {
      const API_URL = "https://ais-dev-42orx3pwyekpm4pfqkdpkw-159105479237.asia-southeast1.run.app/api/sensor-data";

      async function fetchSensorData() {
        try {
          const res = await fetch(API_URL);
          const data = await res.json();
          if (Array.isArray(data)) {
            const formatted = data.filter(item => item.lat && item.lng).map((item: any) => ({
              lat: item.lat,
              lng: item.lng,
              roughness: item.roughness,
              status: item.status,
              speed: item.speed,
              timestamp: Timestamp.fromMillis(item.timestamp * 1000),
              source: 'esp32' as const,
              id: item.deviceId
            }));
            setRoadData(formatted);
          }
        } catch (e) {
          console.error("Fetch error", e);
        }
      }

      // Initial fetch
      fetchSensorData();

      // Poll every 5 seconds
      const interval = setInterval(fetchSensorData, 5000);

      return () => clearInterval(interval);
    } else {
      getOfflineData().then(data => {
        setRoadData(data.roadData);
        setComplaints(data.complaints);
      });

      return () => {};
    }
  }, [isOffline]);

  const searchLocation = async (query: string, type: 'locality' | 'origin' | 'dest') => {
    if (query.length < 3) return;
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query + ' Hyderabad')}&limit=5`);
      const data = await response.json();
      if (type === 'locality') setSearchResults(data);
      else if (type === 'origin') setOriginResults(data);
      else if (type === 'dest') setDestResults(data);
    } catch (error) {
      console.error("Search failed:", error);
    }
  };

  const calculateRoute = async () => {
    if (!origin || !destination) return;
    
    try {
      const [originRes, destRes] = await Promise.all([
        fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(origin)}&limit=1`),
        fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(destination)}&limit=1`)
      ]);
      
      const originData = await originRes.json();
      const destData = await destRes.json();
      
      if (originData[0] && destData[0]) {
        const oLat = originData[0].lat;
        const oLng = originData[0].lon;
        const dLat = destData[0].lat;
        const dLng = destData[0].lon;
        
        const routeRes = await fetch(`https://router.project-osrm.org/route/v1/driving/${oLng},${oLat};${dLng},${dLat}?overview=full&geometries=geojson`);
        const routeData = await routeRes.json();
        
        if (routeData.routes && routeData.routes[0]) {
          const coords = routeData.routes[0].geometry.coordinates.map((c: any) => [c[1], c[0]]);
          setRoutePolyline(coords);
          setCurrentCenter([parseFloat(oLat), parseFloat(oLng)]);
          setCurrentZoom(14);
        }
      }
    } catch (error) {
      console.error("Routing failed:", error);
    }
  };

  const handleDownloadRegion = async () => {
    setIsDownloading(true);
    try {
      await saveRegionData(currentLocality, roadData, complaints);
      setDownloadedRegions(prev => [...new Set([...prev, currentLocality])]);
    } catch (error) {
      console.error("Download failed:", error);
    } finally {
      setIsDownloading(false);
    }
  };

  const toggleHealthFilter = (level: string) => {
    setHealthFilters(prev => 
      prev.includes(level) 
        ? prev.filter(l => l !== level)
        : [...prev, level]
    );
  };

  const filteredRoadData = roadData.filter(d => 
    showSensorData && healthFilters.includes(getRoughnessLevel(d.roughness))
  );

  const filteredComplaints = showPotholes ? complaints : [];

  return (
    <div className="w-full h-full relative overflow-hidden">
      {/* Search & Routing Panel */}
      <div className="absolute top-4 left-4 right-4 md:left-6 md:right-auto md:w-80 z-[1000] flex flex-col gap-2">
        <div className="glass-dark p-3 rounded-[20px] border border-white/10 shadow-2xl">
          <div className="flex bg-black/40 p-1 rounded-lg mb-3">
            <button 
              onClick={() => setSearchMode('locality')}
              className={`flex-1 py-1.5 text-[9px] font-black uppercase tracking-widest rounded-md transition-all ${searchMode === 'locality' ? 'bg-ocean-teal text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}
            >
              Locality
            </button>
            <button 
              onClick={() => setSearchMode('route')}
              className={`flex-1 py-1.5 text-[9px] font-black uppercase tracking-widest rounded-md transition-all ${searchMode === 'route' ? 'bg-ocean-teal text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}
            >
              Route
            </button>
          </div>

          {searchMode === 'locality' ? (
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ocean-cyan" />
                <input 
                  type="text"
                  placeholder="Search Hyderabad..."
                  value={localitySearch}
                  onChange={(e) => {
                    setLocalitySearch(e.target.value);
                    searchLocation(e.target.value, 'locality');
                  }}
                  className="w-full bg-black/40 border border-white/5 rounded-lg py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-600 outline-none focus:border-ocean-cyan/50 transition-all"
                />
                {searchResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-dark-surface border border-white/10 rounded-lg shadow-xl overflow-hidden z-50">
                    {searchResults.map((res: any) => (
                      <button
                        key={res.place_id}
                        onClick={() => {
                          setCurrentCenter([parseFloat(res.lat), parseFloat(res.lon)]);
                          setCurrentZoom(16);
                          setCurrentLocality(res.display_name.split(',')[0]);
                          setSearchResults([]);
                          setLocalitySearch(res.display_name.split(',')[0]);
                        }}
                        className="w-full text-left px-3 py-2 text-[10px] text-slate-300 hover:bg-white/5 border-b border-white/5 last:border-0"
                      >
                        {res.display_name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              
              <div className="flex flex-wrap gap-1.5">
                {LOCALITIES.slice(0, 4).map(l => (
                  <button 
                    key={l.name}
                    onClick={() => {
                      setCurrentCenter([l.lat, l.lng]);
                      setCurrentZoom(16);
                      setCurrentLocality(l.name);
                    }}
                    className="px-2 py-1 bg-white/5 hover:bg-white/10 rounded-full text-[8px] font-bold text-slate-400 hover:text-white transition-all border border-white/5"
                  >
                    {l.name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full border-2 border-ocean-cyan" />
                <input 
                  type="text"
                  placeholder="From..."
                  value={origin}
                  onChange={(e) => {
                    setOrigin(e.target.value);
                    searchLocation(e.target.value, 'origin');
                  }}
                  className="w-full bg-black/40 border border-white/5 rounded-lg py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-600 outline-none focus:border-ocean-cyan/50 transition-all"
                />
                {originResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-dark-surface border border-white/10 rounded-lg shadow-xl overflow-hidden z-50">
                    {originResults.map((res: any) => (
                      <button
                        key={res.place_id}
                        onClick={() => {
                          setOrigin(res.display_name);
                          setOriginResults([]);
                        }}
                        className="w-full text-left px-3 py-2 text-[10px] text-slate-300 hover:bg-white/5 border-b border-white/5 last:border-0"
                      >
                        {res.display_name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ocean-teal" />
                <input 
                  type="text"
                  placeholder="To..."
                  value={destination}
                  onChange={(e) => {
                    setDestination(e.target.value);
                    searchLocation(e.target.value, 'dest');
                  }}
                  className="w-full bg-black/40 border border-white/5 rounded-lg py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-600 outline-none focus:border-ocean-cyan/50 transition-all"
                />
                {destResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-dark-surface border border-white/10 rounded-lg shadow-xl overflow-hidden z-50">
                    {destResults.map((res: any) => (
                      <button
                        key={res.place_id}
                        onClick={() => {
                          setDestination(res.display_name);
                          setDestResults([]);
                        }}
                        className="w-full text-left px-3 py-2 text-[10px] text-slate-300 hover:bg-white/5 border-b border-white/5 last:border-0"
                      >
                        {res.display_name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={calculateRoute}
                  className="flex-1 bg-ocean-teal hover:bg-ocean-teal/80 text-white py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                >
                  <Navigation className="w-3 h-3" />
                  Route Health
                </button>
                {routePolyline && (
                  <button 
                    onClick={() => {
                      setRoutePolyline(null);
                      setOrigin('');
                      setDestination('');
                    }}
                    className="p-2 bg-white/5 hover:bg-white/10 text-white rounded-lg transition-all border border-white/5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Map Filters */}
          <div className="mt-3 pt-3 border-t border-white/5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Map Layers</span>
              <div className="flex gap-2">
                <button 
                  onClick={() => setShowPotholes(!showPotholes)}
                  className={`px-2 py-1 rounded-md text-[8px] font-bold transition-all border ${showPotholes ? 'bg-ocean-emerald/20 border-ocean-emerald text-ocean-emerald' : 'bg-white/5 border-white/5 text-slate-500'}`}
                >
                  Potholes
                </button>
                <button 
                  onClick={() => setShowSensorData(!showSensorData)}
                  className={`px-2 py-1 rounded-md text-[8px] font-bold transition-all border ${showSensorData ? 'bg-ocean-cyan/20 border-ocean-cyan text-ocean-cyan' : 'bg-white/5 border-white/5 text-slate-500'}`}
                >
                  Sensors
                </button>
              </div>
            </div>
            
            {showSensorData && (
              <div className="flex flex-wrap gap-1">
                {['excellent', 'good', 'fair', 'poor', 'critical'].map(level => (
                  <button
                    key={level}
                    onClick={() => toggleHealthFilter(level)}
                    className={`px-1.5 py-0.5 rounded text-[7px] font-bold transition-all capitalize ${healthFilters.includes(level) ? 'bg-white/10 text-white' : 'text-slate-600'}`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Status Indicators */}
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {searchMode === 'locality' && currentLocality && (
            <div className="glass-dark px-3 py-2 rounded-xl border border-ocean-emerald/30 flex items-center gap-2 whitespace-nowrap">
              <div className="w-1.5 h-1.5 bg-ocean-emerald rounded-full animate-pulse" />
              <span className="text-[8px] font-black uppercase tracking-widest text-ocean-emerald">Live: {currentLocality}</span>
            </div>
          )}
          
          <button
            onClick={handleDownloadRegion}
            disabled={isDownloading || isOffline}
            className={`glass-dark px-3 py-2 rounded-xl border border-white/5 flex items-center gap-2 transition-all whitespace-nowrap ${isDownloading ? 'opacity-50' : 'hover:bg-white/10'}`}
          >
            {downloadedRegions.includes(currentLocality) ? (
              <CheckCircle2 className="w-3 h-3 text-ocean-emerald" />
            ) : (
              <Download className={`w-3 h-3 ${isDownloading ? 'animate-bounce' : 'text-ocean-cyan'}`} />
            )}
            <span className="text-[8px] font-black uppercase tracking-widest text-white">
              {isDownloading ? '...' : downloadedRegions.includes(currentLocality) ? 'Saved' : 'Offline'}
            </span>
          </button>

          {isOffline && (
            <div className="bg-red-500/20 border border-red-500/30 px-3 py-2 rounded-xl flex items-center gap-2 whitespace-nowrap">
              <CloudOff className="w-3 h-3 text-red-400" />
              <span className="text-[8px] font-black uppercase tracking-widest text-red-400">Offline</span>
            </div>
          )}
        </div>
      </div>

      {/* Map Content */}
      <MapContainer 
        center={currentCenter} 
        zoom={currentZoom} 
        style={{ width: '100%', height: '100%', background: '#020617', zIndex: 0 }}
        zoomControl={false}
      >
        <MapController center={currentCenter} zoom={currentZoom} />
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        />

        {routePolyline && (
          <Polyline 
            positions={routePolyline} 
            pathOptions={{ color: '#06b6d4', weight: 6, opacity: 0.6 }} 
          />
        )}

        {/* Road Data Visualization */}
        {(() => {
          const pathsBySource: Record<string, RoadData[]> = {};
          filteredRoadData.forEach(point => {
            const source = point.source || 'unknown';
            if (!pathsBySource[source]) pathsBySource[source] = [];
            pathsBySource[source].push(point);
          });

          return Object.entries(pathsBySource).map(([source, points]) => {
            const sortedPoints = [...points].sort((a, b) => 
              a.timestamp.toMillis() - b.timestamp.toMillis()
            );

            return sortedPoints.map((point, idx) => {
              if (idx === 0) return null;
              const prevPoint = sortedPoints[idx - 1];
              const dist = Math.sqrt(Math.pow(point.lat - prevPoint.lat, 2) + Math.pow(point.lng - prevPoint.lng, 2));
              if (dist > 0.005) return null;

              return (
                <Polyline
                  key={`path-${source}-${idx}`}
                  positions={[[prevPoint.lat, prevPoint.lng], [point.lat, point.lng]]}
                  pathOptions={{
                    color: getRoughnessColor(point.roughness),
                    opacity: 0.8,
                    weight: 6
                  }}
                />
              );
            });
          });
        })()}

        {/* Individual Markers */}
        {filteredRoadData.map((point, idx) => (
          <Marker
            key={`road-${idx}`}
            position={[point.lat, point.lng]}
            eventHandlers={{
              click: () => setSelectedPoint(point),
            }}
            icon={L.divIcon({
              className: 'custom-div-icon',
              html: `<div style="background-color: ${getRoughnessColor(point.roughness)}; width: 8px; height: 8px; border-radius: 50%; border: 1px solid white; box-shadow: 0 0 5px ${getRoughnessColor(point.roughness)}"></div>`,
              iconSize: [8, 8],
              iconAnchor: [4, 4]
            })}
          />
        ))}

        {/* Complaints */}
        {filteredComplaints.map((complaint, idx) => (
          <Marker
            key={`complaint-${idx}`}
            position={[complaint.lat, complaint.lng]}
            eventHandlers={{
              click: () => setSelectedComplaint(complaint),
            }}
            icon={L.divIcon({
              className: 'custom-div-icon',
              html: `<div style="background-color: #ef4444; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 10px #ef4444"></div>`,
              iconSize: [12, 12],
              iconAnchor: [6, 6]
            })}
          />
        ))}

        {selectedPoint && (
          <Popup
            position={[selectedPoint.lat, selectedPoint.lng]}
          >
            <div className="p-1 min-w-[150px] bg-dark-surface text-white">
              <h3 className="font-black text-ocean-cyan text-[10px] uppercase tracking-wider mb-1">Reading</h3>
              <div className="space-y-1 font-mono text-[8px]">
                <div className="flex justify-between border-b border-white/10 pb-0.5">
                  <span className="text-gray-400">ROUGHNESS</span>
                  <span className="text-white font-bold">{selectedPoint.roughness.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-0.5">
                  <span className="text-gray-400">LEVEL</span>
                  <span className="text-ocean-cyan font-bold uppercase">{getRoughnessLevel(selectedPoint.roughness)}</span>
                </div>
                <div className="text-[7px] text-gray-500 pt-0.5">
                  {selectedPoint.timestamp.toDate().toLocaleString()}
                </div>
              </div>
            </div>
          </Popup>
        )}

        {selectedComplaint && (
          <Popup
            position={[selectedComplaint.lat, selectedComplaint.lng]}
          >
            <div className="p-1 min-w-[150px] text-gray-900">
              <h3 className="font-bold flex items-center gap-1 text-[10px]">
                <AlertTriangle className="w-3 h-3 text-red-500" />
                Road Issue
              </h3>
              <p className="text-[9px] mt-1">{selectedComplaint.description}</p>
              <div className="mt-1 flex justify-between items-center text-[7px]">
                <span className="bg-red-100 text-red-800 px-1 py-0.5 rounded-full font-bold uppercase">
                  {selectedComplaint.status}
                </span>
                <span className="text-gray-500">
                  {selectedComplaint.timestamp.toDate().toLocaleDateString()}
                </span>
              </div>
            </div>
          </Popup>
        )}
      </MapContainer>
    </div>
  );
}
