
import { ROUTES_DATA, ALL_ROUTE_STOPS } from '../shared/simulationData';
import { SimulatedVehicle, Route } from '../types';

// Simple deterministic hash function
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

// Deterministic random between 0 and 1
function deterministicRandom(seed: string): number {
  const h = hashString(seed);
  return (h % 1000) / 1000;
}

const TRAVEL_TIME_PER_SEGMENT = 120; // 2 minutes average between stops
const STOP_WAIT_MIN = 5;
const STOP_WAIT_MAX = 10;

function getDemandFactor(hour: number, date: Date): number {
  const dayOfWeek = date.getDay(); // 0 (Sun) to 6 (Sat)
  
  // Day of week variance
  let dayFactor = 1.0;
  if (dayOfWeek === 0) dayFactor = 0.55; // Sunday is much quieter
  else if (dayOfWeek === 6) dayFactor = 0.85; // Saturday is a bit quieter
  
  // Daily "random" variance based on the date string (deterministic but unique per day)
  const dateStr = date.toDateString();
  const dailyVariance = 0.8 + (deterministicRandom(dateStr + "-variance") * 0.4); // 0.8 to 1.2
  
  let baseFactor = 1.0;
  // Morning peak (07:30 - 09:30)
  if (hour >= 7 && hour <= 9) baseFactor = 2.2;
  // Evening peak (17:00 - 19:30)
  else if (hour >= 17 && hour <= 19) baseFactor = 2.8;
  // Lunch peak (12:00 - 14:00)
  else if (hour >= 12 && hour <= 14) baseFactor = 1.5;
  // Late night (22:00 - 00:00)
  else if (hour >= 22 || hour < 6) baseFactor = 0.4;
  
  return baseFactor * dayFactor * dailyVariance;
}

