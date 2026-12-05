/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActiveDirectCall,
  CallMediaType,
  ClientMessage,
  ConnectAlert,
  ConnectAlertKind,
  DeskState,
  DirectChatMessage,
  FacingDirection,
  FloorMapId,
  IncomingCallInvite,
  MediaState,
  OfficeUser,
  ServerMessage,
} from '../shared/officeTypes';
import {
  DEFAULT_FLOOR_MAP_ID,
  clampWalkablePosition,
  getFloorMap,
  isInsideMeetingRoom,
} from '../shared/floorplan';
import {
  playConnectAlertSound,
  playIncomingCallRing,
  playMeetingEnterSound,
  playMeetingLeaveSound,
} from '../utils/soundEffects';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export interface JoinProfile {
  roomId: string;
  name: string;
  avatarColor: string;
  floorMapId: FloorMapId;
  preferredDeskId?: string | null;
}

export interface OfficeRealtimeState {
  connected: boolean;
  reconnecting: boolean;
  selfId: string | null;
  roomId: string;
  floorMapId: FloorMapId;
  workforcePreset: string;
  desks: DeskState[];
  users: OfficeUser[];
  selfUser: OfficeUser | null;
  meetingParticipants: OfficeUser[];
  incomingCall: IncomingCallInvite | null;
  activeDirectCall: ActiveDirectCall | null;
  incomingAlerts: ConnectAlert[];
  pingedDeskId: string | null;
  chatMessagesByPeer: Record<string, DirectChatMessage[]>;
  activeChatPeerId: string | null;
  unreadChatPeers: Record<string, number>;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  mediaState: MediaState;
  mediaNotice: string | null;
  toastMessage: string | null;
  dismissToast: () => void;
  moveSelf: (x: number, y: number, facing: FacingDirection) => void;
  claimDesk: (deskId: string) => void;
  leaveDesk: () => void;
  updateDeskDesignation: (deskId: string, designation: string) => void;
  addDesk: (designation: string) => void;
  applyWorkforcePreset: (presetId: string) => void;
  changeFloorMap: (floorMapId: FloorMapId) => void;
  startDirectCall: (targetUserId: string, callType: CallMediaType) => Promise<void>;
  acceptIncomingCall: () => Promise<void>;
  declineIncomingCall: () => void;
  endDirectCall: () => void;
  sendConnectAlert: (
    targetUserId: string,
    kind: ConnectAlertKind,
    targetDeskId?: string | null,
    note?: string
  ) => void;
  respondToAlert: (alert: ConnectAlert, action: 'accepted' | 'declined') => void;
  dismissAlert: (alertId: string) => void;
  openDirectChat: (peerUserId: string) => void;
  closeDirectChat: () => void;
  sendChatMessage: (peerUserId: string, text: string) => void;
  toggleMic: () => void;
  toggleCamera: () => Promise<void>;
  toggleScreenShare: () => Promise<void>;
}

