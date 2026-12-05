/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Map as MapIcon } from 'lucide-react';
import type { FloorMapId } from '../shared/officeTypes';
import { FLOOR_MAPS, getFloorMap } from '../shared/floorplan';

interface FloorMapPreviewGraphicProps {
  floorMapId: FloorMapId;
  className?: string;
}

/**
 * Crisp scalable top-down floor map preview graphic matching each selectable office floorplan.
 */
export const FloorMapPreviewGraphic: React.FC<FloorMapPreviewGraphicProps> = ({
  floorMapId,
  className = 'w-full h-auto block',
}) => {
  if (floorMapId === 'game-hq') {
    return (
      <svg
        viewBox="0 0 600 380"
        className={className}
        role="img"
        aria-label="Pixel Office HQ game-style top-down floor map preview"
      >
        {/* Lush Green Lawn */}
        <rect x="0" y="0" width="600" height="380" fill="#468D3F" />
        {/* Perimeter Pixel Trees */}
        {[
          [26, 28], [96, 20], [176, 18], [262, 18], [348, 18], [434, 18], [520, 20], [574, 34],
          [24, 98], [24, 162], [24, 282], [28, 348],
          [576, 110], [576, 198], [576, 284], [574, 348],
          [104, 364], [204, 364], [308, 364], [412, 364], [504, 364],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx + 2} cy={cy + 3} r="13" fill="#2A5A27" />
            <circle cx={cx} cy={cy} r="12" fill="#2E7D32" stroke="#1B4332" strokeWidth="1.5" />
            <circle cx={cx - 3} cy={cy - 3} r="5" fill="#66BB6A" />
          </g>
        ))}

        {/* Wooden Entrance Boardwalk */}
        <rect x="0" y="180" width="50" height="24" fill="#D4A373" stroke="#7F5539" strokeWidth="1.5" />
        <line x1="16" y1="180" x2="16" y2="204" stroke="#7F5539" strokeWidth="1" />
        <line x1="32" y1="180" x2="32" y2="204" stroke="#7F5539" strokeWidth="1" />

        {/* Main Building Floor (Warm Pixel Wood Planks) */}
        <rect x="46" y="34" width="508" height="314" fill="#C9945C" stroke="#232B38" strokeWidth="6" />
        {[64, 94, 124, 154, 184, 214, 244, 274, 304, 334].map((y) => (
          <line key={y} x1="49" y1={y} x2="551" y2={y} stroke="#A87442" strokeWidth="0.7" opacity="0.5" />
        ))}

        {/* Upper-Left Meeting Nook (Whiteboard + Round Green Table) */}
        <rect x="49" y="37" width="154" height="137" fill="#D5A671" />
        {/* Sprint Whiteboard */}
        <rect x="64" y="42" width="112" height="26" fill="#F8FAFC" stroke="#334155" strokeWidth="2" />
        <rect x="70" y="48" width="16" height="5" fill="#3B82F6" />
        <rect x="92" y="48" width="16" height="5" fill="#F59E0B" />
        <rect x="114" y="48" width="16" height="5" fill="#10B981" />
        <rect x="136" y="48" width="16" height="5" fill="#6366F1" />
        {/* Round Green Meeting Table & Cushions */}
        <circle cx="122" cy="122" r="28" fill="#4D8B55" stroke="#2D5A36" strokeWidth="2.5" />
        {[
          [122, 86, '#3B82F6'],
          [156, 122, '#F59E0B'],
          [122, 156, '#EF4444'],
          [88, 122, '#14B8A6'],
        ].map(([x, y, fill], i) => (
          <circle key={i} cx={x as number} cy={y as number} r="5.5" fill={fill as string} stroke="#1E293B" strokeWidth="1.2" />
        ))}
        {/* Meeting Wall Partition */}
        <rect x="201" y="34" width="6" height="74" fill="#232B38" />
        <rect x="46" y="172" width="161" height="6" fill="#232B38" />
        <line x1="204" y1="110" x2="204" y2="168" stroke="#14B8A6" strokeWidth="2" strokeDasharray="3 3" />

        {/* Upper-Center Executive Burgundy Rug Wing */}
        <rect x="214" y="58" width="152" height="92" fill="#8E354A" stroke="#682234" strokeWidth="2" />
        <rect x="262" y="40" width="56" height="14" fill="#B57B4C" stroke="#3B2415" strokeWidth="1.5" />
        <text x="290" y="50" textAnchor="middle" fill="#FEF3C7" fontSize="7" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          OFFICE HQ
        </text>
        {/* Executive PCs */}
        {[224, 298].map((x, idx) => (
          <g key={idx}>
            <rect x={x} y="80" width="58" height="25" fill="#A46B3E" stroke="#422614" strokeWidth="1.5" />
            <rect x={x + 12} y="84" width="34" height="7" fill="#1E293B" />
            <rect x={x + 15} y="86" width="28" height="3" fill="#38BDF8" />
          </g>
        ))}

        {/* Upper-Right Checkered Break Room + Lounge Sofa */}
        <rect x="372" y="37" width="98" height="64" fill="#EFECE6" />
        {[0, 1, 2, 3, 4, 5, 6].map((col) =>
          [0, 1, 2, 3].map((row) =>
            (col + row) % 2 === 0 ? (
              <rect key={`${col}-${row}`} x={372 + col * 14} y={37 + row * 16} width="14" height="16" fill="#D5D1C8" />
            ) : null
          )
        )}
        {/* Starry window */}
        <rect x="410" y="39" width="44" height="16" fill="#1E293B" stroke="#F8FAFC" strokeWidth="1.5" />
        <circle cx="422" cy="46" r="1.5" fill="#FDE68A" />
        <circle cx="440" cy="45" r="1.2" fill="#E2E8F0" />
        {/* Teal Lounge Rug & Sofa */}
        <rect x="380" y="110" width="84" height="58" fill="#8C6751" opacity="0.65" />
        <rect x="392" y="118" width="60" height="18" rx="2" fill="#2A7B88" stroke="#164E63" strokeWidth="1.5" />
        <rect x="406" y="144" width="32" height="11" fill="#A46B3E" stroke="#422614" strokeWidth="1.2" />

        {/* Far-Right Dark Server Room */}
        <rect x="476" y="37" width="75" height="308" fill="#252E3F" />
        <rect x="472" y="34" width="6" height="136" fill="#1E293B" />
        <rect x="472" y="214" width="6" height="134" fill="#1E293B" />
        {[488, 514, 534].map((rx, idx) => (
          <g key={idx}>
            <rect x={rx} y="62" width="14" height="90" fill="#111827" stroke="#475569" strokeWidth="1" />
            <rect x={rx + 3} y="70" width="8" height="3" fill="#22C55E" />
            <rect x={rx + 3} y="82" width="8" height="3" fill="#38BDF8" />
            <rect x={rx + 3} y="94" width="8" height="3" fill="#22C55E" />
            <rect x={rx + 3} y="114" width="8" height="3" fill="#F59E0B" />
            <rect x={rx} y="232" width="14" height="90" fill="#111827" stroke="#475569" strokeWidth="1" />
            <rect x={rx + 3} y="242" width="8" height="3" fill="#38BDF8" />
            <rect x={rx + 3} y="256" width="8" height="3" fill="#22C55E" />
            <rect x={rx + 3} y="274" width="8" height="3" fill="#38BDF8" />
          </g>
        ))}

        {/* Lower Carpeted Cubicle Bays (Blue, Indigo, Sage) */}
        {[
          { x: 56, fill: '#3B6CB7', trim: '#284B84' },
          { x: 146, fill: '#5C679E', trim: '#3D4670' },
          { x: 236, fill: '#48826E', trim: '#2F5B4C' },
        ].map((bay, i) => (
          <g key={i}>
            <rect x={bay.x} y="206" width="82" height="128" fill={bay.fill} stroke={bay.trim} strokeWidth="2" />
            {/* North Desk */}
            <rect x={bay.x + 11} y="220" width="60" height="24" fill="#A46B3E" stroke="#3F2414" strokeWidth="1.5" />
            <rect x={bay.x + 24} y="224" width="34" height="6" fill="#0F172A" />
            <rect x={bay.x + 27} y="226" width="28" height="2" fill="#38BDF8" />
            {/* South Desk */}
            <rect x={bay.x + 11} y="296" width="60" height="24" fill="#A46B3E" stroke="#3F2414" strokeWidth="1.5" />
            <rect x={bay.x + 24} y="310" width="34" height="6" fill="#0F172A" />
            <rect x={bay.x + 27} y="312" width="28" height="2" fill="#38BDF8" />
          </g>
        ))}

        {/* Pull Req / Ops Board & Glowing Cable Conduit */}
        <rect x="352" y="248" width="68" height="38" fill="#F8FAFC" stroke="#334155" strokeWidth="2" />
        <rect x="358" y="256" width="16" height="8" fill="#FDE68A" />
        <rect x="378" y="256" width="16" height="8" fill="#BFDBFE" />
        <rect x="398" y="256" width="16" height="8" fill="#BBF7D0" />
        <path
          d="M 96 334 L 96 340 L 486 340 L 486 310"
          fill="none"
          stroke="#EF4444"
          strokeWidth="2.5"
        />
        <path
          d="M 186 334 L 186 337 L 482 337"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  if (floorMapId === 'executive-loft') {
    return (
      <svg
        viewBox="0 0 600 380"
        className={className}
        role="img"
        aria-label="Central Boardroom Loft top-down floor map preview"
      >
        <rect x="0" y="0" width="600" height="380" fill="#E8EEF4" />
        <rect x="24" y="24" width="552" height="332" rx="6" fill="#EFECE6" stroke="#1E293B" strokeWidth="5" />

        {/* West & East Wood Strips */}
        <rect x="27" y="27" width="182" height="326" fill="#EDE4D5" />
        <rect x="391" y="27" width="182" height="326" fill="#EDE4D5" />

        {/* Central Glass Meeting Room */}
        <rect x="210" y="48" width="180" height="184" fill="#E1EFEA" stroke="#334155" strokeWidth="3.5" />
        <line x1="270" y1="232" x2="330" y2="232" stroke="#E1EFEA" strokeWidth="6" />
        <line x1="272" y1="232" x2="328" y2="232" stroke="#0F766E" strokeWidth="2" strokeDasharray="4 4" />
        <circle cx="300" cy="138" r="40" fill="#7C5A3E" stroke="#5C402B" strokeWidth="1.5" />
        <text x="300" y="68" textAnchor="middle" fill="#0F766E" fontSize="9.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
          CENTRAL HUB
        </text>

        {/* South Espresso Lounge */}
        <rect x="200" y="270" width="200" height="70" rx="8" fill="#DCE4E1" />
        <rect x="240" y="308" width="120" height="22" rx="4" fill="#475569" />

        {/* West & East Wing PCs */}
        {[
          { x: 46, y: 62, occ: true },
          { x: 122, y: 62, occ: false },
          { x: 46, y: 158, occ: true },
          { x: 122, y: 158, occ: false },
          { x: 416, y: 62, occ: true },
          { x: 492, y: 62, occ: true },
          { x: 416, y: 158, occ: false },
          { x: 492, y: 158, occ: true },
        ].map((d, i) => (
          <g key={i}>
            <rect
              x={d.x}
              y={d.y}
              width="62"
              height="28"
              rx="4"
              fill="#FFFFFF"
              stroke={d.occ ? '#0F766E' : '#CBD5E1'}
              strokeWidth="1.5"
            />
            <rect x={d.x + 14} y={d.y + 6} width="34" height="5" rx="2" fill="#0F172A" />
            <rect x={d.x + 16} y={d.y + 10} width="30" height="1.5" fill={d.occ ? '#14B8A6' : '#94A3B8'} />
          </g>
        ))}
      </svg>
    );
  }

  // Default: Architectural Studio Flat
  return (
    <svg
      viewBox="0 0 600 380"
      className={className}
      role="img"
      aria-label="Architectural Studio Flat top-down floor map preview"
    >
      <rect x="0" y="0" width="600" height="380" fill="#EEF2F6" />
      <rect x="22" y="22" width="556" height="336" rx="6" fill="#F2E8D8" stroke="#1E293B" strokeWidth="5" />
      {/* Meeting Room */}
      <rect x="380" y="24.5" width="195.5" height="205.5" fill="#E3F0ED" />
      <line x1="380" y1="24" x2="380" y2="98" stroke="#334155" strokeWidth="4" />
      <line x1="380" y1="152" x2="380" y2="230" stroke="#334155" strokeWidth="4" />
      <line x1="380" y1="101" x2="380" y2="149" stroke="#0F766E" strokeWidth="2" strokeDasharray="4 4" />
      <line x1="380" y1="230" x2="578" y2="230" stroke="#1E293B" strokeWidth="4" />
      <ellipse cx="480" cy="126" rx="48" ry="26" fill="#7C5A3E" stroke="#5C402B" strokeWidth="1.5" />
      <text x="394" y="44" fill="#0F766E" fontSize="10" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
        MEETING ROOM
      </text>

      {/* Kitchenette & Lounge */}
      <rect x="24.5" y="250" width="170" height="105.5" fill="#EAECEF" />
      <rect x="212" y="268" width="146" height="72" rx="6" fill="#DCE3DE" />
      <rect x="226" y="304" width="88" height="22" rx="4" fill="#5B6E74" />

      {/* 8 Workstation PCs */}
      {[
        { x: 44, y: 52, occupied: true },
        { x: 122, y: 52, occupied: true },
        { x: 210, y: 52, occupied: false },
        { x: 288, y: 52, occupied: true },
        { x: 44, y: 158, occupied: false },
        { x: 122, y: 158, occupied: true },
        { x: 210, y: 158, occupied: false },
        { x: 288, y: 158, occupied: false },
      ].map((d, i) => (
        <g key={i}>
          <rect
            x={d.x}
            y={d.y}
            width="62"
            height="30"
            rx="4"
            fill="#FFFFFF"
            stroke={d.occupied ? '#0F766E' : '#CBD5E1'}
            strokeWidth="1.5"
          />
          <rect x={d.x + 14} y={d.y + 6} width="34" height="5" rx="2" fill="#0F172A" />
          <rect
            x={d.x + 16}
            y={d.y + 10}
            width="30"
            height="1.5"
            fill={d.occupied ? '#14B8A6' : '#94A3B8'}
          />
        </g>
      ))}
    </svg>
  );
};