function getTurkeyDateStr(date: Date) {
  // Offset for UTC+3 (Istanbul)
  const offsetDate = new Date(date.getTime() + (3 * 60 * 60 * 1000));
  const y = offsetDate.getUTCFullYear();
  const m = String(offsetDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(offsetDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Optimized function to calculate ONLY aggregates (stats) without full vehicle simulation
export function getDeterministicAggregates(currentTime: number, dynamicRoutes: Route[] = []): { activeVehicles: number, currentPassengers: number, totalDaily: number, totalTrips: number } {
  const now = new Date(currentTime);
  const turkeyDateStr = getTurkeyDateStr(now);
  const routesToUse = dynamicRoutes.length > 0 ? dynamicRoutes : ROUTES_DATA;
  const midnightTime = new Date(`${turkeyDateStr}T00:00:00.000+03:00`).getTime();
  const yesterday = new Date(now.getTime() - 86400000);
  const yesterdayDateStr = getTurkeyDateStr(yesterday);

  let activeVehiclesCount = 0;
  let currentPassengersCount = 0;
  let totalDailyCount = 0;
  let totalTripsCount = 0;

  routesToUse.forEach(route => {
    const processTimes = (times: string[], direction: 'gidis' | 'donus', isYesterday: boolean = false) => {
      const stopsCount = (ALL_ROUTE_STOPS[route.id]?.[direction] || []).length;
      if (stopsCount < 2) return;
      const dateStr = isYesterday ? yesterdayDateStr : turkeyDateStr;

      (times || []).forEach(timeStr => {
        const departureDate = new Date(`${dateStr}T${timeStr}:00.000+03:00`);
        const departureTime = departureDate.getTime();
        const elapsedSeconds = (currentTime - departureTime) / 1000;
        
        if (elapsedSeconds < 0) return;
        if (!isYesterday) totalTripsCount++;

        const departureHour = parseInt(timeStr.split(':')[0]);
        const demandFactor = getDemandFactor(departureHour, departureDate);
        const startSeed = `${route.id}-${direction}-${dateStr}-${timeStr}-start`;
        const initialPassengers = Math.round(deterministicRandom(startSeed) * 5 * demandFactor);

        // Estimate total trip duration loosely (TRAVEL_TIME + WAIT) * segments
        const totalDuration = (TRAVEL_TIME_PER_SEGMENT + (STOP_WAIT_MIN + STOP_WAIT_MAX) / 2) * (stopsCount - 1);

        // If trip started today or was active at midnight
        let isToday = departureTime >= midnightTime;
        
        // Add boarding passengers
        let totalTripPassengers = initialPassengers;
        for (let i = 0; i < stopsCount - 1; i++) {
           const stopSeed = `${route.id}-${direction}-${dateStr}-${timeStr}-stop-${i+1}`;
           const stopTime = departureTime + (i + 1) * TRAVEL_TIME_PER_SEGMENT * 1000;
           const stopDemand = getDemandFactor(new Date(stopTime).getHours(), new Date(stopTime));
           const on = Math.round(deterministicRandom(stopSeed + "-on") * 5 * stopDemand);
           
           if (stopTime >= midnightTime && stopTime <= currentTime) {
              totalDailyCount += on;
           }
           totalTripPassengers += on;
        }

        if (isToday) totalDailyCount += initialPassengers;

        // Current state
        if (elapsedSeconds >= 0 && elapsedSeconds < totalDuration + 30) {
           activeVehiclesCount++;
           // Progress-based passenger estimation
           const progress = Math.min(1, elapsedSeconds / totalDuration);
           const currentPassengersInVehicle = Math.max(0, Math.round(totalTripPassengers * (1 - progress * 0.8))); // Simple drain model
           currentPassengersCount += currentPassengersInVehicle;
        }
      });
    };

    processTimes(route.times || [], 'gidis', true);
    processTimes(route.returnTimes || [], 'donus', true);
    processTimes(route.times || [], 'gidis', false);
    processTimes(route.returnTimes || [], 'donus', false);
  });

  return { activeVehicles: activeVehiclesCount, currentPassengers: currentPassengersCount, totalDaily: totalDailyCount, totalTrips: totalTripsCount };
}

export function getDeterministicSimulation(currentTime: number, dynamicRoutes: Route[] = [], options: { skipVehicles?: boolean } = {}): { vehicles: SimulatedVehicle[], routeStats: Record<string, any>, globalStats: any } {
  const vehicles: SimulatedVehicle[] = [];
  const routeStats: Record<string, { dailyTotal: number, activeVehicles: number, currentPassengers: number }> = {};
  const now = new Date(currentTime);
  
  // Turkey Date String (YYYY-MM-DD)
  const turkeyDateStr = getTurkeyDateStr(now);

  const routesToUse = dynamicRoutes.length > 0 ? dynamicRoutes : ROUTES_DATA;
  
  const midnightTime = new Date(`${turkeyDateStr}T00:00:00.000+03:00`).getTime();

  // Get yesterday's date string for late night trips
  const yesterday = new Date(now.getTime() - 86400000);
  const yesterdayDateStr = getTurkeyDateStr(yesterday);

  let activeVehiclesCount = 0;
  let currentPassengersCount = 0;
  let totalTripsCount = 0;

  routesToUse.forEach(route => {
    if (!routeStats[route.id]) routeStats[route.id] = { dailyTotal: 0, activeVehicles: 0, currentPassengers: 0 };
    
    const processTimes = (times: string[], direction: 'gidis' | 'donus', isYesterday: boolean = false) => {
      const stops = ALL_ROUTE_STOPS[route.id]?.[direction] || [];
      if (stops.length < 2) return;
      const dateStr = isYesterday ? yesterdayDateStr : turkeyDateStr;

      (times || []).forEach(timeStr => {
        const departureDate = new Date(`${dateStr}T${timeStr}:00.000+03:00`);
        const departureTime = departureDate.getTime();
        const elapsedSeconds = (currentTime - departureTime) / 1000;
        
        // If trip hasn't started yet, skip
        if (elapsedSeconds < 0) return;
        
        // Trip has started or finished today
        if (!isYesterday) {
          totalTripsCount++;
        }
        
        const numSegments = stops.length - 1;
        let accumulatedTime = 0;
        let currentIndex = -1;
        let currentProgress = 0;
        let currentStatus: 'moving' | 'waiting' | 'idle' = 'idle';
        let currentPassengers = 0;
        let vehicleDailyTotal = 0;
        
        // Initial passengers at departure
        const departureHour = parseInt(timeStr.split(':')[0]);
        const demandFactor = getDemandFactor(departureHour, departureDate);
        const startSeed = `${route.id}-${direction}-${dateStr}-${timeStr}-start`;
        const initialPassengers = Math.round(deterministicRandom(startSeed) * 5 * demandFactor);
        currentPassengers = initialPassengers;
        vehicleDailyTotal = initialPassengers;
        
        // Calculate state at midnight if it started yesterday
        if (isYesterday) {
          const secondsToMidnight = (midnightTime - departureTime) / 1000;
          let passengersAtMidnight = initialPassengers;
          let timeAtMidnight = 0;
          let activeAtMidnight = true;
          
          for (let i = 0; i < numSegments; i++) {
            timeAtMidnight += TRAVEL_TIME_PER_SEGMENT;
            const stopSeed = `${route.id}-${direction}-${dateStr}-${timeStr}-stop-${i+1}`;
            const stopTime = departureTime + (timeAtMidnight * 1000);
            const stopDate = new Date(stopTime);
            const stopHour = stopDate.getHours();
            const stopDemand = getDemandFactor(stopHour, stopDate);
            if (secondsToMidnight >= timeAtMidnight) {
               const off = Math.floor(deterministicRandom(stopSeed + "-off") * (passengersAtMidnight * 0.4 + 1));
               const on = Math.round(deterministicRandom(stopSeed + "-on") * 5 * stopDemand);
               passengersAtMidnight = Math.max(0, Math.min(15, passengersAtMidnight - off + on));
            }
            const stopWait = STOP_WAIT_MIN + deterministicRandom(stopSeed) * (STOP_WAIT_MAX - STOP_WAIT_MIN);
            timeAtMidnight += stopWait;
          }
          if (secondsToMidnight > timeAtMidnight + 30) activeAtMidnight = false;
          
          // If vehicle was active at midnight, its passengers at that moment are the "start of day" total
          if (activeAtMidnight && elapsedSeconds >= 0) {
            routeStats[route.id].dailyTotal += passengersAtMidnight;
          }
        } else if (elapsedSeconds >= 0) {
          // Trip started today, all initial passengers count
          routeStats[route.id].dailyTotal += initialPassengers;
        }

        for (let i = 0; i < numSegments; i++) {
          // Travel to next stop
          const segmentTravelTime = TRAVEL_TIME_PER_SEGMENT; 
          
          if (elapsedSeconds < accumulatedTime + segmentTravelTime) {
            currentIndex = i;
            currentProgress = (elapsedSeconds - accumulatedTime) / segmentTravelTime;
            currentStatus = 'moving';
            break;
          }
          
          accumulatedTime += segmentTravelTime;
          
          const stopSeed = `${route.id}-${direction}-${dateStr}-${timeStr}-stop-${i+1}`;
          const stopWait = STOP_WAIT_MIN + deterministicRandom(stopSeed) * (STOP_WAIT_MAX - STOP_WAIT_MIN);
          
          const boardingTime = departureTime + (accumulatedTime * 1000);
          const boardingDate = new Date(boardingTime);
          const stopHour = boardingDate.getHours();
          const stopDemand = getDemandFactor(stopHour, boardingDate);

          const off = Math.floor(deterministicRandom(stopSeed + "-off") * (currentPassengers * 0.4 + 1));
          const on = Math.round(deterministicRandom(stopSeed + "-on") * 5 * stopDemand);
          
          // Boarding counts for today if it happens at or after midnight
          if (elapsedSeconds >= accumulatedTime && boardingTime >= midnightTime) {
            routeStats[route.id].dailyTotal += on;
          }

          currentPassengers = Math.max(0, Math.min(15, currentPassengers - off + on));
          vehicleDailyTotal += on;

          if (elapsedSeconds < accumulatedTime + stopWait) {
            // Vehicle is waiting at this stop
            currentIndex = i + 1;
            currentProgress = 0;
            currentStatus = 'waiting';
            break;
          }
          
          accumulatedTime += stopWait;
        }

        // If we finished the loop and didn't break, the vehicle might be idle or at the last stop
        if (currentIndex === -1 && elapsedSeconds >= 0) {
           if (elapsedSeconds < accumulatedTime + 30) { // Stay 30s at last stop
             currentIndex = stops.length - 1;
             currentProgress = 0;
             currentStatus = 'waiting';
             currentPassengers = 0;
           } else {
             currentStatus = 'idle';
           }
        }

        if (currentStatus !== 'idle' && elapsedSeconds >= 0) {
          activeVehiclesCount++;
          currentPassengersCount += currentPassengers;

          // Add per-route stats
          routeStats[route.id].activeVehicles++;
          routeStats[route.id].currentPassengers += currentPassengers;

          if (!options.skipVehicles) {
            vehicles.push({
              id: `v-${route.id}-${direction}-${timeStr}`,
              routeId: route.id,
              direction,
              index: currentIndex,
              progress: currentProgress,
              passengers: currentPassengers,
              dailyTotal: vehicleDailyTotal,
              waitingUntil: 0, // Not used in deterministic mode but kept for type safety
              status: currentStatus,
              lastLocation: direction === 'gidis' ? 'merkez' : 'varis',
              plate: `78 ${/^\d+$/.test(route.id) ? route.id : 'PL'} ${Math.floor(deterministicRandom(timeStr + route.id) * 900 + 100)}`,
              speed: 1 / (TRAVEL_TIME_PER_SEGMENT * numSegments)
            });
          }
        }
      });
    };

    processTimes(route.times || [], 'gidis', true);
    processTimes(route.returnTimes || [], 'donus', true);
    processTimes(route.times || [], 'gidis', false);
    processTimes(route.returnTimes || [], 'donus', false);
  });

  const globalStats = {
    activeVehicles: activeVehiclesCount,
    currentPassengers: currentPassengersCount,
    totalDaily: Object.values(routeStats).reduce((sum, s) => sum + s.dailyTotal, 0),
    totalTrips: totalTripsCount
  };

  return { vehicles, routeStats, globalStats };
}

export function getDeterministicHistory(endTime: number, timeframe: 'hourly' | 'daily' | 'monthly' = 'hourly', dynamicRoutes: Route[] = [], selectedRouteId?: string | null): any[] {
  const history: any[] = [];
  let hours = 24 * 7; // Default to 7 days for hourly to allow navigation
  let stepMs = 30 * 60 * 1000; // 30 minute steps

  if (timeframe === 'daily') {
    hours = 24 * 30; // 30 days for daily view (approx 4 weeks)
    stepMs = 6 * 60 * 60 * 1000; // 6 hour steps
  } else if (timeframe === 'monthly') {
    hours = 24 * 365; // 1 year for monthly view
    stepMs = 24 * 60 * 60 * 1000; // 24 hour steps
  }

  const startTime = endTime - (hours * 60 * 60 * 1000);

  for (let t = startTime; t <= endTime; t += stepMs) {
    const { routeStats, globalStats } = getDeterministicSimulation(t, dynamicRoutes, { skipVehicles: true });
    const { activeVehicles, currentPassengers, totalDaily, totalTrips } = globalStats;
    const date = new Date(t);
    
    const statsAttrs = (selectedRouteId && routeStats[selectedRouteId]) ? routeStats[selectedRouteId] : { activeVehicles, currentPassengers, totalDaily, totalTrips };
    
    let timeLabel = '';
    if (timeframe === 'hourly') {
      timeLabel = date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
    } else if (timeframe === 'daily') {
      timeLabel = date.toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' });
    } else {
      timeLabel = date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' });
    }
    
    history.push({
      timestamp: t,
      timeLabel,
      ...statsAttrs
    });
  }

  return history;
}
