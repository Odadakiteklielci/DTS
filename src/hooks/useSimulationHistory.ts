import { useRef, useCallback } from 'react';

export interface HistoryPoint {
  timestamp: number;
  activeVehicles: number;
  currentPassengers: number;
  totalDaily: number;
  routeStats?: Record<string, {
    dailyTotal: number;
    activeVehicles: number;
    currentPassengers: number;
  }>;
}

const MAX_POINTS = 500;
const RECORD_INTERVAL_MS = 2 * 60 * 1000;

export function useSimulationHistory() {
  const bufferRef = useRef<HistoryPoint[]>([]);
  const lastRecordedRef = useRef<number>(0);

  const recordPoint = useCallback((
    globalStats: { activeVehicles: number; currentPassengers: number; totalDaily: number },
    routeStats?: Record<string, any>
  ) => {
    const now = Date.now();
    if (now - lastRecordedRef.current < RECORD_INTERVAL_MS) return;
    lastRecordedRef.current = now;

    const point: HistoryPoint = {
      timestamp: now,
      activeVehicles: globalStats.activeVehicles,
      currentPassengers: globalStats.currentPassengers,
      totalDaily: globalStats.totalDaily,
      routeStats,
    };

    const buf = bufferRef.current;
    buf.push(point);
    if (buf.length > MAX_POINTS) buf.splice(0, buf.length - MAX_POINTS);
  }, []);

  const getHistory = useCallback((
    timeframe: 'hourly' | 'daily' | 'monthly',
    selectedRouteId?: string | null
  ): HistoryPoint[] => {
    const now = Date.now();
    const windowMs =
      timeframe === 'hourly'  ? 7  * 24 * 60 * 60 * 1000 :
      timeframe === 'daily'   ? 30 * 24 * 60 * 60 * 1000 :
                                365 * 24 * 60 * 60 * 1000;

    const cutoff = now - windowMs;
    const realPoints = bufferRef.current.filter(p => p.timestamp >= cutoff);

    // Always provide at least some points for a good chart
    const backfill = buildDeterministicBackfill(timeframe, now);
    
    // Merge real points into backfill, replacing overlapping timestamps
    const combinedMap = new Map<number, HistoryPoint>();
    backfill.forEach(p => combinedMap.set(p.timestamp, p));
    realPoints.forEach(p => {
      // Find closest backfill point or just add
      combinedMap.set(p.timestamp, p);
    });

    const combined = Array.from(combinedMap.values()).sort((a, b) => a.timestamp - b.timestamp);

    if (selectedRouteId) {
      return combined.map(p => {
        const rs = p.routeStats?.[selectedRouteId];
        return {
          ...p,
          activeVehicles:    rs?.activeVehicles    ?? Math.round(p.activeVehicles * 0.12),
          currentPassengers: rs?.currentPassengers ?? Math.round(p.currentPassengers * 0.12),
          totalDaily:        rs?.dailyTotal        ?? Math.round(p.totalDaily * 0.08),
        };
      });
    }

    return combined;
  }, []);

  return { recordPoint, getHistory };
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(31, h) + s.charCodeAt(i) | 0;
  return Math.abs(h);
}
function dRand(seed: string) { return (hash(seed) % 1000) / 1000; }

function getDemand(istHour: number, dow: number): number {
  const base =
    (istHour >= 7  && istHour <= 9)  ? 2.2 :
    (istHour >= 17 && istHour <= 19) ? 2.8 :
    (istHour >= 12 && istHour <= 14) ? 1.5 :
    (istHour >= 22 || istHour < 6)   ? 0.2 : 1.0;
  const dayF = dow === 0 ? 0.55 : dow === 6 ? 0.85 : 1.0;
  return base * dayF;
}

function buildDeterministicBackfill(
  timeframe: 'hourly' | 'daily' | 'monthly',
  now: number
): HistoryPoint[] {
  const stepMs =
    timeframe === 'hourly'  ? 30 * 60 * 1000 :
    timeframe === 'daily'   ?  6 * 60 * 60 * 1000 :
                              24 * 60 * 60 * 1000;
  const windowMs =
    timeframe === 'hourly'  ?  7 * 24 * 60 * 60 * 1000 :
    timeframe === 'daily'   ? 30 * 24 * 60 * 60 * 1000 :
                             365 * 24 * 60 * 60 * 1000;

  const points: HistoryPoint[] = [];
  // Use a fixed offset for Istanbul (UTC+3)
  const IST_OFFSET = 3 * 60 * 60 * 1000;

  // Track cumulative total per day to ensure it only increases
  let currentDayTotal = 0;
  let lastDayKey = "";

  for (let t = now - windowMs; t <= now - stepMs; t += stepMs) {
    const istDate = new Date(t + IST_OFFSET);
    const istHour = istDate.getUTCHours();
    const dow = istDate.getUTCDay();
    const dayKey = istDate.getUTCFullYear() + "-" + istDate.getUTCMonth() + "-" + istDate.getUTCDate();
    
    // Reset cumulative total at the start of a new day
    if (dayKey !== lastDayKey) {
      currentDayTotal = 0;
      lastDayKey = dayKey;
    }

    const demand = getDemand(istHour, dow);
    const seed = String(Math.floor(t / stepMs));
    const operating = istHour >= 6 && istHour <= 23;

    const activeVehicles    = operating ? Math.round((1450 + dRand(seed + 'a') * 100) * (demand > 1 ? 1 : demand)) : 0;
    const currentPassengers = operating ? Math.round((1700 + dRand(seed + 'p') * 200) * (demand > 1 ? 1.1 : demand)) : 0;
    
    // Increment total daily based on demand and operating hours
    if (operating) {
      // Add much more realistic "new" daily passengers to match the 180k+ scale
      // The real simulation has ~50 routes with many trips and stops
      const incrementalPassengers = Math.round((4500 + dRand(seed + 't') * 2000) * demand);
      currentDayTotal += incrementalPassengers;
    }
    
    points.push({ 
      timestamp: t, 
      activeVehicles, 
      currentPassengers, 
      totalDaily: currentDayTotal 
    });
  }
  return points;
}