interface FloorMapSelectorProps {
  value: FloorMapId;
  onChange: (nextMapId: FloorMapId) => void;
  onHoverChange?: (hoveredMapId: FloorMapId | null) => void;
  label?: string;
  compact?: boolean;
  previewSide?: 'left' | 'right';
}

export const FloorMapSelector: React.FC<FloorMapSelectorProps> = ({
  value,
  onChange,
  onHoverChange,
  label = 'Office Floor Map',
  compact = false,
  previewSide = 'left',
}) => {
  const [open, setOpen] = useState(false);
  const [hoveredMapId, setHoveredMapId] = useState<FloorMapId | null>(null);
  const [portalCoords, setPortalCoords] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selectedMap = getFloorMap(value);
  const previewMap = hoveredMapId ? getFloorMap(hoveredMapId) : null;

  const updatePortalCoords = () => {
    const menuEl = menuRef.current;
    if (!menuEl || typeof window === 'undefined') return;
    if (window.innerWidth < 1024) {
      setPortalCoords(null);
      return;
    }
    const rect = menuEl.getBoundingClientRect();
    const popupW = 356;
    const popupH = 315;
    const margin = 12;

    let left =
      previewSide === 'left'
        ? rect.left - popupW - margin
        : rect.right + margin;

    // Flip side if out of viewport bounds
    if (left < margin) {
      left = Math.min(rect.right + margin, window.innerWidth - popupW - margin);
    } else if (left + popupW > window.innerWidth - margin) {
      left = Math.max(margin, rect.left - popupW - margin);
    }

    const top = Math.max(
      margin,
      Math.min(rect.top, window.innerHeight - popupH - margin)
    );
    setPortalCoords({ top, left });
  };

  useEffect(() => {
    if (!open) {
      setHoveredMapId(null);
      setPortalCoords(null);
      onHoverChange?.(null);
      return;
    }

    const handleClickOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const handleReposition = () => updatePortalCoords();

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, onHoverChange]);

  const handleOptionHover = (mapId: FloorMapId | null) => {
    setHoveredMapId(mapId);
    onHoverChange?.(mapId);
    if (mapId) {
      updatePortalCoords();
    }
  };

  const handleSelect = (mapId: FloorMapId) => {
    onChange(mapId);
    setOpen(false);
    setHoveredMapId(null);
    setPortalCoords(null);
    onHoverChange?.(null);
  };

  return (
    <div ref={rootRef} className="relative">
      {label && (
        <span className="block text-xs font-medium text-slate-700 mb-1.5">
          {label}
        </span>
      )}

      {/* Dropdown Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2.5 text-left bg-white border rounded-lg transition-colors ${
          open ? 'border-teal-700 ring-1 ring-teal-700/20' : 'border-slate-300 hover:border-slate-400'
        } ${compact ? 'px-3 py-2' : 'px-3.5 py-2.5'}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-7 rounded border border-slate-200 overflow-hidden shrink-0 bg-slate-100">
            <FloorMapPreviewGraphic floorMapId={selectedMap.id} className="w-full h-full object-cover block" />
          </div>
          <div className="min-w-0">
            <p className={`${compact ? 'text-xs' : 'text-sm'} font-medium text-slate-900 truncate`}>
              {selectedMap.name}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {selectedMap.styleLabel}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            open ? 'rotate-180 text-teal-700' : ''
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      {open && (
        <div
          ref={menuRef}
          role="listbox"
          aria-label="Choose floor map"
          onMouseLeave={() => handleOptionHover(null)}
          className="absolute left-0 right-0 mt-1.5 z-40 bg-white border border-slate-200 rounded-xl shadow-xl"
        >
          {/* Inline Responsive Preview Pop-Up on Small/Tablet Screens (< lg) so it never clips off-screen */}
          {previewMap && (
            <div className="lg:hidden p-2.5 border-b border-slate-200 bg-slate-50 rounded-t-xl">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-semibold text-slate-900 truncate">
                  Preview · {previewMap.name}
                </span>
                <span className="text-[10px] text-teal-700 font-medium shrink-0">
                  {previewMap.styleLabel}
                </span>
              </div>
              <div className="rounded-md overflow-hidden border border-slate-200 bg-white">
                <FloorMapPreviewGraphic floorMapId={previewMap.id} />
              </div>
            </div>
          )}

          <div className="py-1 divide-y divide-slate-100">
            {FLOOR_MAPS.map((map) => {
              const isSelected = map.id === value;
              const isHovered = map.id === hoveredMapId;
              return (
                <button
                  key={map.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => handleOptionHover(map.id)}
                  onFocus={() => handleOptionHover(map.id)}
                  onClick={() => handleSelect(map.id)}
                  className={`w-full text-left px-3 py-2.5 flex items-center gap-2.5 transition-colors ${
                    isHovered
                      ? 'bg-teal-50/80'
                      : isSelected
                        ? 'bg-slate-50/80'
                        : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="w-11 h-7 rounded border border-slate-200 overflow-hidden shrink-0 bg-slate-100">
                    <FloorMapPreviewGraphic
                      floorMapId={map.id}
                      className="w-full h-full object-cover block"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {map.name}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {map.tagline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="px-3 py-1.5 border-t border-slate-100 bg-slate-50/70 rounded-b-xl flex items-center gap-1.5 text-[11px] text-slate-500">
            <MapIcon className="w-3 h-3 shrink-0 text-slate-400" />
            <span>Hover any map option to preview its layout</span>
          </div>
        </div>
      )}

      {/* Desktop Hover Preview Pop-Up rendered via Portal (never clipped by sidebar overflow) */}
      {open &&
        previewMap &&
        portalCoords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              top: `${portalCoords.top}px`,
              left: `${portalCoords.left}px`,
            }}
            className="hidden lg:block fixed z-[100] w-[356px] bg-white border border-slate-200 rounded-xl shadow-2xl p-3 pointer-events-none"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {previewMap.name}
              </p>
              <span className="text-[11px] text-teal-700 font-medium whitespace-nowrap shrink-0">
                {previewMap.styleLabel}
              </span>
            </div>
            <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
              <FloorMapPreviewGraphic floorMapId={previewMap.id} />
            </div>
            <p className="mt-2 text-[11px] text-slate-600 leading-relaxed">
              {previewMap.description}
            </p>
            <p className="mt-1.5 text-[10px] font-mono text-slate-500 truncate">
              {previewMap.zonesSummary}
            </p>
          </div>,
          document.body
        )}
    </div>
  );
};
