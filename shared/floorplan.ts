/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import type { DeskState, FacingDirection, FloorMapId, WorkforcePreset } from './officeTypes';

export const WORLD_WIDTH = 1200;
export const WORLD_HEIGHT = 760;

export interface RectZone {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FlatBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface MeetingDoorway {
  orientation: 'vertical' | 'horizontal';
  // For vertical doorway: x is wall x, start..end is y range
  // For horizontal doorway: y is wall y, start..end is x range
  axisPos: number;
  start: number;
  end: number;
  // Walkable points just outside & just inside the doorway for smart pathing & exit
  outsidePoint: { x: number; y: number };
  insidePoint: { x: number; y: number };
}

export interface DeskSlotTemplate {
  id: string;
  code: string;
  x: number;
  y: number;
  width: number;
  height: number;
  seatX: number;
  seatY: number;
  facing: FacingDirection;
  active: boolean;
}

export interface FloorMapDefinition {
  id: FloorMapId;
  name: string;
  tagline: string;
  styleLabel: string;
  description: string;
  zonesSummary: string;
  flatBounds: FlatBounds;
  meetingRoomZone: RectZone;
  meetingDoorway: MeetingDoorway;
  meetingRoomSeats: Array<{ x: number; y: number }>;
  interiorWalls: RectZone[];
  deskSlots: DeskSlotTemplate[];
  spawnOrigin: { x: number; y: number };
  hoverZones: Array<{ label: string; zone: RectZone }>;
}

// Legacy named exports for Studio Flat zones (used by Studio Flat canvas renderer)
export const FLAT_BOUNDS: FlatBounds = {
  left: 44,
  top: 44,
  right: 1156,
  bottom: 716,
};

export const MEETING_ROOM_ZONE: RectZone = {
  x: 760,
  y: 44,
  width: 396,
  height: 416,
};

export const MEETING_DOORWAY = {
  x: 760,
  yTop: 196,
  yBottom: 304,
};

export const MEETING_ROOM_SEATS: Array<{ x: number; y: number }> = [
  { x: 870, y: 170 },
  { x: 960, y: 158 },
  { x: 1050, y: 170 },
  { x: 1085, y: 252 },
  { x: 1050, y: 334 },
  { x: 960, y: 346 },
  { x: 870, y: 334 },
  { x: 830, y: 252 },
];

export const KITCHEN_ZONE: RectZone = {
  x: 44,
  y: 500,
  width: 346,
  height: 216,
};

export const LOUNGE_ZONE: RectZone = {
  x: 390,
  y: 500,
  width: 370,
  height: 216,
};

export const FOYER_ZONE: RectZone = {
  x: 760,
  y: 460,
  width: 396,
  height: 256,
};

export const INTERIOR_WALLS: RectZone[] = [
  { x: 754, y: 44, width: 12, height: MEETING_DOORWAY.yTop - 44 },
  { x: 754, y: MEETING_DOORWAY.yBottom, width: 12, height: 460 - MEETING_DOORWAY.yBottom },
  { x: 754, y: 454, width: 402, height: 12 },
  { x: 44, y: 494, width: 170, height: 10 },
];

export const DEFAULT_FLOOR_MAP_ID: FloorMapId = 'studio-flat';

export const FLOOR_MAPS: FloorMapDefinition[] = [
  {
    id: 'studio-flat',
    name: 'Architectural Studio Flat',
    tagline: 'Sunlit oak floor · Glass Meeting Room',
    styleLabel: 'Architectural Top-Down',
    description:
      'Minimalist sunlit studio flat with 8 open-plan PC workstations, kitchenette, lounge corner, and an upper-right glass Meeting Room.',
    zonesSummary: 'Open Studio · Glass Meeting Room · Kitchenette · Lounge',
    flatBounds: FLAT_BOUNDS,
    meetingRoomZone: MEETING_ROOM_ZONE,
    meetingDoorway: {
      orientation: 'vertical',
      axisPos: 760,
      start: 196,
      end: 304,
      outsidePoint: { x: 716, y: 252 },
      insidePoint: { x: 800, y: 252 },
    },
    meetingRoomSeats: MEETING_ROOM_SEATS,
    interiorWalls: INTERIOR_WALLS,
    deskSlots: [
      { id: 'pc-1', code: 'PC 01', x: 86, y: 102, width: 128, height: 62, seatX: 150, seatY: 186, facing: 'up', active: true },
      { id: 'pc-2', code: 'PC 02', x: 242, y: 102, width: 128, height: 62, seatX: 306, seatY: 186, facing: 'up', active: true },
      { id: 'pc-3', code: 'PC 03', x: 422, y: 102, width: 128, height: 62, seatX: 486, seatY: 186, facing: 'up', active: true },
      { id: 'pc-4', code: 'PC 04', x: 578, y: 102, width: 128, height: 62, seatX: 642, seatY: 186, facing: 'up', active: true },
      { id: 'pc-5', code: 'PC 05', x: 86, y: 316, width: 128, height: 62, seatX: 150, seatY: 294, facing: 'down', active: true },
      { id: 'pc-6', code: 'PC 06', x: 242, y: 316, width: 128, height: 62, seatX: 306, seatY: 294, facing: 'down', active: true },
      { id: 'pc-7', code: 'PC 07', x: 422, y: 316, width: 128, height: 62, seatX: 486, seatY: 294, facing: 'down', active: true },
      { id: 'pc-8', code: 'PC 08', x: 578, y: 316, width: 128, height: 62, seatX: 642, seatY: 294, facing: 'down', active: true },
      { id: 'pc-9', code: 'PC 09', x: 822, y: 534, width: 128, height: 62, seatX: 886, seatY: 618, facing: 'up', active: false },
      { id: 'pc-10', code: 'PC 10', x: 984, y: 534, width: 128, height: 62, seatX: 1048, seatY: 618, facing: 'up', active: false },
    ],
    spawnOrigin: { x: 420, y: 432 },
    hoverZones: [
      { label: 'Kitchenette & Espresso Nook', zone: KITCHEN_ZONE },
      { label: 'Lounge Corner', zone: LOUNGE_ZONE },
      { label: 'Quiet Alcove', zone: FOYER_ZONE },
    ],
  },
  {
    id: 'game-hq',
    name: 'Pixel Office HQ',
    tagline: 'Game-like pixel map · Lawn, Pods & Server Room',
    styleLabel: '2D Pixel RPG Office',
    description:
      'Retro top-down game-style office surrounded by green lawn and trees, featuring a boardwalk entrance, sprint-board meeting nook, burgundy executive rug, carpeted team pods, checkered break room, and glowing server racks.',
    zonesSummary: 'Sprint Meeting Nook · Lead Office · Cubicle Pods · Break Room · Server Room',
    flatBounds: {
      left: 92,
      top: 68,
      right: 1108,
      bottom: 696,
    },
    meetingRoomZone: {
      x: 92,
      y: 68,
      width: 316,
      height: 282,
    },
    meetingDoorway: {
      orientation: 'vertical',
      axisPos: 408,
      start: 214,
      end: 326,
      outsidePoint: { x: 446, y: 274 },
      insidePoint: { x: 364, y: 274 },
    },
    meetingRoomSeats: [
      { x: 244, y: 170 },
      { x: 304, y: 194 },
      { x: 316, y: 246 },
      { x: 292, y: 298 },
      { x: 244, y: 314 },
      { x: 192, y: 298 },
      { x: 170, y: 246 },
      { x: 184, y: 194 },
    ],
    interiorWalls: [
      // Meeting room east partition (above doorway)
      { x: 402, y: 68, width: 12, height: 146 },
      // Meeting room east partition (stub below doorway)
      { x: 402, y: 326, width: 12, height: 28 },
      // Meeting room south partition (leaves walkway open to boardwalk & hallway)
      { x: 92, y: 344, width: 322, height: 12 },
      // Server room glass/steel wall on east side (with open corridor gap y: 340..426)
      { x: 944, y: 68, width: 12, height: 272 },
      { x: 944, y: 426, width: 12, height: 270 },
      // Partial divider separating break room counter from executive wing
      { x: 742, y: 68, width: 10, height: 144 },
    ],
    deskSlots: [
      // Executive Burgundy Rug (Lead & Senior Lead workstations)
      { id: 'pc-1', code: 'PC 01', x: 446, y: 158, width: 120, height: 52, seatX: 506, seatY: 232, facing: 'up', active: true },
      { id: 'pc-2', code: 'PC 02', x: 596, y: 158, width: 120, height: 52, seatX: 656, seatY: 232, facing: 'up', active: true },
      // Lower Carpeted Cubicle Pods — North Row (facing up)
      { id: 'pc-3', code: 'PC 03', x: 132, y: 438, width: 120, height: 52, seatX: 192, seatY: 512, facing: 'up', active: true },
      { id: 'pc-4', code: 'PC 04', x: 312, y: 438, width: 120, height: 52, seatX: 372, seatY: 512, facing: 'up', active: true },
      { id: 'pc-5', code: 'PC 05', x: 492, y: 438, width: 120, height: 52, seatX: 552, seatY: 512, facing: 'up', active: true },
      // Lower Carpeted Cubicle Pods — South Row (facing down)
      { id: 'pc-6', code: 'PC 06', x: 132, y: 594, width: 120, height: 52, seatX: 192, seatY: 572, facing: 'down', active: true },
      { id: 'pc-7', code: 'PC 07', x: 312, y: 594, width: 120, height: 52, seatX: 372, seatY: 572, facing: 'down', active: true },
      { id: 'pc-8', code: 'PC 08', x: 492, y: 594, width: 120, height: 52, seatX: 552, seatY: 572, facing: 'down', active: true },
      // Expandable Ops / Review Bay workstations (bottom-right near Pull Req Board)
      { id: 'pc-9', code: 'PC 09', x: 720, y: 438, width: 120, height: 52, seatX: 780, seatY: 512, facing: 'up', active: false },
      { id: 'pc-10', code: 'PC 10', x: 720, y: 594, width: 120, height: 52, seatX: 780, seatY: 572, facing: 'down', active: false },
    ],
    spawnOrigin: { x: 240, y: 384 },
    hoverZones: [
      { label: 'Executive Wing · Burgundy Carpet', zone: { x: 416, y: 68, width: 326, height: 276 } },
      { label: 'Checkered Break Room & Lounge', zone: { x: 752, y: 68, width: 192, height: 280 } },
      { label: 'Server Room · Live Rack Array', zone: { x: 956, y: 68, width: 152, height: 628 } },
      { label: 'Pull Req & Ops Board Zone', zone: { x: 676, y: 400, width: 268, height: 296 } },
    ],
  },
  {
    id: 'executive-loft',
    name: 'Central Boardroom Loft',
    tagline: 'Symmetric twin wings · Center Glass Hub',
    styleLabel: 'Architectural Loft',
    description:
      'Balanced studio loft anchored by a central glass conference hub, flanked by west and east team pods and a south espresso terrace.',
    zonesSummary: 'Center Glass Hub · West Wing · East Wing · South Espresso Lounge',
    flatBounds: {
      left: 48,
      top: 48,
      right: 1152,
      bottom: 712,
    },
    meetingRoomZone: {
      x: 420,
      y: 96,
      width: 360,
      height: 368,
    },
    meetingDoorway: {
      orientation: 'horizontal',
      axisPos: 464,
      start: 540,
      end: 660,
      outsidePoint: { x: 600, y: 508 },
      insidePoint: { x: 600, y: 420 },
    },
    meetingRoomSeats: [
      { x: 526, y: 194 },
      { x: 600, y: 178 },
      { x: 674, y: 194 },
      { x: 706, y: 274 },
      { x: 674, y: 356 },
      { x: 600, y: 372 },
      { x: 526, y: 356 },
      { x: 494, y: 274 },
    ],
    interiorWalls: [
      // Central boardroom north glass wall
      { x: 414, y: 90, width: 372, height: 12 },
      // Central boardroom west glass wall
      { x: 414, y: 90, width: 12, height: 380 },
      // Central boardroom east glass wall
      { x: 774, y: 90, width: 12, height: 380 },
      // Central boardroom south glass wall (left of doorway)
      { x: 414, y: 458, width: 126, height: 12 },
      // Central boardroom south glass wall (right of doorway)
      { x: 660, y: 458, width: 126, height: 12 },
    ],
    deskSlots: [
      // West Wing
      { id: 'pc-1', code: 'PC 01', x: 92, y: 122, width: 124, height: 58, seatX: 154, seatY: 202, facing: 'up', active: true },
      { id: 'pc-2', code: 'PC 02', x: 244, y: 122, width: 124, height: 58, seatX: 306, seatY: 202, facing: 'up', active: true },
      { id: 'pc-3', code: 'PC 03', x: 92, y: 318, width: 124, height: 58, seatX: 154, seatY: 296, facing: 'down', active: true },
      { id: 'pc-4', code: 'PC 04', x: 244, y: 318, width: 124, height: 58, seatX: 306, seatY: 296, facing: 'down', active: true },
      // East Wing
      { id: 'pc-5', code: 'PC 05', x: 832, y: 122, width: 124, height: 58, seatX: 894, seatY: 202, facing: 'up', active: true },
      { id: 'pc-6', code: 'PC 06', x: 984, y: 122, width: 124, height: 58, seatX: 1046, seatY: 202, facing: 'up', active: true },
      { id: 'pc-7', code: 'PC 07', x: 832, y: 318, width: 124, height: 58, seatX: 894, seatY: 296, facing: 'down', active: true },
      { id: 'pc-8', code: 'PC 08', x: 984, y: 318, width: 124, height: 58, seatX: 1046, seatY: 296, facing: 'down', active: true },
      // Expandable South Terrace Pods
      { id: 'pc-9', code: 'PC 09', x: 112, y: 558, width: 124, height: 58, seatX: 174, seatY: 638, facing: 'up', active: false },
      { id: 'pc-10', code: 'PC 10', x: 964, y: 558, width: 124, height: 58, seatX: 1026, seatY: 638, facing: 'up', active: false },
    ],
    spawnOrigin: { x: 540, y: 540 },
    hoverZones: [
      { label: 'West Team Wing', zone: { x: 48, y: 48, width: 366, height: 422 } },
      { label: 'East Team Wing', zone: { x: 786, y: 48, width: 366, height: 422 } },
      { label: 'South Espresso Bar & Lounge', zone: { x: 340, y: 520, width: 520, height: 192 } },
    ],
  },
];

export function isValidFloorMapId(value: unknown): value is FloorMapId {
  return (
    typeof value === 'string' && FLOOR_MAPS.some((map) => map.id === value)
  );
}

export function getFloorMap(floorMapId?: FloorMapId | string | null): FloorMapDefinition {
  return FLOOR_MAPS.find((m) => m.id === floorMapId) ?? FLOOR_MAPS[0];
}

export const WORKFORCE_PRESETS: WorkforcePreset[] = [
  {
    id: 'tech-product',
    name: 'Tech & Product',
    description: 'Engineering, product, design, and operations studio',
    designations: [
      'Product Lead',
      'Frontend Engineer',
      'Backend Engineer',
      'UX Designer',
      'QA Specialist',
      'Data Analyst',
      'Operations Manager',
      'Client Success',
      'DevOps Engineer',
      'Growth Lead',
    ],
  },
  {
    id: 'architecture',
    name: 'Architecture & Design',
    description: 'Spatial architects, interior designers, and project managers',
    designations: [
      'Principal Architect',
      'Interior Designer',
      'Structural Engineer',
      'CAD Drafter',
      'Project Manager',
      'Lighting Specialist',
      'Sustainability Lead',
      'Client Coordinator',
      'Model Maker',
      'Site Supervisor',
    ],
  },
  {
    id: 'healthcare',
    name: 'Healthcare & Care Team',
    description: 'Physicians, care coordinators, billing, and telehealth staff',
    designations: [
      'Medical Director',
      'Nurse Practitioner',
      'Care Coordinator',
      'Clinical Pharmacist',
      'Patient Intake',
      'Health Informatics',
      'Billing Specialist',
      'Telehealth Lead',
      'Lab Liaison',
      'Compliance Officer',
    ],
  },
  {
    id: 'agency-sales',
    name: 'Creative & Sales',
    description: 'Account executives, strategists, copywriters, and media buyers',
    designations: [
      'Creative Director',
      'Account Executive',
      'Brand Strategist',
      'Copywriter',
      'Art Director',
      'Media Buyer',
      'Social Lead',
      'Client Partner',
      'Video Producer',
      'Finance Controller',
    ],
  },
  {
    id: 'legal-advisory',
    name: 'Legal & Advisory',
    description: 'Partners, associates, paralegals, and client counsel',
    designations: [
      'Managing Partner',
      'Senior Counsel',
      'Corporate Associate',
      'Lead Paralegal',
      'Compliance Advisor',
      'Contract Specialist',
      'Research Analyst',
      'Client Intake',
      'Tax Consultant',
      'Operations Director',
    ],
  },
];

export const AVATAR_COLORS = [
  '#0F766E', // Deep teal
  '#1D4ED8', // Architectural blue
  '#B45309', // Warm amber
  '#9F1239', // Burgundy
  '#4338CA', // Indigo
  '#15803D', // Forest green
  '#7C2D12', // Terracotta umber
  '#334155', // Slate charcoal
];

// 10 workstation slots inside the chosen floor map (8 active initially, 2 expandable)
export function createInitialDesks(
  presetId = 'tech-product',
  floorMapId: FloorMapId = DEFAULT_FLOOR_MAP_ID
): DeskState[] {
  const preset =
    WORKFORCE_PRESETS.find((p) => p.id === presetId) ?? WORKFORCE_PRESETS[0];
  const map = getFloorMap(floorMapId);

  return map.deskSlots.map((slot, index) => ({
    ...slot,
    designation: preset.designations[index] ?? `Specialist ${index + 1}`,
    occupantId: null,
  }));
}

// Remap existing desks onto a newly selected floor map while preserving designations, active flags, and occupants
export function remapDesksToFloorMap(
  existingDesks: DeskState[],
  floorMapId: FloorMapId
): DeskState[] {
  const map = getFloorMap(floorMapId);
  return map.deskSlots.map((slot, index) => {
    const prev = existingDesks.find((d) => d.id === slot.id) ?? existingDesks[index];
    return {
      ...slot,
      designation: prev?.designation ?? `Specialist ${index + 1}`,
      occupantId: prev?.occupantId ?? null,
      active: prev ? prev.active : slot.active,
    };
  });
}

export function isInsideMeetingRoom(
  x: number,
  y: number,
  floorMapId: FloorMapId = DEFAULT_FLOOR_MAP_ID
): boolean {
  const zone = getFloorMap(floorMapId).meetingRoomZone;
  return (
    x >= zone.x + 12 &&
    x <= zone.x + zone.width - 12 &&
    y >= zone.y + 12 &&
    y <= zone.y + zone.height - 12
  );
}

export function clampWalkablePosition(
  prevX: number,
  prevY: number,
  nextX: number,
  nextY: number,
  floorMapId: FloorMapId = DEFAULT_FLOOR_MAP_ID,
  radius = 16
): { x: number; y: number } {
  const map = getFloorMap(floorMapId);
  let x = Math.max(
    map.flatBounds.left + radius,
    Math.min(map.flatBounds.right - radius, nextX)
  );
  let y = Math.max(
    map.flatBounds.top + radius,
    Math.min(map.flatBounds.bottom - radius, nextY)
  );

  for (const wall of map.interiorWalls) {
    const left = wall.x - radius;
    const right = wall.x + wall.width + radius;
    const top = wall.y - radius;
    const bottom = wall.y + wall.height + radius;

    if (x > left && x < right && y > top && y < bottom) {
      const wasLeft = prevX <= left;
      const wasRight = prevX >= right;
      const wasTop = prevY <= top;
      const wasBottom = prevY >= bottom;

      if (wasLeft) x = left;
      else if (wasRight) x = right;
      else if (wasTop) y = top;
      else if (wasBottom) y = bottom;
      else {
        const dxLeft = Math.abs(x - left);
        const dxRight = Math.abs(right - x);
        const dyTop = Math.abs(y - top);
        const dyBottom = Math.abs(bottom - y);
        const minPen = Math.min(dxLeft, dxRight, dyTop, dyBottom);
        if (minPen === dxLeft) x = left;
        else if (minPen === dxRight) x = right;
        else if (minPen === dyTop) y = top;
        else y = bottom;
      }
    }
  }

  return { x, y };
}

export function getSpawnPosition(
  existingCount: number,
  floorMapId: FloorMapId = DEFAULT_FLOOR_MAP_ID
): { x: number; y: number } {
  const map = getFloorMap(floorMapId);
  const offset = (existingCount % 5) * 32;
  return clampWalkablePosition(
    map.spawnOrigin.x,
    map.spawnOrigin.y,
    map.spawnOrigin.x + offset,
    map.spawnOrigin.y,
    floorMapId
  );
}
