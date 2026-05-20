
import busStopsData from '../duraklar_full_temiz.json';
import hatlarData from '../hatlar_duzeltilmis_final.json';
import { Route, SimulatedVehicle } from '../types';

export const BUS_STOPS = busStopsData.map(stop => ({
  id: stop.kod.trim().toUpperCase(),
  name: stop.ad,
  lat: stop.enlem,
  lng: stop.boylam
}));

export const ROUTES_DATA: Route[] = hatlarData.hatlar.map(hat => {
  const times = [];
  // Gidiş saatleri: 07:00 - 23:00 arası her 30 dakikada bir
  for (let h = 7; h <= 23; h++) {
    times.push(`${h.toString().padStart(2, '0')}:00`);
    if (h < 23) times.push(`${h.toString().padStart(2, '0')}:30`);
  }
  
  const returnTimes = [];
  // Dönüş saatleri: 07:15 - 23:15 arası her 30 dakikada bir (15 dk ofsetli)
  for (let h = 7; h <= 23; h++) {
    returnTimes.push(`${h.toString().padStart(2, '0')}:15`);
    if (h < 23) returnTimes.push(`${h.toString().padStart(2, '0')}:45`);
  }
  returnTimes.push("00:00");

  return {
    id: hat.hat_no,
    name: hat.hat_isim,
    stops: (hat.gidis_duraklari || []).map((s: string) => s.trim().toUpperCase()),
    returnStops: (hat.donus_duraklari || []).map((s: string) => s.trim().toUpperCase()),
    prices: hat.ucretler,
    times,
    returnTimes,
    targetTravelTime: 45
  };
});

export const ALL_ROUTE_STOPS: Record<string, { gidis: [number, number][], donus: [number, number][] }> = {};
ROUTES_DATA.forEach(route => {
  const getCoords = (stops: string[]) => stops
    .map(id => BUS_STOPS.find(s => s.id.toLowerCase() === id.toLowerCase()))
    .filter((s): s is typeof BUS_STOPS[0] => !!s)
    .map(s => [s.lat, s.lng] as [number, number]);
  
  ALL_ROUTE_STOPS[route.id] = {
    gidis: getCoords(route.stops),
    donus: getCoords(route.returnStops || [])
  };
});

export type { Route, SimulatedVehicle };
