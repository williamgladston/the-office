/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Copy,
  MessageSquare,
  Phone,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {
  CallMediaType,
  ConnectAlertKind,
  DeskState,
  FacingDirection,
  FloorMapId,
  OfficeUser,
} from '../shared/officeTypes';
import {
  FOYER_ZONE,
  KITCHEN_ZONE,
  LOUNGE_ZONE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  clampWalkablePosition,
  getFloorMap,
  isInsideMeetingRoom,
  type FloorMapDefinition,
} from '../shared/floorplan';
import { playDeskClickSound } from '../utils/soundEffects';

interface FloorplanCanvasProps {
  floorMapId: FloorMapId;
  desks: DeskState[];
  users: OfficeUser[];
  selfId: string | null;
  selectedDeskId: string | null;
  activeCallPeerId: string | null;
  pingedDeskId: string | null;
  walkRequest: { x: number; y: number; seq: number } | null;
  onSelectDesk: (deskId: string | null) => void;
  onMoveSelf: (x: number, y: number, facing: FacingDirection) => void;
  onClaimDesk: (deskId: string) => void;
  onLeaveDesk: () => void;
  onSendAlert: (
    targetUserId: string,
    kind: ConnectAlertKind,
    targetDeskId?: string | null,
    note?: string
  ) => void;
  onStartCall: (targetUserId: string, callType: CallMediaType) => void;
  onCopyInviteLink: () => void;
}

