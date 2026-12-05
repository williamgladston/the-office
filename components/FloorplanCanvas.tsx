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
  OfficeUser,
} from '../shared/officeTypes';
import {
  FLAT_BOUNDS,
  FOYER_ZONE,
  INTERIOR_WALLS,
  KITCHEN_ZONE,
  LOUNGE_ZONE,
  MEETING_DOORWAY,
  MEETING_ROOM_SEATS,
  MEETING_ROOM_ZONE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  clampWalkablePosition,
  isInsideMeetingRoom,
} from '../shared/floorplan';
import { playDeskClickSound } from '../utils/soundEffects';

interface FloorplanCanvasProps {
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

function buildSmartWaypoints(fromX: number, fromY: number, toX: number, toY: number): Waypoint[] {
  const fromInMeeting = isInsideMeetingRoom(fromX, fromY);
  const toInMeeting = isInsideMeetingRoom(toX, toY);

  // Route cleanly through the glass sliding doorway when crossing between the flat and meeting room
  if (fromInMeeting !== toInMeeting) {
    const doorMidY = (MEETING_DOORWAY.yTop + MEETING_DOORWAY.yBottom) / 2;
    const outsideDoor: Waypoint = { x: MEETING_DOORWAY.x - 32, y: doorMidY };
    const insideDoor: Waypoint = { x: MEETING_DOORWAY.x + 36, y: doorMidY };
    return fromInMeeting
      ? [insideDoor, outsideDoor, { x: toX, y: toY }]
      : [outsideDoor, insideDoor, { x: toX, y: toY }];
  }

  return [{ x: toX, y: toY }];
}

export const FloorplanCanvas: React.FC<FloorplanCanvasProps> = ({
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
    desksRef.current = desks;
  }, [desks]);
  useEffect(() => {
    usersRef.current = users;
    const me = users.find((u) => u.id === selfId);
    if (me) {
      if (!localPosRef.current) {
        localPosRef.current = { x: me.x, y: me.y, facing: me.facing };
      } else {
        // Snap if server teleported us (e.g. desk:claim)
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
      walkRequest.y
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
        waypointsRef.current = []; // Cancel click-walk on manual steering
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

  // Coordinate transform helper from mouse event to logical world units (1200 x 760)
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
      // Generous clickable hit box covering the PC desk, monitor side, and chair edge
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
    if (isInsideMeetingRoom(pt.x, pt.y)) {
      setHoverZoneLabel('Meeting Room · Click to enter video chat');
    } else if (
      pt.x >= KITCHEN_ZONE.x &&
      pt.x <= KITCHEN_ZONE.x + KITCHEN_ZONE.width &&
      pt.y >= KITCHEN_ZONE.y &&
      pt.y <= KITCHEN_ZONE.y + KITCHEN_ZONE.height
    ) {
      setHoverZoneLabel('Kitchenette & Espresso Nook');
    } else if (
      pt.x >= LOUNGE_ZONE.x &&
      pt.x <= LOUNGE_ZONE.x + LOUNGE_ZONE.width &&
      pt.y >= LOUNGE_ZONE.y &&
      pt.y <= LOUNGE_ZONE.y + LOUNGE_ZONE.height
    ) {
      setHoverZoneLabel('Lounge Corner');
    } else {
      setHoverZoneLabel(null);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getWorldCoords(e);
    if (!pt) return;

    // 1. Clicking a PC desk side selects that PC to call / inspect / sit
    const clickedDesk = findDeskAtPoint(pt.x, pt.y);
    if (clickedDesk) {
      playDeskClickSound();
      onSelectDesk(clickedDesk.id);
      return;
    }

    // 2. Clicking anywhere walkable moves the user's avatar there
    if (
      pt.x >= FLAT_BOUNDS.left &&
      pt.x <= FLAT_BOUNDS.right &&
      pt.y >= FLAT_BOUNDS.top &&
      pt.y <= FLAT_BOUNDS.bottom
    ) {
      onSelectDesk(null);
      if (localPosRef.current) {
        waypointsRef.current = buildSmartWaypoints(
          localPosRef.current.x,
          localPosRef.current.y,
          pt.x,
          pt.y
        );
        clickRippleRef.current = { x: pt.x, y: pt.y, startedAt: performance.now() };
      }
    }
  };

  // Main 60fps Architectural Top-Down Render + Movement Loop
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

      // --- 1. Advance Local Avatar Movement ---
      const local = localPosRef.current;
      if (local && selfIdRef.current) {
        const speed = 225; // px/s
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
          const clamped = clampWalkablePosition(local.x, local.y, local.x + dx, local.y + dy);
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
            const clamped = clampWalkablePosition(local.x, local.y, target.x, target.y);
            local.x = clamped.x;
            local.y = clamped.y;
            waypointsRef.current.shift();
            onMoveSelfRef.current(local.x, local.y, local.facing);
          } else {
            const mx = (vx / dist) * step;
            const my = (vy / dist) * step;
            const clamped = clampWalkablePosition(local.x, local.y, local.x + mx, local.y + my);
            const facing: FacingDirection =
              Math.abs(vx) > Math.abs(vy)
                ? vx > 0
                  ? 'right'
                  : 'left'
                : vy > 0
                  ? 'down'
                  : 'up';
            // If stuck against a wall, clear remaining waypoints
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

      // --- 3. Exterior Drafting Mat Background ---
      ctx.fillStyle = '#EEF2F6';
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

      // Subtle architectural blueprint dot grid outside the flat
      ctx.fillStyle = '#CBD5E1';
      for (let gx = 20; gx < WORLD_WIDTH; gx += 28) {
        for (let gy = 20; gy < WORLD_HEIGHT; gy += 28) {
          if (
            gx > FLAT_BOUNDS.left &&
            gx < FLAT_BOUNDS.right &&
            gy > FLAT_BOUNDS.top &&
            gy < FLAT_BOUNDS.bottom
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
        FLAT_BOUNDS.left - 8,
        FLAT_BOUNDS.top - 8,
        FLAT_BOUNDS.right - FLAT_BOUNDS.left + 16,
        FLAT_BOUNDS.bottom - FLAT_BOUNDS.top + 16,
        10
      );
      ctx.fill();
      ctx.restore();

      // --- 4. Warm Oak Parquet Floor (Main Flat Interior) ---
      ctx.fillStyle = '#F2E8D8';
      ctx.fillRect(
        FLAT_BOUNDS.left,
        FLAT_BOUNDS.top,
        FLAT_BOUNDS.right - FLAT_BOUNDS.left,
        FLAT_BOUNDS.bottom - FLAT_BOUNDS.top
      );

      // Delicate wood plank seams
      ctx.strokeStyle = 'rgba(180, 152, 118, 0.22)';
      ctx.lineWidth = 1;
      for (let py = FLAT_BOUNDS.top + 24; py < FLAT_BOUNDS.bottom; py += 24) {
        ctx.beginPath();
        ctx.moveTo(FLAT_BOUNDS.left, py);
        ctx.lineTo(FLAT_BOUNDS.right, py);
        ctx.stroke();
      }
      for (let row = 0; row < 28; row++) {
        const py = FLAT_BOUNDS.top + row * 24;
        const offset = (row % 3) * 44;
        for (let px = FLAT_BOUNDS.left + offset; px < FLAT_BOUNDS.right; px += 132) {
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px, Math.min(py + 24, FLAT_BOUNDS.bottom));
          ctx.stroke();
        }
      }

      // --- 5. Room Zone Surfaces ---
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

      // Foyer / Quiet South-East Alcove Subtle Floor
      ctx.fillStyle = '#EFE9DF';
      ctx.fillRect(FOYER_ZONE.x, FOYER_ZONE.y, FOYER_ZONE.width, FOYER_ZONE.height);

      // Glass-Walled Meeting Room Floor
      const meetingUsers = usersRef.current.filter((u) => u.inMeetingRoom);
      const meetingActive = meetingUsers.length > 0;
      ctx.fillStyle = meetingActive ? '#E3F0ED' : '#E7EDF2';
      ctx.fillRect(
        MEETING_ROOM_ZONE.x,
        MEETING_ROOM_ZONE.y,
        MEETING_ROOM_ZONE.width,
        MEETING_ROOM_ZONE.height
      );

      // Subtle woven carpet texture inside meeting room
      ctx.strokeStyle = meetingActive
        ? 'rgba(15, 118, 110, 0.14)'
        : 'rgba(100, 116, 139, 0.12)';
      ctx.lineWidth = 1;
      roundedRectPath(
        ctx,
        MEETING_ROOM_ZONE.x + 28,
        MEETING_ROOM_ZONE.y + 32,
        MEETING_ROOM_ZONE.width - 56,
        MEETING_ROOM_ZONE.height - 64,
        14
      );
      ctx.fillStyle = meetingActive ? 'rgba(15, 118, 110, 0.08)' : 'rgba(148, 163, 184, 0.12)';
      ctx.fill();
      ctx.stroke();

      // Sunlit window daylight shafts from north wall
      const sunGrad = ctx.createLinearGradient(0, 44, 0, 145);
      sunGrad.addColorStop(0, 'rgba(255, 251, 235, 0.55)');
      sunGrad.addColorStop(1, 'rgba(255, 251, 235, 0)');
      ctx.fillStyle = sunGrad;
      [110, 320, 540, 860].forEach((wx) => {
        ctx.fillRect(wx, 44, 116, 98);
      });

      // --- 6. Architectural Room Labels (Clean Typographic Floor Inscriptions) ---
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = 'rgba(71, 85, 105, 0.72)';
      ctx.textAlign = 'left';
      ctx.fillText('OPEN STUDIO FLOOR', 66, 66);
      ctx.fillText('KITCHENETTE', 66, 526);
      ctx.fillText('LOUNGE', 412, 526);
      ctx.fillText('QUIET ALCOVE', 782, 492);

      // Meeting Room Header & Live Participant Count
      ctx.fillStyle = meetingActive ? '#0F766E' : '#475569';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('MEETING ROOM', MEETING_ROOM_ZONE.x + 24, MEETING_ROOM_ZONE.y + 28);
      ctx.font = '500 11px "DM Sans", sans-serif';
      ctx.fillStyle = meetingActive ? '#0F766E' : '#64748B';
      const meetingSubtitle =
        meetingUsers.length === 0
          ? 'Walk in to auto-join video meeting'
          : `${meetingUsers.length} connected in video meeting`;
      ctx.fillText(meetingSubtitle, MEETING_ROOM_ZONE.x + 24, MEETING_ROOM_ZONE.y + 44);

      // --- 7. Meeting Room Conference Furniture ---
      const tableCx = 960;
      const tableCy = 252;
      // Conference chairs tucked around oval table
      MEETING_ROOM_SEATS.forEach((seat) => {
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

      // Oval walnut conference table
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

      // Center conference speakerphone / camera hub on table
      ctx.beginPath();
      ctx.ellipse(tableCx, tableCy, 20, 12, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tableCx, tableCy, 4, 0, Math.PI * 2);
      ctx.fillStyle = meetingActive ? '#14B8A6' : '#64748B';
      ctx.fill();

      // Wall-mounted presentation display on Meeting Room east wall
      ctx.fillStyle = '#1E293B';
      roundedRectPath(ctx, 1138, 178, 10, 148, 3);
      ctx.fill();
      ctx.fillStyle = meetingActive ? '#0F766E' : '#334155';
      ctx.fillRect(1136, 188, 3, 128);

      // --- 8. Kitchenette & Lounge Furniture ---
      // Kitchen counter along bottom-left wall
      ctx.fillStyle = '#D6CFC2';
      ctx.fillRect(54, 654, 244, 52);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(54, 654, 244, 52);
      // Sink basin
      ctx.fillStyle = '#CBD5E1';
      roundedRectPath(ctx, 84, 664, 46, 30, 5);
      ctx.fill();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Espresso machine
      ctx.fillStyle = '#334155';
      roundedRectPath(ctx, 168, 666, 34, 26, 4);
      ctx.fill();
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(174, 672, 22, 6);
      // Mini fridge
      ctx.fillStyle = '#E2E8F0';
      roundedRectPath(ctx, 308, 652, 54, 54, 5);
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.stroke();

      // Bistro round coffee table & 2 stools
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

      // Lounge area woven rug
      roundedRectPath(ctx, 434, 548, 280, 140, 12);
      ctx.fillStyle = '#DCE3DE';
      ctx.fill();
      ctx.strokeStyle = '#C4D0C8';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // L-shaped sectional sofa
      ctx.fillStyle = '#5B6E74';
      roundedRectPath(ctx, 456, 622, 180, 48, 8);
      ctx.fill();
      roundedRectPath(ctx, 456, 562, 48, 108, 8);
      ctx.fill();
      // Sofa cushions
      ctx.fillStyle = '#70848A';
      roundedRectPath(ctx, 506, 628, 56, 34, 5);
      ctx.fill();
      roundedRectPath(ctx, 568, 628, 58, 34, 5);
      ctx.fill();
      roundedRectPath(ctx, 464, 568, 32, 50, 5);
      ctx.fill();

      // Lounge birch coffee table
      roundedRectPath(ctx, 536, 564, 86, 42, 8);
      ctx.fillStyle = '#D3B58F';
      ctx.fill();
      ctx.strokeStyle = '#A88962';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // --- 9. Workstation PCs (Clickable Desks with Designations) ---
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

        // Animated ping beacon when an alert is sent to/from this PC
        if (isPinged) {
          const pulse = ((now % 900) / 900);
          const expand = 8 + pulse * 18;
          ctx.save();
          roundedRectPath(
            ctx,
            desk.x - expand,
            desk.y - expand,
            desk.width + expand * 2,
            desk.height + expand * 2,
            14
          );
          ctx.strokeStyle = `rgba(15, 118, 110, ${(1 - pulse) * 0.85})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
        }

        // Selection / hover halo around clickable PC workstation
        if (isSelected || isHovered || isOnCallWithPeer) {
          ctx.save();
          roundedRectPath(ctx, desk.x - 6, desk.y - 6, desk.width + 12, desk.height + 12, 11);
          ctx.strokeStyle = isOnCallWithPeer
            ? '#0F766E'
            : isSelected
              ? '#0F766E'
              : 'rgba(15, 118, 110, 0.55)';
          ctx.lineWidth = isSelected || isOnCallWithPeer ? 2.5 : 1.75;
          ctx.fillStyle = isSelected
            ? 'rgba(15, 118, 110, 0.08)'
            : 'rgba(15, 118, 110, 0.04)';
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Ergonomic office chair positioned on seating side
        const chairY = desk.facing === 'up' ? desk.y + desk.height + 10 : desk.y - 10;
        ctx.save();
        ctx.translate(desk.seatX, chairY);
        ctx.fillStyle = occupant ? '#334155' : '#64748B';
        roundedRectPath(ctx, -16, -12, 32, 22, 7);
        ctx.fill();
        // Chair backrest
        ctx.fillStyle = '#1E293B';
        const backOffset = desk.facing === 'up' ? 7 : -13;
        roundedRectPath(ctx, -15, backOffset, 30, 6, 3);
        ctx.fill();
        ctx.restore();

        // Desk tabletop with subtle architectural drop shadow
        ctx.save();
        ctx.shadowColor = 'rgba(15, 23, 42, 0.1)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        roundedRectPath(ctx, desk.x, desk.y, desk.width, desk.height, 7);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.restore();

        roundedRectPath(ctx, desk.x, desk.y, desk.width, desk.height, 7);
        ctx.strokeStyle = occupant ? '#0F766E' : '#CBD5E1';
        ctx.lineWidth = occupant ? 1.8 : 1.3;
        ctx.stroke();

        // Monitor & PC peripherals (positioned on the PC side)
        const monitorY = desk.facing === 'up' ? desk.y + 10 : desk.y + desk.height - 20;
        const keyboardY = desk.facing === 'up' ? desk.y + 28 : desk.y + desk.height - 38;

        // Monitor base
        ctx.fillStyle = '#475569';
        ctx.fillRect(desk.x + desk.width / 2 - 10, monitorY + 2, 20, 6);

        // Ultrawide monitor bezel
        ctx.fillStyle = '#0F172A';
        roundedRectPath(ctx, desk.x + 26, monitorY, desk.width - 52, 10, 3);
        ctx.fill();

        // Monitor active screen light strip
        ctx.fillStyle = occupant ? '#14B8A6' : '#94A3B8';
        ctx.fillRect(
          desk.x + 30,
          desk.facing === 'up' ? monitorY + 7 : monitorY + 1,
          desk.width - 60,
          2.5
        );

        // Keyboard
        ctx.fillStyle = '#E2E8F0';
        roundedRectPath(ctx, desk.x + 36, keyboardY, 44, 12, 2.5);
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Mouse & pad
        ctx.fillStyle = '#CBD5E1';
        roundedRectPath(ctx, desk.x + 86, keyboardY - 1, 16, 15, 3);
        ctx.fill();
        ctx.fillStyle = '#334155';
        roundedRectPath(ctx, desk.x + 91, keyboardY + 2, 6, 9, 3);
        ctx.fill();

        // Tiny coffee mug accent on desk corner
        ctx.beginPath();
        ctx.arc(desk.x + 16, desk.y + desk.height / 2, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = occupant ? '#F59E0B' : '#CBD5E1';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(desk.x + 16, desk.y + desk.height / 2, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#451A03';
        ctx.fill();

        // Crisp Designation Plate printed clearly outside the PC side
        const labelY = desk.facing === 'up' ? desk.y - 24 : desk.y + desk.height + 16;
        ctx.textAlign = 'center';
        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = occupant ? '#0F172A' : '#475569';
        const displayDesignation =
          desk.designation.length > 20
            ? desk.designation.slice(0, 19) + '…'
            : desk.designation;
        ctx.fillText(displayDesignation, desk.x + desk.width / 2, labelY + 10);

        ctx.font = '500 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = occupant ? '#0F766E' : '#94A3B8';
        const subText = occupant ? `${desk.code} · ${occupant.name}` : `${desk.code} · Open`;
        ctx.fillText(
          subText.length > 24 ? subText.slice(0, 23) + '…' : subText,
          desk.x + desk.width / 2,
          labelY + 22
        );
      });

      // --- 10. Interior Partitions & Frosted Glass Meeting Room Wall ---
      INTERIOR_WALLS.forEach((wall, idx) => {
        if (idx === 0 || idx === 1) {
          // Architectural frosted glass partition for Meeting Room
          ctx.fillStyle = 'rgba(148, 197, 214, 0.42)';
          ctx.fillRect(wall.x + 2, wall.y, wall.width - 4, wall.height);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2;
          ctx.strokeRect(wall.x + 2, wall.y, wall.width - 4, wall.height);
        } else {
          // Solid architectural interior wall
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
        }
      });

      // Sliding doorway threshold strip for Meeting Room
      ctx.strokeStyle = meetingActive ? '#0F766E' : '#94A3B8';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(MEETING_DOORWAY.x, MEETING_DOORWAY.yTop + 4);
      ctx.lineTo(MEETING_DOORWAY.x, MEETING_DOORWAY.yBottom - 4);
      ctx.stroke();
      ctx.setLineDash([]);

      // --- 11. Exterior Flat Structural Walls & Windows ---
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 10;
      ctx.strokeRect(
        FLAT_BOUNDS.left,
        FLAT_BOUNDS.top,
        FLAT_BOUNDS.right - FLAT_BOUNDS.left,
        FLAT_BOUNDS.bottom - FLAT_BOUNDS.top
      );

      // North-facing architectural double-pane windows
      [110, 320, 540, 860].forEach((wx) => {
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(wx, FLAT_BOUNDS.top - 4, 116, 8);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(wx, FLAT_BOUNDS.top - 4, 116, 8);
      });

      // Front entrance door mat on south foyer wall
      ctx.fillStyle = '#B89B78';
      roundedRectPath(ctx, 922, FLAT_BOUNDS.bottom - 20, 74, 14, 3);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(928, FLAT_BOUNDS.bottom - 4, 62, 8);

      // --- 12. Click-to-Walk Ripple Indicator ---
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
          ctx.strokeStyle = `rgba(15, 118, 110, ${(1 - progress) * 0.65})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          clickRippleRef.current = null;
        }
      }

      // --- 13. Draw Live Teammate Avatars (Top-Down) ---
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

        // Subtle shadow
        ctx.beginPath();
        ctx.ellipse(rx, ry + 5, 15, 11, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
        ctx.fill();

        // Active ring for self or in-call / in-meeting state
        if (isSelf || user.status !== 'available') {
          ctx.beginPath();
          ctx.arc(rx, ry, 20, 0, Math.PI * 2);
          ctx.strokeStyle =
            user.status === 'in-meeting'
              ? '#0F766E'
              : user.status === 'in-call'
                ? '#0284C7'
                : 'rgba(15, 23, 42, 0.35)';
          ctx.lineWidth = isSelf ? 2 : 2.2;
          ctx.stroke();
        }

        // Top-down shoulders (rotated by facing direction)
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

        // Torso / Shoulders
        ctx.fillStyle = user.avatarColor;
        roundedRectPath(ctx, -9, -15, 18, 30, 9);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Head
        ctx.beginPath();
        ctx.arc(2, 0, 9.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FDE6C4';
        ctx.fill();
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Hair cap on back of head (clearly communicates facing direction)
        ctx.beginPath();
        ctx.arc(-0.5, 0, 9, Math.PI * 0.55, Math.PI * 1.45);
        ctx.fillStyle = '#1E293B';
        ctx.fill();

        ctx.restore();

        // Clean typographic name tag below avatar
        const tagText = isSelf ? `${user.name} (You)` : user.name;
        ctx.font = '600 11px "DM Sans", sans-serif';
        const textWidth = ctx.measureText(tagText).width;
        const boxW = textWidth + 14;
        const boxH = 19;
        const boxX = rx - boxW / 2;
        const boxY = ry + 20;

        roundedRectPath(ctx, boxX, boxY, boxW, boxH, 5);
        ctx.fillStyle = isSelf ? '#0F172A' : 'rgba(255, 255, 255, 0.94)';
        ctx.fill();
        ctx.strokeStyle = isSelf ? '#0F172A' : '#CBD5E1';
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

  // Position popover neatly beside the clicked PC desk without clipping out of bounds
  const popoverStyle = selectedDesk
    ? (() => {
        const cxPct = ((selectedDesk.x + selectedDesk.width / 2) / WORLD_WIDTH) * 100;
        const cyPct = ((selectedDesk.y + selectedDesk.height / 2) / WORLD_HEIGHT) * 100;
        const placeLeft = cxPct > 56;
        const placeAbove = cyPct > 58;
        return {
          left: `${Math.min(Math.max(cxPct + (placeLeft ? -2 : 2), 6), 94)}%`,
          top: `${Math.min(Math.max(cyPct, 10), 90)}%`,
          transform: `translate(${placeLeft ? '-100%' : '0%'}, ${placeAbove ? '-85%' : '-15%'})`,
        };
      })()
    : undefined;

  const triggerAlert = (kind: ConnectAlertKind) => {
    if (!selectedDesk || !selectedOccupant || isOwnSelectedDesk) return;
    onSendAlert(selectedOccupant.id, kind, selectedDesk.id, quickNote.trim() || undefined);
    setQuickNote('');
    onSelectDesk(null);
  };

  return (
    <div
      ref={containerRef}
      className="relative flex-1 min-h-0 flex items-center justify-center bg-[#EEF2F6] p-4 select-none overflow-hidden"
    >
      <div className="relative w-full h-full flex items-center justify-center">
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
              className="absolute z-20 w-72 rounded-xl bg-white border border-slate-200 shadow-xl p-3.5 text-left"
            >
              <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="min-w-0">
                  <p className="text-[11px] font-mono text-slate-500">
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

                  {/* Connect Options shown clearly for any PC other than your own */}
                  <div className="space-y-1.5">
                    <button
                      onClick={() => triggerAlert('ping')}
                      disabled={!selectedOccupant}
                      className="w-full inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 rounded-md transition-colors whitespace-nowrap"
                    >
                      <BellRing className="w-3.5 h-3.5 shrink-0" />
                      Send Screen Alert
                    </button>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => triggerAlert('chat')}
                        disabled={!selectedOccupant}
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 rounded-md transition-colors whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                        Want to Chat
                      </button>

                      <button
                        onClick={() => triggerAlert('meeting')}
                        disabled={!selectedOccupant}
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 rounded-md transition-colors whitespace-nowrap"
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
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 rounded-md transition-colors whitespace-nowrap"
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
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 rounded-md transition-colors whitespace-nowrap"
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

        {/* Quiet contextual spatial hint in bottom-left of floorplan */}
        <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-3 rounded-md bg-white/95 border border-slate-200 px-3 py-1.5 text-xs text-slate-600 shadow-sm">
          <span>Click any teammate’s PC to alert, chat, meet, or call</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>Click floor or WASD to walk</span>
          {hoverZoneLabel && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-medium text-teal-800">{hoverZoneLabel}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
