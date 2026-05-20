/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useSimulationHistory } from './hooks/useSimulationHistory';
import * as React from 'react';
import { useState, useEffect, useRef, useMemo, useCallback, Component, ReactNode } from 'react';
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { 
  Bus, 
  Map as MapIcon, 
  Clock, 
  CreditCard, 
  User, 
  Settings, 
  LogOut, 
  ChevronRight, 
  ChevronLeft,
  RefreshCw,
  Plus, 
  Minus, 
  Navigation,
  BarChart3,
  Star,
  QrCode,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  UserCog,
  Trash2,
  ArrowRightLeft,
  ArrowUp,
  Search,
  Camera,
  Megaphone,
  Send,
  MessageSquare,
  Users,
  X,
  Edit2,
  Check,
  Minimize2,
  Maximize2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { getDeterministicSimulation, getDeterministicHistory } from './lib/simulationEngine';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet-polylinedecorator';
import { useGeolocation } from './hooks/useGeolocation';
import { UserRole, VehicleLocation, UserProfile, StopFeedback, Announcement, VehicleClaim, VehicleOverride, DriverRating } from './types';
import { 
  auth, 
  db, 
  signInWithGoogle, 
  logout, 
  registerUser, 
  checkUsernameAvailable,
  getAllUsers,
  updateUserRole,
  deleteUserAccount,
  deletePreAuthRole,
  addPreAuthorizedRole,
  getAllPreAuthorizedRoles,
  ensureUserProfile,
  cleanupDuplicateAdmins,
  updateVehicleLocation,
  getVehicles,
  addLog,
  updateUserProfile,
  clearRouteData,
  toggleFavoriteStop,
  addStopFeedback,
  getStopFeedback,
  addDriverRating
} from './firebase';
import { ProfileModal } from './components/ProfileModal';
import { ImageCropper } from './components/ImageCropper';
import { StatsModal } from './components/StatsModal';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { getGoogleRedirectResult } from './firebase';
import { doc, getDoc, onSnapshot, deleteDoc, getFirestore, setDoc, collection, query, orderBy, addDoc, updateDoc, writeBatch, getDocs, where } from 'firebase/firestore';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error Detail: ', JSON.stringify(errInfo, null, 2));
  // CRITICAL: Re-throw to ensure caller catch blocks are triggered
  throw error;
}

// Helper to sanitize IDs for Firestore (replaces / with _)
const sanitizeId = (id: string) => id.replace(/\//g, '_');

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: any }> {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let errorMessage = "Bir şeyler ters gitti.";
      try {
        const parsedError = JSON.parse(this.state.error.message);
        if (parsedError.error.includes("Missing or insufficient permissions")) {
          errorMessage = "Yetki hatası: Bu işlemi yapmak için gerekli izinlere sahip değilsiniz.";
        }
      } catch (e) {
        errorMessage = (this.state.error as any)?.message || errorMessage;
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
            <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Uygulama Hatası</h1>
            <p className="text-gray-600 mb-6">{errorMessage}</p>
            <button 
              onClick={() => window.location.reload()}
              className="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
            >
              Sayfayı Yenile
            </button>
          </div>
        </div>
      );
    }

    return (this as any).props.children;
  }
}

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

// Custom icon for dolmuş
const busIcon = L.divIcon({
  className: 'custom-bus-icon',
  html: `<div class="bg-emerald-500 w-8 h-8 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-1.1 0-2 .9-2 2v7h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>
         </div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16]
});

// Custom icon for driver
const driverIcon = L.divIcon({
  className: 'custom-driver-icon',
  html: `<div class="bg-blue-500 w-8 h-8 rounded-full border-2 border-white flex items-center justify-center shadow-lg animate-pulse">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4.5 20.29L5.21 21L12 18L18.79 21L19.5 20.29L12 2Z"/></svg>
         </div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16]
});

