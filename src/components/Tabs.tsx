import * as React from 'react';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bus, 
  Map as MapIcon, 
  Clock, 
  CreditCard, 
  ChevronRight, 
  Search, 
  Star, 
  ArrowRightLeft, 
  Navigation, 
  X, 
  Users, 
  Megaphone, 
  Plus, 
  AlertCircle, 
  AlertTriangle, 
  Info, 
  Loader2, 
  BarChart3, 
  ChevronDown, 
  ChevronUp, 
  UserCog, 
  Trash2, 
  ShieldCheck, 
  User, 
  Edit2, 
  Check, 
  Minimize2, 
  Maximize2, 
  MessageSquare, 
  Send, 
  ArrowUp, 
  Minus,
  LogOut
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area 
} from 'recharts';
import { MapContainer, TileLayer, Polyline, Popup, Marker } from 'react-leaflet';
import L from 'leaflet';
import { Route, SimulatedVehicle, ROUTES_DATA, BUS_STOPS, ALL_ROUTE_STOPS } from '../shared/simulationData';
import { UserProfile, Announcement, VehicleClaim, VehicleOverride } from '../types';

// Re-using icons from App.tsx (would be better to move them to a shared file)
const stopIcon = L.divIcon({
  className: 'custom-stop-icon',
  html: `<div class="bg-amber-500 w-6 h-6 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
         </div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

const startStopIcon = L.divIcon({
  className: 'custom-start-stop-icon',
  html: `<div class="bg-emerald-600 w-7 h-7 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
         </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

const endStopIcon = L.divIcon({
  className: 'custom-end-stop-icon',
  html: `<div class="bg-rose-600 w-7 h-7 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
         </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

const driverIcon = L.divIcon({
  className: 'custom-driver-icon',
  html: `<div class="bg-blue-500 w-8 h-8 rounded-full border-2 border-white flex items-center justify-center shadow-lg animate-pulse">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4.5 20.29L5.21 21L12 18L18.79 21L19.5 20.29L12 2Z"/></svg>
         </div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16]
});

interface MapTabProps {
  activeTab: string;
  isMapInteracting: boolean;
  isAnyModalOpen: boolean;
  selectedRouteId: string | null;
  handleSetSelectedRouteId: (id: string | null) => void;
  direction: 'gidis' | 'donus';
  setDirection: React.Dispatch<React.SetStateAction<'gidis' | 'donus'>>;
  user: UserProfile | null;
  setShowAuthChoice: (val: boolean) => void;
  showFavoritesOnly: boolean;
  setShowFavoritesOnly: (val: boolean) => void;
  selectedSimVehicleId: string | null;
  setSelectedSimVehicleId: (id: string | null) => void;
  simulatedVehicles: SimulatedVehicle[];
  isFollowing: boolean;
  setIsFollowing: (val: boolean) => void;
  gidisGeometry: [number, number][];
  donusGeometry: [number, number][];
  gidisLegs: [number, number][][];
  donusLegs: [number, number][][];
  gidisStops: [number, number][];
  donusStops: [number, number][];
  handleToggleFavorite: (id: string) => void;
  handleOpenFeedback: (stop: any) => void;
  location: { lat: number; lng: number } | null;
  isUserAdmin: boolean;
  globalSimStats: { activeVehicles: number; currentPassengers: number; totalDaily: number; totalTrips?: number };
  announcements: Announcement[];
  isAddingAnnouncement: boolean;
  setIsAddingAnnouncement: (val: boolean) => void;
  newAnnouncement: { title: string; content: string; type: 'info' | 'warning' | 'alert' };
  setNewAnnouncement: React.Dispatch<React.SetStateAction<{ title: string; content: string; type: 'info' | 'warning' | 'alert' }>>;
  onAddAnnouncement: () => void;
  onDeleteAnnouncement: (id: string) => void;
  vehicleClaims: Record<string, VehicleClaim>;
  vehicleOverrides: Record<string, VehicleOverride>;
  onClaimVehicle: (vId: string, startDaily: number, routeId: string) => Promise<void>;
  onReleaseVehicle: (vId: string) => Promise<void>;
  onUpdateOverride: (vId: string, count: number) => Promise<void>;
  MapInteractionHandler: React.ComponentType;
  MapResizer: React.ComponentType<{ activeTab: string }>;
  MapController: React.ComponentType<any>;
  OffScreenIndicator: React.ComponentType<any>;
  RouteDecorator: React.ComponentType<any>;
  SimulatedVehicles: React.ComponentType<any>;
}

export const MapTab = React.memo(function MapTab(props: MapTabProps) {
  const {
    activeTab, isMapInteracting, isAnyModalOpen, selectedRouteId, handleSetSelectedRouteId,
    direction, setDirection, user, setShowAuthChoice, showFavoritesOnly, setShowFavoritesOnly,
    selectedSimVehicleId, setSelectedSimVehicleId, simulatedVehicles, isFollowing, setIsFollowing,
    gidisGeometry, donusGeometry, gidisLegs, donusLegs, gidisStops, donusStops,
    handleToggleFavorite, handleOpenFeedback, location, isUserAdmin, globalSimStats,
    announcements, isAddingAnnouncement, setIsAddingAnnouncement, newAnnouncement,
    setNewAnnouncement, onAddAnnouncement, onDeleteAnnouncement,
    vehicleClaims, vehicleOverrides,
    MapInteractionHandler, MapResizer, MapController, OffScreenIndicator, RouteDecorator, SimulatedVehicles
  } = props;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl shadow-sm border border-black/5 overflow-hidden h-[50vh] md:h-[60vh] relative">
        {/* Route Selection Dropdown */}
      <AnimatePresence>
        {!isMapInteracting && !isAnyModalOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.1 }}
            className="absolute top-4 left-4 right-4 z-[500] space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 relative">
                <select 
                  value={selectedRouteId || ''} 
                  onChange={(e) => {
                    handleSetSelectedRouteId(e.target.value || null);
                    setDirection('gidis');
                  }}
                  className="w-full bg-white/95 backdrop-blur-md border border-black/10 rounded-xl px-4 py-3 text-sm font-semibold shadow-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 appearance-none cursor-pointer"
                >
                  <option value="">Hat Seçiniz...</option>
                  {ROUTES_DATA.map(route => (
                    <option key={route.id} value={route.id}>
                      {route.id}: {route.name}
                    </option>
                  ))}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                  <ChevronRight className="w-4 h-4 rotate-90 text-gray-400" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (!user) {
                    setShowAuthChoice(true);
                    return;
                  }
                  setShowFavoritesOnly(!showFavoritesOnly);
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xl ${
                  showFavoritesOnly 
                    ? 'bg-yellow-400 text-yellow-900 border-yellow-500' 
                    : 'bg-white/95 text-gray-600 border-black/10'
                } border`}
              >
                <Star className={`w-4 h-4 ${showFavoritesOnly ? 'fill-yellow-900' : ''}`} />
                {showFavoritesOnly ? 'Sadece Favoriler' : 'Tüm Duraklar'}
              </button>

              {(() => {
                const userClaim = user ? vehicleClaims[user.uid] : null;
                if (!userClaim) return null;
                
                return (
                  <button
                    onClick={() => {
                      handleSetSelectedRouteId(userClaim.routeId);
                      setSelectedSimVehicleId(userClaim.vehicleId);
                      setIsFollowing(true);
                      const v = simulatedVehicles.find(veh => veh.id === userClaim.vehicleId);
                      if (v) setDirection(v.direction);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-xl hover:bg-emerald-600 active:scale-95 border border-emerald-600"
                  >
                    <Bus className="w-4 h-4" />
                    Benim Dolmuşum
                  </button>
                );
              })()}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Direction Swap Button */}
      <AnimatePresence>
        {selectedRouteId && !isMapInteracting && !isAnyModalOpen && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.1 }}
            className={`absolute right-4 z-[500] transition-all duration-300 ${selectedSimVehicleId ? 'bottom-32' : 'bottom-4'}`}
          >
            <button
              onClick={() => setDirection(prev => prev === 'gidis' ? 'donus' : 'gidis')}
              className="bg-white/95 backdrop-blur-md border border-black/10 rounded-full p-3 shadow-xl hover:bg-emerald-50 transition-all flex items-center gap-2 group active:scale-95"
            >
              <div className={`transition-transform duration-300 ${direction === 'donus' ? 'rotate-180' : ''}`}>
                <ArrowRightLeft className="w-5 h-5 text-emerald-600" />
              </div>
              <span className="text-xs font-bold text-gray-700 pr-1">
                {direction === 'gidis' ? 'Gidiş' : 'Dönüş'}
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <MapContainer 
        center={[41.2061, 32.6204]} 
        zoom={14} 
        minZoom={11}
        maxZoom={18}
        maxBounds={[[41.0, 32.2], [41.5, 33.0]]}
        maxBoundsViscosity={1.0}
        className="w-full h-full z-0"
        zoomControl={false}
        preferCanvas={true}
      >
        <MapInteractionHandler />
        <MapResizer activeTab={activeTab} />
        <MapController 
          selectedRouteId={selectedRouteId} 
          direction={direction} 
          selectedSimVehicleId={selectedSimVehicleId}
          simulatedVehicles={simulatedVehicles}
          isFollowing={isFollowing}
          setIsFollowing={setIsFollowing}
          setSelectedSimVehicleId={setSelectedSimVehicleId}
          gidisGeometry={gidisGeometry}
          donusGeometry={donusGeometry}
          gidisLegs={gidisLegs}
          donusLegs={donusLegs}
          gidisStops={gidisStops}
          donusStops={donusStops}
        />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        />
        <OffScreenIndicator 
          selectedSimVehicleId={selectedSimVehicleId}
          simulatedVehicles={simulatedVehicles}
          selectedRouteId={selectedRouteId}
          gidisStops={gidisStops}
          donusStops={donusStops}
          gidisGeometry={gidisGeometry}
          donusGeometry={donusGeometry}
          gidisLegs={gidisLegs}
          donusLegs={donusLegs}
        />
        
        {/* Route Polylines */}
        {selectedRouteId && (
          <>
            {direction === 'gidis' && gidisGeometry.length > 0 && (
              <>
                <Polyline 
                  positions={gidisGeometry} 
                  color="#10b981" 
                  weight={6} 
                  opacity={0.8} 
                />
                <RouteDecorator polyline={gidisGeometry} color="#10b981" />
              </>
            )}
            {direction === 'donus' && donusGeometry.length > 0 && (
              <>
                <Polyline 
                  positions={donusGeometry} 
                  color="#f59e0b" 
                  weight={6} 
                  opacity={0.8} 
                  dashArray="10, 10"
                />
                <RouteDecorator polyline={donusGeometry} color="#f59e0b" />
              </>
            )}
          </>
        )}
        
        {/* Bus Stop markers */}
        {(() => {
          const route = selectedRouteId ? ROUTES_DATA.find(r => r.id === selectedRouteId) : null;
          const stopsToUse = route ? (direction === 'gidis' ? route.stops : (route.returnStops || [])) : [];
          const startStopId = stopsToUse.length > 0 ? stopsToUse[0] : null;
          const endStopId = stopsToUse.length > 0 ? stopsToUse[stopsToUse.length - 1] : null;

          return BUS_STOPS.filter(stop => {
            if (showFavoritesOnly && user) {
              return user.favoriteStops?.some(favId => favId.toLowerCase() === stop.id.toLowerCase());
            }
            if (selectedRouteId) {
              return stopsToUse.some(routeStopId => routeStopId.toLowerCase() === stop.id.toLowerCase());
            }
            return true;
          }).map(stop => {
            const isFavorite = user?.favoriteStops?.some(favId => favId.toLowerCase() === stop.id.toLowerCase()) || false;
            let icon = stopIcon;
            let position: [number, number] = [stop.lat, stop.lng];

            if (selectedRouteId) {
              const stopIdx = stopsToUse.findIndex(id => id.toLowerCase() === stop.id.toLowerCase());
              const snappedStops = direction === 'gidis' ? gidisStops : donusStops;
              if (stopIdx !== -1 && snappedStops[stopIdx]) {
                position = snappedStops[stopIdx];
              }

              if (stop.id.toLowerCase() === startStopId?.toLowerCase()) icon = startStopIcon;
              else if (stop.id.toLowerCase() === endStopId?.toLowerCase()) icon = endStopIcon;
            }

            return (
              <Marker 
                key={stop.id} 
                position={position}
                icon={icon}
                bubblingMouseEvents={false}
                eventHandlers={{
                  click: (e) => {
                    L.DomEvent.stopPropagation(e);
                    setSelectedSimVehicleId(null);
                    setIsFollowing(false);
                  }
                }}
              >
              <Popup fade={false} autoPan={false}>
                <div className="text-center p-2 min-w-[150px]">
                  <div className="flex justify-between items-start mb-2">
                    <p className="font-bold text-indigo-900 text-left flex-1">{stop.name}</p>
                    <button 
                      onClick={() => handleToggleFavorite(stop.id)}
                      className={`ml-2 p-1 rounded-full transition-colors ${isFavorite ? 'text-yellow-500' : 'text-gray-300 hover:text-yellow-400'}`}
                    >
                      <Star className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-3 text-left">Durak ({stop.id})</p>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <button 
                      onClick={() => handleOpenFeedback(stop)}
                      className="flex flex-col items-center gap-1 p-2 rounded-xl bg-gray-50 hover:bg-emerald-50 text-gray-600 hover:text-emerald-600 transition-all border border-transparent hover:border-emerald-100"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span className="text-[9px] font-bold uppercase">Bildir</span>
                    </button>
                    <button 
                      onClick={() => window.open(`https://maps.google.com/?q=${stop.lat},${stop.lng}`, '_blank')}
                      className="flex flex-col items-center gap-1 p-2 rounded-xl bg-gray-50 hover:bg-indigo-50 text-gray-600 hover:text-indigo-600 transition-all border border-transparent hover:border-indigo-100"
                    >
                      <Navigation className="w-4 h-4" />
                      <span className="text-[9px] font-bold uppercase">Git</span>
                    </button>
                  </div>
                </div>
              </Popup>
            </Marker>
            );
          });
        })()}

        {user?.role === 'driver' && location && (
          <Marker 
            position={[location.lat, location.lng]} 
            icon={driverIcon}
          />
        )}

        <SimulatedVehicles 
          selectedRouteId={selectedRouteId} 
          gidisGeometry={gidisGeometry} 
          donusGeometry={donusGeometry} 
          gidisStops={gidisStops}
          donusStops={donusStops}
          gidisLegs={gidisLegs}
          donusLegs={donusLegs}
          isAdmin={isUserAdmin}
          simulatedVehicles={simulatedVehicles}
          allRouteStops={ALL_ROUTE_STOPS}
          direction={direction}
          onVehicleClick={(id: string | null) => {
            setSelectedSimVehicleId(id);
            if (id) setIsFollowing(true);
          }}
          selectedSimVehicleId={selectedSimVehicleId}
          vehicleClaims={vehicleClaims}
          vehicleOverrides={vehicleOverrides}
          currentUserId={user?.uid}
        />
      </MapContainer>

      {/* Floating Vehicle Info Card */}
      <AnimatePresence>
        {selectedSimVehicleId && !isAnyModalOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.1 }}
            className="absolute bottom-6 left-4 right-4 z-[500]"
          >
          {(() => {
            const v = simulatedVehicles.find(veh => veh.id === selectedSimVehicleId);
            if (!v) return null;
            return (
              <div className="bg-white/95 backdrop-blur-md border border-black/10 rounded-2xl p-4 shadow-2xl flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                  <div className="inline-flex items-center border border-indigo-900 rounded bg-white overflow-hidden scale-90">
                    <div className="bg-indigo-900 text-white text-[6px] px-1 py-1 font-bold flex flex-col justify-center leading-none">
                      <span>T</span>
                      <span>R</span>
                    </div>
                    <div className="px-1 py-0.5 text-[10px] font-bold text-indigo-900">
                      {v.plate}
                    </div>
                  </div>
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <h4 className="text-sm font-bold text-gray-900 truncate">{v.routeId} Nolu Hat</h4>
                    <button 
                      onClick={() => {
                        setSelectedSimVehicleId(null);
                        setIsFollowing(false);
                      }}
                      className="p-1 hover:bg-gray-100 rounded-full transition-colors"
                    >
                      <X className="w-4 h-4 text-gray-400" />
                    </button>
                  </div>
                  <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tight mb-2">
                    {v.direction === 'gidis' ? 'Gidiş' : 'Dönüş'} Yönünde • {v.status === 'waiting' ? 'Durakta Bekliyor' : 'Seyir Halinde'}
                  </p>
                  
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-indigo-600" />
                      <span className="text-xs font-bold text-gray-700">
                        {vehicleOverrides[v.id]?.passengers ?? v.passengers} Yolcu
                      </span>
                    </div>
                    {vehicleClaims[v.id] && (
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-xs font-bold text-emerald-600 truncate max-w-[80px]">
                          {vehicleClaims[v.id].driverName}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-xs font-bold text-emerald-600">Canlı</span>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={() => setIsFollowing(!isFollowing)}
                  className={`p-3 rounded-xl transition-all border ${
                    isFollowing 
                      ? 'bg-indigo-600 text-white border-indigo-700 shadow-lg shadow-indigo-200' 
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                  title={isFollowing ? "Takibi Bırak" : "Aracı Takip Et"}
                >
                  <Navigation className={`w-5 h-5 ${isFollowing ? 'fill-current' : ''}`} />
                </button>
              </div>
            );
          })()}
        </motion.div>
      )}
    </AnimatePresence>
  </div>

  {/* Dynamic Bottom Section */}
  <div className="space-y-4">
    {selectedRouteId && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* SIRADAKİ HAREKET */}
        <div className="bg-white p-6 rounded-2xl border border-black/5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-emerald-500" />
            <h3 className="text-[11px] font-bold text-gray-900 uppercase tracking-widest">SIRADAKİ HAREKET</h3>
          </div>
          {(() => {
            const route = ROUTES_DATA.find(r => r.id === selectedRouteId);
            if (!route) return null;
            
            const now = new Date();
            const currentTimeStr = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/Istanbul' });
            
            const allTimes = [
              ...(route.times || []).map(t => ({ time: t, dir: 'MERKEZDEN GİDİŞ' })),
              ...(route.returnTimes || []).map(t => ({ time: t, dir: 'VARIŞTAN DÖNÜŞ' }))
            ].sort((a, b) => a.time.localeCompare(b.time));
            
            const next = allTimes.find(t => t.time > currentTimeStr) || allTimes[0];
            
            return (
              <div>
                <p className="text-4xl font-black text-gray-900 mb-1">{next.time}</p>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-tight">{next.dir}</p>
              </div>
            );
          })()}
        </div>

        {/* ÜCRETLER */}
        <div className="bg-white p-6 rounded-2xl border border-black/5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <CreditCard className="w-4 h-4 text-indigo-500" />
            <h3 className="text-[11px] font-bold text-gray-900 uppercase tracking-widest">ÜCRETLER</h3>
          </div>
          <div className="space-y-2">
            {(() => {
              const route = ROUTES_DATA.find(r => r.id === selectedRouteId);
              const prices = route?.prices || { EMEKLİ: "32₺", TAM: "35.5₺", ÖĞRENCİ: "28₺" };
              return Object.entries(prices).map(([type, price]) => (
                <div key={type} className="flex justify-between items-center">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{type}</span>
                  <span className="text-base font-black text-indigo-600">{price}</span>
                </div>
              ));
            })()}
          </div>
        </div>
      </div>
    )}

    {/* Announcements Preview - Always visible */}
    <div className="bg-white rounded-2xl border border-black/5 shadow-sm overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-gray-50 flex items-center justify-between bg-gray-50/30">
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-emerald-500" />
          <h3 className="text-[11px] font-bold text-gray-900 uppercase tracking-widest">Son Duyurular</h3>
        </div>
        <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
          {announcements.length} Mesaj
        </span>
      </div>
      <div className="p-3 flex-1 overflow-y-auto max-h-[120px] space-y-2">
        {announcements.length > 0 ? (
          announcements.slice(0, 3).map(a => (
            <div key={a.id} className="flex items-start gap-3 p-2 rounded-xl hover:bg-gray-50 transition-colors group">
              <div className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${
                a.type === 'alert' ? 'bg-red-50 text-red-500' : a.type === 'warning' ? 'bg-amber-50 text-amber-500' : 'bg-emerald-50 text-emerald-500'
              }`}>
                {a.type === 'alert' ? <AlertCircle className="w-3 h-3" /> : a.type === 'warning' ? <AlertTriangle className="w-3 h-3" /> : <Info className="w-3 h-3" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-gray-900 truncate group-hover:text-emerald-600 transition-colors">{a.title}</p>
                <p className="text-[10px] text-gray-500 line-clamp-1 leading-tight">{a.content}</p>
              </div>
              <span className="text-[8px] font-bold text-gray-300 whitespace-nowrap mt-1">
                {new Date(a.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))
        ) : (
          <div className="h-full flex flex-col items-center justify-center py-4">
            <p className="text-[10px] font-bold text-gray-300 uppercase tracking-widest">Henüz duyuru yok</p>
          </div>
        )}
      </div>
    </div>
  </div>
</div>
);
});

interface AdminTabProps {
  isUserAdmin: boolean;
  isSuperAdmin: boolean;
  isAdminStatsExpanded: boolean;
  setIsAdminStatsExpanded: (val: boolean) => void;
  globalSimStats: any;
  openStatsModal: (type: string) => void;
  isAdminOccupancyExpanded: boolean;
  setIsAdminOccupancyExpanded: (val: boolean) => void;
  simStats: any;
  historyData: any[];
  isAdminUserMgmtExpanded: boolean;
  setIsAdminUserMgmtExpanded: (val: boolean) => void;
  allUsers: UserProfile[];
  handleUpdateUserRole: (uid: string, role: string) => void;
  handleDeleteUser: (uid: string) => void;
  isAdminAnnouncementsExpanded: boolean;
  setIsAdminAnnouncementsExpanded: (val: boolean) => void;
  announcements: Announcement[];
  isAddingAnnouncement: boolean;
  setIsAddingAnnouncement: (val: boolean) => void;
  newAnnouncement: any;
  setNewAnnouncement: any;
  onAddAnnouncement: () => void;
  onDeleteAnnouncement: (id: string) => void;
}

export const AdminTab = React.memo(function AdminTab(props: AdminTabProps) {
  const {
    isSuperAdmin,
    isAdminStatsExpanded, setIsAdminStatsExpanded, globalSimStats, openStatsModal,
    isAdminOccupancyExpanded, setIsAdminOccupancyExpanded, simStats, historyData,
    isAdminUserMgmtExpanded, setIsAdminUserMgmtExpanded, allUsers, handleUpdateUserRole, handleDeleteUser,
    isAdminAnnouncementsExpanded, setIsAdminAnnouncementsExpanded, announcements,
    isAddingAnnouncement, setIsAddingAnnouncement, newAnnouncement, setNewAnnouncement,
    onAddAnnouncement, onDeleteAnnouncement
  } = props;

  return (
    <motion.div 
      key="admin"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-xl font-bold whitespace-nowrap">Yönetim Paneli</h2>
      </div>
      
      {/* Statistics Summary Section */}
      <div className="bg-white rounded-2xl border border-black/5 overflow-hidden shadow-sm">
        <div 
          onClick={() => setIsAdminStatsExpanded(!isAdminStatsExpanded)}
          className="flex items-center justify-between p-6 cursor-pointer hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2 rounded-lg text-blue-600">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">Genel İstatistikler</h3>
              <p className="text-sm text-gray-500">Sistem genelindeki aktif araç ve yolcu verileri.</p>
            </div>
          </div>
          <div className="text-gray-400">
            {isAdminStatsExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </div>
        </div>
        
        <AnimatePresence>
          {isAdminStatsExpanded && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
            >
              <div className="px-6 pb-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div 
                    onClick={() => openStatsModal('activeVehicles')}
                    className="bg-gray-50 p-4 rounded-xl border border-black/5 cursor-pointer hover:bg-gray-100 transition-colors group"
                  >
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 group-hover:text-indigo-500">Aktif Araç</p>
                    <p className="text-2xl font-black text-gray-900">{globalSimStats.totalTrips || 0}</p>
                  </div>
                  <div 
                    onClick={() => openStatsModal('currentPassengers')}
                    className="bg-gray-50 p-4 rounded-xl border border-black/5 cursor-pointer hover:bg-gray-100 transition-colors group"
                  >
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 group-hover:text-amber-500">Anlık Yolcu</p>
                    <p className="text-2xl font-black text-gray-900">{globalSimStats.currentPassengers}</p>
                  </div>
                  <div 
                    onClick={() => openStatsModal('totalDaily')}
                    className="bg-gray-50 p-4 rounded-xl border border-black/5 cursor-pointer hover:bg-gray-100 transition-colors group"
                  >
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 group-hover:text-emerald-500">Günlük Toplam</p>
                    <p className="text-2xl font-black text-emerald-600">{globalSimStats.totalDaily}</p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Route Occupancy Section */}
      <div className="bg-white rounded-2xl border border-black/5 overflow-hidden shadow-sm">
        <div 
          onClick={() => setIsAdminOccupancyExpanded(!isAdminOccupancyExpanded)}
          className="flex items-center justify-between p-6 cursor-pointer hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="bg-amber-100 p-2 rounded-lg text-amber-600">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">Hat Yoğunluğu</h3>
              <p className="text-sm text-gray-500">Hat bazlı doluluk oranları ve yolcu sayıları.</p>
            </div>
          </div>
          <div className="text-gray-400">
            {isAdminOccupancyExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </div>
        </div>
        
        <AnimatePresence>
          {isAdminOccupancyExpanded && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
            >
              <div className="px-6 pb-6">
                <div className="space-y-4">
                  {ROUTES_DATA.map(route => {
                    const routeStats = simStats[route.id];
                    const capacity = (routeStats?.activeVehicles || 0) * 15;
                    const occupancy = (routeStats && capacity > 0)
                      ? Math.round((routeStats.currentPassengers / capacity) * 100)
                      : 0;

                    return (
                      <div key={route.id} className="space-y-2">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-gray-600">{route.id} - {route.name}</span>
                          <span className={occupancy > 80 ? 'text-red-500' : occupancy > 50 ? 'text-amber-500' : 'text-emerald-500'}>
                            %{occupancy}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${occupancy}%` }}
                            className={`h-full rounded-full ${occupancy > 80 ? 'bg-red-500' : occupancy > 50 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* User Management Section - Only for Super Admin */}
      {isSuperAdmin && (
      <div className="bg-white rounded-2xl border border-black/5 overflow-hidden shadow-sm">
        <div 
          onClick={() => setIsAdminUserMgmtExpanded(!isAdminUserMgmtExpanded)}
          className="flex items-center justify-between p-6 cursor-pointer hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2 rounded-lg text-blue-600">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">Kullanıcı Yönetimi</h3>
              <p className="text-sm text-gray-500">Kullanıcı rolleri ve yetkilendirme.</p>
            </div>
          </div>
          <div className="text-gray-400">
            {isAdminUserMgmtExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </div>
        </div>
        
        <AnimatePresence>
          {isAdminUserMgmtExpanded && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
            >
              <div className="px-6 pb-6">
                <div className="space-y-3">
                  {allUsers.map(u => (
                    <div key={u.uid} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-black/5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-white border border-black/5 flex items-center justify-center overflow-hidden">
                          {u.photoURL ? (
                            <img src={u.photoURL} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <User className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-gray-900">{u.displayName || 'İsimsiz Kullanıcı'}</p>
                          <p className="text-[10px] text-gray-500 font-medium">{u.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <select 
                          value={u.role || 'passenger'}
                          onChange={(e) => handleUpdateUserRole(u.uid, e.target.value)}
                          className="text-[10px] font-bold bg-white border border-black/10 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="passenger">Yolcu</option>
                          <option value="driver">Şoför</option>
                          <option value="admin">Yönetici</option>
                          <option value="super_admin">Süper Yönetici</option>
                        </select>
                        <button 
                          onClick={() => handleDeleteUser(u.uid)}
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      )}

      {/* Announcements Management Section */}
      <div className="bg-white rounded-2xl border border-black/5 overflow-hidden shadow-sm">
        <div 
          onClick={() => setIsAdminAnnouncementsExpanded(!isAdminAnnouncementsExpanded)}
          className="flex items-center justify-between p-6 cursor-pointer hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="bg-emerald-100 p-2 rounded-lg text-emerald-600">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">Duyuru Yönetimi</h3>
              <p className="text-sm text-gray-500">Sistem genelindeki duyuruları yönetin.</p>
            </div>
          </div>
          <div className="text-gray-400">
            {isAdminAnnouncementsExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </div>
        </div>
        
        <AnimatePresence>
          {isAdminAnnouncementsExpanded && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
            >
              <div className="px-6 pb-6 space-y-6">
                {/* Add New Announcement Form */}
                <div className="bg-gray-50 p-4 rounded-xl border border-black/5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Yeni Duyuru Ekle</h4>
                    <button 
                      onClick={() => setIsAddingAnnouncement(!isAddingAnnouncement)}
                      className="p-1.5 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors"
                    >
                      <Plus className={`w-4 h-4 transition-transform ${isAddingAnnouncement ? 'rotate-45' : ''}`} />
                    </button>
                  </div>
                  
                  <AnimatePresence>
                    {isAddingAnnouncement && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="space-y-3 overflow-hidden"
                      >
                        <input 
                          type="text" 
                          placeholder="Duyuru Başlığı" 
                          value={newAnnouncement.title}
                          onChange={(e) => setNewAnnouncement({...newAnnouncement, title: e.target.value})}
                          className="w-full px-4 py-2 bg-white border border-black/10 rounded-xl text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                        <textarea 
                          placeholder="Duyuru İçeriği" 
                          value={newAnnouncement.content}
                          onChange={(e) => setNewAnnouncement({...newAnnouncement, content: e.target.value})}
                          className="w-full px-4 py-2 bg-white border border-black/10 rounded-xl text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none h-24 resize-none"
                        />
                        <div className="flex gap-2">
                          {(['info', 'warning', 'alert'] as const).map(type => (
                            <button
                              key={type}
                              onClick={() => setNewAnnouncement({...newAnnouncement, type})}
                              className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase border transition-all ${
                                newAnnouncement.type === type 
                                  ? type === 'info' ? 'bg-blue-500 text-white border-blue-600' : type === 'warning' ? 'bg-amber-500 text-white border-amber-600' : 'bg-red-500 text-white border-red-600'
                                  : 'bg-white text-gray-400 border-black/5 hover:bg-gray-100'
                              }`}
                            >
                              {type === 'info' ? 'Bilgi' : type === 'warning' ? 'Uyarı' : 'Acil'}
                            </button>
                          ))}
                        </div>
                        <button 
                          onClick={onAddAnnouncement}
                          className="w-full py-3 bg-emerald-500 text-white rounded-xl text-sm font-bold hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-100 active:scale-[0.98]"
                        >
                          Duyuruyu Yayınla
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Existing Announcements List */}
                <div className="space-y-3">
                  <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Aktif Duyurular</h4>
                  {announcements.length > 0 ? announcements.map(a => (
                    <div key={a.id} className="flex items-center justify-between p-4 bg-white border border-black/5 rounded-xl shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${
                          a.type === 'alert' ? 'bg-red-100 text-red-600' : a.type === 'warning' ? 'bg-amber-100 text-amber-600' : 'bg-blue-100 text-blue-600'
                        }`}>
                          {a.type === 'alert' ? <AlertCircle className="w-4 h-4" /> : a.type === 'warning' ? <AlertTriangle className="w-4 h-4" /> : <Info className="w-4 h-4" />}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-gray-900">{a.title}</p>
                          <p className="text-[10px] text-gray-500 line-clamp-1">{a.content}</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => onDeleteAnnouncement(a.id)}
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )) : (
                    <div className="py-6 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Henüz duyuru bulunmuyor</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
});

interface DriverTabProps {
  passengerCount: number;
  updatePassengerCount: (val: number) => void;
  reportAtGate: () => void;
  isAtGate: boolean;
  simulatedVehicles: SimulatedVehicle[];
  user: UserProfile | null;
  vehicleClaims: Record<string, VehicleClaim>;
  vehicleOverrides: Record<string, VehicleOverride>;
  onClaimVehicle: (vId: string, startDaily: number, routeId: string) => Promise<void>;
  onReleaseVehicle: (vId: string) => Promise<void>;
  onUpdateOverride: (vId: string, count: number) => Promise<void>;
  driverRatingsStats: Record<string, { average: number; count: number }>;
  allUsers: UserProfile[];
}

export const DriverTab = React.memo(function DriverTab(props: DriverTabProps) {
  const { 
    passengerCount, updatePassengerCount, reportAtGate, isAtGate, 
    simulatedVehicles, user, vehicleClaims, vehicleOverrides,
    onClaimVehicle, onReleaseVehicle, onUpdateOverride,
    driverRatingsStats, allUsers
  } = props;

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [takeoverStep, setTakeoverStep] = useState<'route' | 'vehicle' | 'panel'>('route');
  const [isReleasing, setIsReleasing] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  
  // Search for current claim - Now keyed by driverId in the parent App.tsx state
  const currentClaim = React.useMemo(() => {
    if (!user) return null;
    return vehicleClaims[user.uid] as VehicleClaim | undefined;
  }, [vehicleClaims, user?.uid]);

  const activeVehicle = currentClaim ? simulatedVehicles.find(v => v.id === currentClaim.vehicleId) : null;

  // Local state for manual passenger count before confirming
  const [manualCount, setManualCount] = useState<number>(0);
  const [isUpdating, setIsUpdating] = useState(false);

  // Helper to sanitize IDs for Firestore
  const sanitizeId = (id: string) => id.replace(/\//g, '_');

  // Sync manual count with override or simulation
  useEffect(() => {
    if (activeVehicle) {
      const override = vehicleOverrides[activeVehicle.id];
      setManualCount(override ? override.passengers : activeVehicle.passengers);
    }
  }, [activeVehicle?.id, vehicleOverrides, activeVehicle?.passengers]);

  // Initialize state based on claim - Transition to panel if claim exists
  useEffect(() => {
    if (currentClaim && takeoverStep !== 'panel' && !isReleasing) {
      setTakeoverStep('panel');
      if (!selectedRouteId) setSelectedRouteId(currentClaim.routeId);
    }
  }, [!!currentClaim, takeoverStep, isReleasing]);

  // Handle disconnection (reset to route selection when claim is removed)
  useEffect(() => {
    if (!currentClaim && takeoverStep === 'panel') {
      setTakeoverStep('route');
      setIsReleasing(false); // Reset the state once we are back
    }
  }, [!!currentClaim, takeoverStep]);

  // Step 2: Vehicle Selection - MOVED to top level to comply with Rules of Hooks
  const routeVehicles = React.useMemo(() => {
    if (!selectedRouteId) return [];
    return simulatedVehicles.filter(v => v.routeId === selectedRouteId && v.status !== 'idle');
  }, [simulatedVehicles, selectedRouteId]);

  if (takeoverStep === 'panel') {
    if (!currentClaim) {
      return (
        <div className="flex flex-col items-center justify-center h-64 space-y-4">
          <Loader2 className="w-12 h-12 animate-spin text-emerald-500" />
          <p className="text-gray-500 font-black animate-pulse text-xs tracking-widest">GÖREV HAZIRLANIYOR...</p>
        </div>
      );
    }
    const dailyCount = activeVehicle ? Math.max(0, activeVehicle.dailyTotal - currentClaim.startDailyTotal) : 0;
    const myRating = user ? (driverRatingsStats[user.uid] || { average: 0, count: 0 }) : { average: 0, count: 0 };

    const leaderboardData = allUsers
      .filter(u => u.role === 'driver' || u.role === 'super_admin' || u.role === 'admin')
      .map(u => ({
        uid: u.uid,
        displayName: u.displayName || u.username || 'Sürücü',
        rating: driverRatingsStats[u.uid] || { average: 0, count: 0 }
      }))
      // Show ALL drivers, not just ones with ratings
      .sort((a, b) => {
        // If one is "New" (0 count), put it after those with ratings, but still show them
        if (a.rating.count === 0 && b.rating.count > 0) return 1;
        if (b.rating.count === 0 && a.rating.count > 0) return -1;
        // Then sort by average, and break ties with count
        return b.rating.average - a.rating.average || b.rating.count - a.rating.count;
      });
    
    return (
      <motion.div 
        key="driver-panel"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-4 space-y-6"
      >
        <div className="bg-[#1A1A1A] text-white p-8 rounded-[2.5rem] shadow-2xl space-y-8 relative overflow-hidden">
          {/* Header */}
          <div className="flex justify-between items-center relative z-10">
            <div>
              <p className="text-emerald-400 text-[10px] font-black uppercase tracking-widest mb-1">GÖREVDE</p>
              <h3 className="text-xl font-bold">{activeVehicle?.plate || currentClaim.vehicleId}</h3>
              {!activeVehicle && (
                <p className="text-red-400 text-[10px] font-bold mt-1 uppercase">ARAÇ SİMÜLASYONDAN ÇIKTI</p>
              )}
            </div>
            <div className="flex gap-2">
              <button 
                onClick={async () => {
                  setIsUpdating(true);
                  setIsReleasing(true);
                  try {
                    await onReleaseVehicle(currentClaim.vehicleId);
                    setIsReleasing(false); // Reset before step change to allow useEffect to trigger if needed
                    setTakeoverStep('route');
                  } catch (err) {
                    console.error("Release error in UI:", err);
                    setIsReleasing(false);
                  } finally {
                    setIsUpdating(false);
                  }
                }}
                disabled={isUpdating}
                className="px-6 py-3 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white font-black rounded-[1.25rem] text-xs transition-all border border-red-500/20 shadow-lg shadow-red-500/5 active:scale-95 disabled:opacity-50 flex items-center gap-2"
              >
                {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                Aracı Bırak
              </button>
            </div>
          </div>

          {activeVehicle ? (
            <div className="text-center relative z-10">
              <p className="text-gray-400 text-xs font-bold uppercase tracking-[0.2em] mb-4">Canlı Yolcu Sayısı</p>
              <div className="flex items-center justify-center gap-8">
                <button 
                  onClick={() => setManualCount(prev => Math.max(0, prev - 1))}
                  className="w-16 h-16 rounded-2xl border border-white/10 flex items-center justify-center hover:bg-white/5 active:scale-95 transition-all"
                >
                  <Minus className="w-6 h-6" />
                </button>
                
                <h2 className="text-8xl font-black tracking-tighter tabular-nums">{manualCount}</h2>
                
                <button 
                  onClick={() => setManualCount(prev => Math.min(15, prev + 1))}
                  className="w-16 h-16 rounded-2xl border border-white/10 flex items-center justify-center hover:bg-white/5 active:scale-95 transition-all text-emerald-400"
                >
                  <Plus className="w-6 h-6" />
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 px-6 border-2 border-dashed border-white/10 rounded-[2.5rem] relative z-10 bg-white/5 space-y-6">
              <div className="w-16 h-16 bg-red-500/20 text-red-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <AlertTriangle size={32} className="animate-pulse" />
              </div>
              <p className="text-white/60 text-sm font-medium">
                Seçtiğiniz sefer sona erdi veya araç simülasyondan kaldırıldı. Lütfen sistemden çıkış yapın.
              </p>
              <button 
                onClick={async () => {
                  setIsUpdating(true);
                  setIsReleasing(true);
                  try {
                    await onReleaseVehicle(currentClaim!.vehicleId);
                    setIsReleasing(false);
                    setTakeoverStep('route');
                  } catch (err) {
                    console.error("Panel release error:", err);
                    setIsReleasing(false);
                  } finally {
                    setIsUpdating(false);
                  }
                }}
                disabled={isUpdating}
                className="w-full py-4 bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl transition-all shadow-xl shadow-red-900/20 flex items-center justify-center gap-3 text-sm uppercase tracking-wider"
              >
                {isUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogOut size={20} />}
                GÖREVİ BİTİR VE ÇIK
              </button>
            </div>
          )}

          {activeVehicle && (
            <button 
              onClick={async () => {
                setIsUpdating(true);
                await onUpdateOverride(activeVehicle.id, manualCount);
                setIsUpdating(false);
              }}
              disabled={isUpdating || (vehicleOverrides[activeVehicle.id]?.passengers === manualCount && !isUpdating)}
              className="w-full py-5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-white/5 disabled:text-white/20 text-white rounded-2xl font-black text-sm uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
            >
              {isUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
              ONAYLA VE GÜNCELLE
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white p-6 rounded-[2.5rem] border border-black/5 shadow-sm col-span-2 text-center">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">ARAÇ GÜNLÜK TOPLAM YOLCU</p>
            <div className="flex items-center justify-center gap-3">
              <BarChart3 className="w-6 h-6 text-emerald-500" />
              <p className="text-4xl font-black text-gray-900 tracking-tight">{activeVehicle?.dailyTotal || '-'}</p>
            </div>
          </div>
          <div 
            onClick={() => setShowLeaderboard(true)}
            className="bg-white p-5 rounded-[2rem] border border-black/5 shadow-sm cursor-pointer hover:bg-gray-50 transition-all active:scale-[0.98]"
          >
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">PUANINIZ</p>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-black text-gray-900">
                {myRating.count > 0 ? myRating.average.toFixed(1) : 'Yeni'}
              </p>
              <Star className={`w-5 h-5 ${myRating.count > 0 ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
            </div>
          </div>
          <div className="bg-white p-5 rounded-[2rem] border border-black/5 shadow-sm">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">DURUM</p>
            <p className="text-lg font-black text-emerald-600">{activeVehicle ? 'GÖREVDE' : 'BİTTİ'}</p>
          </div>
        </div>

        {/* Driver Leaderboard Modal */}
        <AnimatePresence>
          {showLeaderboard && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setShowLeaderboard(false)}
            >
              <motion.div 
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="bg-white w-full max-w-md rounded-[2.5rem] overflow-hidden shadow-2xl"
                onClick={e => e.stopPropagation()}
              >
                <div className="bg-indigo-600 p-8 text-white relative">
                  <button 
                    onClick={() => setShowLeaderboard(false)}
                    className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  <div className="bg-white/20 w-12 h-12 rounded-2xl flex items-center justify-center mb-4">
                    <Star className="w-6 h-6 fill-yellow-400 text-yellow-400" />
                  </div>
                  <h3 className="text-2xl font-black mb-1">Şoför Sıralaması</h3>
                  <p className="text-indigo-100 text-xs font-bold uppercase tracking-widest opacity-80 whitespace-nowrap">En yüksek puanlı şoförlerimiz</p>
                </div>
                
                <div className="p-6 max-h-[60vh] overflow-y-auto space-y-3">
                  {leaderboardData.length > 0 ? leaderboardData.map((d, index) => (
                    <div 
                      key={d.uid} 
                      className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${
                        d.uid === user?.uid ? 'bg-indigo-50 border-indigo-200' : 'bg-gray-50 border-black/5 hover:bg-white hover:shadow-md'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-sm shrink-0 ${
                          index === 0 ? 'bg-yellow-400 text-yellow-900' : 
                          index === 1 ? 'bg-gray-300 text-gray-700' : 
                          index === 2 ? 'bg-amber-600 text-white' : 
                          'bg-white text-gray-400 border border-black/5'
                        }`}>
                          {index + 1}
                        </div>
                        <div className="min-w-0">
                          <p className={`font-black text-sm truncate ${d.uid === user?.uid ? 'text-indigo-900' : 'text-gray-900'}`}>
                            {d.displayName} {d.uid === user?.uid && '(Siz)'}
                          </p>
                          <p className="text-[10px] text-gray-500 font-bold">{d.rating.count} Değerlendirme</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-black/5 shadow-sm shrink-0">
                        <span className="text-sm font-black text-gray-900">{d.rating.average.toFixed(1)}</span>
                        <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
                      </div>
                    </div>
                  )) : (
                    <div className="py-12 text-center text-gray-400 italic text-sm">
                      Henüz puanlanmış şoför bulunmuyor.
                    </div>
                  )}
                </div>
                
                <div className="p-6 bg-gray-50 border-t border-black/5">
                  <button 
                    onClick={() => setShowLeaderboard(false)}
                    className="w-full py-4 bg-white border border-black/10 rounded-2xl text-sm font-black text-gray-500 hover:bg-gray-100 transition-all uppercase tracking-widest"
                  >
                    Kapat
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  }

  // Step 1: Route Selection
  if (takeoverStep === 'route') {
    return (
      <div className="p-4 space-y-6">
        <div className="bg-indigo-600 p-8 rounded-3xl text-white shadow-xl shadow-indigo-100 mb-8">
          <h2 className="text-2xl font-black mb-2">Görev Başlat</h2>
          <p className="text-indigo-100 text-sm opacity-80">Lütfen çalışacağınız hattı seçin.</p>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {ROUTES_DATA.map(r => (
            <button
              key={r.id}
              onClick={() => {
                setSelectedRouteId(r.id);
                setTakeoverStep('vehicle');
              }}
              className="flex items-center justify-between p-5 bg-white rounded-2xl border border-black/5 hover:border-indigo-500 hover:bg-indigo-50 transition-all group shadow-sm"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 group-hover:bg-white transition-colors">
                  <Bus className="w-6 h-6" />
                </div>
                <div className="text-left">
                  <p className="font-black text-gray-900">{r.id} Nolu Hat</p>
                  <p className="text-xs text-gray-500 font-medium">{r.name}</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-indigo-500 group-hover:translate-x-1 transition-all" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6">
      <div className="flex items-center justify-between mb-4">
        <button 
          onClick={() => setTakeoverStep('route')}
          className="p-2 hover:bg-gray-100 rounded-full transition-colors flex items-center gap-2 text-gray-500"
        >
          <ChevronRight className="w-5 h-5 rotate-180" />
          <span className="text-xs font-bold">Hat Değiştir</span>
        </button>
        <div className="text-right">
          <p className="text-[10px] font-black text-gray-400 uppercase">Seçili Hat</p>
          <p className="text-xs font-bold text-gray-900">{selectedRouteId}</p>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="font-black text-lg text-gray-900">Aktif Dolmuşlar</h3>
        {routeVehicles.length === 0 ? (
          <div className="p-12 text-center bg-gray-50 rounded-3xl border border-dashed border-gray-200">
            <p className="text-gray-400 text-sm italic">Bu hatta şu an aktif araç bulunamadı.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {routeVehicles.map(v => {
              const claim = Object.values(vehicleClaims).find(c => c.vehicleId === v.id);
              const isClaimed = !!claim;
              const isMyClaim = claim && user && claim.driverId === user.uid;
              
              return (
                <div 
                  key={v.id}
                  className={`p-5 rounded-2xl border transition-all ${
                    isClaimed && !isMyClaim ? 'bg-gray-50 border-gray-200 opacity-60' : 'bg-white border-black/5 hover:border-emerald-500 shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="inline-flex items-center border border-indigo-900 rounded bg-white overflow-hidden scale-90">
                        <div className="bg-indigo-900 text-white text-[6px] px-1 py-1 font-bold flex flex-col justify-center leading-none">
                          <span>T</span>
                          <span>R</span>
                        </div>
                        <div className="px-1 py-0.5 text-[10px] font-bold text-indigo-900">
                          {v.plate}
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-black text-gray-900">
                          {v.direction === 'gidis' ? 'Gidiş' : 'Dönüş'} Yönü
                        </p>
                        <p className="text-[10px] text-gray-500 font-bold uppercase">
                          {isClaimed ? (isMyClaim ? 'Kullandığınız Araç' : `Kullanımda: ${claim.driverName}`) : 'Müsait'}
                        </p>
                      </div>
                    </div>
                    
                    {isMyClaim ? (
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          setIsUpdating(true);
                          try {
                            await onReleaseVehicle(v.id);
                          } catch (err) {
                            console.error("List release error:", err);
                          } finally {
                            setIsUpdating(false);
                          }
                        }}
                        disabled={isUpdating}
                        className="px-4 py-2 bg-red-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-red-600 transition-all shadow-lg shadow-red-500/10 disabled:opacity-50 flex items-center gap-2"
                      >
                        {isUpdating && <Loader2 className="w-3 h-3 animate-spin" />}
                        BIRAK
                      </button>
                    ) : !isClaimed && (
                      <button
                        onClick={async () => {
                          setIsUpdating(true);
                          try {
                            await onClaimVehicle(v.id, v.dailyTotal, selectedRouteId!);
                            setTakeoverStep('panel');
                          } finally {
                            setIsUpdating(false);
                          }
                        }}
                        disabled={isUpdating}
                        className="px-4 py-2 bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/10 disabled:opacity-50 flex items-center gap-2"
                      >
                        {isUpdating && <Loader2 className="w-3 h-3 animate-spin" />}
                        DEVRAL
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});

interface PassengerActionsTabProps {
  user: UserProfile | null;
  vehicleClaims: Record<string, VehicleClaim>;
  simulatedVehicles: SimulatedVehicle[];
  onRateDriver: (driverId: string, rating: number, comment?: string) => Promise<void>;
  driverRatingsStats: Record<string, { average: number; count: number }>;
  userDailyRatings: string[];
}

export const PassengerActionsTab = React.memo(function PassengerActionsTab(props: PassengerActionsTabProps) {
  const { user, vehicleClaims, simulatedVehicles, onRateDriver, driverRatingsStats, userDailyRatings } = props;
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRatingExpanded, setIsRatingExpanded] = useState(false);

  const DAILY_LIMIT = 5;
  const remainingVotes = Math.max(0, DAILY_LIMIT - userDailyRatings.length);

  // Filter vehicles that are currently claimed by a driver
  const activeTrips = simulatedVehicles
    .filter(v => Object.values(vehicleClaims).some(c => c.vehicleId === v.id))
    .map(v => {
      const claim = Object.values(vehicleClaims).find(c => c.vehicleId === v.id)!;
      const alreadyRatedToday = userDailyRatings.includes(claim.driverId);
      return { ...v, claim, alreadyRatedToday };
    });

  const handleSubmitRating = async () => {
    if (!selectedDriverId || rating === 0 || !user) return;
    
    // Safety check for limits
    if (userDailyRatings.length >= DAILY_LIMIT) return;
    if (userDailyRatings.includes(selectedDriverId)) return;

    setIsSubmitting(true);
    try {
      await onRateDriver(selectedDriverId, rating, comment);
      setSelectedDriverId(null);
      setRating(0);
      setComment('');
    } catch (error) {
      console.error("Rating error:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 space-y-6"
    >
      <div className="bg-white rounded-[2rem] border border-black/5 overflow-hidden shadow-sm">
        <div 
          onClick={() => setIsRatingExpanded(!isRatingExpanded)}
          className="p-6 border-b border-black/5 flex items-center justify-between cursor-pointer hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="bg-amber-100 p-2.5 rounded-xl text-amber-600">
              <Star className="w-5 h-5 fill-amber-500" />
            </div>
            <div>
              <h3 className="font-black text-gray-900">Şoför Puanla</h3>
              <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Aktif Seferdeki Şoförler</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {remainingVotes === 0 && (
              <span className="text-[10px] font-black bg-red-50 text-red-500 px-3 py-1 rounded-full border border-red-100">LİMİT DOLDU</span>
            )}
            <div className="text-gray-400">
              {isRatingExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </div>
          </div>
        </div>

        <AnimatePresence>
          {isRatingExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
            >
              <div className="p-6 pt-0">
                <div className="bg-amber-50 rounded-3xl p-6 mb-6 border border-amber-100">
                  <h4 className="text-lg font-black text-amber-900 mb-1">Yolculuk İşlemleri</h4>
                  <p className="text-xs text-amber-700 font-medium leading-relaxed mb-4">Şoförlerimizi değerlendirerek toplu taşımayı iyileştirmemize yardımcı olun.</p>
                  <div className="flex items-center gap-2 bg-white/50 w-fit px-3 py-1.5 rounded-full border border-amber-200">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    <span className="text-[10px] font-bold text-amber-900">Günlük Kalan Oy Hakkınız: {remainingVotes} / {DAILY_LIMIT}</span>
                  </div>
                </div>

                {activeTrips.length === 0 ? (
                  <div className="py-12 text-center bg-gray-50 rounded-3xl border border-dashed border-gray-200">
                    <Users className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-400 text-sm italic font-medium px-4">Şu an seferde puanlanabilecek bir şoför bulunmuyor.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {!selectedDriverId ? (
                      <div className="grid grid-cols-1 gap-3">
                        {activeTrips.map(trip => {
                          const stats = driverRatingsStats[trip.claim.driverId] || { average: 0, count: 0 };
                          const isDisabled = remainingVotes === 0 || trip.alreadyRatedToday;

                          return (
                            <button
                              key={trip.claim.driverId}
                              onClick={() => !isDisabled && setSelectedDriverId(trip.claim.driverId)}
                              disabled={isDisabled}
                              className={`flex items-center justify-between p-5 rounded-2xl border transition-all group shadow-sm text-left ${
                                isDisabled 
                                  ? 'bg-gray-50 border-gray-100 opacity-60 grayscale cursor-not-allowed' 
                                  : 'bg-gray-50 border-black/5 hover:border-amber-500 hover:bg-amber-50'
                              }`}
                            >
                              <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-white rounded-xl border border-black/5 flex items-center justify-center text-amber-600 shadow-sm overflow-hidden">
                                  <User className="w-6 h-6 text-gray-400" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <p className="font-black text-gray-900 leading-tight">{trip.claim.driverName}</p>
                                    {trip.alreadyRatedToday && (
                                      <span className="text-[9px] font-black bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded border border-emerald-100 uppercase tracking-tighter">Oylandı</span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 mt-1">
                                    <span className="text-[10px] font-black bg-white px-2 py-0.5 rounded-md border border-black/5 text-gray-500 shadow-sm uppercase">
                                      {trip.plate}
                                    </span>
                                    <div className="flex items-center gap-1">
                                      <Star className={`w-3 h-3 ${stats.count > 0 ? 'fill-amber-500 text-amber-500' : 'text-gray-300'}`} />
                                      <span className="text-[10px] font-bold text-gray-600">
                                        {stats.count > 0 ? `${stats.average.toFixed(1)} (${stats.count} oylama)` : 'Yeni'}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              {!isDisabled && (
                                <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-amber-500 group-hover:translate-x-1 transition-all" />
                              )}
                              {isDisabled && trip.alreadyRatedToday && (
                                <Check className="w-5 h-5 text-emerald-500" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div className="flex items-center gap-4 p-4 bg-amber-50 rounded-2xl border border-amber-100">
                          <button 
                            onClick={() => {
                              setSelectedDriverId(null);
                              setRating(0);
                              setComment('');
                            }}
                            className="p-2 hover:bg-white rounded-full transition-colors"
                          >
                            <ChevronRight className="w-5 h-5 rotate-180 text-amber-600" />
                          </button>
                          <div>
                            <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest leading-none mb-1">Şu An Puanlanan</p>
                            <p className="font-black text-gray-900 leading-none">
                              {activeTrips.find(t => t.claim.driverId === selectedDriverId)?.claim.driverName}
                            </p>
                          </div>
                        </div>

                        <div className="text-center py-6">
                          <p className="text-xs font-black text-gray-400 mb-6 uppercase tracking-widest">Yolculuk Deneyimini Puanlayın</p>
                          <div className="flex justify-center gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                onClick={() => setRating(star)}
                                className="transform transition-all active:scale-90"
                              >
                                <Star 
                                  className={`w-12 h-12 ${
                                    star <= rating 
                                      ? 'fill-amber-500 text-amber-500 scale-110' 
                                      : 'text-gray-200'
                                  } transition-transform duration-200`}
                                />
                              </button>
                            ))}
                          </div>
                          <p className="mt-6 text-[10px] font-black px-4 py-1.5 bg-gray-50 rounded-full inline-block border border-black/5 text-gray-500">
                            {rating === 1 ? 'ÇOK KÖTÜ' : rating === 2 ? 'KÖTÜ' : rating === 3 ? 'ORTA' : rating === 4 ? 'İYİ' : rating === 5 ? 'MÜKEMMEL' : 'PUAN SEÇİN'}
                          </p>
                        </div>

                        <div className="space-y-4">
                          <textarea
                            placeholder="Şoför hakkında düşüncelerinizi buraya yazabilirsiniz..."
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            className="w-full p-5 bg-gray-50 border border-black/5 rounded-3xl text-sm font-medium focus:ring-4 focus:ring-amber-500/10 focus:border-amber-500 outline-none h-32 resize-none transition-all placeholder:text-gray-300"
                          />
                          <button
                            onClick={handleSubmitRating}
                            disabled={isSubmitting || rating === 0}
                            className="w-full py-5 bg-amber-500 hover:bg-amber-600 disabled:bg-gray-100 disabled:text-gray-300 text-white rounded-3xl font-black text-sm uppercase tracking-widest transition-all shadow-xl shadow-amber-500/20 flex items-center justify-center gap-3 active:scale-[0.98]"
                          >
                            {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                            PUANI GÖNDER
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
});
