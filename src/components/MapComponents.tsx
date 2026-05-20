import * as React from 'react';
import { useEffect, useMemo } from 'react';
import { Marker, Popup, useMap, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet-polylinedecorator';
import { Route, SimulatedVehicle, BUS_STOPS } from '../shared/simulationData';
import { Star, MessageSquare, Navigation } from 'lucide-react';
import { motion } from 'motion/react';

// Fix for Leaflet default marker icons
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

// Custom icons
export const busIcon = L.divIcon({
  className: 'custom-bus-icon',
  html: `<div class="bg-emerald-500 w-8 h-8 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-1.1 0-2 .9-2 2v7h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>
         </div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16]
});

export const driverIcon = L.divIcon({
  className: 'custom-driver-icon',
  html: `<div class="bg-blue-500 w-8 h-8 rounded-full border-2 border-white flex items-center justify-center shadow-lg animate-pulse">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4.5 20.29L5.21 21L12 18L18.79 21L19.5 20.29L12 2Z"/></svg>
         </div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16]
});

export const stopIcon = L.divIcon({
  className: 'custom-stop-icon',
  html: `<div class="bg-amber-500 w-6 h-6 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
         </div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

export const startStopIcon = L.divIcon({
  className: 'custom-start-stop-icon',
  html: `<div class="bg-emerald-600 w-7 h-7 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
         </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

export const endStopIcon = L.divIcon({
  className: 'custom-end-stop-icon',
  html: `<div class="bg-rose-600 w-7 h-7 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
         </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

export const simulatedBusIcon = L.divIcon({
  className: 'simulated-bus-icon',
  html: `<div class="bg-blue-500 w-7 h-7 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-1.1 0-2 .9-2 2v7h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>
         </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

export function MapResizer() {
  const map = useMap();
  useEffect(() => {
    setTimeout(() => {
      map.invalidateSize();
    }, 100);
  }, [map]);
  return null;
}

export function MapController({ 
  selectedRouteId, 
  direction, 
  selectedSimVehicleId,
  simulatedVehicles,
  isFollowing,
  setIsFollowing,
  setSelectedSimVehicleId,
  gidisGeometry,
  donusGeometry,
  gidisLegs,
  donusLegs,
  gidisStops,
  donusStops
}: { 
  selectedRouteId: string | null, 
  direction: 'gidis' | 'donus',
  selectedSimVehicleId: string | null,
  simulatedVehicles: SimulatedVehicle[],
  isFollowing: boolean,
  setIsFollowing: (v: boolean) => void,
  setSelectedSimVehicleId: (v: string | null) => void,
  gidisGeometry: [number, number][],
  donusGeometry: [number, number][],
  gidisLegs: any[],
  donusLegs: any[],
  gidisStops: [number, number][],
  donusStops: [number, number][]
}) {
  const map = useMap();

  useEffect(() => {
    if (isFollowing && selectedSimVehicleId) {
      const v = simulatedVehicles.find(veh => veh.id === selectedSimVehicleId);
      if (v) {
        const geometry = v.direction === 'gidis' ? gidisGeometry : donusGeometry;
        const legs = v.direction === 'gidis' ? gidisLegs : donusLegs;
        
        if (geometry.length > 0 && legs.length > 0) {
          const leg = legs[v.index];
          if (leg) {
            const start = geometry[leg.start];
            const end = geometry[leg.end];
            if (start && end) {
              const lat = start[0] + (end[0] - start[0]) * v.progress;
              const lng = start[1] + (end[1] - start[1]) * v.progress;
              map.setView([lat, lng], map.getZoom(), { animate: true });
            }
          }
        }
      }
    } else if (selectedRouteId) {
      const geometry = direction === 'gidis' ? gidisGeometry : donusGeometry;
      if (geometry.length > 0) {
        const bounds = L.latLngBounds(geometry);
        map.fitBounds(bounds, { padding: [50, 50] });
      }
    } else {
      map.setView([41.2061, 32.6204], 14);
    }
  }, [selectedRouteId, direction, selectedSimVehicleId, isFollowing, simulatedVehicles, gidisGeometry, donusGeometry, gidisLegs, donusLegs, map]);

  return null;
}

export function RouteDecorator({ polyline, color }: { polyline: [number, number][], color: string }) {
  const map = useMap();
  
  useEffect(() => {
    if (polyline.length < 2) return;
    
    const decorator = L.polylineDecorator(L.polyline(polyline), {
      patterns: [
        {
          offset: '5%',
          repeat: '15%',
          symbol: L.Symbol.arrowHead({
            pixelSize: 10,
            polygon: false,
            pathOptions: { stroke: true, color: color, weight: 2, opacity: 0.6 }
          })
        }
      ]
    }).addTo(map);

    return () => {
      map.removeLayer(decorator);
    };
  }, [map, polyline, color]);

  return null;
}

export function OffScreenIndicator({ 
  selectedSimVehicleId, 
  simulatedVehicles,
  selectedRouteId,
  gidisStops,
  donusStops,
  gidisGeometry,
  donusGeometry,
  gidisLegs,
  donusLegs
}: { 
  selectedSimVehicleId: string | null, 
  simulatedVehicles: SimulatedVehicle[],
  selectedRouteId: string | null,
  gidisStops: [number, number][],
  donusStops: [number, number][],
  gidisGeometry: [number, number][],
  donusGeometry: [number, number][],
  gidisLegs: any[],
  donusLegs: any[]
}) {
  const map = useMap();
  const [offScreen, setOffScreen] = React.useState<boolean>(false);
  const [angle, setAngle] = React.useState<number>(0);

  useEffect(() => {
    const checkOffScreen = () => {
      if (!selectedSimVehicleId) {
        setOffScreen(false);
        return;
      }

      const v = simulatedVehicles.find(veh => veh.id === selectedSimVehicleId);
      if (!v) {
        setOffScreen(false);
        return;
      }

      const geometry = v.direction === 'gidis' ? gidisGeometry : donusGeometry;
      const legs = v.direction === 'gidis' ? gidisLegs : donusLegs;
      
      if (geometry.length === 0 || legs.length === 0) {
        setOffScreen(false);
        return;
      }

      const leg = legs[v.index];
      if (!leg) {
        setOffScreen(false);
        return;
      }

      const start = geometry[leg.start];
      const end = geometry[leg.end];
      if (!start || !end) {
        setOffScreen(false);
        return;
      }

      const lat = start[0] + (end[0] - start[0]) * v.progress;
      const lng = start[1] + (end[1] - start[1]) * v.progress;
      
      const point = map.latLngToContainerPoint([lat, lng]);
      const size = map.getSize();
      
      const isOff = point.x < 0 || point.x > size.x || point.y < 0 || point.y > size.y;
      setOffScreen(isOff);

      if (isOff) {
        const center = map.latLngToContainerPoint(map.getCenter());
        const dx = point.x - center.x;
        const dy = point.y - center.y;
        setAngle(Math.atan2(dy, dx) * 180 / Math.PI);
      }
    };

    const interval = setInterval(checkOffScreen, 100);
    return () => clearInterval(interval);
  }, [selectedSimVehicleId, simulatedVehicles, gidisGeometry, donusGeometry, gidisLegs, donusLegs, map]);

  if (!offScreen) return null;

  return (
    <div 
      className="absolute inset-0 pointer-events-none z-[1000]"
      style={{
        background: 'radial-gradient(circle, transparent 70%, rgba(16, 185, 129, 0.05) 100%)'
      }}
    >
      <div 
        className="absolute left-1/2 top-1/2 w-8 h-8 -ml-4 -mt-4 transition-transform duration-100"
        style={{ transform: `rotate(${angle}deg) translate(120px) rotate(-${angle}deg)` }}
      >
        <div className="bg-emerald-500 text-white p-2 rounded-full shadow-lg animate-bounce">
          <Navigation className="w-4 h-4" style={{ transform: `rotate(${angle + 90}deg)` }} />
        </div>
      </div>
    </div>
  );
}

export const SimulatedVehicles = React.memo(({ 
  selectedRouteId, 
  gidisGeometry, 
  donusGeometry, 
  gidisStops,
  donusStops,
  gidisLegs,
  donusLegs,
  isAdmin,
  simulatedVehicles,
  allRouteStops,
  direction,
  onVehicleClick,
  selectedSimVehicleId
}: { 
  selectedRouteId: string | null, 
  gidisGeometry: [number, number][], 
  donusGeometry: [number, number][], 
  gidisStops: [number, number][],
  donusStops: [number, number][],
  gidisLegs: any[],
  donusLegs: any[],
  isAdmin: boolean,
  simulatedVehicles: SimulatedVehicle[],
  allRouteStops: any,
  direction: 'gidis' | 'donus',
  onVehicleClick: (id: string | null) => void,
  selectedSimVehicleId: string | null
}) => {
  return (
    <>
      {simulatedVehicles.map(v => {
        if (selectedRouteId && v.routeId !== selectedRouteId) return null;
        if (v.status === 'idle') return null;

        const geometry = v.direction === 'gidis' ? gidisGeometry : donusGeometry;
        const legs = v.direction === 'gidis' ? gidisLegs : donusLegs;
        
        if (geometry.length === 0 || legs.length === 0) return null;
        
        const leg = legs[v.index];
        if (!leg) return null;

        const start = geometry[leg.start];
        const end = geometry[leg.end];
        if (!start || !end) return null;

        const lat = start[0] + (end[0] - start[0]) * v.progress;
        const lng = start[1] + (end[1] - start[1]) * v.progress;

        const isSelected = v.id === selectedSimVehicleId;

        return (
          <Marker 
            key={v.id} 
            position={[lat, lng]} 
            icon={L.divIcon({
              className: 'simulated-bus-icon',
              html: `<div class="relative">
                      <div class="${isSelected ? 'bg-indigo-600 scale-125' : 'bg-blue-500'} w-8 h-8 rounded-full border-2 border-white flex items-center justify-center shadow-xl transition-all duration-300">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-1.1 0-2 .9-2 2v7h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>
                      </div>
                      ${isSelected ? '<div class="absolute -inset-2 bg-indigo-500/20 rounded-full animate-ping"></div>' : ''}
                      <div class="absolute -top-8 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-sm px-2 py-0.5 rounded-md shadow-lg border border-black/5 whitespace-nowrap">
                        <p class="text-[9px] font-black text-gray-900">${v.routeId}</p>
                      </div>
                    </div>`,
              iconSize: [32, 32],
              iconAnchor: [16, 16]
            })}
            eventHandlers={{
              click: (e) => {
                L.DomEvent.stopPropagation(e);
                onVehicleClick(v.id);
              }
            }}
          />
        );
      })}
    </>
  );
});
SimulatedVehicles.displayName = 'SimulatedVehicles';
