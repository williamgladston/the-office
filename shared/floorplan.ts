/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import type { DeskState, WorkforcePreset } from './officeTypes';

export const WORLD_WIDTH = 1200;
export const WORLD_HEIGHT = 760;

export const FLAT_BOUNDS = {
  left: 44,
  top: 44,
  right: 1156,
  bottom: 716,
};

export interface RectZone {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Glass-walled meeting room on the upper-right of the flat
export const MEETING_ROOM_ZONE: RectZone = {
  x: 760,
  y: 44,
  width: 396,
  height: 416,
};

// Sliding doorway opening along x = 760 connecting the main flat to the meeting room
export const MEETING_DOORWAY = {
  x: 760,
  yTop: 196,
  yBottom: 304,
};

// Meeting room entry point for quick-walk convenience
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

// Solid wall segments (thickness 12px) for collision clamping
export const INTERIOR_WALLS: RectZone[] = [
  // Meeting room left glass wall (top segment above doorway)
  { x: 754, y: 44, width: 12, height: MEETING_DOORWAY.yTop - 44 },
  // Meeting room left glass wall (bottom segment below doorway)
  { x: 754, y: MEETING_DOORWAY.yBottom, width: 12, height: 460 - MEETING_DOORWAY.yBottom },
  // Meeting room bottom solid wall separating meeting room from foyer/alcove
  { x: 754, y: 454, width: 402, height: 12 },
  // Partial partition separating kitchen nook from studio desks
  { x: 44, y: 494, width: 170, height: 10 },
];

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

// 10 workstation slots inside the main studio floor (8 active initially, 2 expandable)
export function createInitialDesks(presetId = 'tech-product'): DeskState[] {
  const preset =
    WORKFORCE_PRESETS.find((p) => p.id === presetId) ?? WORKFORCE_PRESETS[0];

  const slots: Array<{
    id: string;
    code: string;
    x: number;
    y: number;
    width: number;
    height: number;
    seatX: number;
    seatY: number;
    facing: 'up' | 'down' | 'left' | 'right';
    active: boolean;
  }> = [
    // Upper studio row (facing up toward north windows)
    { id: 'pc-1', code: 'PC 01', x: 86, y: 102, width: 128, height: 62, seatX: 150, seatY: 186, facing: 'up', active: true },
    { id: 'pc-2', code: 'PC 02', x: 242, y: 102, width: 128, height: 62, seatX: 306, seatY: 186, facing: 'up', active: true },
    { id: 'pc-3', code: 'PC 03', x: 422, y: 102, width: 128, height: 62, seatX: 486, seatY: 186, facing: 'up', active: true },
    { id: 'pc-4', code: 'PC 04', x: 578, y: 102, width: 128, height: 62, seatX: 642, seatY: 186, facing: 'up', active: true },

    // Lower studio row (facing down toward lounge/kitchenette)
    { id: 'pc-5', code: 'PC 05', x: 86, y: 316, width: 128, height: 62, seatX: 150, seatY: 294, facing: 'down', active: true },
    { id: 'pc-6', code: 'PC 06', x: 242, y: 316, width: 128, height: 62, seatX: 306, seatY: 294, facing: 'down', active: true },
    { id: 'pc-7', code: 'PC 07', x: 422, y: 316, width: 128, height: 62, seatX: 486, seatY: 294, facing: 'down', active: true },
    { id: 'pc-8', code: 'PC 08', x: 578, y: 316, width: 128, height: 62, seatX: 642, seatY: 294, facing: 'down', active: true },

    // Bonus expandable desks in the quiet south-east studio nook
    { id: 'pc-9', code: 'PC 09', x: 822, y: 534, width: 128, height: 62, seatX: 886, seatY: 618, facing: 'up', active: false },
    { id: 'pc-10', code: 'PC 10', x: 984, y: 534, width: 128, height: 62, seatX: 1048, seatY: 618, facing: 'up', active: false },
  ];

  return slots.map((slot, index) => ({
    ...slot,
    designation: preset.designations[index] ?? `Specialist ${index + 1}`,
    occupantId: null,
  }));
}

export function isInsideMeetingRoom(x: number, y: number): boolean {
  return (
    x >= MEETING_ROOM_ZONE.x + 12 &&
    x <= MEETING_ROOM_ZONE.x + MEETING_ROOM_ZONE.width - 10 &&
    y >= MEETING_ROOM_ZONE.y + 10 &&
    y <= MEETING_ROOM_ZONE.y + MEETING_ROOM_ZONE.height - 10
  );
}

export function clampWalkablePosition(
  prevX: number,
  prevY: number,
  nextX: number,
  nextY: number,
  radius = 16
): { x: number; y: number } {
  let x = Math.max(FLAT_BOUNDS.left + radius, Math.min(FLAT_BOUNDS.right - radius, nextX));
  let y = Math.max(FLAT_BOUNDS.top + radius, Math.min(FLAT_BOUNDS.bottom - radius, nextY));

  for (const wall of INTERIOR_WALLS) {
    const left = wall.x - radius;
    const right = wall.x + wall.width + radius;
    const top = wall.y - radius;
    const bottom = wall.y + wall.height + radius;

    if (x > left && x < right && y > top && y < bottom) {
      // Slide cleanly along axis based on previous position
      const wasLeft = prevX <= left;
      const wasRight = prevX >= right;
      const wasTop = prevY <= top;
      const wasBottom = prevY >= bottom;

      if (wasLeft) x = left;
      else if (wasRight) x = right;
      else if (wasTop) y = top;
      else if (wasBottom) y = bottom;
      else {
        // Fallback: push out along smallest overlap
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

export function getSpawnPosition(existingCount: number): { x: number; y: number } {
  const offset = (existingCount % 5) * 34;
  return {
    x: 420 + offset,
    y: 432,
  };
}
