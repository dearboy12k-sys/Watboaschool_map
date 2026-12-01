import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Home,
  LampFloor,
  MapPin,
  Moon,
  RotateCw,
  Search,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import {
  SCHOOL_LOCATIONS,
  SCHOOL_NAME,
  SchoolLocation,
  ZONES,
  ZoneId,
} from './data/locations';
import { SchoolScene } from './scene/SchoolScene';

function formatThaiTime(hour: number): { clock: string; period: string; isNight: boolean } {
  const normalized = ((hour % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  const clock = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} น.`;

  if (normalized >= 5.5 && normalized < 9) {
    return { clock, period: 'ช่วงเช้า', isNight: normalized < 6.2 };
  }
  if (normalized >= 9 && normalized < 16) {
    return { clock, period: 'กลางวัน', isNight: false };
  }
  if (normalized >= 16 && normalized < 18.75) {
    return { clock, period: 'ช่วงเย็น', isNight: normalized > 17.5 };
  }
  return { clock, period: 'กลางคืน', isNight: true };
}

const TIME_PRESETS = [
  { label: 'เช้า', hour: 7.5, icon: Sunrise },
  { label: 'กลางวัน', hour: 12.0, icon: Sun },
  { label: 'เย็น', hour: 17.75, icon: Sunset },
  { label: 'กลางคืน', hour: 21.0, icon: Moon },
] as const;

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SchoolScene | null>(null);
  const labelRefs = useRef<Map<string, HTMLElement>>(new Map());

  const [selectedLocation, setSelectedLocation] = useState<SchoolLocation | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<number>(10.5);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [leftMenuOpen, setLeftMenuOpen] = useState<boolean>(true);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(true);
  const [activeZoneFilter, setActiveZoneFilter] = useState<ZoneId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [contextLost, setContextLost] = useState<boolean>(false);

  const timeInfo = useMemo(() => formatThaiTime(timeOfDay), [timeOfDay]);
  const isNightTheme = timeInfo.isNight;

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = new SchoolScene(mount, {
      onSelectLocation: (loc) => {
        setSelectedLocation(loc);
      },
      onHoverLocation: (id) => {
        setHoveredId(id);
      },
      onContextLost: (lost) => {
        setContextLost(lost);
      },
    });

    controller.setLabelMap(labelRefs.current);
    sceneRef.current = controller;

    return () => {
      controller.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setTimeOfDay(timeOfDay);
  }, [timeOfDay]);

  useEffect(() => {
    sceneRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  const handleSelectLocation = useCallback((loc: SchoolLocation) => {
    setSelectedLocation(loc);
    sceneRef.current?.flyToLocation(loc);
  }, []);

  const handleResetOverview = useCallback(() => {
    setSelectedLocation(null);
    sceneRef.current?.resetOverview();
  }, []);

  const handleStepLocation = useCallback(
    (delta: number) => {
      if (!selectedLocation) {
        handleSelectLocation(SCHOOL_LOCATIONS[0]);
        return;
      }
      const idx = SCHOOL_LOCATIONS.findIndex((l) => l.id === selectedLocation.id);
      const nextIdx = (idx + delta + SCHOOL_LOCATIONS.length) % SCHOOL_LOCATIONS.length;
      handleSelectLocation(SCHOOL_LOCATIONS[nextIdx]);
    },
    [selectedLocation, handleSelectLocation]
  );

  const filteredZones = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ZONES.filter((z) => activeZoneFilter === 'all' || z.id === activeZoneFilter)
      .map((zone) => ({
        zone,
        items: SCHOOL_LOCATIONS.filter(
          (loc) =>
            loc.zone === zone.id &&
            (q === '' ||
              loc.name.toLowerCase().includes(q) ||
              loc.shortName.toLowerCase().includes(q))
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [activeZoneFilter, searchQuery]);

  const zoneMetaById = useMemo(() => {
    const map = new Map<ZoneId, (typeof ZONES)[number]>();
    ZONES.forEach((z) => map.set(z.id, z));
    return map;
  }, []);

  const surfaceClass = isNightTheme
    ? 'bg-slate-900/94 text-slate-100 border-slate-700/90 shadow-xl'
    : 'bg-white/95 text-slate-800 border-slate-200/90 shadow-lg';

  const mutedTextClass = isNightTheme ? 'text-slate-400' : 'text-slate-500';
  const subtleBgClass = isNightTheme ? 'bg-slate-800/90' : 'bg-slate-100';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-sky-200">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/90 text-white p-6">
          <div className="max-w-md rounded-xl border border-slate-700 bg-slate-800 p-6 text-center">
            <h2 className="text-lg font-semibold mb-2">การแสดงผล 3 มิติถูกหยุดชั่วคราว</h2>
            <p className="text-sm text-slate-300 mb-4">
              กรุณารีเฟรชหน้าเว็บเพื่อโหลดแผนที่ 3 มิติอีกครั้ง
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-500 transition-colors"
            >
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      )}

      {/* Floating 3D Thai Building Labels */}
      <div
        className={`absolute inset-0 z-10 pointer-events-none overflow-hidden transition-opacity duration-200 ${
          showLabels ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden={!showLabels}
      >
        {SCHOOL_LOCATIONS.map((loc) => {
          const isSelected = selectedLocation?.id === loc.id;
          const isHovered = hoveredId === loc.id;
          const zoneMeta = zoneMetaById.get(loc.zone);
          return (
            <button
              key={loc.id}
              ref={(el) => {
                if (el) labelRefs.current.set(loc.id, el);
                else labelRefs.current.delete(loc.id);
              }}
              type="button"
              onClick={() => handleSelectLocation(loc)}
              style={{
                opacity: 0,
                willChange: 'transform, opacity',
              }}
              className={`absolute top-0 left-0 px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer flex items-center gap-1.5 shadow-md focus-visible:outline-2 focus-visible:outline-sky-500 ${
                isSelected
                  ? 'bg-sky-600 text-white border-sky-400 z-20 scale-105'
                  : isHovered
                    ? isNightTheme
                      ? 'bg-slate-800 text-amber-300 border-amber-400 z-20'
                      : 'bg-amber-50 text-slate-900 border-amber-400 z-20'
                    : isNightTheme
                      ? 'bg-slate-900/92 text-slate-100 border-slate-600 hover:border-sky-400'
                      : 'bg-white/95 text-slate-800 border-slate-200 hover:border-sky-500'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor: isSelected ? '#fde047' : zoneMeta?.accentHex ?? '#0284c7',
                }}
              />
              <span>{loc.shortName}</span>
            </button>
          );
        })}
      </div>

      {/* Top Header Bar */}
      <header className="absolute top-3 left-3 right-3 z-20 pointer-events-none flex items-center justify-between gap-3">
        <div
          className={`pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-xl border ${surfaceClass}`}
        >
          <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold leading-tight truncate">
              {SCHOOL_NAME}
            </h1>
            <p className={`text-xs truncate ${mutedTextClass}`}>
              แผนที่ 3 มิติ · 25 จุดสำคัญ · คลิกป้ายชื่อหรืออาคารเพื่อซูมดู
            </p>
          </div>
        </div>

        <div
          className={`pointer-events-auto flex items-center gap-1.5 p-1.5 rounded-xl border ${surfaceClass}`}
        >
          <button
            type="button"
            onClick={handleResetOverview}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              selectedLocation === null
                ? 'bg-sky-600 text-white'
                : isNightTheme
                  ? 'text-slate-200 hover:bg-slate-800'
                  : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>ภาพรวม</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              showLabels
                ? isNightTheme
                  ? 'bg-slate-800 text-sky-300'
                  : 'bg-sky-50 text-sky-700'
                : isNightTheme
                  ? 'text-slate-400 hover:bg-slate-800'
                  : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">ป้ายชื่อ</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              autoRotate
                ? 'bg-amber-500 text-white'
                : isNightTheme
                  ? 'text-slate-300 hover:bg-slate-800'
                  : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">หมุนรอบ</span>
          </button>
        </div>
      </header>

      {/* Left Menu: Building & Zone Directory */}
      <aside className="absolute top-20 left-3 bottom-4 z-20 pointer-events-none flex items-start">
        {leftMenuOpen ? (
          <div
            className={`pointer-events-auto w-72 max-h-full flex flex-col rounded-xl border overflow-hidden ${surfaceClass}`}
          >
            {/* Menu Header */}
            <div
              className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
                isNightTheme ? 'border-slate-700/80' : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-sky-600 shrink-0" />
                <span className="text-sm font-bold truncate">รายการอาคารและสถานที่</span>
              </div>
              <button
                type="button"
                onClick={() => setLeftMenuOpen(false)}
                title="ซ่อนเมนูด้านซ้าย"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isNightTheme ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            {/* Search & Zone Filter */}
            <div
              className={`p-3 space-y-2.5 border-b ${
                isNightTheme ? 'border-slate-700/80' : 'border-slate-200/80'
              }`}
            >
              <div className="relative">
                <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedTextClass}`} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่ออาคารหรือสถานที่..."
                  className={`w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border outline-none transition-colors ${
                    isNightTheme
                      ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-sky-500'
                      : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-sky-500'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className={`absolute right-2 top-1/2 -translate-y-1/2 ${mutedTextClass} hover:text-slate-700 cursor-pointer`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className={`grid grid-cols-3 gap-1 p-1 rounded-lg ${subtleBgClass}`}>
                <button
                  type="button"
                  onClick={() => setActiveZoneFilter('all')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    activeZoneFilter === 'all'
                      ? isNightTheme
                        ? 'bg-slate-700 text-white'
                        : 'bg-white text-slate-900 shadow-xs'
                      : `${mutedTextClass} hover:text-sky-600`
                  }`}
                >
                  ทั้งหมด
                </button>
                {ZONES.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setActiveZoneFilter(z.id)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap truncate ${
                      activeZoneFilter === z.id
                        ? isNightTheme
                          ? 'bg-slate-700 text-white'
                          : 'bg-white text-slate-900 shadow-xs'
                        : `${mutedTextClass} hover:text-sky-600`
                    }`}
                  >
                    {z.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Location List */}
            <div className="flex-1 overflow-y-auto campus-scroll p-2.5 space-y-3">
              {filteredZones.length === 0 ? (
                <div className={`py-8 text-center text-xs ${mutedTextClass}`}>
                  ไม่พบสถานที่ที่ค้นหา
                </div>
              ) : (
                filteredZones.map(({ zone, items }) => (
                  <div key={zone.id} className="space-y-1">
                    <div className="px-2 py-1 flex items-center justify-between text-[11px] font-bold">
                      <span className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: zone.accentHex }}
                        />
                        <span>{zone.label}</span>
                      </span>
                      <span className={`tabular-nums ${mutedTextClass}`}>{items.length}</span>
                    </div>

                    <div className="space-y-0.5">
                      {items.map((loc) => {
                        const active = selectedLocation?.id === loc.id;
                        return (
                          <button
                            key={loc.id}
                            type="button"
                            onClick={() => handleSelectLocation(loc)}
                            className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                              active
                                ? 'bg-sky-600 text-white font-semibold'
                                : isNightTheme
                                  ? 'text-slate-200 hover:bg-slate-800'
                                  : 'text-slate-700 hover:bg-sky-50 hover:text-sky-800'
                            }`}
                          >
                            <MapPin
                              className={`w-3.5 h-3.5 shrink-0 ${
                                active ? 'text-amber-300' : mutedTextClass
                              }`}
                            />
                            <span className="truncate">{loc.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setLeftMenuOpen(true)}
            className={`pointer-events-auto px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${surfaceClass}`}
          >
            <Compass className="w-4 h-4 text-sky-600" />
            <span>รายชื่ออาคาร</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </aside>

      {/* Right Control Panel: Day / Night Time Slider */}
      <aside className="absolute top-20 right-3 z-20 pointer-events-none flex flex-col items-end">
        {rightPanelOpen ? (
          <div className={`pointer-events-auto w-64 rounded-xl border p-3.5 space-y-3 ${surfaceClass}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {timeInfo.isNight ? (
                  <Moon className="w-4 h-4 text-amber-400" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
                <span className="text-xs font-bold">เวลา กลางวัน / กลางคืน</span>
              </div>
              <button
                type="button"
                onClick={() => setRightPanelOpen(false)}
                title="พับแถบเวลา"
                className={`p-1 rounded-lg transition-colors cursor-pointer ${
                  isNightTheme ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className={`rounded-lg px-3 py-2 flex items-baseline justify-between ${subtleBgClass}`}>
              <span className="text-base font-bold tabular-nums">{timeInfo.clock}</span>
              <span className={`text-xs font-medium ${mutedTextClass}`}>{timeInfo.period}</span>
            </div>

            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={24}
                step={0.25}
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(parseFloat(e.target.value))}
                aria-label="ปรับเวลากลางวันและกลางคืน"
                className="w-full time-slider"
              />
              <div className={`flex justify-between text-[10px] tabular-nums ${mutedTextClass}`}>
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>24:00</span>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-4 gap-1">
              {TIME_PRESETS.map((preset) => {
                const Icon = preset.icon;
                const isClose = Math.abs(timeOfDay - preset.hour) < 0.8;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setTimeOfDay(preset.hour)}
                    className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                      isClose
                        ? 'bg-sky-600 text-white'
                        : isNightTheme
                          ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>

            <div
              className={`pt-2 border-t flex items-center justify-between text-xs ${
                isNightTheme ? 'border-slate-700/80' : 'border-slate-200/80'
              } ${mutedTextClass}`}
            >
              <span className="flex items-center gap-1.5">
                <LampFloor className="w-3.5 h-3.5 text-amber-500" />
                <span>ไฟอาคารและไฟถนน</span>
              </span>
              <span
                className={`font-semibold ${
                  timeInfo.isNight ? 'text-amber-400' : mutedTextClass
                }`}
              >
                {timeInfo.isNight ? 'เปิดสว่าง' : 'ปิด (กลางวัน)'}
              </span>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setRightPanelOpen(true)}
            className={`pointer-events-auto px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${surfaceClass}`}
          >
            {timeInfo.isNight ? (
              <Moon className="w-4 h-4 text-amber-400" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500" />
            )}
            <span className="tabular-nums">{timeInfo.clock}</span>
          </button>
        )}
      </aside>

      {/* Bottom Center Selected Location Card */}
      {selectedLocation && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[min(540px,92vw)]">
          <div className={`pointer-events-auto rounded-xl border p-4 ${surfaceClass}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className={`text-xs font-medium flex items-center gap-1.5 ${mutedTextClass}`}>
                  <span>{zoneMetaById.get(selectedLocation.zone)?.label}</span>
                  <span aria-hidden="true">·</span>
                  <span>โรงเรียนหวัดบ่อ(นันทวิทยา)นครปากเกร็ด ๑</span>
                </div>
                <h2 className="text-base sm:text-lg font-bold mt-0.5 leading-snug">
                  {selectedLocation.name}
                </h2>
                <p className={`text-xs sm:text-sm mt-1 leading-relaxed ${mutedTextClass}`}>
                  {selectedLocation.description}
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetOverview}
                title="ปิดรายละเอียดและกลับภาพรวม"
                className={`p-1.5 rounded-lg shrink-0 transition-colors cursor-pointer ${
                  isNightTheme ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`mt-3 pt-3 border-t flex items-center justify-between gap-2 ${
                isNightTheme ? 'border-slate-700/80' : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStepLocation(-1)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                    isNightTheme
                      ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>ก่อนหน้า</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStepLocation(1)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                    isNightTheme
                      ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>ถัดไป</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleResetOverview}
                className="px-3.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Home className="w-3.5 h-3.5" />
                <span>กลับภาพรวม</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Bottom Helper Hint when no building selected */}
      {!selectedLocation && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none hidden md:block">
          <div
            className={`px-3.5 py-1.5 rounded-lg border text-[11px] font-medium ${surfaceClass}`}
          >
            ลากเมาส์เพื่อหมุน 360° · เลื่อนลูกกลิ้งเพื่อซูม · คลิกขวาเพื่อเลื่อนมุมมอง · คลิกป้ายชื่ออาคารเพื่อซูมเข้าชม
          </div>
        </div>
      )}
    </div>
  );
}