interface Waypoint {
  x: number;
  y: number;
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function buildSmartWaypoints(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  floorMapId: FloorMapId
): Waypoint[] {
  const fromInMeeting = isInsideMeetingRoom(fromX, fromY, floorMapId);
  const toInMeeting = isInsideMeetingRoom(toX, toY, floorMapId);

  if (fromInMeeting !== toInMeeting) {
    const map = getFloorMap(floorMapId);
    const { outsidePoint, insidePoint } = map.meetingDoorway;
    return fromInMeeting
      ? [insidePoint, outsidePoint, { x: toX, y: toY }]
      : [outsidePoint, insidePoint, { x: toX, y: toY }];
  }

  return [{ x: toX, y: toY }];
}

function drawStudioFlatEnvironment(
  ctx: CanvasRenderingContext2D,
  map: FloorMapDefinition,
  meetingUsersCount: number
) {
  const { flatBounds, meetingRoomZone, meetingRoomSeats, meetingDoorway } = map;
  const meetingActive = meetingUsersCount > 0;

  // Exterior drafting mat background
  ctx.fillStyle = '#EEF2F6';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.fillStyle = '#CBD5E1';
  for (let gx = 20; gx < WORLD_WIDTH; gx += 28) {
    for (let gy = 20; gy < WORLD_HEIGHT; gy += 28) {
      if (
        gx > flatBounds.left &&
        gx < flatBounds.right &&
        gy > flatBounds.top &&
        gy < flatBounds.bottom
      ) {
        continue;
      }
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // Drop shadow under flat structure
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#FFFFFF';
  roundedRectPath(
    ctx,
    flatBounds.left - 8,
    flatBounds.top - 8,
    flatBounds.right - flatBounds.left + 16,
    flatBounds.bottom - flatBounds.top + 16,
    10
  );
  ctx.fill();
  ctx.restore();

  // Warm Oak Parquet Floor
  ctx.fillStyle = '#F2E8D8';
  ctx.fillRect(
    flatBounds.left,
    flatBounds.top,
    flatBounds.right - flatBounds.left,
    flatBounds.bottom - flatBounds.top
  );

  ctx.strokeStyle = 'rgba(180, 152, 118, 0.22)';
  ctx.lineWidth = 1;
  for (let py = flatBounds.top + 24; py < flatBounds.bottom; py += 24) {
    ctx.beginPath();
    ctx.moveTo(flatBounds.left, py);
    ctx.lineTo(flatBounds.right, py);
    ctx.stroke();
  }
  for (let row = 0; row < 28; row++) {
    const py = flatBounds.top + row * 24;
    const offset = (row % 3) * 44;
    for (let px = flatBounds.left + offset; px < flatBounds.right; px += 132) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, Math.min(py + 24, flatBounds.bottom));
      ctx.stroke();
    }
  }

  // Kitchenette Ceramic Tile Floor
  ctx.fillStyle = '#EAECEF';
  ctx.fillRect(KITCHEN_ZONE.x, KITCHEN_ZONE.y, KITCHEN_ZONE.width, KITCHEN_ZONE.height);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1;
  for (let tx = KITCHEN_ZONE.x; tx <= KITCHEN_ZONE.x + KITCHEN_ZONE.width; tx += 28) {
    ctx.beginPath();
    ctx.moveTo(tx, KITCHEN_ZONE.y);
    ctx.lineTo(tx, KITCHEN_ZONE.y + KITCHEN_ZONE.height);
    ctx.stroke();
  }
  for (let ty = KITCHEN_ZONE.y; ty <= KITCHEN_ZONE.y + KITCHEN_ZONE.height; ty += 28) {
    ctx.beginPath();
    ctx.moveTo(KITCHEN_ZONE.x, ty);
    ctx.lineTo(KITCHEN_ZONE.x + KITCHEN_ZONE.width, ty);
    ctx.stroke();
  }

  // Quiet Alcove
  ctx.fillStyle = '#EFE9DF';
  ctx.fillRect(FOYER_ZONE.x, FOYER_ZONE.y, FOYER_ZONE.width, FOYER_ZONE.height);

  // Glass-Walled Meeting Room Floor
  ctx.fillStyle = meetingActive ? '#E3F0ED' : '#E7EDF2';
  ctx.fillRect(
    meetingRoomZone.x,
    meetingRoomZone.y,
    meetingRoomZone.width,
    meetingRoomZone.height
  );

  ctx.strokeStyle = meetingActive
    ? 'rgba(15, 118, 110, 0.14)'
    : 'rgba(100, 116, 139, 0.12)';
  ctx.lineWidth = 1;
  roundedRectPath(
    ctx,
    meetingRoomZone.x + 28,
    meetingRoomZone.y + 32,
    meetingRoomZone.width - 56,
    meetingRoomZone.height - 64,
    14
  );
  ctx.fillStyle = meetingActive ? 'rgba(15, 118, 110, 0.08)' : 'rgba(148, 163, 184, 0.12)';
  ctx.fill();
  ctx.stroke();

  // Sunlit window daylight shafts
  const sunGrad = ctx.createLinearGradient(0, 44, 0, 145);
  sunGrad.addColorStop(0, 'rgba(255, 251, 235, 0.55)');
  sunGrad.addColorStop(1, 'rgba(255, 251, 235, 0)');
  ctx.fillStyle = sunGrad;
  [110, 320, 540, 860].forEach((wx) => {
    ctx.fillRect(wx, 44, 116, 98);
  });

  // Clean Room Labels
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(71, 85, 105, 0.72)';
  ctx.textAlign = 'left';
  ctx.fillText('OPEN STUDIO FLOOR', 66, 66);
  ctx.fillText('KITCHENETTE', 66, 526);
  ctx.fillText('LOUNGE', 412, 526);
  ctx.fillText('QUIET ALCOVE', 782, 492);

  // Meeting Room Header
  ctx.fillStyle = meetingActive ? '#0F766E' : '#475569';
  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MEETING ROOM', meetingRoomZone.x + 24, meetingRoomZone.y + 28);
  ctx.font = '500 11px "DM Sans", sans-serif';
  ctx.fillStyle = meetingActive ? '#0F766E' : '#64748B';
  ctx.fillText(
    meetingUsersCount === 0
      ? 'Walk in to auto-join video meeting'
      : `${meetingUsersCount} connected in video meeting`,
    meetingRoomZone.x + 24,
    meetingRoomZone.y + 44
  );

  // Meeting Room Conference Furniture
  const tableCx = 960;
  const tableCy = 252;
  meetingRoomSeats.forEach((seat) => {
    const angle = Math.atan2(tableCy - seat.y, tableCx - seat.x);
    ctx.save();
    ctx.translate(seat.x, seat.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#475569';
    roundedRectPath(ctx, -12, -13, 22, 26, 7);
    ctx.fill();
    ctx.fillStyle = '#64748B';
    roundedRectPath(ctx, -14, -12, 7, 24, 4);
    ctx.fill();
    ctx.restore();
  });

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.ellipse(tableCx, tableCy, 98, 54, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#7C5A3E';
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(tableCx, tableCy, 98, 54, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#5C402B';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(tableCx, tableCy, 20, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(tableCx, tableCy, 4, 0, Math.PI * 2);
  ctx.fillStyle = meetingActive ? '#14B8A6' : '#64748B';
  ctx.fill();

  ctx.fillStyle = '#1E293B';
  roundedRectPath(ctx, 1138, 178, 10, 148, 3);
  ctx.fill();
  ctx.fillStyle = meetingActive ? '#0F766E' : '#334155';
  ctx.fillRect(1136, 188, 3, 128);

  // Kitchenette & Lounge Furniture
  ctx.fillStyle = '#D6CFC2';
  ctx.fillRect(54, 654, 244, 52);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(54, 654, 244, 52);
  ctx.fillStyle = '#CBD5E1';
  roundedRectPath(ctx, 84, 664, 46, 30, 5);
  ctx.fill();
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#334155';
  roundedRectPath(ctx, 168, 666, 34, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(174, 672, 22, 6);
  ctx.fillStyle = '#E2E8F0';
  roundedRectPath(ctx, 308, 652, 54, 54, 5);
  ctx.fill();
  ctx.strokeStyle = '#94A3B8';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(276, 566, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#C9A87C';
  ctx.fill();
  ctx.strokeStyle = '#9E7B50';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  [
    { x: 234, y: 566 },
    { x: 318, y: 566 },
  ].forEach((s) => {
    ctx.beginPath();
    ctx.arc(s.x, s.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#475569';
    ctx.fill();
  });

  roundedRectPath(ctx, 434, 548, 280, 140, 12);
  ctx.fillStyle = '#DCE3DE';
  ctx.fill();
  ctx.strokeStyle = '#C4D0C8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#5B6E74';
  roundedRectPath(ctx, 456, 622, 180, 48, 8);
  ctx.fill();
  roundedRectPath(ctx, 456, 562, 48, 108, 8);
  ctx.fill();
  ctx.fillStyle = '#70848A';
  roundedRectPath(ctx, 506, 628, 56, 34, 5);
  ctx.fill();
  roundedRectPath(ctx, 568, 628, 58, 34, 5);
  ctx.fill();
  roundedRectPath(ctx, 464, 568, 32, 50, 5);
  ctx.fill();

  roundedRectPath(ctx, 536, 564, 86, 42, 8);
  ctx.fillStyle = '#D3B58F';
  ctx.fill();
  ctx.strokeStyle = '#A88962';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Doorway indicator (drawn after environment, walls drawn after desks)
  void meetingDoorway;
}

function drawStudioFlatWalls(
  ctx: CanvasRenderingContext2D,
  map: FloorMapDefinition,
  meetingActive: boolean
) {
  const { flatBounds, interiorWalls, meetingDoorway } = map;

  interiorWalls.forEach((wall, idx) => {
    if (idx === 0 || idx === 1) {
      ctx.fillStyle = 'rgba(148, 197, 214, 0.42)';
      ctx.fillRect(wall.x + 2, wall.y, wall.width - 4, wall.height);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x + 2, wall.y, wall.width - 4, wall.height);
    } else {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
    }
  });

  ctx.strokeStyle = meetingActive ? '#0F766E' : '#94A3B8';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(meetingDoorway.axisPos, meetingDoorway.start + 4);
  ctx.lineTo(meetingDoorway.axisPos, meetingDoorway.end - 4);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 10;
  ctx.strokeRect(
    flatBounds.left,
    flatBounds.top,
    flatBounds.right - flatBounds.left,
    flatBounds.bottom - flatBounds.top
  );

  [110, 320, 540, 860].forEach((wx) => {
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(wx, flatBounds.top - 4, 116, 8);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(wx, flatBounds.top - 4, 116, 8);
  });

  ctx.fillStyle = '#B89B78';
  roundedRectPath(ctx, 922, flatBounds.bottom - 20, 74, 14, 3);
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(928, flatBounds.bottom - 4, 62, 8);
}

/**
 * Pixel RPG Game-Style Office HQ Renderer (inspired by the user's attached screenshot)
 */
function drawGameHqEnvironment(
  ctx: CanvasRenderingContext2D,
  map: FloorMapDefinition,
  meetingUsersCount: number,
  now: number
) {
  const { flatBounds, meetingRoomZone } = map;
  const meetingActive = meetingUsersCount > 0;

  // 1. Lush Pixel Grass Lawn Exterior
  ctx.fillStyle = '#468E3F';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Subtle pixel grass tufts around the lawn
  ctx.fillStyle = '#3C7E36';
  for (let gx = 16; gx < WORLD_WIDTH; gx += 44) {
    for (let gy = 16; gy < WORLD_HEIGHT; gy += 42) {
      if (
        gx > flatBounds.left - 16 &&
        gx < flatBounds.right + 16 &&
        gy > flatBounds.top - 16 &&
        gy < flatBounds.bottom + 16
      ) {
        continue;
      }
      ctx.fillRect(gx, gy, 6, 3);
      ctx.fillRect(gx + 8, gy + 5, 4, 3);
    }
  }

  // Pixel-Art Perimeter Trees around the office building
  const trees: Array<[number, number, number]> = [
    [46, 54, 22], [186, 34, 21], [312, 32, 22], [446, 32, 20], [588, 32, 22], [730, 32, 21], [872, 32, 22], [1018, 34, 21], [1152, 62, 22],
    [44, 178, 22], [44, 286, 20], [44, 526, 22], [48, 662, 22],
    [1156, 194, 22], [1156, 356, 21], [1156, 514, 22], [1152, 668, 22],
    [194, 728, 21], [344, 730, 22], [496, 728, 21], [652, 730, 22], [808, 728, 21], [964, 730, 22],
  ];
  trees.forEach(([tx, ty, r]) => {
    // Shadow
    ctx.beginPath();
    ctx.arc(tx + 4, ty + 6, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20, 48, 20, 0.42)';
    ctx.fill();
    // Outer foliage
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.fillStyle = '#2E7D32';
    ctx.fill();
    ctx.strokeStyle = '#1B4332';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Highlight cluster
    ctx.beginPath();
    ctx.arc(tx - r * 0.28, ty - r * 0.28, r * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = '#66BB6A';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tx - r * 0.36, ty - r * 0.36, r * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#A5D6A7';
    ctx.fill();
  });

  // Wooden Entrance Boardwalk on West Side
  ctx.fillStyle = '#D4A373';
  ctx.fillRect(0, 356, flatBounds.left + 4, 48);
  ctx.strokeStyle = '#7F5539';
  ctx.lineWidth = 2;
  ctx.strokeRect(-2, 356, flatBounds.left + 6, 48);
  for (let bx = 14; bx < flatBounds.left; bx += 16) {
    ctx.beginPath();
    ctx.moveTo(bx, 356);
    ctx.lineTo(bx, 404);
    ctx.stroke();
  }

  // Building Drop Shadow
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.36)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#232B38';
  ctx.fillRect(
    flatBounds.left - 8,
    flatBounds.top - 8,
    flatBounds.right - flatBounds.left + 16,
    flatBounds.bottom - flatBounds.top + 16
  );
  ctx.restore();

  // 2. Warm Pixel-Art Wood Plank Main Interior Floor
  ctx.fillStyle = '#CE9A64';
  ctx.fillRect(
    flatBounds.left,
    flatBounds.top,
    flatBounds.right - flatBounds.left,
    flatBounds.bottom - flatBounds.top
  );

  // Horizontal pixel wood planks & staggered joints
  ctx.strokeStyle = 'rgba(122, 74, 34, 0.36)';
  ctx.lineWidth = 1.2;
  for (let py = flatBounds.top + 18; py < flatBounds.bottom; py += 18) {
    ctx.beginPath();
    ctx.moveTo(flatBounds.left, py);
    ctx.lineTo(946, py);
    ctx.stroke();
  }
  for (let row = 0; row < 35; row++) {
    const py = flatBounds.top + row * 18;
    const offset = (row % 3) * 38;
    for (let px = flatBounds.left + offset; px < 944; px += 114) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, Math.min(py + 18, flatBounds.bottom));
      ctx.stroke();
    }
  }

  // 3. Upper-Left Meeting Nook (Whiteboard + Round Green Table)
  ctx.fillStyle = meetingActive ? 'rgba(20, 184, 166, 0.14)' : 'rgba(255, 245, 225, 0.14)';
  ctx.fillRect(
    meetingRoomZone.x,
    meetingRoomZone.y,
    meetingRoomZone.width,
    meetingRoomZone.height
  );

  // Sprint Whiteboard along north wall (`TODO | DOING | REVIEW | DONE`)
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(118, 76, 224, 52);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(118, 76, 224, 52);
  const wbCols = [
    { label: 'TODO', x: 124, color: '#3B82F6' },
    { label: 'DOING', x: 178, color: '#F59E0B' },
    { label: 'REVIEW', x: 232, color: '#8B5CF6' },
    { label: 'DONE', x: 286, color: '#10B981' },
  ];
  ctx.font = '700 8px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  wbCols.forEach((col, i) => {
    ctx.fillStyle = '#475569';
    ctx.fillText(col.label, col.x + 2, 88);
    ctx.fillStyle = col.color;
    ctx.fillRect(col.x + 2, 93, 38, 8);
    ctx.fillRect(col.x + 2, 105, i % 2 === 0 ? 30 : 38, 8);
    if (i > 0) {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(col.x - 4, 78);
      ctx.lineTo(col.x - 4, 126);
      ctx.stroke();
    }
  });

  // Meeting Room Label
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillStyle = meetingActive ? '#0F766E' : '#3B2514';
  ctx.fillText(
    meetingActive
      ? `MEETING NOOK · ${meetingUsersCount} LIVE`
      : 'MEETING NOOK · WALK IN TO VIDEO CHAT',
    114,
    148
  );

  // Round Green Meeting Rug / Table & Colorful Pixel Cushions
  const mCx = 244;
  const mCy = 244;
  ctx.beginPath();
  ctx.arc(mCx, mCy, 56, 0, Math.PI * 2);
  ctx.fillStyle = meetingActive ? '#3D9965' : '#4E8C56';
  ctx.fill();
  ctx.strokeStyle = '#2B5934';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mCx, mCy, 44, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Center hub dot
  ctx.beginPath();
  ctx.arc(mCx, mCy, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mCx, mCy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = meetingActive ? '#2DD4BF' : '#94A3B8';
  ctx.fill();

  const cushionColors = ['#3B82F6', '#F59E0B', '#EF4444', '#14B8A6', '#8B5CF6', '#EC4899'];
  map.meetingRoomSeats.slice(0, 6).forEach((seat, idx) => {
    ctx.beginPath();
    ctx.arc(seat.x, seat.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = cushionColors[idx % cushionColors.length];
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // 4. Upper-Center Executive Burgundy Rug Wing
  ctx.fillStyle = '#8C3349';
  ctx.fillRect(426, 118, 306, 178);
  ctx.strokeStyle = '#682133';
  ctx.lineWidth = 4;
  ctx.strokeRect(426, 118, 306, 178);
  ctx.strokeStyle = 'rgba(254, 215, 170, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(434, 126, 290, 162);

  // Wooden Wall Plaque ("OFFICE HQ") + Pixel Bookcase + Wall Clock
  ctx.fillStyle = '#A46A3C';
  ctx.fillRect(520, 76, 120, 30);
  ctx.strokeStyle = '#3B2313';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(520, 76, 120, 30);
  ctx.fillStyle = '#FEF3C7';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('OFFICE HQ', 580, 95);

  // Pixel Bookshelf on upper-right of executive wall
  ctx.fillStyle = '#6B4226';
  ctx.fillRect(666, 76, 62, 34);
  ctx.strokeStyle = '#2C1810';
  ctx.lineWidth = 2;
  ctx.strokeRect(666, 76, 62, 34);
  const bookColors = ['#EF4444', '#3B82F6', '#F59E0B', '#10B981', '#EC4899', '#6366F1'];
  bookColors.forEach((bc, bi) => {
    ctx.fillStyle = bc;
    ctx.fillRect(671 + bi * 9, 81, 7, 11);
    ctx.fillStyle = bookColors[(bi + 2) % bookColors.length];
    ctx.fillRect(671 + bi * 9, 95, 7, 11);
  });

  // 5. Upper-Right Checkered Break Room & Starry Window Lounge
  const checkX = 752;
  const checkY = 74;
  const tileSize = 24;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#F3EFE6' : '#D4CFC5';
      ctx.fillRect(checkX + col * tileSize, checkY + row * tileSize, tileSize, tileSize);
    }
  }
  // Starry Night Window on north wall
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(822, 74, 96, 36);
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 3;
  ctx.strokeRect(822, 74, 96, 36);
  ctx.beginPath();
  ctx.moveTo(870, 74);
  ctx.lineTo(870, 110);
  ctx.stroke();
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(838, 84, 3, 3);
  ctx.fillRect(854, 94, 2, 2);
  ctx.fillRect(884, 86, 3, 3);
  ctx.fillRect(902, 92, 2, 2);

  // Espresso Bar Counter
  ctx.fillStyle = '#8B5E3C';
  ctx.fillRect(756, 140, 52, 46);
  ctx.strokeStyle = '#3B2313';
  ctx.lineWidth = 2;
  ctx.strokeRect(756, 140, 52, 46);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(766, 150, 26, 22);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(772, 155, 14, 4);

  // Lounge Rug + Teal Pixel Sofa + Coffee Table
  ctx.fillStyle = '#8F6A58';
  ctx.fillRect(762, 204, 168, 128);
  ctx.strokeStyle = '#6D4C3D';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(762, 204, 168, 128);
  // Teal Sofa
  ctx.fillStyle = '#2B7A88';
  roundedRectPath(ctx, 782, 222, 128, 38, 6);
  ctx.fill();
  ctx.strokeStyle = '#164E63';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#3B95A4';
  ctx.fillRect(792, 232, 50, 22);
  ctx.fillRect(848, 232, 50, 22);
  // Coffee Table
  ctx.fillStyle = '#A46A3C';
  ctx.fillRect(810, 276, 72, 28);
  ctx.strokeStyle = '#3B2313';
  ctx.lineWidth = 2;
  ctx.strokeRect(810, 276, 72, 28);

  // 6. Far-Right Dark-Slate Server Room with Blinking Server Racks
  ctx.fillStyle = '#232B3A';
  ctx.fillRect(950, flatBounds.top, flatBounds.right - 950, flatBounds.bottom - flatBounds.top);
  // Server Floor Grid
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
  ctx.lineWidth = 1;
  for (let sx = 950; sx <= flatBounds.right; sx += 26) {
    ctx.beginPath();
    ctx.moveTo(sx, flatBounds.top);
    ctx.lineTo(sx, flatBounds.bottom);
    ctx.stroke();
  }
  for (let sy = flatBounds.top; sy <= flatBounds.bottom; sy += 26) {
    ctx.beginPath();
    ctx.moveTo(950, sy);
    ctx.lineTo(flatBounds.right, sy);
    ctx.stroke();
  }
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SERVER ROOM', 1030, 92);

  // Animated Server Racks (Upper & Lower banks)
  const blinkPhase = Math.floor(now / 420);
  const rackXs = [972, 1016, 1060];
  const rackBanks = [110, 444];
  rackBanks.forEach((by, bankIdx) => {
    rackXs.forEach((rx, colIdx) => {
      ctx.fillStyle = '#111827';
      ctx.fillRect(rx, by, 30, 196);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(rx, by, 30, 196);
      for (let slot = 0; slot < 8; slot++) {
        const sy = by + 12 + slot * 22;
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(rx + 4, sy, 22, 14);
        const ledOn = (blinkPhase + slot + colIdx + bankIdx) % 3 !== 0;
        ctx.fillStyle =
          slot % 3 === 0
            ? ledOn
              ? '#22C55E'
              : '#14532D'
            : slot % 3 === 1
              ? ledOn
                ? '#38BDF8'
                : '#0C4A6E'
              : ledOn
                ? '#F59E0B'
                : '#78350F';
        ctx.fillRect(rx + 7, sy + 5, 5, 4);
        ctx.fillStyle = '#64748B';
        ctx.fillRect(rx + 15, sy + 5, 8, 4);
      }
    });
  });

  // 7. Lower Carpeted Cubicle Bays (Royal Blue, Indigo-Slate, Emerald-Sage)
  const bays = [
    { x: 108, fill: '#3B6CB7', border: '#264982', header: '#2563EB', label: 'POD A' },
    { x: 288, fill: '#5B669D', border: '#3B446E', header: '#6366F1', label: 'POD B' },
    { x: 468, fill: '#45826D', border: '#2D594A', header: '#0D9488', label: 'POD C' },
  ];
  bays.forEach((bay) => {
    ctx.fillStyle = bay.fill;
    ctx.fillRect(bay.x, 404, 168, 272);
    ctx.strokeStyle = bay.border;
    ctx.lineWidth = 3;
    ctx.strokeRect(bay.x, 404, 168, 272);
    // Top cubicle trim bar
    ctx.fillStyle = bay.header;
    ctx.fillRect(bay.x, 404, 168, 6);
  });

  // 8. Pull Req / Ops Board Zone (Bottom-Right beside Server Room)
  ctx.fillStyle = 'rgba(35, 43, 58, 0.14)';
  ctx.fillRect(674, 404, 256, 272);
  // Wall Pull Req Board (only prominent when expandable desks aren't covering it, placed right at x: 850)
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(852, 474, 72, 92);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(852, 474, 72, 92);
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 8px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PULL REQS', 888, 488);
  const ticketColors = ['#FDE68A', '#BFDBFE', '#BBF7D0', '#FECDD3'];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = ticketColors[(r * 2 + c) % ticketColors.length];
      ctx.fillRect(860 + c * 30, 496 + r * 20, 24, 14);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(860 + c * 30, 496 + r * 20, 24, 14);
    }
  }

  // Glowing Floor Conduit Cables connecting Cubicle Bays into Server Room!
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(192, 682);
  ctx.lineTo(972, 682);
  ctx.stroke();

  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(192, 676);
  ctx.lineTo(192, 681);
  ctx.lineTo(972, 681);
  ctx.stroke();

  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(372, 676);
  ctx.lineTo(372, 684);
  ctx.lineTo(972, 684);
  ctx.stroke();

  // Animated data pulse traveling along the server conduit
  const pulseX = 192 + ((now * 0.16) % 760);
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(pulseX, 680, 12, 3);
}

function drawGameHqWalls(
  ctx: CanvasRenderingContext2D,
  map: FloorMapDefinition,
  meetingActive: boolean
) {
  const { flatBounds, interiorWalls, meetingDoorway } = map;

  // Interior walls (dark slate pixel partitions)
  interiorWalls.forEach((wall) => {
    ctx.fillStyle = '#232B38';
    ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(wall.x, wall.y, wall.width, wall.height);
  });

  // Meeting Room doorway dashed glow line
  ctx.strokeStyle = meetingActive ? '#14B8A6' : '#E2E8F0';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(meetingDoorway.axisPos, meetingDoorway.start + 4);
  ctx.lineTo(meetingDoorway.axisPos, meetingDoorway.end - 4);
  ctx.stroke();
  ctx.setLineDash([]);

  // Thick Dark-Slate Pixel Perimeter Walls
  ctx.strokeStyle = '#232B38';
  ctx.lineWidth = 12;
  ctx.strokeRect(
    flatBounds.left,
    flatBounds.top,
    flatBounds.right - flatBounds.left,
    flatBounds.bottom - flatBounds.top
  );
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.strokeRect(
    flatBounds.left - 5,
    flatBounds.top - 5,
    flatBounds.right - flatBounds.left + 10,
    flatBounds.bottom - flatBounds.top + 10
  );

  // Open Boardwalk Entrance Break on Left Wall
  ctx.fillStyle = '#D4A373';
  ctx.fillRect(flatBounds.left - 8, 358, 16, 44);
}

/**
 * Central Boardroom Loft Architectural Renderer
 */
function drawExecutiveLoftEnvironment(
  ctx: CanvasRenderingContext2D,
  map: FloorMapDefinition,
  meetingUsersCount: number
) {
  const { flatBounds, meetingRoomZone, meetingRoomSeats } = map;
  const meetingActive = meetingUsersCount > 0;

  ctx.fillStyle = '#E8EEF4';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Blueprint grid outside
  ctx.fillStyle = '#CBD5E1';
  for (let gx = 20; gx < WORLD_WIDTH; gx += 28) {
    for (let gy = 20; gy < WORLD_HEIGHT; gy += 28) {
      if (
        gx > flatBounds.left &&
        gx < flatBounds.right &&
        gy > flatBounds.top &&
        gy < flatBounds.bottom
      ) {
        continue;
      }
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // Drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#FFFFFF';
  roundedRectPath(
    ctx,
    flatBounds.left - 8,
    flatBounds.top - 8,
    flatBounds.right - flatBounds.left + 16,
    flatBounds.bottom - flatBounds.top + 16,
    10
  );
  ctx.fill();
  ctx.restore();

  // Polished concrete / light terrazzo center floor
  ctx.fillStyle = '#EFECE6';
  ctx.fillRect(
    flatBounds.left,
    flatBounds.top,
    flatBounds.right - flatBounds.left,
    flatBounds.bottom - flatBounds.top
  );

  // Warm Ash Wood Wings (West & East)
  ctx.fillStyle = '#EDE4D5';
  ctx.fillRect(flatBounds.left, flatBounds.top, 366, flatBounds.bottom - flatBounds.top);
  ctx.fillRect(786, flatBounds.top, flatBounds.right - 786, flatBounds.bottom - flatBounds.top);

  ctx.strokeStyle = 'rgba(168, 146, 118, 0.22)';
  ctx.lineWidth = 1;
  for (let py = flatBounds.top + 24; py < flatBounds.bottom; py += 24) {
    ctx.beginPath();
    ctx.moveTo(flatBounds.left, py);
    ctx.lineTo(414, py);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(786, py);
    ctx.lineTo(flatBounds.right, py);
    ctx.stroke();
  }

  // Central Glass Boardroom Floor
  ctx.fillStyle = meetingActive ? '#E1F0EC' : '#E5ECF2';
  ctx.fillRect(
    meetingRoomZone.x,
    meetingRoomZone.y,
    meetingRoomZone.width,
    meetingRoomZone.height
  );

  // Subtle woven rug inside central hub
  roundedRectPath(
    ctx,
    meetingRoomZone.x + 26,
    meetingRoomZone.y + 38,
    meetingRoomZone.width - 52,
    meetingRoomZone.height - 70,
    18
  );
  ctx.fillStyle = meetingActive ? 'rgba(15, 118, 110, 0.08)' : 'rgba(148, 163, 184, 0.12)';
  ctx.fill();

  // Room labels
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(71, 85, 105, 0.72)';
  ctx.textAlign = 'left';
  ctx.fillText('WEST TEAM WING', 72, 74);
  ctx.fillText('EAST TEAM WING', 810, 74);
  ctx.textAlign = 'center';
  ctx.fillText('SOUTH ESPRESSO LOUNGE', 600, 540);

  // Central Hub Title
  ctx.fillStyle = meetingActive ? '#0F766E' : '#475569';
  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CENTRAL MEETING HUB', 600, meetingRoomZone.y + 24);
  ctx.font = '500 11px "DM Sans", sans-serif';
  ctx.fillStyle = meetingActive ? '#0F766E' : '#64748B';
  ctx.fillText(
    meetingUsersCount === 0
      ? 'Walk in to auto-join video meeting'
      : `${meetingUsersCount} connected in video meeting`,
    600,
    meetingRoomZone.y + 40
  );

  // Circular Walnut Boardroom Table & Chairs
  const cx = 600;
  const cy = 274;
  meetingRoomSeats.forEach((seat) => {
    const angle = Math.atan2(cy - seat.y, cx - seat.x);
    ctx.save();
    ctx.translate(seat.x, seat.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#475569';
    roundedRectPath(ctx, -12, -13, 22, 26, 7);
    ctx.fill();
    ctx.restore();
  });

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 76, 0, Math.PI * 2);
  ctx.fillStyle = '#7C5A3E';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, 76, 0, Math.PI * 2);
  ctx.strokeStyle = '#5C402B';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = meetingActive ? '#14B8A6' : '#64748B';
  ctx.fill();

  // South Espresso Bar & Lounge Seating
  roundedRectPath(ctx, 412, 558, 376, 130, 12);
  ctx.fillStyle = '#DCE4E1';
  ctx.fill();
  ctx.strokeStyle = '#C3D0CB';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Espresso Island Counter
  roundedRectPath(ctx, 476, 628, 248, 44, 7);
  ctx.fillStyle = '#475569';
  ctx.fill();
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(500, 640, 42, 20);
  ctx.fillStyle = '#1E293B';
  roundedRectPath(ctx, 640, 638, 36, 24, 4);
  ctx.fill();
  // Lounge stools
  [512, 570, 628, 686].forEach((sx) => {
    ctx.beginPath();
    ctx.arc(sx, 606, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#64748B';
    ctx.fill();
  });
}

function drawExecutiveLoftWalls(
  ctx: CanvasRenderingContext2D,
  map: FloorMapDefinition,
  meetingActive: boolean
) {
  const { flatBounds, interiorWalls, meetingDoorway } = map;

  // Frosted glass walls enclosing central boardroom
  interiorWalls.forEach((wall) => {
    ctx.fillStyle = 'rgba(148, 197, 214, 0.42)';
    ctx.fillRect(wall.x + 1, wall.y + 1, wall.width - 2, wall.height - 2);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(wall.x + 1, wall.y + 1, wall.width - 2, wall.height - 2);
  });

  // Horizontal doorway strip on south side of boardroom
  ctx.strokeStyle = meetingActive ? '#0F766E' : '#94A3B8';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(meetingDoorway.start + 4, meetingDoorway.axisPos);
  ctx.lineTo(meetingDoorway.end - 4, meetingDoorway.axisPos);
  ctx.stroke();
  ctx.setLineDash([]);

  // Exterior structural walls
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 10;
  ctx.strokeRect(
    flatBounds.left,
    flatBounds.top,
    flatBounds.right - flatBounds.left,
    flatBounds.bottom - flatBounds.top
  );

  // North skylight windows
  [120, 270, 520, 840, 990].forEach((wx) => {
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(wx, flatBounds.top - 4, 92, 8);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(wx, flatBounds.top - 4, 92, 8);
  });
}

export const FloorplanCanvas: React.FC<FloorplanCanvasProps> = ({
  floorMapId,
  desks,
  users,
  selfId,
  selectedDeskId,
  activeCallPeerId,
  pingedDeskId,
  walkRequest,
  onSelectDesk,
  onMoveSelf,
  onClaimDesk,
  onLeaveDesk,
  onSendAlert,
  onStartCall,
  onCopyInviteLink,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredDeskId, setHoveredDeskId] = useState<string | null>(null);
  const [hoverZoneLabel, setHoverZoneLabel] = useState<string | null>(null);
  const [quickNote, setQuickNote] = useState('');

  // Mutable refs for 60fps loop without React re-render overhead
  const floorMapIdRef = useRef<FloorMapId>(floorMapId);
  const desksRef = useRef(desks);
  const usersRef = useRef(users);
  const selfIdRef = useRef(selfId);
  const selectedDeskRef = useRef(selectedDeskId);
  const hoveredDeskRef = useRef(hoveredDeskId);
  const activeCallPeerRef = useRef(activeCallPeerId);
  const pingedDeskRef = useRef(pingedDeskId);
  const onMoveSelfRef = useRef(onMoveSelf);

  // Smooth local avatar physics + remote avatar interpolation
  const localPosRef = useRef<{ x: number; y: number; facing: FacingDirection } | null>(null);
  const waypointsRef = useRef<Waypoint[]>([]);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const renderPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const clickRippleRef = useRef<{ x: number; y: number; startedAt: number } | null>(null);

  useEffect(() => {
    if (floorMapIdRef.current !== floorMapId) {
      floorMapIdRef.current = floorMapId;
      waypointsRef.current = [];
      const me = usersRef.current.find((u) => u.id === selfIdRef.current);
      if (me) {
        localPosRef.current = { x: me.x, y: me.y, facing: me.facing };
      }
      renderPositionsRef.current.clear();
    }
  }, [floorMapId]);

  useEffect(() => {
    desksRef.current = desks;
  }, [desks]);
  useEffect(() => {
    usersRef.current = users;
    const me = users.find((u) => u.id === selfId);
    if (me) {
      if (!localPosRef.current) {
        localPosRef.current = { x: me.x, y: me.y, facing: me.facing };
      } else {
        const dist = Math.hypot(me.x - localPosRef.current.x, me.y - localPosRef.current.y);
        if (dist > 70 && waypointsRef.current.length === 0) {
          localPosRef.current = { x: me.x, y: me.y, facing: me.facing };
        }
      }
    }
  }, [users, selfId]);
  useEffect(() => {
    selfIdRef.current = selfId;
  }, [selfId]);
  useEffect(() => {
    selectedDeskRef.current = selectedDeskId;
  }, [selectedDeskId]);
  useEffect(() => {
    hoveredDeskRef.current = hoveredDeskId;
  }, [hoveredDeskId]);
  useEffect(() => {
    activeCallPeerRef.current = activeCallPeerId;
  }, [activeCallPeerId]);
  useEffect(() => {
    pingedDeskRef.current = pingedDeskId;
  }, [pingedDeskId]);
  useEffect(() => {
    setQuickNote('');
  }, [selectedDeskId]);
  useEffect(() => {
    onMoveSelfRef.current = onMoveSelf;
  }, [onMoveSelf]);

  // Handle external walk requests (e.g. "Walk to Meeting Room" button)
  useEffect(() => {
    if (!walkRequest || !localPosRef.current) return;
    waypointsRef.current = buildSmartWaypoints(
      localPosRef.current.x,
      localPosRef.current.y,
      walkRequest.x,
      walkRequest.y,
      floorMapIdRef.current
    );
    clickRippleRef.current = { x: walkRequest.x, y: walkRequest.y, startedAt: performance.now() };
  }, [walkRequest]);

  // Keyboard WASD / Arrow movement listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const key = e.key.toLowerCase();
      if (
        ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)
      ) {
        e.preventDefault();
        keysPressedRef.current.add(key);
        waypointsRef.current = [];
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => {
      keysPressedRef.current.clear();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const getWorldCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = WORLD_WIDTH / rect.width;
    const scaleY = WORLD_HEIGHT / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const findDeskAtPoint = (wx: number, wy: number): DeskState | null => {
    for (const desk of desksRef.current) {
      if (!desk.active) continue;
      const padX = 8;
      const padTop = desk.facing === 'down' ? 28 : 10;
      const padBottom = desk.facing === 'up' ? 32 : 14;
      if (
        wx >= desk.x - padX &&
        wx <= desk.x + desk.width + padX &&
        wy >= desk.y - padTop &&
        wy <= desk.y + desk.height + padBottom
      ) {
        return desk;
      }
    }
    return null;
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getWorldCoords(e);
    if (!pt) return;
    const desk = findDeskAtPoint(pt.x, pt.y);
    if (desk) {
      setHoveredDeskId(desk.id);
      setHoverZoneLabel(`${desk.code} · ${desk.designation}`);
      return;
    }
    setHoveredDeskId(null);
    const activeMapId = floorMapIdRef.current;
    const map = getFloorMap(activeMapId);

    if (isInsideMeetingRoom(pt.x, pt.y, activeMapId)) {
      setHoverZoneLabel('Meeting Room · Click to enter video chat');
      return;
    }

    for (const hz of map.hoverZones) {
      if (
        pt.x >= hz.zone.x &&
        pt.x <= hz.zone.x + hz.zone.width &&
        pt.y >= hz.zone.y &&
        pt.y <= hz.zone.y + hz.zone.height
      ) {
        setHoverZoneLabel(hz.label);
        return;
      }
    }
    setHoverZoneLabel(null);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getWorldCoords(e);
    if (!pt) return;

    const clickedDesk = findDeskAtPoint(pt.x, pt.y);
    if (clickedDesk) {
      playDeskClickSound();
      onSelectDesk(clickedDesk.id);
      return;
    }

    const activeMapId = floorMapIdRef.current;
    const map = getFloorMap(activeMapId);
    if (
      pt.x >= map.flatBounds.left &&
      pt.x <= map.flatBounds.right &&
      pt.y >= map.flatBounds.top &&
      pt.y <= map.flatBounds.bottom
    ) {
      onSelectDesk(null);
      if (localPosRef.current) {
        waypointsRef.current = buildSmartWaypoints(
          localPosRef.current.x,
          localPosRef.current.y,
          pt.x,
          pt.y,
          activeMapId
        );
        clickRippleRef.current = { x: pt.x, y: pt.y, startedAt: performance.now() };
      }
    }
  };

  // Main 60fps Multi-Map Render + Movement Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const drawFloorplan = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const activeMapId = floorMapIdRef.current;
      const map = getFloorMap(activeMapId);
      const isGameStyle = activeMapId === 'game-hq';

      // --- 1. Advance Local Avatar Movement ---
      const local = localPosRef.current;
      if (local && selfIdRef.current) {
        const speed = 225;
        let dx = 0;
        let dy = 0;
        const keys = keysPressedRef.current;
        if (keys.has('w') || keys.has('arrowup')) dy -= 1;
        if (keys.has('s') || keys.has('arrowdown')) dy += 1;
        if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
        if (keys.has('d') || keys.has('arrowright')) dx += 1;

        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          dx = (dx / len) * speed * dt;
          dy = (dy / len) * speed * dt;
          const clamped = clampWalkablePosition(
            local.x,
            local.y,
            local.x + dx,
            local.y + dy,
            activeMapId
          );
          const facing: FacingDirection =
            Math.abs(dx) > Math.abs(dy)
              ? dx > 0
                ? 'right'
                : 'left'
              : dy > 0
                ? 'down'
                : 'up';
          local.x = clamped.x;
          local.y = clamped.y;
          local.facing = facing;
          onMoveSelfRef.current(local.x, local.y, facing);
        } else if (waypointsRef.current.length > 0) {
          const target = waypointsRef.current[0];
          const vx = target.x - local.x;
          const vy = target.y - local.y;
          const dist = Math.hypot(vx, vy);
          const step = speed * dt;

          if (dist <= Math.max(step, 4)) {
            const clamped = clampWalkablePosition(
              local.x,
              local.y,
              target.x,
              target.y,
              activeMapId
            );
            local.x = clamped.x;
            local.y = clamped.y;
            waypointsRef.current.shift();
            onMoveSelfRef.current(local.x, local.y, local.facing);
          } else {
            const mx = (vx / dist) * step;
            const my = (vy / dist) * step;
            const clamped = clampWalkablePosition(
              local.x,
              local.y,
              local.x + mx,
              local.y + my,
              activeMapId
            );
            const facing: FacingDirection =
              Math.abs(vx) > Math.abs(vy)
                ? vx > 0
                  ? 'right'
                  : 'left'
                : vy > 0
                  ? 'down'
                  : 'up';
            if (Math.hypot(clamped.x - local.x, clamped.y - local.y) < 0.4) {
              waypointsRef.current = [];
            } else {
              local.x = clamped.x;
              local.y = clamped.y;
              local.facing = facing;
              onMoveSelfRef.current(local.x, local.y, facing);
            }
          }
        }
      }

      // --- 2. Resize Canvas for Crisp HiDPI Rendering ---
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(WORLD_WIDTH * dpr);
      const targetH = Math.round(WORLD_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const meetingUsers = usersRef.current.filter((u) => u.inMeetingRoom);
      const meetingActive = meetingUsers.length > 0;

      // --- 3. Draw Selected Floor Map Environment ---
      if (activeMapId === 'game-hq') {
        drawGameHqEnvironment(ctx, map, meetingUsers.length, now);
      } else if (activeMapId === 'executive-loft') {
        drawExecutiveLoftEnvironment(ctx, map, meetingUsers.length);
      } else {
        drawStudioFlatEnvironment(ctx, map, meetingUsers.length);
      }

      // --- 4. Draw Clickable Workstation PCs (Styled to Match Active Floor Map) ---
      const activeCallPeer = activeCallPeerRef.current;

      desksRef.current.forEach((desk) => {
        if (!desk.active) return;
        const occupant = desk.occupantId
          ? usersRef.current.find((u) => u.id === desk.occupantId) ?? null
          : null;
        const isSelected = selectedDeskRef.current === desk.id;
        const isHovered = hoveredDeskRef.current === desk.id;
        const isOnCallWithPeer = Boolean(occupant && occupant.id === activeCallPeer);
        const isPinged = pingedDeskRef.current === desk.id;

        if (isPinged) {
          const pulse = (now % 900) / 900;
          const expand = 8 + pulse * 18;
          ctx.save();
          roundedRectPath(
            ctx,
            desk.x - expand,
            desk.y - expand,
            desk.width + expand * 2,
            desk.height + expand * 2,
            isGameStyle ? 6 : 14
          );
          ctx.strokeStyle = isGameStyle
            ? `rgba(250, 204, 21, ${(1 - pulse) * 0.95})`
            : `rgba(15, 118, 110, ${(1 - pulse) * 0.85})`;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        }

        if (isSelected || isHovered || isOnCallWithPeer) {
          ctx.save();
          roundedRectPath(
            ctx,
            desk.x - 6,
            desk.y - 6,
            desk.width + 12,
            desk.height + 12,
            isGameStyle ? 6 : 11
          );
          ctx.strokeStyle = isGameStyle
            ? isSelected
              ? '#FACC15'
              : 'rgba(250, 204, 21, 0.78)'
            : isSelected || isOnCallWithPeer
              ? '#0F766E'
              : 'rgba(15, 118, 110, 0.55)';
          ctx.lineWidth = isSelected || isOnCallWithPeer ? 2.5 : 1.75;
          ctx.fillStyle = isGameStyle
            ? 'rgba(250, 204, 21, 0.14)'
            : isSelected
              ? 'rgba(15, 118, 110, 0.08)'
              : 'rgba(15, 118, 110, 0.04)';
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Ergonomic / Pixel Chair
        const chairY = desk.facing === 'up' ? desk.y + desk.height + 10 : desk.y - 10;
        ctx.save();
        ctx.translate(desk.seatX, chairY);
        ctx.fillStyle = isGameStyle ? (occupant ? '#1E293B' : '#334155') : occupant ? '#334155' : '#64748B';
        roundedRectPath(ctx, -15, -11, 30, 20, isGameStyle ? 4 : 7);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        const backOffset = desk.facing === 'up' ? 6 : -12;
        roundedRectPath(ctx, -14, backOffset, 28, 6, isGameStyle ? 2 : 3);
        ctx.fill();
        ctx.restore();

        // Desk Tabletop
        ctx.save();
        ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
        ctx.shadowBlur = isGameStyle ? 4 : 8;
        ctx.shadowOffsetY = 3;
        roundedRectPath(ctx, desk.x, desk.y, desk.width, desk.height, isGameStyle ? 3 : 7);
        ctx.fillStyle = isGameStyle ? '#A66E41' : '#FFFFFF';
        ctx.fill();
        ctx.restore();

        roundedRectPath(ctx, desk.x, desk.y, desk.width, desk.height, isGameStyle ? 3 : 7);
        ctx.strokeStyle = isGameStyle
          ? occupant
            ? '#FACC15'
            : '#422614'
          : occupant
            ? '#0F766E'
            : '#CBD5E1';
        ctx.lineWidth = isGameStyle ? 2 : occupant ? 1.8 : 1.3;
        ctx.stroke();

        // Monitor & PC Peripherals
        const monitorY = desk.facing === 'up' ? desk.y + 8 : desk.y + desk.height - 18;
        const keyboardY = desk.facing === 'up' ? desk.y + 24 : desk.y + desk.height - 34;

        ctx.fillStyle = '#475569';
        ctx.fillRect(desk.x + desk.width / 2 - 10, monitorY + 2, 20, 5);

        ctx.fillStyle = '#0F172A';
        roundedRectPath(ctx, desk.x + 22, monitorY, desk.width - 44, 10, isGameStyle ? 1.5 : 3);
        ctx.fill();

        ctx.fillStyle = occupant
          ? isGameStyle
            ? '#38BDF8'
            : '#14B8A6'
          : '#94A3B8';
        ctx.fillRect(
          desk.x + 26,
          desk.facing === 'up' ? monitorY + 7 : monitorY + 1,
          desk.width - 52,
          2.5
        );

        // Keyboard
        ctx.fillStyle = isGameStyle ? '#CBD5E1' : '#E2E8F0';
        roundedRectPath(ctx, desk.x + 32, keyboardY, 42, 11, 2);
        ctx.fill();
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Mouse & Pad
        ctx.fillStyle = isGameStyle ? '#1E293B' : '#CBD5E1';
        roundedRectPath(ctx, desk.x + 80, keyboardY - 1, 15, 13, 2.5);
        ctx.fill();
        ctx.fillStyle = isGameStyle ? '#94A3B8' : '#334155';
        roundedRectPath(ctx, desk.x + 85, keyboardY + 2, 5, 8, 2.5);
        ctx.fill();

        // Coffee mug accent
        ctx.beginPath();
        ctx.arc(desk.x + 14, desk.y + desk.height / 2, 5, 0, Math.PI * 2);
        ctx.fillStyle = occupant ? '#F59E0B' : '#CBD5E1';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(desk.x + 14, desk.y + desk.height / 2, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = '#451A03';
        ctx.fill();

        // Designation Plate (High contrast plate in Game HQ so text is razor-sharp over colored carpets!)
        const labelY = desk.facing === 'up' ? desk.y - 26 : desk.y + desk.height + 6;
        const displayDesignation =
          desk.designation.length > 18
            ? desk.designation.slice(0, 17) + '…'
            : desk.designation;
        const subText = occupant ? `${desk.code} · ${occupant.name}` : `${desk.code} · Open`;
        const cleanSub = subText.length > 22 ? subText.slice(0, 21) + '…' : subText;

        if (isGameStyle) {
          // Crisp pixel-game placard behind text so it stands out over burgundy/blue/indigo carpets
          const plateW = Math.max(desk.width + 8, 128);
          const plateX = desk.x + desk.width / 2 - plateW / 2;
          roundedRectPath(ctx, plateX, labelY, plateW, 24, 3);
          ctx.fillStyle = occupant ? 'rgba(15, 23, 42, 0.92)' : 'rgba(15, 23, 42, 0.74)';
          ctx.fill();
          ctx.strokeStyle = occupant ? '#38BDF8' : 'rgba(148, 163, 184, 0.5)';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(displayDesignation, desk.x + desk.width / 2, labelY + 10.5);

          ctx.font = '500 8.5px "JetBrains Mono", monospace';
          ctx.fillStyle = occupant ? '#38BDF8' : '#CBD5E1';
          ctx.fillText(cleanSub, desk.x + desk.width / 2, labelY + 20.5);
        } else {
          ctx.textAlign = 'center';
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = occupant ? '#0F172A' : '#475569';
          ctx.fillText(displayDesignation, desk.x + desk.width / 2, labelY + 12);

          ctx.font = '500 9.5px "JetBrains Mono", monospace';
          ctx.fillStyle = occupant ? '#0F766E' : '#94A3B8';
          ctx.fillText(cleanSub, desk.x + desk.width / 2, labelY + 24);
        }
      });

      // --- 5. Draw Selected Floor Map Structural Walls ---
      if (activeMapId === 'game-hq') {
        drawGameHqWalls(ctx, map, meetingActive);
      } else if (activeMapId === 'executive-loft') {
        drawExecutiveLoftWalls(ctx, map, meetingActive);
      } else {
        drawStudioFlatWalls(ctx, map, meetingActive);
      }

      // --- 6. Click-to-Walk Ripple Indicator ---
      if (clickRippleRef.current) {
        const elapsed = now - clickRippleRef.current.startedAt;
        if (elapsed < 600) {
          const progress = elapsed / 600;
          ctx.beginPath();
          ctx.arc(
            clickRippleRef.current.x,
            clickRippleRef.current.y,
            6 + progress * 18,
            0,
            Math.PI * 2
          );
          ctx.strokeStyle = isGameStyle
            ? `rgba(250, 204, 21, ${(1 - progress) * 0.85})`
            : `rgba(15, 118, 110, ${(1 - progress) * 0.65})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          clickRippleRef.current = null;
        }
      }

      // --- 7. Draw Live Teammate Avatars (Top-Down) ---
      const sortedUsers = [...usersRef.current].sort((a, b) => a.y - b.y);
      sortedUsers.forEach((user) => {
        const isSelf = user.id === selfIdRef.current;
        let rx = user.x;
        let ry = user.y;

        if (isSelf && localPosRef.current) {
          rx = localPosRef.current.x;
          ry = localPosRef.current.y;
        } else {
          const prev = renderPositionsRef.current.get(user.id) ?? { x: user.x, y: user.y };
          rx = prev.x + (user.x - prev.x) * Math.min(1, dt * 12);
          ry = prev.y + (user.y - prev.y) * Math.min(1, dt * 12);
          renderPositionsRef.current.set(user.id, { x: rx, y: ry });
        }

        ctx.beginPath();
        ctx.ellipse(rx, ry + 5, 15, 11, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.fill();

        if (isSelf || user.status !== 'available') {
          ctx.beginPath();
          ctx.arc(rx, ry, 20, 0, Math.PI * 2);
          ctx.strokeStyle =
            user.status === 'in-meeting'
              ? isGameStyle
                ? '#2DD4BF'
                : '#0F766E'
              : user.status === 'in-call'
                ? '#38BDF8'
                : isGameStyle
                  ? '#FACC15'
                  : 'rgba(15, 23, 42, 0.35)';
          ctx.lineWidth = isSelf ? 2.2 : 2.2;
          ctx.stroke();
        }

        const rot =
          user.facing === 'up'
            ? -Math.PI / 2
            : user.facing === 'down'
              ? Math.PI / 2
              : user.facing === 'left'
                ? Math.PI
                : 0;

        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(rot);

        ctx.fillStyle = user.avatarColor;
        roundedRectPath(ctx, -9, -15, 18, 30, isGameStyle ? 5 : 9);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(2, 0, 9.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FDE6C4';
        ctx.fill();
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(-0.5, 0, 9, Math.PI * 0.55, Math.PI * 1.45);
        ctx.fillStyle = '#1E293B';
        ctx.fill();

        ctx.restore();

        const tagText = isSelf ? `${user.name} (You)` : user.name;
        ctx.font = isGameStyle
          ? '700 10.5px "JetBrains Mono", monospace'
          : '600 11px "DM Sans", sans-serif';
        const textWidth = ctx.measureText(tagText).width;
        const boxW = textWidth + 14;
        const boxH = 19;
        const boxX = rx - boxW / 2;
        const boxY = ry + 20;

        roundedRectPath(ctx, boxX, boxY, boxW, boxH, isGameStyle ? 3 : 5);
        ctx.fillStyle = isSelf ? '#0F172A' : 'rgba(255, 255, 255, 0.95)';
        ctx.fill();
        ctx.strokeStyle = isSelf ? (isGameStyle ? '#FACC15' : '#0F172A') : '#94A3B8';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = isSelf ? '#FFFFFF' : '#0F172A';
        ctx.textAlign = 'center';
        ctx.fillText(tagText, rx, boxY + 13);
      });

      ctx.restore();
      rafId = requestAnimationFrame(drawFloorplan);
    };

    rafId = requestAnimationFrame(drawFloorplan);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const selectedDesk = desks.find((d) => d.id === selectedDeskId && d.active) ?? null;
  const selectedOccupant = selectedDesk?.occupantId
    ? users.find((u) => u.id === selectedDesk.occupantId) ?? null
    : null;
  const isOwnSelectedDesk = Boolean(selectedOccupant && selectedOccupant.id === selfId);

  const popoverStyle = selectedDesk
    ? (() => {
        const cxPct = ((selectedDesk.x + selectedDesk.width / 2) / WORLD_WIDTH) * 100;
        const cyPct = ((selectedDesk.y + selectedDesk.height / 2) / WORLD_HEIGHT) * 100;
        const placeLeft = cxPct > 52;
        const placeAbove = cyPct > 55;
        return {
          left: `${Math.min(Math.max(cxPct + (placeLeft ? -1 : 1), 4), 96)}%`,
          top: `${Math.min(Math.max(cyPct, 8), 92)}%`,
          transform: `translate(${placeLeft ? '-100%' : '0%'}, ${placeAbove ? '-90%' : '-10%'})`,
        };
      })()
    : undefined;

  const triggerAlert = (kind: ConnectAlertKind) => {
    if (!selectedDesk || !selectedOccupant || isOwnSelectedDesk) return;
    onSendAlert(selectedOccupant.id, kind, selectedDesk.id, quickNote.trim() || undefined);
    setQuickNote('');
    onSelectDesk(null);
  };

  const activeMap = getFloorMap(floorMapId);

  return (
    <div
      ref={containerRef}
      className={`relative flex-1 min-h-[280px] sm:min-h-[340px] flex flex-col select-none overflow-hidden ${
        floorMapId === 'game-hq' ? 'bg-[#3A7835]' : 'bg-[#EEF2F6]'
      }`}
    >
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center p-2 sm:p-4 overflow-hidden">
        <div className="relative max-w-full max-h-full aspect-[1200/760]">
          <canvas
            ref={canvasRef}
            onMouseMove={handleCanvasMouseMove}
            onMouseLeave={() => {
              setHoveredDeskId(null);
              setHoverZoneLabel(null);
            }}
            onClick={handleCanvasClick}
            className={`w-full h-full block rounded-lg ${
              hoveredDeskId ? 'cursor-pointer' : 'cursor-crosshair'
            }`}
          />

          {/* Floating PC Connect Popover anchored directly next to the clicked table */}
          {selectedDesk && popoverStyle && (
            <div
              style={popoverStyle}
              onClick={(e) => e.stopPropagation()}
              className="hidden sm:block absolute z-20 w-64 md:w-72 max-w-[calc(100%-16px)] max-h-[calc(100%-16px)] overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-xl p-3.5 text-left"
            >
              <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="min-w-0">
                  <p className="text-[11px] font-mono text-slate-500 truncate">
                    {selectedDesk.code}
                    {' · '}
                    {selectedOccupant
                      ? isOwnSelectedDesk
                        ? 'Your PC'
                        : selectedOccupant.name
                      : 'Open PC'}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                    {selectedDesk.designation}
                  </p>
                </div>
                <button
                  onClick={() => onSelectDesk(null)}
                  className="p-1 rounded text-slate-400 hover:text-slate-700 transition-colors shrink-0"
                  title="Close"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {isOwnSelectedDesk ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-slate-500">
                    You are currently seated at this workstation.
                  </p>
                  <button
                    onClick={() => {
                      onLeaveDesk();
                      onSelectDesk(null);
                    }}
                    className="w-full px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                  >
                    Stand Up From Desk
                  </button>
                </div>
              ) : (
                <div className="mt-2.5 space-y-2.5">
                  {selectedOccupant ? (
                    <input
                      type="text"
                      value={quickNote}
                      onChange={(e) => setQuickNote(e.target.value)}
                      maxLength={140}
                      placeholder={`Quick note for ${selectedOccupant.name} (optional)...`}
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-700"
                    />
                  ) : (
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      No teammate is seated here yet. Share the invite link or sit at this PC to claim it.
                    </p>
                  )}

                  <div className="space-y-1.5">
                    <button
                      onClick={() => triggerAlert('ping')}
                      disabled={!selectedOccupant}
                      className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 rounded-md transition-colors whitespace-nowrap"
                    >
                      <BellRing className="w-3.5 h-3.5 shrink-0" />
                      Send Screen Alert
                    </button>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => triggerAlert('chat')}
                        disabled={!selectedOccupant}
                        className="inline-flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 rounded-md transition-colors whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                        Want to Chat
                      </button>

                      <button
                        onClick={() => triggerAlert('meeting')}
                        disabled={!selectedOccupant}
                        className="inline-flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 rounded-md transition-colors whitespace-nowrap"
                      >
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        Meeting Invite
                      </button>

                      <button
                        onClick={() => {
                          if (!selectedOccupant) return;
                          onStartCall(selectedOccupant.id, 'voice');
                          onSelectDesk(null);
                        }}
                        disabled={!selectedOccupant || Boolean(activeCallPeerId)}
                        className="inline-flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 rounded-md transition-colors whitespace-nowrap"
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        Voice Call
                      </button>

                      <button
                        onClick={() => {
                          if (!selectedOccupant) return;
                          onStartCall(selectedOccupant.id, 'video');
                          onSelectDesk(null);
                        }}
                        disabled={!selectedOccupant || Boolean(activeCallPeerId)}
                        className="inline-flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 rounded-md transition-colors whitespace-nowrap"
                      >
                        <Video className="w-3.5 h-3.5 shrink-0" />
                        Video Call
                      </button>
                    </div>
                  </div>

                  {!selectedOccupant && (
                    <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          onClaimDesk(selectedDesk.id);
                          onSelectDesk(null);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Sit Here
                      </button>
                      <button
                        onClick={onCopyInviteLink}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Invite Team
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* In-flow spatial hint bar (never overlaps canvas, desks, or meeting dock) */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-white border-t border-slate-200 px-3 sm:px-4 py-1.5 text-[11px] sm:text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <span className="font-medium text-slate-800">{activeMap.name}</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>Click any teammate’s PC to alert, chat, meet, or call</span>
          <span aria-hidden="true" className="text-slate-300 hidden md:inline">·</span>
          <span className="hidden md:inline">Click floor or use WASD to walk</span>
        </div>
        {hoverZoneLabel && (
          <span className="font-medium text-teal-800 truncate max-w-full">
            {hoverZoneLabel}
          </span>
        )}
      </div>
    </div>
  );
};