export function useOfficeRealtime(profile: JoinProfile | null): OfficeRealtimeState {
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [roomId, setRoomId] = useState<string>(profile?.roomId ?? 'main-flat');
  const [floorMapId, setFloorMapId] = useState<FloorMapId>(
    profile?.floorMapId ?? DEFAULT_FLOOR_MAP_ID
  );
  const [workforcePreset, setWorkforcePreset] = useState<string>('tech-product');
  const [desks, setDesks] = useState<DeskState[]>([]);
  const [users, setUsers] = useState<OfficeUser[]>([]);

  const [incomingCall, setIncomingCall] = useState<IncomingCallInvite | null>(null);
  const [activeDirectCall, setActiveDirectCall] = useState<ActiveDirectCall | null>(null);
  const [incomingAlerts, setIncomingAlerts] = useState<ConnectAlert[]>([]);
  const [pingedDeskId, setPingedDeskId] = useState<string | null>(null);
  const [chatMessagesByPeer, setChatMessagesByPeer] = useState<Record<string, DirectChatMessage[]>>({});
  const [activeChatPeerId, setActiveChatPeerId] = useState<string | null>(null);
  const [unreadChatPeers, setUnreadChatPeers] = useState<Record<string, number>>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [mediaState, setMediaState] = useState<MediaState>({
    audio: true,
    video: true,
    screenSharing: false,
  });
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const selfIdRef = useRef<string | null>(null);
  const floorMapIdRef = useRef<FloorMapId>(floorMapId);
  const usersRef = useRef<OfficeUser[]>([]);
  const activeDirectCallRef = useRef<ActiveDirectCall | null>(null);
  const incomingCallRef = useRef<IncomingCallInvite | null>(null);
  const activeChatPeerRef = useRef<string | null>(null);
  const pingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const mediaStateRef = useRef<MediaState>(mediaState);
  const prevInMeetingRef = useRef<boolean>(false);

  // Separate peer maps for direct call vs meeting room mesh
  const peerConnectionsRef = useRef<Map<string, { pc: RTCPeerConnection; context: 'direct' | 'meeting' }>>(
    new Map()
  );
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const lastMoveSentAtRef = useRef<number>(0);

  useEffect(() => {
    usersRef.current = users;
  }, [users]);
  useEffect(() => {
    floorMapIdRef.current = floorMapId;
  }, [floorMapId]);
  useEffect(() => {
    activeDirectCallRef.current = activeDirectCall;
  }, [activeDirectCall]);
  useEffect(() => {
    incomingCallRef.current = incomingCall;
  }, [incomingCall]);
  useEffect(() => {
    mediaStateRef.current = mediaState;
  }, [mediaState]);
  useEffect(() => {
    activeChatPeerRef.current = activeChatPeerId;
  }, [activeChatPeerId]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 4200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const sendWS = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const stopLocalMediaIfIdle = useCallback(() => {
    const selfUser = usersRef.current.find((u) => u.id === selfIdRef.current);
    const inMeeting = Boolean(selfUser?.inMeetingRoom);
    const inCall = Boolean(activeDirectCallRef.current);
    if (!inMeeting && !inCall && localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      cameraTrackRef.current = null;
      setLocalStream(null);
      setMediaNotice(null);
      setMediaState({ audio: true, video: true, screenSharing: false });
    }
  }, []);

  const acquireLocalMedia = useCallback(
    async (wantVideo: boolean): Promise<MediaStream | null> => {
      // Reuse existing stream if tracks are live
      if (localStreamRef.current) {
        const hasLiveAudio = localStreamRef.current
          .getAudioTracks()
          .some((t) => t.readyState === 'live');
        const hasLiveVideo = localStreamRef.current
          .getVideoTracks()
          .some((t) => t.readyState === 'live');

        if (hasLiveAudio && (!wantVideo || hasLiveVideo)) {
          return localStreamRef.current;
        }
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaNotice('Camera and microphone APIs are unavailable in this browser context. Connected in listen-only mode.');
        return null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: wantVideo
            ? { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }
            : false,
        });
        localStreamRef.current = stream;
        cameraTrackRef.current = stream.getVideoTracks()[0] ?? null;
        setLocalStream(stream);
        setMediaNotice(null);

        const nextState: MediaState = {
          audio: stream.getAudioTracks().some((t) => t.enabled),
          video: wantVideo && stream.getVideoTracks().some((t) => t.enabled),
          screenSharing: false,
        };
        setMediaState(nextState);
        sendWS({ type: 'user:media-state', mediaState: nextState });
        return stream;
      } catch {
        // Fallback: try audio-only if video failed
        if (wantVideo) {
          try {
            const audioOnly = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: false,
            });
            localStreamRef.current = audioOnly;
            cameraTrackRef.current = null;
            setLocalStream(audioOnly);
            setMediaNotice('Camera unavailable — connected with microphone only.');
            const nextState: MediaState = { audio: true, video: false, screenSharing: false };
            setMediaState(nextState);
            sendWS({ type: 'user:media-state', mediaState: nextState });
            return audioOnly;
          } catch {
            // Fall through to receive-only
          }
        }
        setMediaNotice('Microphone/camera permission denied — connected in listen/view-only mode.');
        const nextState: MediaState = { audio: false, video: false, screenSharing: false };
        setMediaState(nextState);
        sendWS({ type: 'user:media-state', mediaState: nextState });
        return null;
      }
    },
    [sendWS]
  );

  const closePeer = useCallback((peerId: string) => {
    const entry = peerConnectionsRef.current.get(peerId);
    if (entry) {
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.close();
      peerConnectionsRef.current.delete(peerId);
    }
    pendingIceRef.current.delete(peerId);
    setRemoteStreams((prev) => {
      if (!(peerId in prev)) return prev;
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  const closePeersByContext = useCallback(
    (context: 'direct' | 'meeting') => {
      const toClose: string[] = [];
      for (const [peerId, entry] of peerConnectionsRef.current.entries()) {
        if (entry.context === context) {
          toClose.push(peerId);
        }
      }
      toClose.forEach((id) => closePeer(id));
    },
    [closePeer]
  );

  const createPeerConnection = useCallback(
    (peerId: string, context: 'direct' | 'meeting', stream: MediaStream | null, callId?: string) => {
      closePeer(peerId);

      const pc = new RTCPeerConnection(RTC_CONFIG);

      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
      } else {
        // Ensure we can still receive remote audio/video even without local media devices
        pc.addTransceiver('audio', { direction: 'recvonly' });
        pc.addTransceiver('video', { direction: 'recvonly' });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWS({
            type: 'rtc:ice-candidate',
            toUserId: peerId,
            context,
            callId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (event) => {
        const [inboundStream] = event.streams;
        if (inboundStream) {
          setRemoteStreams((prev) => ({
            ...prev,
            [peerId]: inboundStream,
          }));
        } else {
          setRemoteStreams((prev) => {
            const existing = prev[peerId] ?? new MediaStream();
            if (!existing.getTracks().includes(event.track)) {
              existing.addTrack(event.track);
            }
            return { ...prev, [peerId]: existing };
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') {
          closePeer(peerId);
        }
      };

      peerConnectionsRef.current.set(peerId, { pc, context });
      return pc;
    },
    [closePeer, sendWS]
  );

  const flushPendingIce = useCallback(async (peerId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(peerId);
    if (!queued || queued.length === 0) return;
    pendingIceRef.current.delete(peerId);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale candidates
      }
    }
  }, []);

  const initiateOffer = useCallback(
    async (
      peerId: string,
      context: 'direct' | 'meeting',
      callType: CallMediaType,
      callId?: string
    ) => {
      const stream = await acquireLocalMedia(callType === 'video');
      const pc = createPeerConnection(peerId, context, stream, callId);
      try {
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: callType === 'video',
        });
        await pc.setLocalDescription(offer);
        sendWS({
          type: 'rtc:offer',
          toUserId: peerId,
          context,
          callId,
          callType,
          sdp: offer,
        });
      } catch {
        closePeer(peerId);
      }
    },
    [acquireLocalMedia, closePeer, createPeerConnection, sendWS]
  );

  // Sync Meeting Room WebRTC mesh whenever users enter/leave the Meeting Room
  useEffect(() => {
    const myId = selfId;
    if (!myId) return;
    const me = users.find((u) => u.id === myId);
    const amInMeeting = Boolean(me?.inMeetingRoom);

    if (amInMeeting && !prevInMeetingRef.current) {
      prevInMeetingRef.current = true;
      playMeetingEnterSound();
      // End any 1-on-1 direct call cleanly when stepping into the group meeting room
      if (activeDirectCallRef.current) {
        const dc = activeDirectCallRef.current;
        sendWS({ type: 'call:end', toUserId: dc.peerUserId, callId: dc.callId });
        closePeersByContext('direct');
        setActiveDirectCall(null);
      }
      acquireLocalMedia(true).then(() => {
        const roomPeers = usersRef.current.filter(
          (u) => u.id !== myId && u.inMeetingRoom
        );
        roomPeers.forEach((peer) => {
          // Deterministic offerer avoids SDP glare
          if (myId.localeCompare(peer.id) < 0 && !peerConnectionsRef.current.has(peer.id)) {
            initiateOffer(peer.id, 'meeting', 'video');
          }
        });
      });
    } else if (!amInMeeting && prevInMeetingRef.current) {
      prevInMeetingRef.current = false;
      playMeetingLeaveSound();
      closePeersByContext('meeting');
      stopLocalMediaIfIdle();
    } else if (amInMeeting) {
      // We are already inside the meeting room; reconcile peer list
      const roomPeerIds = new Set(
        users.filter((u) => u.id !== myId && u.inMeetingRoom).map((u) => u.id)
      );

      // Remove peers who walked out of the meeting room
      for (const [peerId, entry] of peerConnectionsRef.current.entries()) {
        if (entry.context === 'meeting' && !roomPeerIds.has(peerId)) {
          closePeer(peerId);
        }
      }

      // Connect to newly arrived meeting room participants
      roomPeerIds.forEach((peerId) => {
        if (
          myId.localeCompare(peerId) < 0 &&
          !peerConnectionsRef.current.has(peerId)
        ) {
          initiateOffer(peerId, 'meeting', 'video');
        }
      });
    }
  }, [
    acquireLocalMedia,
    closePeer,
    closePeersByContext,
    initiateOffer,
    selfId,
    sendWS,
    stopLocalMediaIfIdle,
    users,
  ]);

  // WebSocket lifecycle with auto-reconnect
  useEffect(() => {
    if (!profile) return;
    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/office`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        setConnected(true);
        setReconnecting(false);
        ws.send(
          JSON.stringify({
            type: 'user:join',
            roomId: profile.roomId,
            name: profile.name,
            avatarColor: profile.avatarColor,
            floorMapId: profile.floorMapId,
            preferredDeskId: profile.preferredDeskId,
          } satisfies ClientMessage)
        );
      };

      ws.onmessage = async (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }

        switch (msg.type) {
          case 'room:init': {
            selfIdRef.current = msg.selfId;
            floorMapIdRef.current = msg.snapshot.floorMapId;
            setSelfId(msg.selfId);
            setRoomId(msg.snapshot.roomId);
            setFloorMapId(msg.snapshot.floorMapId);
            setWorkforcePreset(msg.snapshot.workforcePreset);
            setDesks(msg.snapshot.desks);
            setUsers(msg.snapshot.users);
            break;
          }

          case 'user:joined': {
            setUsers((prev) => {
              if (prev.some((u) => u.id === msg.user.id)) {
                return prev.map((u) => (u.id === msg.user.id ? msg.user : u));
              }
              return [...prev, msg.user];
            });
            break;
          }

          case 'user:moved': {
            setUsers((prev) =>
              prev.map((u) =>
                u.id === msg.userId
                  ? {
                      ...u,
                      x: msg.x,
                      y: msg.y,
                      facing: msg.facing,
                      deskId: msg.deskId,
                      inMeetingRoom: msg.inMeetingRoom,
                      status: msg.status,
                    }
                  : u
              )
            );
            break;
          }

          case 'user:updated': {
            setUsers((prev) =>
              prev.map((u) => (u.id === msg.user.id ? msg.user : u))
            );
            break;
          }

          case 'user:left': {
            setUsers((prev) => prev.filter((u) => u.id !== msg.userId));
            closePeer(msg.userId);
            if (activeDirectCallRef.current?.peerUserId === msg.userId) {
              setActiveDirectCall(null);
              stopLocalMediaIfIdle();
            }
            if (incomingCallRef.current?.fromUserId === msg.userId) {
              setIncomingCall(null);
            }
            setIncomingAlerts((prev) => prev.filter((a) => a.fromUserId !== msg.userId));
            break;
          }

          case 'desk:updated': {
            setDesks((prev) =>
              prev.map((d) => (d.id === msg.desk.id ? msg.desk : d))
            );
            break;
          }

          case 'room:desks-synced': {
            setWorkforcePreset(msg.workforcePreset);
            setDesks(msg.desks);
            break;
          }

          case 'room:map-changed': {
            floorMapIdRef.current = msg.floorMapId;
            setFloorMapId(msg.floorMapId);
            setDesks(msg.desks);
            setUsers(msg.users);
            showToast(`Switched floor map to ${getFloorMap(msg.floorMapId).name}.`);
            break;
          }

          case 'call:incoming': {
            playIncomingCallRing();
            setIncomingCall({
              callId: msg.callId,
              fromUserId: msg.fromUserId,
              fromName: msg.fromName,
              fromDesignation: msg.fromDesignation,
              callType: msg.callType,
            });
            break;
          }

          case 'call:accepted': {
            const current = activeDirectCallRef.current;
            if (current && current.callId === msg.callId) {
              setActiveDirectCall({
                ...current,
                state: 'connected',
                startedAt: Date.now(),
              });
              // Caller initiates WebRTC offer once callee accepts
              await initiateOffer(msg.fromUserId, 'direct', msg.callType, msg.callId);
            }
            break;
          }

          case 'call:declined': {
            if (activeDirectCallRef.current?.callId === msg.callId) {
              closePeersByContext('direct');
              setActiveDirectCall(null);
              stopLocalMediaIfIdle();
              showToast(msg.reason || 'Call declined.');
            }
            break;
          }

          case 'call:ended': {
            if (activeDirectCallRef.current?.callId === msg.callId) {
              closePeersByContext('direct');
              setActiveDirectCall(null);
              stopLocalMediaIfIdle();
              showToast('Call ended.');
            }
            if (incomingCallRef.current?.callId === msg.callId) {
              setIncomingCall(null);
            }
            break;
          }

          case 'rtc:offer': {
            const wantVideo = msg.callType === 'video' || msg.context === 'meeting';
            const stream = await acquireLocalMedia(wantVideo);
            const pc = createPeerConnection(msg.fromUserId, msg.context, stream, msg.callId);
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
              await flushPendingIce(msg.fromUserId, pc);
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              sendWS({
                type: 'rtc:answer',
                toUserId: msg.fromUserId,
                context: msg.context,
                callId: msg.callId,
                sdp: answer,
              });
            } catch {
              closePeer(msg.fromUserId);
            }
            break;
          }

          case 'rtc:answer': {
            const entry = peerConnectionsRef.current.get(msg.fromUserId);
            if (!entry) return;
            try {
              await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
              await flushPendingIce(msg.fromUserId, entry.pc);
            } catch {
              // Ignore out-of-order answer
            }
            break;
          }

          case 'rtc:ice-candidate': {
            const entry = peerConnectionsRef.current.get(msg.fromUserId);
            if (entry && entry.pc.remoteDescription) {
              try {
                await entry.pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
              } catch {
                // Ignore stale ICE
              }
            } else {
              const list = pendingIceRef.current.get(msg.fromUserId) ?? [];
              list.push(msg.candidate);
              pendingIceRef.current.set(msg.fromUserId, list);
            }
            break;
          }

          case 'alert:received': {
            playConnectAlertSound();
            setIncomingAlerts((prev) => {
              const filtered = prev.filter((a) => a.alertId !== msg.alert.alertId);
              return [msg.alert, ...filtered].slice(0, 4);
            });
            if (msg.alert.targetDeskId) {
              setPingedDeskId(msg.alert.targetDeskId);
              if (pingTimerRef.current) clearTimeout(pingTimerRef.current);
              pingTimerRef.current = setTimeout(() => setPingedDeskId(null), 2600);
            }
            break;
          }

          case 'alert:response': {
            if (msg.action === 'accepted') {
              if (msg.kind === 'meeting') {
                showToast(`${msg.fromName} accepted and is heading to the Meeting Room.`);
              } else if (msg.kind === 'chat') {
                showToast(`${msg.fromName} opened your chat.`);
              } else {
                showToast(`${msg.fromName} acknowledged your alert.`);
              }
            } else {
              showToast(`${msg.fromName} is busy right now.`);
            }
            break;
          }

          case 'chat:message': {
            const m = msg.message;
            const myId = selfIdRef.current;
            if (!myId) break;
            const peerId = m.fromUserId === myId ? m.toUserId : m.fromUserId;
            setChatMessagesByPeer((prev) => {
              const list = prev[peerId] ?? [];
              if (list.some((existing) => existing.id === m.id)) return prev;
              return { ...prev, [peerId]: [...list, m] };
            });
            if (m.fromUserId !== myId && activeChatPeerRef.current !== peerId) {
              playConnectAlertSound();
              setUnreadChatPeers((prev) => ({
                ...prev,
                [peerId]: (prev[peerId] ?? 0) + 1,
              }));
              showToast(`New message from ${m.fromName}`);
            }
            break;
          }

          case 'error': {
            showToast(msg.message);
            break;
          }
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!disposed) {
          setReconnecting(true);
          reconnectTimer = setTimeout(connect, 2000);
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      for (const peerId of Array.from(peerConnectionsRef.current.keys())) {
        closePeer(peerId);
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [
    acquireLocalMedia,
    closePeer,
    closePeersByContext,
    createPeerConnection,
    flushPendingIce,
    initiateOffer,
    profile,
    sendWS,
    showToast,
    stopLocalMediaIfIdle,
  ]);

  // --- Client Actions ---

  const moveSelf = useCallback(
    (nextX: number, nextY: number, facing: FacingDirection) => {
      const myId = selfIdRef.current;
      if (!myId) return;
      const activeMapId = floorMapIdRef.current;

      // Optimistic local state update
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== myId) return u;
          const clamped = clampWalkablePosition(u.x, u.y, nextX, nextY, activeMapId);
          const inMeeting = isInsideMeetingRoom(clamped.x, clamped.y, activeMapId);
          return {
            ...u,
            x: clamped.x,
            y: clamped.y,
            facing,
            inMeetingRoom: inMeeting,
            status: inMeeting
              ? 'in-meeting'
              : activeDirectCallRef.current
                ? 'in-call'
                : 'available',
          };
        })
      );

      const now = performance.now();
      if (now - lastMoveSentAtRef.current >= 55) {
        lastMoveSentAtRef.current = now;
        sendWS({ type: 'user:move', x: nextX, y: nextY, facing });
      }
    },
    [sendWS]
  );

  const claimDesk = useCallback(
    (deskId: string) => {
      sendWS({ type: 'desk:claim', deskId });
    },
    [sendWS]
  );

  const leaveDesk = useCallback(() => {
    sendWS({ type: 'desk:leave' });
  }, [sendWS]);

  const updateDeskDesignation = useCallback(
    (deskId: string, designation: string) => {
      const clean = designation.trim();
      if (!clean) return;
      sendWS({ type: 'desk:update-designation', deskId, designation: clean });
    },
    [sendWS]
  );

  const addDesk = useCallback(
    (designation: string) => {
      sendWS({ type: 'desk:add', designation: designation.trim() });
    },
    [sendWS]
  );

  const applyWorkforcePreset = useCallback(
    (presetId: string) => {
      sendWS({ type: 'desk:apply-preset', presetId });
    },
    [sendWS]
  );

  const changeFloorMap = useCallback(
    (nextMapId: FloorMapId) => {
      sendWS({ type: 'room:change-floor-map', floorMapId: nextMapId });
    },
    [sendWS]
  );

  const startDirectCall = useCallback(
    async (targetUserId: string, callType: CallMediaType) => {
      if (!selfIdRef.current || targetUserId === selfIdRef.current) return;
      if (activeDirectCallRef.current) {
        showToast('End your current call before starting a new one.');
        return;
      }

      // Pre-warm local media right on user click gesture
      await acquireLocalMedia(callType === 'video');

      const callId = `call-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setActiveDirectCall({
        callId,
        peerUserId: targetUserId,
        callType,
        state: 'ringing-out',
        startedAt: null,
      });

      sendWS({
        type: 'call:invite',
        toUserId: targetUserId,
        callId,
        callType,
      });
    },
    [acquireLocalMedia, sendWS, showToast]
  );

  const acceptIncomingCall = useCallback(async () => {
    const invite = incomingCallRef.current;
    if (!invite) return;

    await acquireLocalMedia(invite.callType === 'video');

    setIncomingCall(null);
    setActiveDirectCall({
      callId: invite.callId,
      peerUserId: invite.fromUserId,
      callType: invite.callType,
      state: 'connected',
      startedAt: Date.now(),
    });

    sendWS({
      type: 'call:accept',
      toUserId: invite.fromUserId,
      callId: invite.callId,
      callType: invite.callType,
    });
  }, [acquireLocalMedia, sendWS]);

  const declineIncomingCall = useCallback(() => {
    const invite = incomingCallRef.current;
    if (!invite) return;
    setIncomingCall(null);
    sendWS({
      type: 'call:decline',
      toUserId: invite.fromUserId,
      callId: invite.callId,
    });
  }, [sendWS]);

  const endDirectCall = useCallback(() => {
    const current = activeDirectCallRef.current;
    if (!current) return;
    sendWS({
      type: 'call:end',
      toUserId: current.peerUserId,
      callId: current.callId,
    });
    closePeersByContext('direct');
    setActiveDirectCall(null);
    // Defer media cleanup so activeDirectCallRef updates first
    setTimeout(() => stopLocalMediaIfIdle(), 20);
  }, [closePeersByContext, sendWS, stopLocalMediaIfIdle]);

  const toggleMic = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;
    const nextAudio = !mediaStateRef.current.audio;
    audioTracks.forEach((t) => {
      t.enabled = nextAudio;
    });
    const nextState: MediaState = { ...mediaStateRef.current, audio: nextAudio };
    setMediaState(nextState);
    sendWS({ type: 'user:media-state', mediaState: nextState });
  }, [sendWS]);

  const toggleCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream) {
      await acquireLocalMedia(true);
      return;
    }

    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length === 0) {
      // Upgrade voice call to video if user clicks camera on
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const newTrack = camStream.getVideoTracks()[0];
        if (newTrack) {
          stream.addTrack(newTrack);
          cameraTrackRef.current = newTrack;
          for (const { pc } of peerConnectionsRef.current.values()) {
            const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
            if (sender) {
              await sender.replaceTrack(newTrack);
            } else {
              pc.addTrack(newTrack, stream);
            }
          }
          setLocalStream(new MediaStream(stream.getTracks()));
          const nextState: MediaState = { ...mediaStateRef.current, video: true, screenSharing: false };
          setMediaState(nextState);
          sendWS({ type: 'user:media-state', mediaState: nextState });
        }
      } catch {
        setMediaNotice('Unable to access camera.');
      }
      return;
    }

    const nextVideo = !mediaStateRef.current.video;
    videoTracks.forEach((t) => {
      t.enabled = nextVideo;
    });
    const nextState: MediaState = { ...mediaStateRef.current, video: nextVideo };
    setMediaState(nextState);
    sendWS({ type: 'user:media-state', mediaState: nextState });
  }, [acquireLocalMedia, sendWS]);

  const toggleScreenShare = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream) return;

    if (mediaStateRef.current.screenSharing) {
      // Revert to camera track
      const currentVideo = stream.getVideoTracks()[0];
      if (currentVideo) {
        currentVideo.stop();
        stream.removeTrack(currentVideo);
      }
      if (cameraTrackRef.current && cameraTrackRef.current.readyState === 'live') {
        stream.addTrack(cameraTrackRef.current);
        for (const { pc } of peerConnectionsRef.current.values()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) await sender.replaceTrack(cameraTrackRef.current);
        }
      }
      setLocalStream(new MediaStream(stream.getTracks()));
      const nextState: MediaState = {
        ...mediaStateRef.current,
        video: Boolean(cameraTrackRef.current?.enabled),
        screenSharing: false,
      };
      setMediaState(nextState);
      sendWS({ type: 'user:media-state', mediaState: nextState });
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      showToast('Screen sharing is not supported in this browser.');
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;

      const existingVideo = stream.getVideoTracks()[0];
      if (existingVideo) {
        stream.removeTrack(existingVideo);
      }
      stream.addTrack(screenTrack);

      for (const { pc } of peerConnectionsRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(screenTrack);
        } else {
          pc.addTrack(screenTrack, stream);
        }
      }

      setLocalStream(new MediaStream(stream.getTracks()));
      const nextState: MediaState = {
        ...mediaStateRef.current,
        video: true,
        screenSharing: true,
      };
      setMediaState(nextState);
      sendWS({ type: 'user:media-state', mediaState: nextState });

      screenTrack.onended = () => {
        if (mediaStateRef.current.screenSharing) {
          toggleScreenShare();
        }
      };
    } catch {
      // User canceled screen share picker
    }
  }, [sendWS, showToast]);

  const sendConnectAlert = useCallback(
    (
      targetUserId: string,
      kind: ConnectAlertKind,
      targetDeskId?: string | null,
      note?: string
    ) => {
      if (!selfIdRef.current || targetUserId === selfIdRef.current) return;
      const targetUser = usersRef.current.find((u) => u.id === targetUserId);
      sendWS({
        type: 'alert:send',
        toUserId: targetUserId,
        targetDeskId: targetDeskId ?? targetUser?.deskId ?? null,
        kind,
        note,
      });

      const deskHighlight = targetDeskId ?? targetUser?.deskId ?? null;
      if (deskHighlight) {
        setPingedDeskId(deskHighlight);
        if (pingTimerRef.current) clearTimeout(pingTimerRef.current);
        pingTimerRef.current = setTimeout(() => setPingedDeskId(null), 2400);
      }

      if (kind === 'chat') {
        setActiveChatPeerId(targetUserId);
        setUnreadChatPeers((prev) => ({ ...prev, [targetUserId]: 0 }));
        showToast(`Chat alert sent to ${targetUser?.name ?? 'teammate'}.`);
      } else if (kind === 'meeting') {
        showToast(`Meeting invite alert sent to ${targetUser?.name ?? 'teammate'}.`);
      } else {
        showToast(`Connection alert sent to ${targetUser?.name ?? 'teammate'}.`);
      }
    },
    [sendWS, showToast]
  );

  const respondToAlert = useCallback(
    (alert: ConnectAlert, action: 'accepted' | 'declined') => {
      setIncomingAlerts((prev) => prev.filter((a) => a.alertId !== alert.alertId));
      sendWS({
        type: 'alert:respond',
        toUserId: alert.fromUserId,
        alertId: alert.alertId,
        kind: alert.kind,
        action,
      });
    },
    [sendWS]
  );

  const dismissAlert = useCallback((alertId: string) => {
    setIncomingAlerts((prev) => prev.filter((a) => a.alertId !== alertId));
  }, []);

  const openDirectChat = useCallback((peerUserId: string) => {
    setActiveChatPeerId(peerUserId);
    setUnreadChatPeers((prev) => ({ ...prev, [peerUserId]: 0 }));
  }, []);

  const closeDirectChat = useCallback(() => {
    setActiveChatPeerId(null);
  }, []);

  const sendChatMessage = useCallback(
    (peerUserId: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      sendWS({ type: 'chat:send', toUserId: peerUserId, text: clean });
    },
    [sendWS]
  );

  const selfUser = users.find((u) => u.id === selfId) ?? null;
  const meetingParticipants = users.filter((u) => u.inMeetingRoom);

  return {
    connected,
    reconnecting,
    selfId,
    roomId,
    floorMapId,
    workforcePreset,
    desks,
    users,
    selfUser,
    meetingParticipants,
    incomingCall,
    activeDirectCall,
    incomingAlerts,
    pingedDeskId,
    chatMessagesByPeer,
    activeChatPeerId,
    unreadChatPeers,
    localStream,
    remoteStreams,
    mediaState,
    mediaNotice,
    toastMessage,
    dismissToast: () => setToastMessage(null),
    moveSelf,
    claimDesk,
    leaveDesk,
    updateDeskDesignation,
    addDesk,
    applyWorkforcePreset,
    changeFloorMap,
    startDirectCall,
    acceptIncomingCall,
    declineIncomingCall,
    endDirectCall,
    sendConnectAlert,
    respondToAlert,
    dismissAlert,
    openDirectChat,
    closeDirectChat,
    sendChatMessage,
    toggleMic,
    toggleCamera,
    toggleScreenShare,
  };
}
