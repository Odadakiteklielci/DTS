import * as React from 'react';
import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  X, 
  RefreshCw, 
  ChevronLeft, 
  ChevronRight, 
  Loader2, 
  TrendingUp, 
  TrendingDown, 
  Minus,
  BarChart3
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ReferenceLine 
} from 'recharts';

interface StatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'activeVehicles' | 'currentPassengers' | 'totalDaily';
  data: any[];
  timeframe: 'hourly' | 'daily' | 'monthly';
  setTimeframe: (t: 'hourly' | 'daily' | 'monthly') => void;
  onRefresh?: () => Promise<void>;
  selectedRouteId?: string | null;
}

export const StatsModal = ({ isOpen, onClose, type, data, timeframe, setTimeframe, onRefresh, selectedRouteId }: StatsModalProps) => {
  const [pageOffset, setPageOffset] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const titles = {
    activeVehicles: selectedRouteId ? `${selectedRouteId} Hattı Aktif Araç İstatistiği` : 'Genel Aktif Araç İstatistiği',
    currentPassengers: selectedRouteId ? `${selectedRouteId} Hattı Anlık Yolcu İstatistiği` : 'Genel Anlık Yolcu İstatistiği',
    totalDaily: selectedRouteId ? `${selectedRouteId} Hattı Günlük Toplam Yolcu` : 'Genel Günlük Toplam Yolcu'
  };

  const colors = {
    activeVehicles: '#6366f1',
    currentPassengers: '#f59e0b',
    totalDaily: '#10b981'
  };

  // Reset pageOffset when timeframe changes
  useEffect(() => {
    setPageOffset(0);
  }, [timeframe]);

  // Delayed render to prevent Recharts width/height warnings during modal animation
  useEffect(() => {
    const timer = setTimeout(() => setIsReady(true), 500);
    return () => {
      clearTimeout(timer);
      setIsReady(false);
    };
  }, [isOpen]);

  // Group data into pages based on timeframe
  const pages = React.useMemo(() => {
    const grouped: Record<string, any[]> = {};
    
    data.forEach(d => {
      const date = new Date(d.timestamp);
      let key = '';
      if (timeframe === 'hourly') {
        key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(date); // YYYY-MM-DD
      } else if (timeframe === 'daily') {
        // Group by week for daily view to allow "previous week" navigation
        const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
        const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
        const weekNum = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
        key = `${date.getFullYear()}-W${weekNum}`;
      } else {
        // Group by month for monthly view
        const parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Europe/Istanbul' }).formatToParts(date);
        const year = parts.find(p => p.type === 'year')?.value;
        const month = parts.find(p => p.type === 'month')?.value;
        key = `${year}-${month}`;
      }
      
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(d);
    });
    
    // Sort keys descending (most recent first)
    return Object.keys(grouped).sort().reverse().map(key => grouped[key]);
  }, [data, timeframe]);

  // Aggregate and Slice data based on timeframe and pageOffset
  const getChartData = () => {
    let currentPageData = pages[pageOffset] || [];
    if (currentPageData.length === 0) return [];

    const dataToProcess = timeframe === 'hourly' ? currentPageData : currentPageData;

    if (timeframe === 'hourly') {
      // Sort ascending for the chart
      const sorted = [...dataToProcess].sort((a, b) => a.timestamp - b.timestamp);
      return sorted.map((d, i, arr) => {
        const date = new Date(d.timestamp);
        const prevPoint = i > 0 ? arr[i-1] : null;
        const prevValue = prevPoint ? prevPoint[type] : d[type];
        
        return {
          name: date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }),
          value: d[type],
          diff: d[type] - prevValue,
          fullDate: date.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' }),
          hour: date.getHours()
        };
      });
    } else if (timeframe === 'daily') {
      const daily: Record<string, any> = {};
      dataToProcess.forEach(d => {
        const dateObj = new Date(d.timestamp);
        const dateKey = dateObj.toLocaleDateString('tr-TR');
        if (!daily[dateKey]) {
          const shortDate = dateObj.getDate().toString().padStart(2, '0') + '.' + (dateObj.getMonth() + 1).toString().padStart(2, '0');
          daily[dateKey] = { name: shortDate, fullDate: dateKey, value: 0, count: 0, timestamp: dateObj.getTime() };
        }
        if (type === 'totalDaily') {
          if (!daily[dateKey].lastTimestamp || dateObj.getTime() > daily[dateKey].lastTimestamp) {
            daily[dateKey].value = d[type];
            daily[dateKey].lastTimestamp = dateObj.getTime();
          }
        } else {
          daily[dateKey].value += d[type];
          daily[dateKey].count++;
        }
      });
      
      const sorted = Object.values(daily).sort((a, b) => a.timestamp - b.timestamp);
      return sorted.map((d, i) => {
        const val = d.count > 0 ? Math.round(d.value / d.count) : d.value;
        const prevValue = i > 0 ? (sorted[i-1].count > 0 ? Math.round(sorted[i-1].value / sorted[i-1].count) : sorted[i-1].value) : val;
        return {
          ...d,
          value: val,
          diff: val - prevValue,
          isWorkingHour: true
        };
      });
    } else {
      const monthly: Record<string, any> = {};
      dataToProcess.forEach(d => {
        const dateObj = new Date(d.timestamp);
        const dateKey = (dateObj.getMonth() + 1).toString().padStart(2, '0') + '/' + dateObj.getFullYear();
        if (!monthly[dateKey]) {
          monthly[dateKey] = { name: dateKey, fullDate: dateKey, value: 0, count: 0, timestamp: dateObj.getTime() };
        }
        if (type === 'totalDaily') {
          monthly[dateKey].value += d[type];
        } else {
          monthly[dateKey].value += d[type];
          monthly[dateKey].count++;
        }
      });
      
      const sorted = Object.values(monthly).sort((a, b) => a.timestamp - b.timestamp);
      return sorted.map((d, i) => {
        const val = d.count > 0 ? Math.round(d.value / d.count) : d.value;
        const prevValue = i > 0 ? (sorted[i-1].count > 0 ? Math.round(sorted[i-1].value / sorted[i-1].count) : sorted[i-1].value) : val;
        return {
          ...d,
          value: val,
          diff: val - prevValue
        };
      });
    }
  };

  const chartData = getChartData();
  const statsData = chartData;

  const getRangeText = () => {
    if (pages.length === 0 || !pages[pageOffset]) return '';
    const firstPoint = pages[pageOffset][0];
    const lastPoint = pages[pageOffset][pages[pageOffset].length - 1];
    const startDate = new Date(firstPoint.timestamp);
    const endDate = new Date(lastPoint.timestamp);
    
    if (timeframe === 'hourly') {
      return startDate.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } else if (timeframe === 'daily') {
      return `${startDate.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit' })} - ${endDate.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' })}`;
    } else {
      return startDate.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
    }
  };

  const units = {
    activeVehicles: 'Araç',
    currentPassengers: 'Yolcu',
    totalDaily: 'Yolcu'
  };

  const canGoNext = () => {
    return (pageOffset + 1) < pages.length;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="bg-white w-full max-w-4xl rounded-[2rem] md:rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col h-[95vh] md:h-auto md:max-h-[95vh]"
      >
        <div className="p-3 md:p-6 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
          <div>
            <h2 className="text-base md:text-xl font-black text-gray-900 leading-tight">{titles[type]}</h2>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <p className="text-[10px] md:text-xs text-gray-400 font-bold uppercase tracking-wider">Canlı Veri Analizi</p>
              <button 
                onClick={async () => {
                  if (onRefresh) {
                    setIsRefreshing(true);
                    try {
                      await onRefresh();
                    } finally {
                      setIsRefreshing(false);
                    }
                  }
                }}
                className={`ml-2 p-1 hover:bg-gray-100 rounded-lg transition-all ${isRefreshing ? 'animate-spin text-indigo-500' : 'text-gray-300'}`}
                title="Verileri Yenile"
              >
                <RefreshCw size={12} />
              </button>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-0 flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="px-3 py-2 md:px-6 md:py-4 border-b border-gray-50 space-y-2 md:space-y-4 shrink-0">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 md:gap-4">
              <div className="flex gap-1 p-1 bg-gray-100/80 rounded-xl w-full md:w-fit">
                {(['hourly', 'daily', 'monthly'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTimeframe(t)}
                    className={`flex-1 md:flex-none px-4 py-1.5 rounded-lg text-[11px] md:text-xs font-black transition-all uppercase tracking-wider ${
                      timeframe === t 
                        ? 'bg-white text-indigo-600 shadow-sm' 
                        : 'text-gray-400 hover:text-gray-600'
                    }`}
                  >
                    {t === 'hourly' ? '1G' : t === 'daily' ? '1H' : '1A'}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between md:justify-end gap-3 w-full md:w-auto">
                <div className="flex items-center gap-1 bg-gray-50 rounded-lg p-0.5">
                  <button 
                    onClick={() => setPageOffset(prev => prev + 1)}
                    disabled={!canGoNext()}
                    className="p-1.5 hover:bg-white hover:shadow-sm rounded-md disabled:opacity-20 transition-all"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => setPageOffset(prev => Math.max(0, prev - 1))}
                    disabled={pageOffset === 0}
                    className="p-1.5 hover:bg-white hover:shadow-sm rounded-md disabled:opacity-20 transition-all"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="text-right">
                  <p className="text-[10px] font-black text-gray-700">{getRangeText() || '...'}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="w-full relative bg-white overflow-hidden h-[300px] md:h-[400px] border-y border-gray-50">
            {!isReady ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Veriler Hazırlanıyor...</p>
              </div>
            ) : statsData.length > 0 ? (
              <div className="w-full h-full p-4" key={`${type}-${timeframe}-${pageOffset}-${statsData.length}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart 
                    data={statsData} 
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={colors[type]} stopOpacity={0.3}/>
                        <stop offset="95%" stopColor={colors[type]} stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="name" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 10, fontWeight: 600, fill: '#64748b' }}
                      minTickGap={30}
                      dy={10}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 10, fontWeight: 600, fill: '#64748b' }}
                      hide={false}
                    />
                    <Tooltip 
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const d = payload[0].payload;
                          return (
                            <div className="bg-white/95 backdrop-blur-md border border-gray-100 p-3 rounded-2xl shadow-xl">
                              <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">{d.fullDate}</p>
                              <div className="flex items-center gap-2">
                                <span className="text-lg font-black text-gray-900">{payload[0].value}</span>
                                <span className="text-[10px] font-bold text-gray-400 uppercase">{units[type]}</span>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="value" 
                      stroke={colors[type]} 
                      strokeWidth={4} 
                      fillOpacity={1} 
                      fill="url(#colorValue)" 
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-gray-300" />
                </div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Bu dönem için veri bulunamadı</p>
              </div>
            )}
          </div>

          <div className="p-3 md:p-6 bg-gray-50/50 border-t border-gray-100 shrink-0">
            <div className="grid grid-cols-3 gap-2 md:gap-4">
              <div className="bg-white p-2 md:p-4 rounded-xl md:rounded-2xl border border-black/5 shadow-sm">
                <p className="text-[8px] md:text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Ortalama</p>
                <div className="flex items-baseline gap-1">
                  <p className="text-sm md:text-xl font-black text-gray-900">
                    {statsData.length > 0 ? Math.round(statsData.reduce((sum, d) => sum + d.value, 0) / statsData.length) : 0}
                  </p>
                  <span className="text-[8px] md:text-[10px] font-bold text-gray-400 uppercase">{units[type]}</span>
                </div>
              </div>
              <div className="bg-white p-2 md:p-4 rounded-xl md:rounded-2xl border border-black/5 shadow-sm">
                <p className="text-[8px] md:text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">En Yüksek</p>
                <div className="flex items-baseline gap-1">
                  <p className="text-sm md:text-xl font-black text-emerald-600">
                    {statsData.length > 0 ? Math.max(...statsData.map(d => d.value)) : 0}
                  </p>
                  <span className="text-[8px] md:text-[10px] font-bold text-gray-400 uppercase">{units[type]}</span>
                </div>
              </div>
              <div className="bg-white p-2 md:p-4 rounded-xl md:rounded-2xl border border-black/5 shadow-sm">
                <p className="text-[8px] md:text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">En Düşük</p>
                <div className="flex items-baseline gap-1">
                  <p className="text-sm md:text-xl font-black text-amber-600">
                    {statsData.length > 0 ? Math.min(...statsData.map(d => d.value)) : 0}
                  </p>
                  <span className="text-[8px] md:text-[10px] font-bold text-gray-400 uppercase">{units[type]}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