// Custom icon for bus stops
const stopIcon = L.divIcon({
  className: 'custom-stop-icon',
  html: `<div class="bg-amber-500 w-6 h-6 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
         </div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

// Custom icon for start stop
const startStopIcon = L.divIcon({
  className: 'custom-start-stop-icon',
  html: `<div class="bg-emerald-600 w-7 h-7 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
         </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

// Custom icon for end stop
const endStopIcon = L.divIcon({
  className: 'custom-end-stop-icon',
  html: `<div class="bg-rose-600 w-7 h-7 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
         </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

// Custom icon for simulated bus
const simulatedBusIcon = L.divIcon({
  className: 'simulated-bus-icon',
  html: `<div class="bg-blue-500 w-7 h-7 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-1.1 0-2 .9-2 2v7h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>
         </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

import { Route, SimulatedVehicle, ROUTES_DATA, BUS_STOPS, ALL_ROUTE_STOPS } from './shared/simulationData';

import { MapTab, AdminTab, DriverTab, PassengerActionsTab } from './components/Tabs';

function MapResizer({ activeTab }: { activeTab: string }) {
  const map = useMap();
  useEffect(() => {
    if (activeTab === 'map') {
      setTimeout(() => {
        map.invalidateSize();
      }, 100);
    }
  }, [map, activeTab]);
  return null;
}

function OffScreenIndicator({ 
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
  gidisLegs: [number, number][][],
  donusLegs: [number, number][][]
}) {
  const map = useMap();
  const [indicator, setIndicator] = useState<{ x: number, y: number, angle: number } | null>(null);

  useEffect(() => {
    const updateIndicator = () => {
      if (!selectedSimVehicleId) {
        setIndicator(null);
        return;
      }

      const vehicle = simulatedVehicles.find(v => v.id === selectedSimVehicleId);
      if (!vehicle || vehicle.status === 'idle') {
        setIndicator(null);
        return;
      }

      // Calculate current position
      const osrmPath = (vehicle.direction === 'gidis' ? gidisGeometry : donusGeometry);
      const legs = (vehicle.direction === 'gidis' ? gidisLegs : donusLegs);
      const useOsrm = vehicle.routeId === selectedRouteId && osrmPath.length > 20 && legs.length > 0;

      let pos: [number, number];
      if (useOsrm) {
        const leg = legs[vehicle.index];
        if (!leg) {
          pos = osrmPath[0] || [41.2061, 32.6204];
        } else {
          const legIndex = vehicle.progress * (leg.length - 1);
          const i = Math.floor(legIndex);
          const f = legIndex - i;
          
          if (i >= leg.length - 1) {
            pos = leg[leg.length - 1];
          } else {
            const p1 = leg[i];
            const p2 = leg[i+1];
            pos = [
              p1[0] + (p2[0] - p1[0]) * f,
              p1[1] + (p2[1] - p1[1]) * f
            ];
          }
        }
      } else {
        const stops = vehicle.routeId === selectedRouteId 
          ? (vehicle.direction === 'gidis' ? gidisStops : donusStops)
          : (ALL_ROUTE_STOPS[vehicle.routeId]?.[vehicle.direction] || []);
        
        if (stops.length < 2) {
          setIndicator(null);
          return;
        }

        if (vehicle.status === 'waiting') {
          pos = stops[vehicle.index];
        } else {
          const p1 = stops[vehicle.index];
          const p2 = stops[vehicle.index + 1] || p1;
          pos = [
            p1[0] + (p2[0] - p1[0]) * vehicle.progress,
            p1[1] + (p2[1] - p1[1]) * vehicle.progress
          ];
        }
      }

      const center = map.getCenter();
      if (!pos || typeof pos[0] !== 'number' || typeof pos[1] !== 'number') {
        setIndicator(null);
        return;
      }
      const latLng = L.latLng(pos[0], pos[1]);
      
      const bounds = map.getBounds();
      if (bounds.contains(latLng)) {
        setIndicator(null);
        return;
      }

      const centerPoint = map.latLngToContainerPoint(center);
      const vehiclePoint = map.latLngToContainerPoint(latLng);

      const dx = vehiclePoint.x - centerPoint.x;
      const dy = vehiclePoint.y - centerPoint.y;
      
      const angle = Math.atan2(dy, dx);
      const angleDeg = angle * (180 / Math.PI);
      
      const size = map.getSize();
      const margin = 40;
      
      const halfWidth = size.x / 2 - margin;
      const halfHeight = size.y / 2 - margin;
      
      // Calculate intersection with screen edges
      let x, y;
      const absCos = Math.abs(Math.cos(angle));
      const absSin = Math.abs(Math.sin(angle));
      
      if (halfWidth * absSin <= halfHeight * absCos) {
        // Intersects left or right
        x = dx > 0 ? halfWidth : -halfWidth;
        y = halfWidth * (absSin / absCos) * (dy > 0 ? 1 : -1);
      } else {
        // Intersects top or bottom
        y = dy > 0 ? halfHeight : -halfHeight;
        x = halfHeight * (absCos / absSin) * (dx > 0 ? 1 : -1);
      }

      setIndicator({ 
        x: centerPoint.x + x, 
        y: centerPoint.y + y, 
        angle: angleDeg 
      });
    };

    const interval = setInterval(updateIndicator, 50);
    updateIndicator();

    return () => clearInterval(interval);
  }, [selectedSimVehicleId, simulatedVehicles, map, gidisGeometry, donusGeometry, gidisLegs, donusLegs, selectedRouteId, gidisStops, donusStops]);

  if (!indicator) return null;

  return (
    <div 
      className="pointer-events-none absolute z-[1000]"
      style={{ 
        left: indicator.x, 
        top: indicator.y, 
        transform: `translate(-50%, -50%) rotate(${indicator.angle + 90}deg)`
      }}
    >
      <div className="bg-white/90 backdrop-blur-sm w-10 h-10 rounded-full flex items-center justify-center shadow-lg border-2 border-indigo-500 transition-transform duration-300">
        <ArrowUp className="w-6 h-6 text-indigo-600" />
      </div>
    </div>
  );
}

function MapController({ 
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
  setIsFollowing: (val: boolean) => void,
  setSelectedSimVehicleId: (id: string | null) => void,
  gidisGeometry: [number, number][],
  donusGeometry: [number, number][],
  gidisLegs: [number, number][][],
  donusLegs: [number, number][][],
  gidisStops: [number, number][],
  donusStops: [number, number][]
}) {
  const map = useMap();
  const lastRouteId = useRef<string | null>(null);

  // Map events for interaction and deselection
  useMapEvents({
    click: () => {
      // Any click that reaches the map (not stopped by a vehicle marker) should deselect
      setSelectedSimVehicleId(null);
      setIsFollowing(false);
    },
    dragstart: () => {
      setIsFollowing(false);
    },
    zoomstart: () => {
      // Don't stop following on zoom
    }
  });
  
  // Close popups when a vehicle is selected
  useEffect(() => {
    if (selectedSimVehicleId) {
      map.closePopup();
    }
  }, [selectedSimVehicleId, map]);

  // Follow selected vehicle
  useEffect(() => {
    if (isFollowing && selectedSimVehicleId && selectedSimVehicleId !== '') {
      const vehicle = simulatedVehicles.find(v => v.id === selectedSimVehicleId);
      if (vehicle && vehicle.status !== 'idle') {
        const routeStops = vehicle.direction === 'gidis' ? gidisStops : donusStops;
        const stops = (vehicle.routeId === selectedRouteId && routeStops.length > 0) 
          ? routeStops 
          : (ALL_ROUTE_STOPS[vehicle.routeId]?.[vehicle.direction] || []);
        
        const osrmPath = (vehicle.direction === 'gidis' ? gidisGeometry : donusGeometry);
        const legs = (vehicle.direction === 'gidis' ? gidisLegs : donusLegs);
        const useOsrm = vehicle.routeId === selectedRouteId && osrmPath.length > 20 && legs.length > 0;

        if (stops.length >= 2) {
          let pos: [number, number] | null = null;

          if (useOsrm && legs[vehicle.index]) {
            const leg = legs[vehicle.index];
            const legIndex = (vehicle.progress || 0) * (leg.length - 1);
            const i = Math.floor(legIndex);
            const f = legIndex - i;
            
            if (i >= leg.length - 1) {
              pos = leg[leg.length - 1];
            } else {
              const p1 = leg[i];
              const p2 = leg[i+1];
              if (p1 && p2) {
                pos = [
                  p1[0] + (p2[0] - p1[0]) * f,
                  p1[1] + (p2[1] - p1[1]) * f
                ];
              } else {
                pos = p1 || leg[0] || stops[0];
              }
            }
          } else if (vehicle.index < stops.length) {
            const p1 = stops[vehicle.index];
            const p2 = stops[vehicle.index + 1] || p1;
            if (p1 && p2) {
              pos = [
                p1[0] + (p2[0] - p1[0]) * (vehicle.progress || 0),
                p1[1] + (p2[1] - p1[1]) * (vehicle.progress || 0)
              ];
            } else {
              pos = p1 || stops[0];
            }
          }

          if (pos && !isNaN(pos[0]) && !isNaN(pos[1])) {
            // Karabük bounds check (roughly)
            if (pos[0] < 40 || pos[0] > 42 || pos[1] < 31 || pos[1] > 34) {
              return;
            }

            const latLngPos = L.latLng(pos[0], pos[1]);
            const bounds = map.getBounds();
            const paddedBounds = bounds.pad(-0.1); // 10% padding from edges

            if (!paddedBounds.contains(latLngPos)) {
              const currentCenter = map.getCenter();
              const dist = Math.sqrt(Math.pow(currentCenter.lat - pos[0], 2) + Math.pow(currentCenter.lng - pos[1], 2));
              
              if (dist > 0.05) {
                // If it's very far away, just jump to it
                map.setView(pos, map.getZoom(), { animate: false });
              } else {
                // Otherwise, pan just enough to keep it in view
                map.panInsideBounds(L.latLngBounds(latLngPos, latLngPos), { 
                  animate: false
                });
              }
            }
          }
        }
      }
    }
  }, [selectedSimVehicleId, simulatedVehicles, map, isFollowing, gidisGeometry, donusGeometry, selectedRouteId, gidisLegs, donusLegs, direction]);

  // Center on route change
  useEffect(() => {
    if (selectedRouteId && selectedRouteId !== lastRouteId.current && !selectedSimVehicleId) {
      lastRouteId.current = selectedRouteId;
      const route = ROUTES_DATA.find(r => r.id === selectedRouteId);
      if (route) {
        const stopsToUse = route.stops;
        if (stopsToUse.length > 0) {
          const firstStop = BUS_STOPS.find(s => s.id.toLowerCase() === stopsToUse[0].toLowerCase());
          if (firstStop && firstStop.lat > 40 && firstStop.lat < 42 && firstStop.lng > 31 && firstStop.lng < 34) {
            map.setView([firstStop.lat, firstStop.lng], 14);
          }
        }
      }
    } else if (!selectedRouteId) {
      lastRouteId.current = null;
    }
  }, [selectedRouteId, map, selectedSimVehicleId]);

  return null;
}

function RouteDecorator({ polyline, color }: { polyline: [number, number][], color: string }) {
  const map = useMap();

  useEffect(() => {
    if (!polyline || polyline.length < 2) return;

    const decorator = (L as any).polylineDecorator(polyline, {
      patterns: [
        {
          offset: '10%',
          repeat: '100px',
          symbol: (L as any).Symbol.arrowHead({
            pixelSize: 12,
            polygon: true,
            pathOptions: {
              stroke: true,
              color: color,
              fillOpacity: 1,
              weight: 2,
              fillColor: color
            }
          })
        }
      ]
    });

    decorator.addTo(map);

    return () => {
      map.removeLayer(decorator);
    };
  }, [map, polyline, color]);

  return null;
}

const ScheduleTab = React.memo(function ScheduleTab({ 
  routes, 
  stops, 
  selectedRouteId, 
  setSelectedRouteId,
  currentUserRole
}: { 
  routes: Route[], 
  stops: any[], 
  selectedRouteId: string | null, 
  setSelectedRouteId: (id: string | null) => void,
  currentUserRole: string
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddingTime, setIsAddingTime] = useState<{ origin: string, type: 'times' | 'returnTimes' } | null>(null);
  const [newTime, setNewTime] = useState('12:00');

  const filteredRoutes = routes.filter(r => 
    r.id.toLowerCase().includes(searchQuery.toLowerCase()) || 
    r.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedRoute = routes.find(r => r.id === selectedRouteId);

  const handleRemoveTime = async (routeId: string, type: 'times' | 'returnTimes', timeToRemove: string) => {
    if (currentUserRole !== 'super_admin' && currentUserRole !== 'admin') return;
    
    const route = routes.find(r => r.id === routeId);
    if (!route) return;

    const updatedTimes = (route[type] || []).filter(t => t !== timeToRemove);
    
    try {
      await setDoc(doc(db, 'routes', sanitizeId(routeId)), {
        ...route,
        [type]: updatedTimes
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `routes/${sanitizeId(routeId)}`);
      console.error("Error removing time:", error);
    }
  };

  const handleAddTime = async (routeId: string, type: 'times' | 'returnTimes') => {
    if (currentUserRole !== 'super_admin' && currentUserRole !== 'admin') return;
    
    const route = routes.find(r => r.id === routeId);
    if (!route) return;

    const currentTimes = route[type] || [];
    if (currentTimes.includes(newTime)) {
      setIsAddingTime(null);
      return;
    }

    const updatedTimes = [...currentTimes, newTime].sort();
    
    try {
      await setDoc(doc(db, 'routes', sanitizeId(routeId)), {
        ...route,
        [type]: updatedTimes
      }, { merge: true });
      setIsAddingTime(null);
      setNewTime('12:00');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `routes/${sanitizeId(routeId)}`);
      console.error("Error adding time:", error);
    }
  };

  // Schedule generator using route data
  const getSchedule = (route: Route) => {
    return [
      { origin: "Merkez", times: route.times || [], type: 'times' as const },
      { origin: "Varış Noktası", times: route.returnTimes || [], type: 'returnTimes' as const }
    ];
  };

  return (
    <div className="p-4 space-y-6 pb-24">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Hareket Saatleri</h2>
        <p className="text-sm text-gray-500">Hat bazlı sefer saatlerini buradan inceleyebilirsiniz.</p>
      </div>

      <div className="space-y-4">
        {/* Search and Select */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input 
              type="text" 
              placeholder="Hat ara (örn: 10, Üniversite...)" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-4 bg-white border border-black/5 rounded-2xl shadow-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm font-medium"
            />
          </div>

          <div className="relative">
            <select 
              value={selectedRouteId || ''} 
              onChange={(e) => setSelectedRouteId(e.target.value || null)}
              className="w-full bg-white border border-black/5 rounded-2xl px-4 py-4 text-sm font-bold shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 appearance-none cursor-pointer"
            >
              <option value="">Hat Seçiniz...</option>
              {filteredRoutes.map(route => (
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

        <AnimatePresence mode="wait">
          {selectedRoute ? (
            <motion.div 
              key={selectedRoute.id}
              className="space-y-6"
            >
              <div className="bg-emerald-500 text-white p-6 rounded-[2rem] shadow-lg shadow-emerald-500/20">
                <div className="flex items-center gap-3 mb-2">
                  <div className="bg-white/20 p-2 rounded-xl">
                    <Bus className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">{selectedRoute.id} Nolu Hat</h3>
                    <p className="text-emerald-50 text-sm font-medium">{selectedRoute.name}</p>
                  </div>
                </div>
              </div>

              {getSchedule(selectedRoute).map((group, idx) => (
                <div key={idx} className="space-y-3">
                  <div className="flex items-center justify-between px-2">
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                      <Navigation className="w-3 h-3 text-emerald-500" />
                      {group.origin} Kalkış
                    </h4>
                    {(currentUserRole === 'super_admin' || currentUserRole === 'admin') && (
                      <button 
                        onClick={() => setIsAddingTime({ origin: group.origin, type: group.type })}
                        className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {isAddingTime?.type === group.type && (
                    <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-100 flex items-center gap-2">
                      <input 
                        type="time" 
                        value={newTime}
                        onChange={(e) => setNewTime(e.target.value)}
                        className="flex-1 bg-white border border-emerald-200 rounded-lg px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <button 
                        onClick={() => handleAddTime(selectedRoute.id, group.type)}
                        className="bg-emerald-500 text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-emerald-600 transition-colors"
                      >
                        Ekle
                      </button>
                      <button 
                        onClick={() => setIsAddingTime(null)}
                        className="bg-white text-gray-500 px-4 py-2 rounded-lg text-xs font-bold border border-gray-200 hover:bg-gray-50 transition-colors"
                      >
                        İptal
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-4 gap-2">
                    {group.times.map(time => (
                      <div 
                        key={time} 
                        className="relative group bg-white border border-black/5 py-3 rounded-xl text-center text-sm font-bold text-gray-700 shadow-sm hover:border-emerald-200 transition-all"
                      >
                        {time}
                        {(currentUserRole === 'super_admin' || currentUserRole === 'admin') && (
                          <button 
                            onClick={() => handleRemoveTime(selectedRoute.id, group.type, time)}
                            className="absolute -top-1.5 -right-1.5 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </motion.div>
          ) : (
            <motion.div 
              className="py-20 text-center space-y-4"
            >
              <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto">
                <Clock className="w-10 h-10 text-gray-300" />
              </div>
              <div className="space-y-1">
                <p className="text-gray-900 font-bold">Hat Seçilmedi</p>
                <p className="text-sm text-gray-400">Lütfen saatlerini görmek istediğiniz hattı seçin.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
});

const PricingTab = React.memo(function PricingTab({ routes, currentUserRole }: { routes: Route[], currentUserRole: string }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingPrice, setEditingPrice] = useState<{ routeId: string, type: string } | null>(null);
  const [newPrice, setNewPrice] = useState('');

  const filteredRoutes = routes.filter(r => 
    r.id.toLowerCase().includes(searchQuery.toLowerCase()) || 
    r.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleUpdatePrice = async (routeId: string, type: string) => {
    if (currentUserRole !== 'super_admin' && currentUserRole !== 'admin') return;
    
    const route = routes.find(r => r.id === routeId);
    if (!route) return;

    const updatedPrices = { ...route.prices, [type]: parseFloat(newPrice) };
    
    try {
      await setDoc(doc(db, 'routes', sanitizeId(routeId)), {
        ...route,
        prices: updatedPrices
      }, { merge: true });
      setEditingPrice(null);
      setNewPrice('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `routes/${sanitizeId(routeId)}`);
      console.error("Error updating price:", error);
    }
  };

  return (
    <div className="p-4 space-y-6 pb-24">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Ücret Tarifesi</h2>
        <p className="text-sm text-gray-500">Güncel bilet ve abonman ücretleri.</p>
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
        <input 
          type="text" 
          placeholder="Hat veya güzergah ara..." 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-12 pr-4 py-4 bg-white border border-black/5 rounded-2xl shadow-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm font-medium"
        />
      </div>

      <div className="space-y-3">
        {filteredRoutes.map((route) => (
          <motion.div 
            key={route.id} 
            className="bg-white p-5 rounded-2xl shadow-sm border border-black/5 flex items-center justify-between group hover:border-emerald-200 transition-all"
          >
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2">
                <span className="bg-emerald-50 text-emerald-600 text-[10px] font-black px-2 py-0.5 rounded-md border border-emerald-100 uppercase">Hat {route.id}</span>
                <h3 className="font-bold text-gray-900">{route.name}</h3>
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] font-bold text-gray-400">
                {Array.from(new Set(['Tam', 'Öğrenci', ...Object.keys(route.prices || {})])).map((type) => {
                  const price = (route.prices && route.prices[type]) || 0;
                  return (
                    <div key={type} className="flex items-center gap-1">
                      {type === 'Tam' ? <User size={12} /> : type === 'Öğrenci' ? <Users size={12} /> : <Star size={12} />}
                      <span className="capitalize">{type}:</span>
                      {editingPrice?.routeId === route.id && editingPrice?.type === type ? (
                        <div className="flex items-center gap-1">
                          <input 
                            type="number" 
                            value={newPrice}
                            onChange={(e) => setNewPrice(e.target.value)}
                            className="w-16 bg-gray-50 border border-emerald-200 rounded px-1 py-0.5 text-emerald-600 focus:outline-none"
                            autoFocus
                          />
                          <button onClick={() => handleUpdatePrice(route.id, type)} className="text-emerald-600 hover:text-emerald-700">
                            <Check size={12} />
                          </button>
                          <button onClick={() => setEditingPrice(null)} className="text-red-500 hover:text-red-600">
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <span 
                          className={`flex items-center gap-1 ${ (currentUserRole === 'super_admin' || currentUserRole === 'admin') ? 'cursor-pointer hover:text-emerald-600' : ''}`}
                          onClick={() => {
                            if (currentUserRole === 'super_admin' || currentUserRole === 'admin') {
                              setEditingPrice({ routeId: route.id, type });
                              setNewPrice(price.toString());
                            }
                          }}
                        >
                          {price}₺
                          {(currentUserRole === 'super_admin' || currentUserRole === 'admin') && <Edit2 size={10} className="opacity-0 group-hover:opacity-100 transition-opacity" />}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="text-right ml-4">
              <p className="text-lg font-black text-emerald-600">{(route.prices && route.prices.Tam) || 0} ₺</p>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">Nakit / Kart</p>
            </div>
          </motion.div>
        ))}

        {filteredRoutes.length === 0 && (
          <div className="py-20 text-center space-y-4">
            <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto">
              <Search className="w-10 h-10 text-gray-300" />
            </div>
            <p className="text-gray-400 text-sm font-medium">Aramanızla eşleşen hat bulunamadı.</p>
          </div>
        )}
      </div>

      <div className="bg-emerald-50 border border-emerald-100 p-6 rounded-[2rem] space-y-3">
        <div className="flex items-center gap-2 text-emerald-700">
          <AlertCircle className="w-5 h-5" />
          <h4 className="font-bold">Önemli Bilgilendirme</h4>
        </div>
        <p className="text-xs text-emerald-600 leading-relaxed font-medium">
          Ücretler Karabük Belediyesi ve Şoförler Odası tarafından belirlenmektedir. 
          Öğrenci tarifesinden yararlanmak için geçerli öğrenci kimlik kartı ibrazı zorunludur.
          Temassız kredi kartı ve banka kartları tüm araçlarda geçerlidir.
        </p>
      </div>
    </div>
  );
});

interface VehicleMarkerProps {
  v: SimulatedVehicle;
  pos: [number, number];
  isSelected: boolean;
  onVehicleClick: (id: string) => void;
  isWaiting: boolean;
  isClaimed: boolean;
  isMyVehicle: boolean;
}

const VehicleMarker = React.memo(({ 
  v, 
  pos, 
  isSelected, 
  onVehicleClick, 
  isWaiting,
  isClaimed,
  isMyVehicle,
  children
}: React.PropsWithChildren<VehicleMarkerProps>) => {
  const markerRef = useRef<L.Marker>(null);

  const icon = useMemo(() => {
    let colorClass = 'bg-blue-500';
    let ringClass = '';
    
    if (isClaimed) {
      colorClass = 'bg-yellow-400';
      ringClass = isMyVehicle ? 'ring-4 ring-yellow-400/30' : '';
    } else if (isWaiting) {
      colorClass = 'bg-emerald-500';
      ringClass = 'bus-waiting-pulse';
    } else {
      colorClass = 'bg-blue-500';
      ringClass = '';
    }

    return L.divIcon({
      className: 'simulated-bus-icon',
      html: `<div class="w-[44px] h-[44px] flex items-center justify-center">
              <div class="${colorClass} ${ringClass} w-8 h-8 rounded-full border-2 border-white flex items-center justify-center shadow-lg transition-all duration-500">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-1.1 0-2 .9-2 2v7h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>
              </div>
             </div>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22]
    });
  }, [isWaiting, isClaimed, isMyVehicle]);

  return (
    <Marker 
      ref={markerRef}
      position={pos} 
      icon={icon}
      zIndexOffset={isSelected ? 2000 : 1000}
      eventHandlers={{
        click: (e) => {
          if (e.originalEvent) L.DomEvent.stop(e.originalEvent);
          onVehicleClick(v.id);
        },
        mousedown: (e) => {
          if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
        }
      }}
    />
  );
});

const SimulatedVehicles = React.memo(({ 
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
  selectedSimVehicleId,
  vehicleClaims = {},
  vehicleOverrides = {},
  currentUserId
}: { 
  selectedRouteId: string | null, 
  gidisGeometry: [number, number][], 
  donusGeometry: [number, number][], 
  gidisStops: [number, number][],
  donusStops: [number, number][],
  gidisLegs: [number, number][][],
  donusLegs: [number, number][][],
  isAdmin: boolean,
  simulatedVehicles: SimulatedVehicle[],
  allRouteStops: Record<string, { gidis: [number, number][], donus: [number, number][] }>,
  direction: 'gidis' | 'donus',
  onVehicleClick: (id: string | null) => void,
  selectedSimVehicleId: string | null,
  vehicleClaims?: Record<string, VehicleClaim>,
  vehicleOverrides?: Record<string, VehicleOverride>,
  currentUserId?: string
}) => {
  if (!selectedRouteId) return null;

  const activeVehicles = simulatedVehicles.filter(v => 
    v.routeId === selectedRouteId && 
    v.direction === direction && 
    v.status !== 'idle'
  );

  return (
    <>
      {activeVehicles.map(v => {
        const isIdle = v.status === 'idle';
        const routeStops = direction === 'gidis' ? gidisStops : donusStops;
        const stops = routeStops.length > 0 ? routeStops : (allRouteStops[v.routeId]?.[v.direction] || []);
        const legs = direction === 'gidis' ? gidisLegs : donusLegs;
        const osrmPath = (v.direction === 'gidis' ? gidisGeometry : donusGeometry);
        const useOsrm = v.routeId === selectedRouteId && osrmPath.length > 20 && legs.length > 0;

        if (stops.length < 2) return null;

        let pos: [number, number] | null = null;
        
        if (isIdle) {
          pos = stops.length > 0 ? stops[0] : [41.2061, 32.6204];
        } else if (v.status === 'waiting') {
          // Stay exactly at the stop when waiting
          pos = stops[v.index] || stops[0] || [41.2061, 32.6204];
        } else {
          if (useOsrm && legs[v.index]) {
            const leg = legs[v.index];
            const legIndex = (v.progress || 0) * (leg.length - 1);
            const i = Math.floor(legIndex);
            const f = legIndex - i;
            if (i >= leg.length - 1) {
              pos = leg[leg.length - 1];
            } else {
              const p1 = leg[i];
              const p2 = leg[i + 1];
              if (p1 && p2) {
                pos = [
                  p1[0] + (p2[0] - p1[0]) * f,
                  p1[1] + (p2[1] - p1[1]) * f
                ];
              } else {
                pos = p1 || leg[0] || stops[0] || [41.2061, 32.6204];
              }
            }
          } else {
            // Use stops
            const p1 = stops[v.index];
            const p2 = stops[v.index + 1];
            if (p1 && !p2) {
              pos = p1;
            } else if (p1 && p2) {
              pos = [
                p1[0] + (p2[0] - p1[0]) * (v.progress || 0),
                p1[1] + (p2[1] - p1[1]) * (v.progress || 0)
              ];
            } else {
              pos = p1 || stops[0] || [41.2061, 32.6204];
            }
          }
        }

        if (!pos) return null;

        const isWaiting = v.status === 'waiting';
        const isSelected = v.id === selectedSimVehicleId;
        const claim = Object.values(vehicleClaims).find(c => c.vehicleId === v.id);
        const isClaimed = !!claim;
        const isMyVehicle = !!currentUserId && claim?.driverId === currentUserId;

        return (
          <VehicleMarker 
            key={v.id}
            v={v}
            pos={pos}
            isSelected={isSelected}
            onVehicleClick={onVehicleClick}
            isWaiting={isWaiting}
            isClaimed={isClaimed}
            isMyVehicle={isMyVehicle}
          />
        );
      })}
    </>
  );
});

export default function App() {
  const [isMapInteracting, setIsMapInteracting] = useState(false);
  const interactionTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMapInteraction = () => {
    setIsMapInteracting(true);
    if (interactionTimeoutRef.current) {
      clearTimeout(interactionTimeoutRef.current);
    }
    interactionTimeoutRef.current = setTimeout(() => {
      setIsMapInteracting(false);
    }, 200); // Show back after 0.2s of inactivity
  };

  const MapInteractionHandler = () => {
    useMapEvents({
      dragstart: handleMapInteraction,
      drag: handleMapInteraction,
      zoomstart: handleMapInteraction,
      zoom: handleMapInteraction,
      mousedown: handleMapInteraction,
      movestart: handleMapInteraction,
      move: handleMapInteraction,
    });
    return null;
  };

  const [activeTab, setActiveTab] = useState<'map' | 'schedule' | 'pricing' | 'driver' | 'admin' | 'actions'>('map');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [showRegistration, setShowRegistration] = useState(false);
  const registrationInProgress = useRef(false);
  const registrationCompleted = useRef(false);
  const [showAuthChoice, setShowAuthChoice] = useState(false);
  const [preAuthRole, setPreAuthRole] = useState<UserRole | null>(null);
  const [isPreAuthLoading, setIsPreAuthLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [selectedSimVehicleId, setSelectedSimVehicleId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isVehicleCardMinimized, setIsVehicleCardMinimized] = useState(false);
  const [direction, setDirection] = useState<'gidis' | 'donus'>('gidis');
  const [gidisGeometry, setGidisGeometry] = useState<[number, number][]>([]);
  const [donusGeometry, setDonusGeometry] = useState<[number, number][]>([]);
  const [gidisLegs, setGidisLegs] = useState<[number, number][][]>([]);
  const [donusLegs, setDonusLegs] = useState<[number, number][][]>([]);
  const [isRoutingLoading, setIsRoutingLoading] = useState(false);
  const [simState, setSimState] = useState({
    vehicles: [] as SimulatedVehicle[],
    routeStats: {} as Record<string, any>,
    globalStats: { activeVehicles: 0, currentPassengers: 0, totalDaily: 0, totalTrips: 0 }
  });
  const { recordPoint, getHistory } = useSimulationHistory();
  
  const simulatedVehicles = simState.vehicles;
  const globalSimStats = simState.globalStats;
  const simStats = simState.routeStats;
  const [isSimulationActive, setIsSimulationActive] = useState(true);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [selectedStatType, setSelectedStatType] = useState<'activeVehicles' | 'currentPassengers' | 'totalDaily'>('activeVehicles');
  const [historyData, setHistoryData] = useState<any[]>([]);
  const [timeframe, setTimeframe] = useState<'hourly' | 'daily' | 'monthly'>('hourly');
  const [isAdminStatsExpanded, setIsAdminStatsExpanded] = useState(false);
  const [isAdminOccupancyExpanded, setIsAdminOccupancyExpanded] = useState(false);
  const [dynamicRoutes, setDynamicRoutes] = useState<Route[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isAddingAnnouncement, setIsAddingAnnouncement] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '', type: 'info' as const });
  const [vehicleClaims, setVehicleClaims] = useState<Record<string, VehicleClaim>>({});
  const [vehicleOverrides, setVehicleOverrides] = useState<Record<string, VehicleOverride>>({});

  const routes = dynamicRoutes.length > 0 ? dynamicRoutes : ROUTES_DATA;

  // Sync Vehicle Claims - Keyed by driverId to ensure one claim per driver
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'vehicleClaims'), (snap) => {
      const claims: Record<string, VehicleClaim> = {};
      snap.forEach(doc => {
        const data = doc.data() as VehicleClaim;
        // Optimization: In case of orphaned documents (legacy bug), 
        // always prefer the most recent claim for a driver
        if (!claims[data.driverId] || (data.startTime && data.startTime > (claims[data.driverId].startTime || 0))) {
          claims[data.driverId] = data;
        }
      });
      setVehicleClaims(claims);
    });
    return unsub;
  }, []);

  // Sync Vehicle Overrides
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'vehicleOverrides'), (snap) => {
      const overrides: Record<string, VehicleOverride> = {};
      snap.forEach(doc => {
        const data = doc.data() as VehicleOverride;
        overrides[data.vehicleId] = data;
      });
      setVehicleOverrides(overrides);
    });
    return unsub;
  }, []);

  const claimVehicle = async (vehicleId: string, driver: UserProfile, startDailyTotal: number, routeId: string) => {
    try {
      // Robust claim: Using driverId as doc ID guarantees one claim per driver
      // We also query for and cleanup any orphaned claims for this driver 
      // (legacy bug where vehicleId was used as doc ID)
      
      const q = query(collection(db, 'vehicleClaims'), where('driverId', '==', driver.uid));
      const querySnap = await getDocs(q);
      
      const batch = writeBatch(db);
      
      // Delete any existing claims (including orphans)
      querySnap.forEach(snap => {
        batch.delete(snap.ref);
      });

      const claimRef = doc(db, 'vehicleClaims', driver.uid);
      
      const claim: VehicleClaim = {
        vehicleId,
        driverId: driver.uid,
        driverName: driver.displayName || driver.username,
        routeId,
        startTime: Date.now(),
        startDailyTotal,
        active: true
      };
      
      batch.set(claimRef, claim);
      
      // Also clear any previous override for this specific vehicle just in case
      const overrideRef = doc(db, 'vehicleOverrides', sanitizeId(vehicleId));
      batch.delete(overrideRef);
      
      await batch.commit();
      
      setNotification({
        message: "Araç başarıyla devralındı.",
        type: 'success'
      });
    } catch (error) {
      console.error("Error in claimVehicle:", error);
      handleFirestoreError(error, OperationType.WRITE, `vehicleClaims/${driver.uid}`);
      setNotification({
        message: "Araç devralınırken bir hata oluştu.",
        type: 'error'
      });
    }
  };

  const releaseVehicle = async (vehicleId: string, driverId: string) => {
    console.log("Attempting to release vehicle:", vehicleId, "for driver:", driverId);
    try {
      // Find all documents belonging to this driver to ensure cleanup of orphans
      const q = query(collection(db, 'vehicleClaims'), where('driverId', '==', driverId));
      const querySnap = await getDocs(q);
      
      const batch = writeBatch(db);
      
      const sanitizedVId = sanitizeId(vehicleId);
      const overrideRef = doc(db, 'vehicleOverrides', sanitizedVId);
      
      // Delete specifically indexed document
      const primaryClaimRef = doc(db, 'vehicleClaims', driverId);
      batch.delete(primaryClaimRef);

      // Also delete any found via query (orphans)
      querySnap.forEach(snap => {
        if (snap.id !== driverId) {
          console.log("Cleaning up orphaned claim document:", snap.id);
        }
        batch.delete(snap.ref);
      });
      
      batch.delete(overrideRef);
      
      await batch.commit();
      console.log("Successfully released vehicle and cleaned up claims");
      
      // Update local state immediately for snappy UI
      setVehicleClaims(prev => {
        const next = { ...prev };
        delete next[driverId];
        return next;
      });

      setNotification({
        message: "Araç bağlantısı kesildi.",
        type: 'success'
      });
    } catch (error) {
      console.error("Critical error in releaseVehicle:", error);
      setNotification({
        message: "Araç devredilirken bir hata oluştu. Lütfen tekrar deneyin.",
        type: 'error'
      });
      handleFirestoreError(error, OperationType.DELETE, `vehicleClaims/${driverId}`);
    }
  };

  const updatePassengerOverride = async (vehicleId: string, passengers: number) => {
    const override: VehicleOverride = {
      vehicleId,
      passengers,
      lastUpdated: Date.now()
    };
    await setDoc(doc(db, 'vehicleOverrides', sanitizeId(vehicleId)), override);
  };

const refreshHistoryData = useCallback(async () => {
  const data = getHistory(timeframe, null);
  setHistoryData(data);
}, [getHistory, timeframe]);

useEffect(() => {
  if (activeTab === 'admin') refreshHistoryData();
}, [activeTab, timeframe, refreshHistoryData]);

  const openStatsModal = async (type: 'activeVehicles' | 'currentPassengers' | 'totalDaily') => {
    setSelectedStatType(type);
    setShowStatsModal(true);
    
    // Refresh data when opening
    await refreshHistoryData();
  };
  const [isAdminUserMgmtExpanded, setIsAdminUserMgmtExpanded] = useState(false);
  const [isAdminAnnouncementsExpanded, setIsAdminAnnouncementsExpanded] = useState(false);
  const [isAdminMaintenanceExpanded, setIsAdminMaintenanceExpanded] = useState(false);
  const [gidisStops, setGidisStops] = useState<[number, number][]>([]);
  const [donusStops, setDonusStops] = useState<[number, number][]>([]);

  // Routes Listener
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'routes'), (snapshot) => {
      const routesData = snapshot.docs.map(doc => doc.data() as Route);
      setDynamicRoutes(routesData);
    });
    return () => unsubscribe();
  }, []);

  // Announcements Listener
  useEffect(() => {
    const q = query(collection(db, 'announcements'), orderBy('timestamp', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Announcement));
      setAnnouncements(data);
    });
    return () => unsubscribe();
  }, []);

  // Driver Ratings Listener
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'driverRatings'), (snapshot) => {
      const ratings = snapshot.docs.map(doc => doc.data() as DriverRating);
      const stats: Record<string, { sum: number, count: number }> = {};
      const today = new Date().toISOString().split('T')[0];
      const todayUserRatings: string[] = [];
      
      ratings.forEach(r => {
        if (!stats[r.driverId]) {
          stats[r.driverId] = { sum: 0, count: 0 };
        }
        stats[r.driverId].sum += r.rating;
        stats[r.driverId].count += 1;

        if (firebaseUser && r.passengerId === firebaseUser.uid) {
          try {
            const rDate = new Date(r.timestamp).toISOString().split('T')[0];
            if (rDate === today) {
              todayUserRatings.push(r.driverId);
            }
          } catch (e) {
            console.error("Date parsing error for rating:", r);
          }
        }
      });

      const processedStats: Record<string, { average: number, count: number }> = {};
      Object.keys(stats).forEach(driverId => {
        processedStats[driverId] = {
          average: stats[driverId].sum / stats[driverId].count,
          count: stats[driverId].count
        };
      });
      setDriverRatingsStats(processedStats);
      setUserDailyRatings(todayUserRatings);
    });
    return () => unsubscribe();
  }, [firebaseUser]);

  // Sync Simulation State (Pure Deterministic - No Backend Required)
  useEffect(() => {
    if (!isSimulationActive) return;
    
    // Local Deterministic Simulation Loop
    // This calculates everything (positions, passengers, stats) locally based on time
    const simInterval = setInterval(() => {
      const now = Date.now();
      const { vehicles, routeStats: localStats, globalStats: localGlobal } = getDeterministicSimulation(now, routes);
      
      setSimState({
        vehicles,
        routeStats: localStats,
        globalStats: localGlobal
      });

      recordPoint(localGlobal, localStats);

    
    }, 1000);

    // Initial history generation
    refreshHistoryData();

    return () => {
      clearInterval(simInterval);
    };
  }, [isSimulationActive, routes]);

  // Automatic cleanup: Release vehicle claim when trip is completed
  useEffect(() => {
    if (!user || user.role !== 'driver' || simulatedVehicles.length === 0) return;
    
    const myClaim = vehicleClaims[user.uid];
    if (!myClaim) return;

    // Check if the claimed vehicle still exists in current active simulation
    const myVehicle = simulatedVehicles.find(v => v.id === myClaim.vehicleId);
    
    // If vehicle is no longer in active simulation (trip finished or idle), release it
    if (!myVehicle || myVehicle.status === 'idle') {
      console.log(`Auto-releasing vehicle ${myClaim.vehicleId} for driver ${user.uid} - trip completed.`);
      releaseVehicle(myClaim.vehicleId, user.uid);
    }
  }, [user, vehicleClaims, simulatedVehicles]);

  // Fetch route geometry from OSRM
  useEffect(() => {
    const fetchRoute = async (routeId: string, dir: 'gidis' | 'donus') => {
      const route = ROUTES_DATA.find(r => r.id === routeId);
      if (!route) return { geometry: [], stops: [], legs: [] };

      const stopsToUse = dir === 'gidis' ? route.stops : (route.returnStops || []);
      if (stopsToUse.length < 2) return { geometry: [], stops: [], legs: [] };

      try {
        const stopCoords = stopsToUse
          .map(id => BUS_STOPS.find(s => s.id.toLowerCase() === id.toLowerCase()))
          .filter((s): s is typeof BUS_STOPS[0] => !!s);

        if (stopCoords.length < 2) return { geometry: [], stops: [], legs: [] };

        const maxPoints = 100;
        const coordinates = stopCoords.slice(0, maxPoints).map(s => `${s.lng},${s.lat}`).join(';');
        const radiuses = stopCoords.slice(0, maxPoints).map(() => '1000').join(';');
        
        // Use steps=true to get leg geometries
        const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=true&continue_straight=false&radiuses=${radiuses}`);
        const data = await response.json();

        if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
          const routeData = data.routes[0];
          const geometry = routeData.geometry.coordinates.map((c: any) => [c[1], c[0]] as [number, number]);
          
          // Get snapped stop coordinates from OSRM waypoints
          const snappedStops = data.waypoints.map((w: any) => [w.location[1], w.location[0]] as [number, number]);
          
          // Extract geometries for each leg
          const legs: [number, number][][] = routeData.legs.map((leg: any) => {
            const legCoords: [number, number][] = [];
            leg.steps.forEach((step: any) => {
              step.geometry.coordinates.forEach((c: any) => {
                legCoords.push([c[1], c[0]]);
              });
            });
            return legCoords;
          });
          
          return { geometry, stops: snappedStops, legs };
        } else {
          const fallbackStops = stopCoords.map(s => [s.lat, s.lng] as [number, number]);
          return { geometry: fallbackStops, stops: fallbackStops, legs: [] };
        }
      } catch (error) {
        console.error(`Routing error (${dir}):`, error);
        return { geometry: [], stops: [], legs: [] };
      }
    };

    const fetchAllGeometries = async () => {
      if (!selectedRouteId) {
        setGidisGeometry([]);
        setDonusGeometry([]);
        setGidisStops([]);
        setDonusStops([]);
        setGidisLegs([]);
        setDonusLegs([]);
        return;
      }

      setIsRoutingLoading(true);

      const [gidisData, donusData] = await Promise.all([
        fetchRoute(selectedRouteId, 'gidis'),
        fetchRoute(selectedRouteId, 'donus')
      ]);

      setGidisGeometry(gidisData.geometry);
      setGidisStops(gidisData.stops);
      setGidisLegs(gidisData.legs);
      
      setDonusGeometry(donusData.geometry);
      setDonusStops(donusData.stops);
      setDonusLegs(donusData.legs);
      
      setIsRoutingLoading(false);
    };

    fetchAllGeometries();
  }, [selectedRouteId]);

  const isUserAdmin = user?.role === 'admin' || user?.role === 'super_admin' || user?.username === 'adminimben78' || firebaseUser?.email?.toLowerCase() === 'harunreis01@gmail.com';
  const isUserSuperAdmin = user?.role === 'super_admin' || user?.username === 'adminimben78' || firebaseUser?.email?.toLowerCase() === 'harunreis01@gmail.com';
  const currentUserRole = isUserSuperAdmin ? 'super_admin' : (isUserAdmin ? 'admin' : 'passenger');
  const isUserDriver = user?.role === 'driver' && !isUserSuperAdmin;
  const isUserPassenger = user?.role === 'passenger';

  const hasRedirected = useRef(false);
  const hasCleanedUp = useRef(false);

  // Cleanup and Auto-tab for Admin
  useEffect(() => {
    if (isUserAdmin && !hasCleanedUp.current && (user?.username === 'adminimben78' || firebaseUser?.email?.toLowerCase() === 'harunreis01@gmail.com')) {
      cleanupDuplicateAdmins();
      hasCleanedUp.current = true;
    }
    
    if (isUserAdmin && !hasRedirected.current && (user?.username === 'adminimben78' || firebaseUser?.email?.toLowerCase() === 'harunreis01@gmail.com')) {
      if (activeTab === 'map') {
        setActiveTab('admin');
        hasRedirected.current = true;
      }
    }
  }, [isUserAdmin, user?.username, firebaseUser?.email]);

  // Ensure active tab is valid for current role
  useEffect(() => {
    if (activeTab === 'admin' && !isUserAdmin) {
      setActiveTab('map');
    }
    if (activeTab === 'driver' && !isUserDriver) {
      setActiveTab('map');
    }
    if (activeTab === 'actions' && !isUserPassenger) {
      setActiveTab('map');
    }
  }, [activeTab, isUserAdmin, isUserDriver, isUserPassenger]);

  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [preAuthUsers, setPreAuthUsers] = useState<any[]>([]);
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [showClearDataConfirm, setShowClearDataConfirm] = useState(false);
  const [isClearingData, setIsClearingData] = useState(false);
  const [showAddPreAuthModal, setShowAddPreAuthModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [selectedStopForFeedback, setSelectedStopForFeedback] = useState<any>(null);
  const [stopFeedbackList, setStopFeedbackList] = useState<StopFeedback[]>([]);
  const [feedbackType, setFeedbackType] = useState<StopFeedback['type']>('crowded');
  const [feedbackComment, setFeedbackComment] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notification, setNotification] = useState<{ message: string, type: 'success' | 'error' | 'info' } | null>(null);
  const [driverRatingsStats, setDriverRatingsStats] = useState<Record<string, { average: number, count: number }>>({});
  const [userDailyRatings, setUserDailyRatings] = useState<string[]>([]);
  
  // Auto-clear notifications
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => {
        setNotification(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Hide map overlays when page is scrolled
  useEffect(() => {
    const handleScroll = () => {
      handleMapInteraction();
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const [deleteConfirm, setDeleteConfirm] = useState<UserProfile | { email: string, role: string } | null>(null);
  
  const [passengerCount, setPassengerCount] = useState(0);
  const [isAtGate, setIsAtGate] = useState(false);
  const [isQuotaExhausted, setIsQuotaExhausted] = useState(false);

  const isAnyModalOpen = !!(
    showRegistration || 
    showAuthChoice || 
    showProfileModal || 
    showStatsModal || 
    showAddPreAuthModal || 
    showFeedbackModal || 
    showClearDataConfirm || 
    deleteConfirm ||
    showUserManagement
  );
  
  // Real-time GPS tracking for drivers - increased interval to 60 seconds to save quota
  const { location, error: geoError } = useGeolocation(user?.role === 'driver', 60000);
  const lastUpdateLocation = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (user?.role === 'driver' && location && !isQuotaExhausted) {
      // Only update if moved more than ~20 meters (approx 0.0002 degrees)
      const hasMovedSignificantly = !lastUpdateLocation.current || 
        Math.abs(location.lat - lastUpdateLocation.current.lat) > 0.0002 || 
        Math.abs(location.lng - lastUpdateLocation.current.lng) > 0.0002;

      if (hasMovedSignificantly) {
        updateVehicleLocation({
          vehicleId: user.uid,
          driverId: user.uid,
          lat: location.lat,
          lng: location.lng,
          passengerCount: passengerCount,
          routeId: '100yil-uni', // Default route
          status: isAtGate ? 'at_gate' : 'active'
        }).then(() => {
          lastUpdateLocation.current = location;
        }).catch(err => {
          if (err.code === 'resource-exhausted' || (err.message && err.message.includes('resource-exhausted'))) {
            console.warn("Firestore quota exceeded. Disabling driver updates for this session.");
            setIsQuotaExhausted(true);
          } else {
            console.error("Error updating location:", err);
          }
        });
      }
    }
  }, [location, passengerCount, isAtGate, user, isQuotaExhausted]);

  useEffect(() => {
    // Only listen to vehicle updates when on the map tab to save quota
    if (activeTab !== 'map') return;

    const unsubVehicles = getVehicles((vList) => {
      setVehicles(vList as VehicleLocation[]);
    });
    return unsubVehicles;
  }, [activeTab]);

  // Handle redirect result from signInWithRedirect (Capacitor/Android)
  useEffect(() => {
    const isCapacitor = typeof (window as any).Capacitor !== 'undefined';
    if (isCapacitor) {
      getGoogleRedirectResult()
        .then((redirectUser) => {
          if (redirectUser) {
            console.log("Redirect sign-in successful:", redirectUser.email);
          }
        })
        .catch((err) => {
          console.error("Redirect result error:", err);
        });
    }
  }, []);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fUser) => {
      setFirebaseUser(fUser);
      if (fUser) {
        console.log("Firebase Auth State Changed: User logged in", {
          uid: fUser.uid,
          email: fUser.email,
          displayName: fUser.displayName,
          emailVerified: fUser.emailVerified
        });
      } else {
        console.log("Firebase Auth State Changed: User logged out");
        setUser(null);
        setLoading(false);
        setAuthLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Profile Listener
  useEffect(() => {
    if (!firebaseUser) {
      setUser(null);
      setPreAuthRole(null);
      setLoading(false);
      setAuthLoading(false);
      return;
    }

    const unsubscribe = onSnapshot(doc(db, 'users', firebaseUser.uid), (docSnap) => {
      console.log("Profile update received for:", firebaseUser.email, "Exists:", docSnap.exists());
      
      if (docSnap.exists()) {
        const newData = docSnap.data() as UserProfile;
        console.log("User data loaded:", newData.username, "Role:", newData.role);
        
        // Notify if role changed
        if (user && user.role !== newData.role) {
          const roleNames: Record<string, string> = {
            super_admin: 'Süper Yönetici',
            admin: 'Yönetici',
            driver: 'Şoför',
            passenger: 'Yolcu'
          };
          setNotification({ 
            message: `Rolünüz güncellendi: ${roleNames[newData.role] || newData.role}`,
            type: 'info'
          });
          setTimeout(() => setNotification(null), 5000);
        }

        setUser(newData);
        setShowRegistration(false);
        setShowAuthChoice(false);
        registrationCompleted.current = true;
      } else {
        console.log("Profile not found in Firestore for UID:", firebaseUser.uid);
        setUser(null);
        
        // If we just completed registration, don't show the modal again immediately
        // Wait for the next snapshot which should have the data
        if (registrationInProgress.current || registrationCompleted.current) {
          console.log("Registration in progress or just completed, skipping modal trigger.");
          return;
        }

        // Check for pre-auth and show registration
        const checkPreAuth = async () => {
          setIsPreAuthLoading(true);
          
          const emailRaw = auth.currentUser?.email || firebaseUser.email;
          if (!emailRaw) {
            console.error("ERROR: No email available for pre-auth check.");
            setPreAuthRole(null);
            setShowRegistration(true);
            setIsPreAuthLoading(false);
            return;
          }

          const emailLower = emailRaw.trim().toLowerCase();
          const emailVariants = Array.from(new Set([emailLower]));
          
          const isGmail = emailLower.endsWith('@gmail.com') || emailLower.endsWith('@googlemail.com');
          
          if (isGmail) {
            const [local, domain] = emailLower.split('@');
            const otherDomain = domain === 'gmail.com' ? 'googlemail.com' : 'gmail.com';
            emailVariants.push(`${local}@${otherDomain}`);
            if (local.includes('.')) {
              const localNoDots = local.replace(/\./g, '');
              emailVariants.push(`${localNoDots}@${domain}`);
              emailVariants.push(`${localNoDots}@${otherDomain}`);
            }
          }

          console.log("Checking pre-auth for:", emailVariants);
          
          try {
            // Check all variants in parallel for speed
            const results = await Promise.all(emailVariants.map(async (variant) => {
              try {
                const snap = await getDoc(doc(db, 'pre_authorized_roles', variant));
                return snap.exists() ? (snap.data().role as UserRole) : null;
              } catch (e) {
                return null;
              }
            }));
            
            const foundRole = results.find(r => r !== null) || null;
            if (foundRole) {
              console.log("Pre-authorized role found:", foundRole);
              setPreAuthRole(foundRole);
            } else {
              setPreAuthRole(null);
            }
            setShowRegistration(true);
          } catch (err) {
            console.error("Error in checkPreAuth:", err);
            setPreAuthRole(null);
            setShowRegistration(true);
          } finally {
            setIsPreAuthLoading(false);
          }
        };
        (window as any).retryPreAuth = checkPreAuth;
        checkPreAuth();
      }
      setLoading(false);
      setAuthLoading(false);
    }, (error) => {
      console.error("Profile listener error (CRITICAL):", error);
      // If permission denied, it might be a new user or a role change issue
      if (error.message.toLowerCase().includes("permission")) {
        console.warn("Permission denied for user profile read. Showing registration as fallback.");
        setShowRegistration(true);
      }
      setLoading(false);
      setAuthLoading(false);
    });

    return unsubscribe;
  }, [firebaseUser, authMode]);

  const isAuthInProgress = useRef(false);

  const handleAuthAction = useCallback(() => {
    if (authLoading || isAuthInProgress.current) return;
    
    isAuthInProgress.current = true;
    
    // Call signInWithGoogle FIRST to ensure gesture is preserved in the same tick
    const authPromise = signInWithGoogle();
    
    // Then update UI state
    setAuthLoading(true);
    setAuthMode('login');
    
    authPromise.then(() => {
      isAuthInProgress.current = false;
      // setAuthLoading(false) will be handled by the auth state listener usually, 
      // but we can ensure it's false here if needed.
    }).catch((error: any) => {
      isAuthInProgress.current = false;
      console.error("Auth error:", error);
      setAuthLoading(false);
      setAuthMode(null);
      
      if (error.code === 'auth/popup-blocked') {
        setNotification({
          message: "Giriş penceresi tarayıcı tarafından engellendi! Lütfen adres çubuğundaki 'pencere engellendi' uyarısına tıklayıp bu siteye izin verin.",
          type: 'error'
        });
      } else if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
        // User closed the popup or another one was opened, no need for alert
        console.log("Auth popup closed or cancelled by user.");
      } else {
        setNotification({
          message: "Giriş yapılamadı: " + (error.message || "Bilinmeyen hata"),
          type: 'error'
        });
      }
    });
  }, [authLoading]);

  // Admin Listeners
  useEffect(() => {
    if (isUserAdmin && activeTab === 'admin') {
      // Cleanup the "nonsense" system account if it exists
      const cleanupSystemAccount = async () => {
        try {
          await deleteDoc(doc(db, 'pre_authorized_roles', 'google-ai-studio@system.local'));
        } catch (e) {
          // Ignore errors if it doesn't exist or permission denied
        }
      };
      cleanupSystemAccount();

      const unsubUsers = getAllUsers((users) => {
        setAllUsers(users);
      }, (err) => {
        if (err.code === 'permission-denied') {
          console.warn("Admin access lost, cleaning up listeners.");
        }
      });
      const unsubPreAuth = getAllPreAuthorizedRoles((roles) => {
        setPreAuthUsers(roles);
      }, (err) => {
        if (err.code === 'permission-denied') {
          console.warn("Pre-auth access lost, cleaning up listeners.");
        }
      });
      return () => {
        unsubUsers();
        unsubPreAuth();
      };
    }
  }, [user, isUserAdmin, activeTab]);

  // Mock data for vehicles
  const [vehicles, setVehicles] = useState<VehicleLocation[]>([]);

  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = useCallback(async () => {
    setIsLoggingOut(true);
    
    // Release any claimed vehicle before logout
    if (user?.role === 'driver') {
      const myClaim = vehicleClaims[user.uid];
      if (myClaim) {
        try {
          await releaseVehicle(myClaim.vehicleId, user.uid);
        } catch (e) {
          console.error("Error releasing vehicle on logout:", e);
        }
      }
    }

    try {
      await logout();
      setActiveTab('map');
      setAuthMode(null);
      setNotification({
        message: "Hesabınızdan güvenli bir şekilde çıkış yapıldı.",
        type: 'success'
      });
    } catch (error) {
      console.error("Logout error:", error);
      setNotification({
        message: "Çıkış yapılırken bir hata oluştu.",
        type: 'error'
      });
    } finally {
      setIsLoggingOut(false);
    }
  }, []);

  const handleToggleFavorite = useCallback(async (stopId: string) => {
    if (!user) {
      setNotification({ message: "Favorilere eklemek için giriş yapmalısınız.", type: 'info' });
      setShowAuthChoice(true);
      return;
    }

    const isFavorite = user.favoriteStops?.includes(stopId) || false;
    try {
      await toggleFavoriteStop(user.uid, stopId, isFavorite);
      setNotification({ 
        message: isFavorite ? "Durak favorilerden çıkarıldı." : "Durak favorilere eklendi.", 
        type: 'success' 
      });
    } catch (error) {
      console.error("Error toggling favorite:", error);
      setNotification({ message: "İşlem başarısız oldu.", type: 'error' });
    }
  }, [user]);

  const handleOpenFeedback = useCallback((stop: any) => {
    if (!user) {
      setNotification({ message: "Geri bildirim için giriş yapmalısınız.", type: 'info' });
      setShowAuthChoice(true);
      return;
    }
    setSelectedStopForFeedback(stop);
    setShowFeedbackModal(true);
  }, [user]);

  const handleSubmitFeedback = useCallback(async () => {
    if (!user || !selectedStopForFeedback || !feedbackComment.trim()) return;

    setIsSubmittingFeedback(true);
    try {
      await addStopFeedback({
        stopId: selectedStopForFeedback.id,
        userId: user.uid,
        userName: user.displayName,
        userPhoto: user.photoURL,
        type: feedbackType,
        comment: feedbackComment.trim()
      });
      setNotification({ message: "Geri bildiriminiz için teşekkürler!", type: 'success' });
      setShowFeedbackModal(false);
      setFeedbackComment('');
    } catch (error) {
      console.error("Error submitting feedback:", error);
      setNotification({ message: "Geri bildirim gönderilemedi.", type: 'error' });
    } finally {
      setIsSubmittingFeedback(false);
    }
  }, [user, selectedStopForFeedback, feedbackComment, feedbackType]);

  const handleAddAnnouncement = useCallback(async () => {
    if (!newAnnouncement.title || !newAnnouncement.content) return;
    setIsAddingAnnouncement(true);
    try {
      await addDoc(collection(db, 'announcements'), {
        ...newAnnouncement,
        timestamp: Date.now()
      });
      setNewAnnouncement({ title: '', content: '', type: 'info' });
      setNotification({ message: 'Duyuru başarıyla eklendi.', type: 'success' });
    } catch (error) {
      console.error("Error adding announcement:", error);
      setNotification({ message: 'Duyuru eklenemedi.', type: 'error' });
    } finally {
      setIsAddingAnnouncement(false);
    }
  }, [newAnnouncement]);

  const handleDeleteAnnouncement = useCallback(async (id: string) => {
    try {
      await deleteDoc(doc(db, 'announcements', id));
      setNotification({ message: 'Duyuru silindi.', type: 'success' });
    } catch (error) {
      console.error("Error deleting announcement:", error);
      setNotification({ message: 'Duyuru silinemedi.', type: 'error' });
    }
  }, []);

  const handleUpdateUserRole = useCallback(async (uid: string, role: string) => {
    try {
      await updateUserRole(uid, role as any);
      setNotification({ message: 'Kullanıcı yetkisi güncellendi.', type: 'success' });
    } catch (error) {
      console.error("Error updating user role:", error);
      setNotification({ message: 'Yetki güncellenemedi.', type: 'error' });
    }
  }, []);

  const handleDeleteUser = useCallback(async (uid: string) => {
    const userToDelete = allUsers.find(u => u.uid === uid);
    if (!userToDelete) return;
    
    if (!window.confirm(`${userToDelete.displayName} kullanıcısını silmek istediğinize emin misiniz?`)) return;

    try {
      await deleteUserAccount(userToDelete);
      setNotification({ message: 'Kullanıcı silindi.', type: 'success' });
    } catch (error) {
      console.error("Error deleting user:", error);
      setNotification({ message: 'Kullanıcı silinemedi.', type: 'error' });
    }
  }, [allUsers]);

  const updatePassengerCount = useCallback((delta: number) => {
    setPassengerCount(prev => {
      const newCount = Math.max(0, prev + delta);
      if (user?.role === 'driver' && !isQuotaExhausted) {
        addLog({
          vehicleId: user.uid,
          count: newCount,
          type: delta > 0 ? 'entry' : 'exit'
        }).catch(err => {
          if (err.code === 'resource-exhausted' || (err.message && err.message.includes('resource-exhausted'))) {
            setIsQuotaExhausted(true);
          } else {
            console.error("Error adding log:", err);
          }
        });
      }
      return newCount;
    });
  }, [user, isQuotaExhausted]);

  const handleSetSelectedRouteId = useCallback((id: string | null) => {
    setSelectedRouteId(id);
  }, []);

  const handleSetActiveTab = useCallback((tab: 'map' | 'schedule' | 'pricing' | 'driver' | 'admin' | 'actions') => {
    setActiveTab(tab);
  }, []);

  const handleRateDriver = useCallback(async (driverId: string, rating: number, comment?: string) => {
    if (!firebaseUser) {
      setNotification({ message: 'Puan vermek için giriş yapmalısınız.', type: 'error' });
      return;
    }
    try {
      await addDriverRating(driverId, rating, firebaseUser.uid, comment);
      setNotification({ message: 'Puanınız başarıyla kaydedildi. Teşekkürler!', type: 'success' });
    } catch (error) {
      console.error("Error rating driver:", error);
      setNotification({ message: 'Puan kaydedilirken bir hata oluştu.', type: 'error' });
    }
  }, [firebaseUser]);

  const reportAtGate = () => {
    setIsAtGate(true);
    if (user?.role === 'driver' && !isQuotaExhausted) {
      addLog({
        vehicleId: user.uid,
        count: passengerCount,
        type: 'at_gate'
      }).catch(err => {
        if (err.code === 'resource-exhausted' || (err.message && err.message.includes('resource-exhausted'))) {
          setIsQuotaExhausted(true);
        } else {
          console.error("Error adding gate log:", err);
        }
      });
    }
    setTimeout(() => setIsAtGate(false), 3000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="bg-emerald-500 p-4 rounded-2xl shadow-lg shadow-emerald-500/20 inline-block mb-6 animate-bounce">
            <Bus className="text-white w-10 h-10" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">DTS Karabük</h1>
          <p className="text-gray-500 animate-pulse">Sistem yükleniyor, lütfen bekleyin...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#1A1A1A] font-sans selection:bg-emerald-100">
      {/* Logout Overlay */}
      <AnimatePresence>
        {isLoggingOut && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[2000] bg-white/80 backdrop-blur-sm flex items-center justify-center"
          >
            <div className="text-center">
              <div className="bg-emerald-500 p-4 rounded-2xl shadow-lg shadow-emerald-500/20 inline-block mb-4 animate-spin">
                <Loader2 className="text-white w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">Çıkış Yapılıyor</h2>
              <p className="text-gray-500">Hesabınız güvenli bir şekilde kapatılıyor...</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Notification */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-[2000] px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-white/20 text-white ${
              notification.type === 'success' ? 'bg-emerald-600' :
              notification.type === 'error' ? 'bg-red-600' :
              'bg-indigo-600'
            }`}
          >
            <div className="bg-white/20 p-1.5 rounded-lg">
              {notification.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> :
               notification.type === 'error' ? <AlertCircle className="w-4 h-4" /> :
               <Star className="w-4 h-4" />}
            </div>
            <p className="text-sm font-bold">{notification.message}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <Header 
        user={user} 
        onProfileClick={() => setShowProfileModal(true)} 
        onLogout={handleLogout} 
        isLoggingOut={isLoggingOut} 
        onAuthClick={() => setShowAuthChoice(true)} 
        loading={loading} 
        authLoading={authLoading} 
      />

      <main className="pb-24 relative overflow-x-hidden">
        <AnimatePresence mode="popLayout">
          {/* Map Tab - Keep mounted but hidden when not active to avoid expensive Leaflet re-init */}
          <div 
            key="map-container"
            className={`p-4 space-y-4 ${activeTab === 'map' ? 'block' : 'hidden'}`}
            aria-hidden={activeTab !== 'map'}
          >
            <motion.div 
              initial={false}
              animate={{ 
                opacity: activeTab === 'map' ? 1 : 0,
                scale: activeTab === 'map' ? 1 : 0.98,
                y: activeTab === 'map' ? 0 : 10
              }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              <MapTab 
                activeTab={activeTab}
                isMapInteracting={isMapInteracting}
                isAnyModalOpen={isAnyModalOpen}
                selectedRouteId={selectedRouteId}
                handleSetSelectedRouteId={handleSetSelectedRouteId}
                direction={direction}
                setDirection={setDirection}
                user={user}
                setShowAuthChoice={setShowAuthChoice}
                showFavoritesOnly={showFavoritesOnly}
                setShowFavoritesOnly={setShowFavoritesOnly}
                selectedSimVehicleId={selectedSimVehicleId}
                setSelectedSimVehicleId={setSelectedSimVehicleId}
                simulatedVehicles={simulatedVehicles}
                isFollowing={isFollowing}
                setIsFollowing={setIsFollowing}
                gidisGeometry={gidisGeometry}
                donusGeometry={donusGeometry}
                gidisLegs={gidisLegs}
                donusLegs={donusLegs}
                gidisStops={gidisStops}
                donusStops={donusStops}
                handleToggleFavorite={handleToggleFavorite}
                handleOpenFeedback={handleOpenFeedback}
                location={location}
                isUserAdmin={isUserAdmin}
                globalSimStats={globalSimStats}
                announcements={announcements}
                isAddingAnnouncement={isAddingAnnouncement}
                setIsAddingAnnouncement={setIsAddingAnnouncement}
                newAnnouncement={newAnnouncement}
                setNewAnnouncement={setNewAnnouncement}
                onAddAnnouncement={handleAddAnnouncement}
                onDeleteAnnouncement={handleDeleteAnnouncement}
                vehicleClaims={vehicleClaims}
                vehicleOverrides={vehicleOverrides}
                onClaimVehicle={async (vId, startDaily, routeId) => {
                  if (user) await claimVehicle(vId, user, startDaily, routeId);
                }}
                onReleaseVehicle={async (vId) => {
                  const myClaim = user ? vehicleClaims[user.uid] : null;
                  if (user && myClaim) await releaseVehicle(vId, user.uid);
                }}
                onUpdateOverride={updatePassengerOverride}
                currentUserRole={currentUserRole}
                MapInteractionHandler={MapInteractionHandler}
                MapResizer={MapResizer}
                MapController={MapController}
                OffScreenIndicator={OffScreenIndicator}
                RouteDecorator={RouteDecorator}
                SimulatedVehicles={SimulatedVehicles}
              />
            </motion.div>
          </div>

          {activeTab === 'driver' && user?.role === 'driver' && (
            <motion.div
              key="driver-tab"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <DriverTab 
                passengerCount={passengerCount}
                updatePassengerCount={setPassengerCount}
                reportAtGate={reportAtGate}
                isAtGate={isAtGate}
                simulatedVehicles={simulatedVehicles}
                user={user}
                vehicleClaims={vehicleClaims}
                vehicleOverrides={vehicleOverrides}
                onClaimVehicle={async (vId, startDaily, routeId) => {
                  if (user) await claimVehicle(vId, user, startDaily, routeId);
                }}
                onReleaseVehicle={async (vId) => {
                  if (user) await releaseVehicle(vId, user.uid);
                }}
                onUpdateOverride={updatePassengerOverride}
                driverRatingsStats={driverRatingsStats}
                allUsers={allUsers}
              />
            </motion.div>
          )}

          {activeTab === 'actions' && (
            <motion.div
              key="actions-tab"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <PassengerActionsTab 
                user={user}
                vehicleClaims={vehicleClaims}
                simulatedVehicles={simulatedVehicles}
                onRateDriver={handleRateDriver}
                driverRatingsStats={driverRatingsStats}
                userDailyRatings={userDailyRatings}
              />
            </motion.div>
          )}

          {activeTab === 'schedule' && (
            <motion.div
              key="schedule-tab"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <ScheduleTab 
                routes={dynamicRoutes.length > 0 ? dynamicRoutes : ROUTES_DATA} 
                stops={BUS_STOPS} 
                selectedRouteId={selectedRouteId}
                setSelectedRouteId={handleSetSelectedRouteId}
                currentUserRole={(user?.email?.toLowerCase() === 'harunreis01@gmail.com' || user?.role === 'super_admin') ? 'super_admin' : (user?.role || 'passenger')}
              />
            </motion.div>
          )}

          {activeTab === 'pricing' && (
            <motion.div
              key="pricing-tab"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <PricingTab 
                routes={dynamicRoutes.length > 0 ? dynamicRoutes : ROUTES_DATA} 
                currentUserRole={(user?.email?.toLowerCase() === 'harunreis01@gmail.com' || user?.role === 'super_admin') ? 'super_admin' : (user?.role || 'passenger')}
              />
            </motion.div>
          )}

          {activeTab === 'admin' && isUserAdmin && (
            <motion.div
              key="admin-tab"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <AdminTab 
                isUserAdmin={isUserAdmin}
                isSuperAdmin={user?.role === 'super_admin' || user?.email?.toLowerCase() === 'harunreis01@gmail.com'}
                isAdminStatsExpanded={isAdminStatsExpanded}
                setIsAdminStatsExpanded={setIsAdminStatsExpanded}
                globalSimStats={globalSimStats}
                openStatsModal={openStatsModal}
                isAdminOccupancyExpanded={isAdminOccupancyExpanded}
                setIsAdminOccupancyExpanded={setIsAdminOccupancyExpanded}
                simStats={simState.routeStats}
                historyData={historyData}
                isAdminUserMgmtExpanded={isAdminUserMgmtExpanded}
                setIsAdminUserMgmtExpanded={setIsAdminUserMgmtExpanded}
                allUsers={allUsers}
                handleUpdateUserRole={handleUpdateUserRole}
                handleDeleteUser={handleDeleteUser}
                isAdminAnnouncementsExpanded={isAdminAnnouncementsExpanded}
                setIsAdminAnnouncementsExpanded={setIsAdminAnnouncementsExpanded}
                announcements={announcements}
                isAddingAnnouncement={isAddingAnnouncement}
                setIsAddingAnnouncement={setIsAddingAnnouncement}
                newAnnouncement={newAnnouncement}
                setNewAnnouncement={setNewAnnouncement}
                onAddAnnouncement={handleAddAnnouncement}
                onDeleteAnnouncement={handleDeleteAnnouncement}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Modals rendered at the end to ensure they are on top of everything */}
      <AnimatePresence>
        {showRegistration && firebaseUser && (
          <RegistrationModal 
            user={firebaseUser} 
            preAuthRole={preAuthRole}
            isPreAuthLoading={isPreAuthLoading}
            onStart={() => {
              console.log("Registration started");
              registrationInProgress.current = true;
            }}
            onComplete={() => {
              console.log("Closing registration modal after success");
              registrationInProgress.current = false;
              registrationCompleted.current = true;
              setShowRegistration(false);
            }} 
            onClose={() => {
              console.log("Closing registration modal via cancel");
              registrationInProgress.current = false;
              setShowRegistration(false);
              signOut(auth);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAuthChoice && (
          <AuthChoiceModal 
            onClose={() => setShowAuthChoice(false)} 
            onSelect={handleAuthAction}
            isLoading={authLoading}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showProfileModal && user && (
          <ProfileModal 
            user={user} 
            onClose={() => setShowProfileModal(false)}
            onUpdate={() => {
              setNotification({
                message: "Profiliniz başarıyla güncellendi.",
                type: 'success'
              });
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showStatsModal && (
          <StatsModal 
            isOpen={showStatsModal} 
            onClose={() => setShowStatsModal(false)} 
            type={selectedStatType} 
            data={historyData} 
            timeframe={timeframe} 
            setTimeframe={setTimeframe} 
            onRefresh={refreshHistoryData}
            selectedRouteId={null}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showUserManagement && (
          <UserManagementModal 
            users={allUsers} 
            preAuthUsers={preAuthUsers}
            currentUserRole={(user?.email?.toLowerCase() === 'harunreis01@gmail.com' || user?.role === 'super_admin') ? 'super_admin' : (user?.role || 'passenger')}
            onClose={() => setShowUserManagement(false)}
            onUpdateRole={updateUserRole}
            onDeleteUser={async (u) => {
              setDeleteConfirm(u);
            }}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[2000] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white w-full max-w-sm rounded-[2rem] p-8 shadow-2xl text-center"
            >
              <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Emin misiniz?</h3>
              <p className="text-gray-500 text-sm mb-8">
                {('displayName' in deleteConfirm) ? (deleteConfirm as UserProfile).displayName : (deleteConfirm as any).email} 
                kullanıcısını ve tüm verilerini silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 py-3 px-4 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors"
                >
                  Vazgeç
                </button>
                <button 
                  onClick={async () => {
                    const u = deleteConfirm;
                    setDeleteConfirm(null);
                    try {
                      if ('uid' in u) {
                        await deleteUserAccount(u as UserProfile);
                      } else {
                        await deletePreAuthRole((u as any).email);
                      }
                    } catch (err) {
                      console.error("Delete user error:", err);
                    }
                  }}
                  className="flex-1 py-3 px-4 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600 transition-colors shadow-lg shadow-red-200"
                >
                  Evet, Sil
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showClearDataConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[2000] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white w-full max-w-sm rounded-[2rem] p-8 shadow-2xl text-center"
            >
              <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <AlertCircle size={32} />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Verileri Sil?</h3>
              <p className="text-gray-500 text-sm mb-8">
                Tüm aktif araç konumları ve yolcu logları silinecektir. Bu işlem geri alınamaz.
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowClearDataConfirm(false)}
                  disabled={isClearingData}
                  className="flex-1 py-3 px-4 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors disabled:opacity-50"
                >
                  Vazgeç
                </button>
                <button 
                  onClick={async () => {
                    setIsClearingData(true);
                    try {
                      await clearRouteData();
                      setNotification({
                        message: "Tüm rota verileri başarıyla silindi.",
                        type: 'success'
                      });
                      setShowClearDataConfirm(false);
                    } catch (err) {
                      console.error("Clear data error:", err);
                      setNotification({
                        message: "Veriler silinirken bir hata oluştu.",
                        type: 'error'
                      });
                    } finally {
                      setIsClearingData(false);
                    }
                  }}
                  disabled={isClearingData}
                  className="flex-1 py-3 px-4 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-200 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isClearingData ? <Loader2 className="w-4 h-4 animate-spin" /> : "Evet, Sil"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAddPreAuthModal && (
          <AddPreAuthModal 
            onClose={() => setShowAddPreAuthModal(false)}
            currentUserRole={currentUserRole}
            onAdd={async (email, role) => {
              try {
                await addPreAuthorizedRole(email, role as UserRole);
                setNotification({
                  message: `${email} adresi için yetki tanımlandı.`,
                  type: 'success'
                });
                setTimeout(() => setNotification(null), 5000);
              } catch (err) {
                console.error("Add pre-auth error:", err);
                setNotification({
                  message: "Yetki tanımlanırken hata oluştu.",
                  type: 'error'
                });
                setTimeout(() => setNotification(null), 5000);
              }
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showFeedbackModal && selectedStopForFeedback && (
          <StopFeedbackModal 
            stop={selectedStopForFeedback}
            onClose={() => setShowFeedbackModal(false)}
            onSubmit={handleSubmitFeedback}
            isLoading={isSubmittingFeedback}
            type={feedbackType}
            setType={setFeedbackType}
            comment={feedbackComment}
            setComment={setFeedbackComment}
          />
        )}
      </AnimatePresence>

      {/* Navigation Bar */}
      <BottomNav 
        activeTab={activeTab} 
        setActiveTab={handleSetActiveTab} 
        isUserDriver={isUserDriver} 
        isUserAdmin={isUserAdmin} 
        isUserPassenger={isUserPassenger}
      />
    </div>
  );
}

function RegistrationModal({ user, preAuthRole, isPreAuthLoading, onStart, onComplete, onClose }: { user: FirebaseUser, preAuthRole: UserRole | null, isPreAuthLoading: boolean, onStart: () => void, onComplete: () => void, onClose: () => void }) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState(user.displayName || '');
  const [photoURL, setPhotoURL] = useState(user.photoURL || '');
  const [tempImage, setTempImage] = useState<string | null>(null);
  const [showCropper, setShowCropper] = useState(false);
  const [role, setRole] = useState<UserRole>('passenger');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setError("Fotoğraf boyutu 2MB'dan küçük olmalıdır.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setTempImage(reader.result as string);
        setShowCropper(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCropComplete = (croppedImage: string) => {
    setPhotoURL(croppedImage);
    setShowCropper(false);
    setTempImage(null);
  };

  useEffect(() => {
    if (preAuthRole) {
      setRole(preAuthRole);
    } else {
      setRole('passenger');
    }
  }, [preAuthRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPreAuthLoading) return;
    
    if (username.length < 3) {
      setError('Kullanıcı adı en az 3 karakter olmalıdır.');
      return;
    }
    setLoading(true);
    onStart();
    setError(null);
    try {
      const isAvailable = await checkUsernameAvailable(username);
      if (!isAvailable) {
        setError('Bu kullanıcı adı zaten alınmış.');
        setLoading(false);
        return;
      }
      
      // Final check: always prefer preAuthRole if it exists
      const finalRole = preAuthRole || role;
      console.log("Registering user with role:", finalRole);
      
      await registerUser(user, username, displayName, finalRole, photoURL);
      console.log("Registration successful!");
      onComplete();
    } catch (err: any) {
      setError(`Kayıt sırasında bir hata oluştu: ${err.message || 'Bilinmeyen hata'}`);
      console.error("Registration Error Details:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[2000] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div 
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="bg-white w-full max-w-md rounded-[2.5rem] p-10 shadow-2xl relative"
      >
        <button 
          onClick={onClose}
          className="absolute top-6 right-6 p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-all"
        >
          <Plus className="rotate-45 w-6 h-6" />
        </button>

        <h2 className="text-3xl font-bold mb-2">Profilini Tamamla</h2>
        <p className="text-gray-500 mb-8">Sisteme giriş yapabilmek için bilgilerinizi güncelleyin.</p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Profile Picture Upload */}
          <div className="flex flex-col items-center gap-3 mb-4">
            <div className="relative group">
              <div className="w-20 h-20 rounded-full overflow-hidden bg-emerald-50 border-4 border-white shadow-lg">
                {photoURL ? (
                  <img src={photoURL} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <User size={32} className="text-emerald-500" />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 bg-emerald-500 p-1.5 rounded-full text-white shadow-lg hover:bg-emerald-600 transition-colors"
              >
                <Camera size={12} />
              </button>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*"
                className="hidden"
              />
            </div>
            <p className="text-[9px] text-gray-400 uppercase font-bold tracking-widest">Profil Fotoğrafı (Opsiyonel)</p>
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-2xl text-sm font-medium flex items-center gap-2">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase mb-2 ml-1">Görünen İsim</label>
            <input 
              type="text" 
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-5 py-4 bg-gray-100 border-transparent focus:bg-white focus:border-emerald-500 rounded-2xl text-sm transition-all outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase mb-2 ml-1">Kullanıcı Adı</label>
            <div className="relative">
              <span className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 font-bold">@</span>
              <input 
                type="text" 
                required
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                className="w-full pl-10 pr-5 py-4 bg-gray-100 border-transparent focus:bg-white focus:border-emerald-500 rounded-2xl text-sm transition-all outline-none"
                placeholder="kullanici_adi"
              />
            </div>
          </div>

          {isPreAuthLoading ? (
            <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-100">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
              <p className="text-xs font-medium text-gray-500 italic">Yetki bilgileriniz kontrol ediliyor...</p>
            </div>
          ) : preAuthRole ? (
            <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
              <p className="text-xs font-bold text-emerald-600 uppercase mb-1">Tanımlı Yetki</p>
              <p className="text-sm font-medium text-emerald-900">
                {preAuthRole === 'admin' || preAuthRole === 'super_admin' ? 'Yönetici' : 
                 preAuthRole === 'driver' ? 'Şoför' : 'Yolcu'} olarak yetkilendirildiniz.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
                <p className="text-xs font-bold text-blue-600 uppercase mb-1">Varsayılan Yetki</p>
                <p className="text-sm font-medium text-blue-900">
                  Yolcu olarak kaydedileceksiniz.
                </p>
              </div>
              <button 
                type="button"
                onClick={() => (window as any).retryPreAuth?.()}
                className="text-[10px] text-gray-400 hover:text-emerald-500 font-bold uppercase tracking-widest ml-1 transition-colors"
              >
                Yetkiyi Yeniden Kontrol Et
              </button>
            </div>
          )}

          <button 
            type="submit"
            disabled={loading || isPreAuthLoading}
            className="w-full py-5 bg-emerald-500 text-white rounded-2xl font-bold shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 transition-all active:scale-95 disabled:opacity-50"
          >
            {loading ? <Loader2 className="animate-spin mx-auto" /> : 'Kaydı Tamamla'}
          </button>
        </form>
      </motion.div>

      {showCropper && tempImage && (
        <ImageCropper
          image={tempImage}
          onCropComplete={handleCropComplete}
          onCancel={() => {
            setShowCropper(false);
            setTempImage(null);
          }}
        />
      )}
    </motion.div>
  );
}

function AuthChoiceModal({ onClose, onSelect, isLoading }: { onClose: () => void, onSelect: () => void, isLoading: boolean }) {
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[2000] bg-black/40 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div 
        initial={{ scale: 0.95, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-sm rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden"
      >
        <button 
          onClick={onClose} 
          disabled={isLoading}
          className="absolute right-8 top-8 text-gray-300 hover:text-gray-900 transition-colors p-1 disabled:opacity-0"
        >
          <Plus className="rotate-45 w-6 h-6" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="bg-emerald-500 w-16 h-16 rounded-[1.25rem] flex items-center justify-center mb-8 shadow-lg shadow-emerald-500/20">
            {isLoading ? <Loader2 className="text-white w-8 h-8 animate-spin" /> : <Bus className="text-white w-8 h-8" />}
          </div>
          
          <h2 className="text-2xl font-bold text-gray-900 mb-3 tracking-tight">DTS Karabük</h2>
          <p className="text-gray-500 text-sm mb-10 leading-relaxed px-4">
            {isLoading ? 'Giriş yapılıyor, lütfen bekleyin...' : 'Ulaşım sistemine güvenli Google hesabınızla erişin.'}
          </p>

          <div className="w-full">
            <button
              onClick={() => onSelect()}
              disabled={isLoading}
              className="w-full bg-white border-2 border-gray-100 text-gray-700 py-4 rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-gray-50 hover:border-gray-200 transition-all active:scale-[0.98] shadow-sm disabled:opacity-50"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Google ile Bağlan</span>
            </button>
          </div>
          
          <div className="mt-10 flex flex-col items-center gap-2">
            <p className="text-[10px] text-gray-400 uppercase tracking-[0.2em] font-bold">
              Güvenli Giriş
            </p>
            <p className="text-[9px] text-gray-400 max-w-[220px]">
              Eğer pencere açılmazsa, lütfen tarayıcınızın popup engelleyicisini kapatın veya uygulamayı yeni sekmede açın.
            </p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function UserManagementModal({ 
  users, 
  preAuthUsers,
  currentUserRole,
  onClose, 
  onUpdateRole,
  onDeleteUser,
  searchQuery,
  setSearchQuery
}: { 
  users: UserProfile[], 
  preAuthUsers: any[],
  currentUserRole: UserRole,
  onClose: () => void,
  onUpdateRole: (uid: string, role: string) => Promise<void>,
  onDeleteUser: (user: UserProfile | { email: string, role: string }) => Promise<void>,
  searchQuery: string,
  setSearchQuery: (q: string) => void
}) {
  const registeredEmails = new Set(users.map(u => u.email.toLowerCase()));
  const pendingUsers = preAuthUsers.filter(p => 
    !registeredEmails.has(p.email.toLowerCase()) && 
    p.email.toLowerCase() !== 'google-ai-studio@system.local'
  );

  const filteredUsers = users.filter(u => 
    u.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredPending = pendingUsers.filter(p => 
    p.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[2000] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div 
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-2xl max-h-[85vh] rounded-[2.5rem] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="p-6 sm:p-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50 shrink-0">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Kullanıcı Yönetimi</h2>
            <p className="text-xs sm:text-sm text-gray-500">Sistemdeki tüm kullanıcıları yönetin</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
            <Plus className="rotate-45 w-6 h-6 text-gray-400" />
          </button>
        </div>

        <div className="p-4 sm:p-6 border-b border-gray-100 shrink-0">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input 
              type="text" 
              placeholder="İsim, kullanıcı adı veya e-posta ile ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-gray-100 border-transparent focus:bg-white focus:border-emerald-500 rounded-xl text-sm transition-all outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {filteredUsers.length === 0 && filteredPending.length === 0 ? (
            <div className="text-center py-20">
              <User className="w-12 h-12 text-gray-200 mx-auto mb-4" />
              <p className="text-gray-400">Kullanıcı bulunamadı.</p>
            </div>
          ) : (
            <>
              {filteredPending.map((p) => (
                <div key={p.email} className="bg-amber-50/30 border border-amber-100 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center font-bold text-base sm:text-lg shrink-0">
                      <Clock size={20} className="animate-pulse" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-gray-900 truncate">Kayıt Bekliyor</p>
                      <p className="text-[10px] sm:text-xs text-gray-500 truncate font-mono bg-white/50 px-1 rounded">{p.email}</p>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="text-[9px] sm:text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-600">
                          Tanımlı Rol: {p.role === 'admin' ? 'Yönetici' : p.role === 'driver' ? 'Şoför' : 'Yolcu'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-amber-600 font-medium italic flex items-center gap-3">
                    <span className="hidden sm:inline">İlk girişte profilini tamamlayacak...</span>
                    {currentUserRole === 'super_admin' && (
                      <button 
                        onClick={() => onDeleteUser(p)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="Yetkiyi Sil"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              
              {filteredUsers.map((u) => (
              <div key={u.uid} className="bg-white border border-gray-100 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:shadow-md transition-shadow">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center font-bold text-base sm:text-lg shrink-0 ${
                    u.role === 'super_admin' || u.username === 'adminimben78' ? 'bg-indigo-100 text-indigo-600 border-2 border-indigo-200' :
                    u.role === 'admin' ? 'bg-purple-100 text-purple-600' : 
                    u.role === 'driver' ? 'bg-blue-100 text-blue-600' : 
                    'bg-emerald-100 text-emerald-600'
                  }`}>
                    {u.displayName?.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 truncate">{u.displayName}</p>
                    <p className="text-[10px] sm:text-xs text-gray-500 truncate">@{u.username} • {u.email}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <span className={`text-[9px] sm:text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        u.role === 'super_admin' || u.username === 'adminimben78' ? 'bg-indigo-100 text-indigo-600' :
                        u.role === 'admin' ? 'bg-purple-100 text-purple-600' : 
                        u.role === 'driver' ? 'bg-blue-100 text-blue-600' : 
                        'bg-emerald-100 text-emerald-600'
                      }`}>
                        {u.role === 'super_admin' || u.username === 'adminimben78' ? 'Süper Yönetici' : u.role === 'admin' ? 'Yönetici' : u.role === 'driver' ? 'Şoför' : 'Yolcu'}
                      </span>
                    </div>
                  </div>
                </div>

                  <div className="flex items-center gap-2 sm:justify-end">
                  {(currentUserRole === 'super_admin' || (currentUserRole === 'admin' && u.role !== 'admin' && u.role !== 'super_admin' && u.username !== 'adminimben78')) ? (
                    <select 
                      value={u.role}
                      disabled={u.role === 'super_admin' || u.username === 'adminimben78'}
                      onChange={async (e) => {
                        const newRole = e.target.value as UserRole;
                        try {
                          await onUpdateRole(u.uid, newRole);
                          console.log(`Role updated for ${u.uid} to ${newRole}`);
                        } catch (err) {
                          console.error("Role update error:", err);
                        }
                      }}
                      className={`w-full sm:w-auto text-xs font-bold bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-emerald-500 transition-colors ${
                        (u.role === 'super_admin' || u.username === 'adminimben78') ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                    >
                      <option value="passenger">Yolcu</option>
                      <option value="driver">Şoför</option>
                      {currentUserRole === 'super_admin' && <option value="admin">Yönetici</option>}
                      {u.role === 'super_admin' && <option value="super_admin">Süper Yönetici</option>}
                    </select>
                  ) : (
                    <div className="w-full sm:w-auto text-xs font-bold bg-gray-50 border border-gray-100 rounded-lg px-4 py-2 text-gray-500">
                      {u.role === 'super_admin' || u.username === 'adminimben78' ? 'Süper Yönetici' : u.role === 'admin' ? 'Yönetici' : u.role === 'driver' ? 'Şoför' : 'Yolcu'}
                    </div>
                  )}

                  {currentUserRole === 'super_admin' && u.role !== 'super_admin' && u.username !== 'adminimben78' && (
                    <button 
                      onClick={() => onDeleteUser(u)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      title="Kullanıcıyı Sil"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
      </motion.div>
    </motion.div>
  );
}

function AddPreAuthModal({ onClose, onAdd, currentUserRole }: { onClose: () => void, onAdd: (email: string, role: string) => Promise<void>, currentUserRole: UserRole }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState(currentUserRole === 'super_admin' ? 'driver' : 'driver');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    // Additional check for admin role
    if (currentUserRole === 'admin' && (role === 'admin' || role === 'super_admin')) {
      alert('Yöneticiler sadece şoför ve yolcu yetkisi verebilir.');
      return;
    }

    setLoading(true);
    try {
      // Trim and lowercase the email to ensure consistency
      await onAdd(email.trim().toLowerCase(), role);
      onClose();
    } catch (err) {
      console.error("Add pre-auth error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[2000] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div 
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl"
      >
        <h2 className="text-2xl font-bold mb-2">Yeni Yetkili Tanımla</h2>
        <p className="text-sm text-gray-500 mb-6">E-posta adresi üzerinden önceden yetki tanımlayın. Kullanıcının Google hesabındaki e-posta adresiyle **tam olarak aynı** olmalıdır.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase mb-2 ml-1">E-Posta Adresi</label>
            <input 
              type="email" 
              required
              placeholder="ornek@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 bg-gray-100 border-transparent focus:bg-white focus:border-emerald-500 rounded-xl text-sm transition-all outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase mb-2 ml-1">Yetki Türü</label>
            <select 
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-4 py-3 bg-gray-100 border-transparent focus:bg-white focus:border-emerald-500 rounded-xl text-sm transition-all outline-none font-bold"
            >
              <option value="passenger">Yolcu</option>
              <option value="driver">Şoför</option>
              {currentUserRole === 'super_admin' && <option value="admin">Yönetici</option>}
            </select>
          </div>

          <div className="pt-4 flex gap-3">
            <button 
              type="button"
              onClick={onClose}
              className="flex-1 py-4 rounded-2xl font-bold text-gray-500 hover:bg-gray-100 transition-colors"
            >
              İptal
            </button>
            <button 
              type="submit"
              disabled={loading}
              className="flex-1 py-4 bg-emerald-500 text-white rounded-2xl font-bold shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 transition-colors disabled:opacity-50"
            >
              {loading ? <Loader2 className="animate-spin mx-auto" /> : 'Yetkiyi Tanımla'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

const Header = React.memo(function Header({ 
  user, 
  onProfileClick, 
  onLogout, 
  isLoggingOut, 
  onAuthClick, 
  loading, 
  authLoading 
}: { 
  user: UserProfile | null, 
  onProfileClick: () => void, 
  onLogout: () => void, 
  isLoggingOut: boolean, 
  onAuthClick: () => void, 
  loading: boolean, 
  authLoading: boolean 
}) {
  return (
    <header className="bg-white border-b border-black/5 sticky top-0 z-[1000] px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="bg-emerald-500 p-2 rounded-lg">
          <Bus className="text-white w-5 h-5" />
        </div>
        <h1 className="font-bold text-base md:text-lg tracking-tight truncate max-w-[100px] md:max-w-none">DTS Karabük</h1>
      </div>
      
      {user ? (
        <div className="flex items-center gap-3">
          <button 
            onClick={onProfileClick}
            className="flex items-center gap-2 md:gap-3 text-right hover:bg-gray-50 p-1 md:p-1.5 rounded-2xl transition-all group"
          >
            <div className="flex flex-col items-end">
              <p className="text-[10px] md:text-[12px] font-bold text-gray-900 leading-tight group-hover:text-emerald-600 transition-colors">{user.displayName}</p>
              <p className="text-[8px] md:text-[9px] text-emerald-600 font-bold uppercase tracking-wider">
                @{user.username} • {user.role === 'super_admin' || user.username === 'adminimben78' ? 'Süper Yönetici' : user.role === 'driver' ? 'Şoför' : user.role === 'admin' ? 'Yönetici' : 'Yolcu'}
              </p>
            </div>
            <div className="w-8 h-8 md:w-9 md:h-9 rounded-full overflow-hidden bg-emerald-50 border-2 border-white shadow-sm group-hover:border-emerald-500 transition-all shrink-0">
              {user.photoURL ? (
                <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <User size={18} className="text-emerald-500" />
                </div>
              )}
            </div>
          </button>
          <button 
            onClick={onLogout}
            disabled={isLoggingOut}
            className="w-9 h-9 flex items-center justify-center hover:bg-red-50 rounded-xl border border-gray-100 transition-all group disabled:opacity-50"
            title="Çıkış Yap"
          >
            {isLoggingOut ? (
              <Loader2 className="w-4 h-4 animate-spin text-red-500" />
            ) : (
              <LogOut size={18} className="text-gray-400 group-hover:text-red-500 transition-colors" />
            )}
          </button>
        </div>
      ) : (
        <button 
          onClick={onAuthClick}
          disabled={loading || authLoading}
          className="flex items-center gap-2 px-4 py-1.5 rounded-full border border-gray-200 text-gray-600 text-[10px] font-bold uppercase tracking-widest hover:bg-gray-50 hover:border-emerald-500 hover:text-emerald-600 transition-all active:scale-95 disabled:opacity-50"
        >
          {loading || authLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : (
            <>
              <User size={12} className="text-emerald-500" />
              <span>Giriş</span>
            </>
          )}
        </button>
      )}
    </header>
  );
});

const BottomNav = React.memo(function BottomNav({ 
  activeTab, 
  setActiveTab, 
  isUserDriver, 
  isUserAdmin,
  isUserPassenger
}: { 
  activeTab: string, 
  setActiveTab: (tab: any) => void, 
  isUserDriver: boolean, 
  isUserAdmin: boolean,
  isUserPassenger: boolean
}) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-lg border-t border-black/5 px-6 py-3 flex justify-around items-center z-[1000]">
      <NavButton active={activeTab === 'map'} onClick={() => setActiveTab('map')} icon={<MapIcon />} label="Harita" />
      <NavButton active={activeTab === 'schedule'} onClick={() => setActiveTab('schedule')} icon={<Clock />} label="Saatler" />
      
      {isUserPassenger && (
        <NavButton active={activeTab === 'actions'} onClick={() => setActiveTab('actions')} icon={<Star />} label="İşlemler" />
      )}
      
      <NavButton active={activeTab === 'pricing'} onClick={() => setActiveTab('pricing')} icon={<CreditCard />} label="Ücret" />
      
      {isUserDriver && (
        <NavButton active={activeTab === 'driver'} onClick={() => setActiveTab('driver')} icon={<Bus />} label="Sürüş" />
      )}
      
      {isUserAdmin && (
        <NavButton active={activeTab === 'admin'} onClick={() => setActiveTab('admin')} icon={<BarChart3 />} label="Analiz" />
      )}
    </nav>
  );
});

const NavButton = React.memo(function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center gap-1 transition-all ${active ? 'text-emerald-500' : 'text-gray-400'}`}
    >
      <div className={`p-1 rounded-lg transition-all ${active ? 'bg-emerald-50' : ''}`}>
        {React.cloneElement(icon as React.ReactElement, { size: 20 })}
      </div>
      <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
    </button>
  );
});

function StopFeedbackModal({ 
  stop, 
  onClose, 
  onSubmit, 
  isLoading,
  type,
  setType,
  comment,
  setComment
}: { 
  stop: any, 
  onClose: () => void, 
  onSubmit: () => void,
  isLoading: boolean,
  type: StopFeedback['type'],
  setType: (t: StopFeedback['type']) => void,
  comment: string,
  setComment: (c: string) => void
}) {
  const [feedbackList, setFeedbackList] = useState<StopFeedback[]>([]);

  useEffect(() => {
    if (!stop) return;
    const unsubscribe = getStopFeedback(stop.id, setFeedbackList);
    return () => unsubscribe();
  }, [stop]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[2000] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div 
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-lg max-h-[85vh] rounded-[2.5rem] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="p-6 sm:p-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50 shrink-0">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900">{stop.name}</h2>
            <p className="text-xs sm:text-sm text-gray-500">Durak Geri Bildirimi</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
            <Plus className="rotate-45 w-6 h-6 text-gray-400" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="space-y-4 bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100">
            <h3 className="text-sm font-bold text-emerald-900 uppercase tracking-wider">Durum Bildir</h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'crowded', label: 'Çok Kalabalık', icon: <Users className="w-4 h-4" /> },
                { id: 'empty', label: 'Sakin', icon: <CheckCircle2 className="w-4 h-4" /> },
                { id: 'issue', label: 'Sorun Var', icon: <AlertCircle className="w-4 h-4" /> },
                { id: 'other', label: 'Diğer', icon: <MessageSquare className="w-4 h-4" /> }
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setType(item.id as any)}
                  className={`flex items-center gap-2 p-3 rounded-xl text-xs font-bold transition-all border ${
                    type === item.id 
                      ? 'bg-emerald-500 text-white border-emerald-600 shadow-md' 
                      : 'bg-white text-gray-600 border-gray-100 hover:border-emerald-200'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </div>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Eklemek istediğiniz bir not var mı?..."
              className="w-full p-4 bg-white border border-gray-100 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none min-h-[100px] transition-all"
            />
            <button
              onClick={onSubmit}
              disabled={isLoading || !comment.trim()}
              className="w-full bg-emerald-500 text-white py-4 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-600 transition-all active:scale-[0.98] disabled:opacity-50 shadow-lg shadow-emerald-500/20"
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              Gönder
            </button>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-500" />
              Son Bildirimler
            </h3>
            {feedbackList.length === 0 ? (
              <div className="text-center py-10 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                <MessageSquare className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-xs text-gray-400">Henüz bildirim yapılmamış.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {feedbackList.map((fb) => (
                  <div key={fb.id} className="bg-white border border-gray-100 p-4 rounded-2xl shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full overflow-hidden bg-gray-100">
                          {fb.userPhoto ? (
                            <img src={fb.userPhoto} alt={fb.userName} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-emerald-50 text-emerald-500 text-[10px] font-bold">
                              {fb.userName.charAt(0)}
                            </div>
                          )}
                        </div>
                        <span className="text-[11px] font-bold text-gray-700">{fb.userName}</span>
                      </div>
                      <span className="text-[10px] text-gray-400">{new Date(fb.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        fb.type === 'crowded' ? 'bg-red-100 text-red-600' :
                        fb.type === 'empty' ? 'bg-emerald-100 text-emerald-600' :
                        fb.type === 'issue' ? 'bg-amber-100 text-amber-600' :
                        'bg-blue-100 text-blue-600'
                      }`}>
                        {fb.type === 'crowded' ? 'Kalabalık' :
                         fb.type === 'empty' ? 'Sakin' :
                         fb.type === 'issue' ? 'Sorun' : 'Bilgi'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed">{fb.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

