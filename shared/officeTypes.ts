/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserPresenceStatus = 'available' | 'in-call' | 'in-meeting';
export type CallMediaType = 'video' | 'voice';
export type FacingDirection = 'up' | 'down' | 'left' | 'right';

export interface MediaState {
  audio: boolean;
  video: boolean;
  screenSharing?: boolean;
}

export interface DeskState {
  id: string;
  code: string;
  designation: string;
  x: number;
  y: number;
  width: number;
  height: number;
  seatX: number;
  seatY: number;
  facing: FacingDirection;
  occupantId: string | null;
  active: boolean;
}

export interface OfficeUser {
  id: string;
  name: string;
  avatarColor: string;
  x: number;
  y: number;
  facing: FacingDirection;
  deskId: string | null;
  inMeetingRoom: boolean;
  status: UserPresenceStatus;
  mediaState: MediaState;
}

export interface WorkforcePreset {
  id: string;
  name: string;
  description: string;
  designations: string[];
}

export interface IncomingCallInvite {
  callId: string;
  fromUserId: string;
  fromName: string;
  fromDesignation: string;
  callType: CallMediaType;
}

export interface ActiveDirectCall {
  callId: string;
  peerUserId: string;
  callType: CallMediaType;
  state: 'ringing-out' | 'connected';
  startedAt: number | null;
}

export interface RoomSnapshot {
  roomId: string;
  workforcePreset: string;
  desks: DeskState[];
  users: OfficeUser[];
}

// Client -> Server messages
export type ClientMessage =
  | {
      type: 'user:join';
      roomId: string;
      name: string;
      avatarColor: string;
      preferredDeskId?: string | null;
    }
  | {
      type: 'user:move';
      x: number;
      y: number;
      facing: FacingDirection;
    }
  | {
      type: 'desk:claim';
      deskId: string;
    }
  | {
      type: 'desk:leave';
    }
  | {
      type: 'desk:update-designation';
      deskId: string;
      designation: string;
    }
  | {
      type: 'desk:add';
      designation: string;
    }
  | {
      type: 'desk:apply-preset';
      presetId: string;
    }
  | {
      type: 'user:media-state';
      mediaState: MediaState;
    }
  | {
      type: 'call:invite';
      toUserId: string;
      callId: string;
      callType: CallMediaType;
    }
  | {
      type: 'call:accept';
      toUserId: string;
      callId: string;
      callType: CallMediaType;
    }
  | {
      type: 'call:decline';
      toUserId: string;
      callId: string;
      reason?: string;
    }
  | {
      type: 'call:end';
      toUserId: string;
      callId: string;
    }
  | {
      type: 'rtc:offer';
      toUserId: string;
      context: 'direct' | 'meeting';
      callId?: string;
      callType: CallMediaType;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'rtc:answer';
      toUserId: string;
      context: 'direct' | 'meeting';
      callId?: string;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'rtc:ice-candidate';
      toUserId: string;
      context: 'direct' | 'meeting';
      callId?: string;
      candidate: RTCIceCandidateInit;
    };

// Server -> Client messages
export type ServerMessage =
  | {
      type: 'room:init';
      selfId: string;
      snapshot: RoomSnapshot;
    }
  | {
      type: 'user:joined';
      user: OfficeUser;
    }
  | {
      type: 'user:moved';
      userId: string;
      x: number;
      y: number;
      facing: FacingDirection;
      deskId: string | null;
      inMeetingRoom: boolean;
      status: UserPresenceStatus;
    }
  | {
      type: 'user:left';
      userId: string;
    }
  | {
      type: 'user:updated';
      user: OfficeUser;
    }
  | {
      type: 'desk:updated';
      desk: DeskState;
    }
  | {
      type: 'room:desks-synced';
      workforcePreset: string;
      desks: DeskState[];
    }
  | {
      type: 'call:incoming';
      callId: string;
      fromUserId: string;
      fromName: string;
      fromDesignation: string;
      callType: CallMediaType;
    }
  | {
      type: 'call:accepted';
      callId: string;
      fromUserId: string;
      callType: CallMediaType;
    }
  | {
      type: 'call:declined';
      callId: string;
      fromUserId: string;
      reason: string;
    }
  | {
      type: 'call:ended';
      callId: string;
      fromUserId: string;
    }
  | {
      type: 'rtc:offer';
      fromUserId: string;
      context: 'direct' | 'meeting';
      callId?: string;
      callType: CallMediaType;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'rtc:answer';
      fromUserId: string;
      context: 'direct' | 'meeting';
      callId?: string;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'rtc:ice-candidate';
      fromUserId: string;
      context: 'direct' | 'meeting';
      callId?: string;
      candidate: RTCIceCandidateInit;
    }
  | {
      type: 'error';
      message: string;
    };
