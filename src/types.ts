export type UserRole = 'driver' | 'admin' | 'passenger' | 'super_admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  role: UserRole;
  createdAt: number;
  photoURL?: string;
  favoriteStops?: string[];
}

export interface StopFeedback {
  id: string;
  stopId: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  type: 'crowded' | 'empty' | 'issue' | 'other';
  comment: string;
  timestamp: number;
}

export interface VehicleLocation {
  vehicleId: string;
  driverId: string;
  lat: number;
  lng: number;
  lastUpdated: number;
  passengerCount: number;
  routeId: string;
  status: 'active' | 'inactive' | 'at_gate';
}

export interface Route {
  id: string;
  name: string;
  stops: string[];
  returnStops?: string[];
  prices: {
    [key: string]: number;
  };
  times?: string[];
  returnTimes?: string[];
  targetTravelTime?: number; // in minutes
}

export interface SimulatedVehicle {
  id: string;
  routeId: string;
  direction: 'gidis' | 'donus';
  index: number;
  progress: number;
  passengers: number;
  dailyTotal: number;
  waitingUntil: number;
  status: 'idle' | 'moving' | 'waiting';
  lastLocation: 'merkez' | 'varis';
  plate: string;
  speed: number;
  lastStopId?: string;
}

export interface PassengerCountLog {
  id: string;
  vehicleId: string;
  driverId: string;
  count: number;
  timestamp: number;
  location: {
    lat: number;
    lng: number;
  };
  isAtGate: boolean;
}

export interface DriverRating {
  id: string;
  driverId: string;
  passengerId: string;
  rating: number;
  comment?: string | null;
  timestamp: number;
}

export interface VehicleClaim {
  vehicleId: string;
  driverId: string;
  driverName: string;
  routeId: string;
  startTime: number;
  startDailyTotal: number;
  active: boolean;
}

export interface VehicleOverride {
  vehicleId: string;
  passengers: number;
  lastUpdated: number;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  date: string;
  timestamp: number;
  type: 'info' | 'warning' | 'alert';
  authorId: string;
}

export interface SimulationState {
  vehicles: SimulatedVehicle[];
  routeStats: Record<string, { dailyTotal: number }>;
  globalStats: {
    activeVehicles: number;
    currentPassengers: number;
    totalDaily: number;
  };
  lastUpdate: number;
}
