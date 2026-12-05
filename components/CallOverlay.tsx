/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  DoorOpen,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  Phone,
  PhoneIncoming,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import type {
  ActiveDirectCall,
  DeskState,
  IncomingCallInvite,
  MediaState,
  OfficeUser,
} from '../shared/officeTypes';

interface VideoTileProps {
  stream: MediaStream | null;
  name: string;
  designation: string;
  avatarColor: string;
  muted?: boolean;
  mirror?: boolean;
  audioEnabled: boolean;
  videoEnabled: boolean;
  voiceOnly?: boolean;
}

const VideoTile: React.FC<VideoTileProps> = ({
  stream,
  name,
  designation,
  avatarColor,
  muted = false,
  mirror = false,
  audioEnabled,
  videoEnabled,
  voiceOnly = false,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const hasLiveVideoTrack =
    !voiceOnly &&
    videoEnabled &&
    Boolean(stream?.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled));

  useEffect(() => {
    if (videoRef.current && hasLiveVideoTrack && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream, hasLiveVideoTrack]);

  useEffect(() => {
    if (audioRef.current && stream && !muted) {
      audioRef.current.srcObject = stream;
    }
  }, [stream, muted]);

  // Real audio level detection via Web Audio AnalyserNode
  useEffect(() => {
    if (!stream || !audioEnabled) {
      setIsSpeaking(false);
      return;
    }
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;

    let rafId = 0;
    let ctx: AudioContext | null = null;

    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const sample = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        setIsSpeaking(avg > 14);
        rafId = requestAnimationFrame(sample);
      };
      rafId = requestAnimationFrame(sample);
    } catch {
      // Ignore Web Audio restriction errors
    }

    return () => {
      cancelAnimationFrame(rafId);
      if (ctx) ctx.close().catch(() => {});
    };
  }, [stream, audioEnabled]);

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      className={`relative overflow-hidden rounded-lg bg-slate-900 border transition-colors aspect-video flex items-center justify-center ${
        isSpeaking ? 'border-teal-400 ring-2 ring-teal-400/40' : 'border-slate-700'
      }`}
    >
      {/* Hidden audio element for remote audio when video is off or voice-only */}
      {!muted && !hasLiveVideoTrack && <audio ref={audioRef} autoPlay playsInline />}

      {hasLiveVideoTrack ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          className={`w-full h-full object-cover ${mirror ? '-scale-x-100' : ''}`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 p-4 text-center">
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center text-lg font-semibold text-white border-2 border-white/20"
            style={{ backgroundColor: avatarColor }}
          >
            {initials || 'U'}
          </div>
          <div className="text-xs text-slate-300 font-medium">
            {voiceOnly ? 'Voice connected' : 'Camera off'}
          </div>
        </div>
      )}

      {/* Measured contrast scrim for name & designation */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 pt-6 pb-2 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-white truncate">{name}</p>
          <p className="text-[11px] text-slate-300 truncate">{designation}</p>
        </div>
        {!audioEnabled && (
          <span className="shrink-0 text-rose-300" title="Muted">
            <MicOff className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
    </div>
  );
};

interface CallOverlayProps {
  selfUser: OfficeUser | null;
  users: OfficeUser[];
  desks: DeskState[];
  meetingParticipants: OfficeUser[];
  incomingCall: IncomingCallInvite | null;
  activeDirectCall: ActiveDirectCall | null;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  mediaState: MediaState;
  mediaNotice: string | null;
  onAcceptCall: () => void;
  onDeclineCall: () => void;
  onEndCall: () => void;
  onLeaveMeetingRoom: () => void;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onToggleScreenShare: () => void;
}

export const CallOverlay: React.FC<CallOverlayProps> = ({
  selfUser,
  users,
  desks,
  meetingParticipants,
  incomingCall,
  activeDirectCall,
  localStream,
  remoteStreams,
  mediaState,
  mediaNotice,
  onAcceptCall,
  onDeclineCall,
  onEndCall,
  onLeaveMeetingRoom,
  onToggleMic,
  onToggleCamera,
  onToggleScreenShare,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const inMeeting = Boolean(selfUser?.inMeetingRoom);
  const inDirectCall = Boolean(activeDirectCall);
  const startedAt = activeDirectCall?.startedAt ?? null;

  useEffect(() => {
    if (!startedAt) {
      setElapsedSeconds(0);
      return;
    }
    const tick = () => setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const getDesignationForUser = (user: OfficeUser | undefined): string => {
    if (!user) return 'Studio Floor';
    if (user.inMeetingRoom) return 'Meeting Room';
    const desk = desks.find((d) => d.id === user.deskId);
    return desk ? `${desk.designation} · ${desk.code}` : 'Studio Floor';
  };

  const directPeer = activeDirectCall
    ? users.find((u) => u.id === activeDirectCall.peerUserId)
    : undefined;

  return (
    <>
      {/* 1. Incoming 1-on-1 Call Notification */}
      {incomingCall && (
        <div className="fixed top-16 right-3 sm:right-6 z-50 w-[min(320px,calc(100vw-1.5rem))] rounded-lg bg-white border border-slate-200 shadow-lg p-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              {incomingCall.callType === 'video' ? (
                <Video className="w-5 h-5" />
              ) : (
                <PhoneIncoming className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-500">
                Incoming {incomingCall.callType === 'video' ? 'video call' : 'voice call'}
              </p>
              <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                {incomingCall.fromName}
              </p>
              <p className="text-xs text-slate-500 truncate">{incomingCall.fromDesignation}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              onClick={onAcceptCall}
              className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
            >
              {incomingCall.callType === 'video' ? (
                <Video className="w-3.5 h-3.5" />
              ) : (
                <Phone className="w-3.5 h-3.5" />
              )}
              Accept
            </button>
            <button
              onClick={onDeclineCall}
              className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              Decline
            </button>
          </div>
        </div>
      )}

      {/* 2. Automatic Meeting Room Video Chat Dock (In-Flow) / Expanded Fullscreen Gallery */}
      {inMeeting && selfUser && (
        <div
          className={
            expanded
              ? 'fixed inset-2 sm:inset-6 z-40 rounded-xl bg-slate-950/98 border border-slate-800 shadow-2xl flex flex-col overflow-hidden'
              : 'shrink-0 w-full bg-slate-950 border-t border-slate-800 flex flex-col overflow-hidden'
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 sm:px-4 py-2.5 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0 text-xs">
              <span className="font-semibold text-white whitespace-nowrap">
                Meeting Room Video Chat
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-300 font-mono tabular-nums whitespace-nowrap">
                {meetingParticipants.length}{' '}
                {meetingParticipants.length === 1 ? 'participant' : 'participants'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                onClick={onToggleMic}
                className={`p-2 rounded-md text-xs font-medium transition-colors ${
                  mediaState.audio
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-rose-600 text-white hover:bg-rose-700'
                }`}
                title={mediaState.audio ? 'Mute microphone' : 'Unmute microphone'}
              >
                {mediaState.audio ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>
              <button
                onClick={onToggleCamera}
                className={`p-2 rounded-md text-xs font-medium transition-colors ${
                  mediaState.video
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-rose-600 text-white hover:bg-rose-700'
                }`}
                title={mediaState.video ? 'Turn off camera' : 'Turn on camera'}
              >
                {mediaState.video ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
              </button>
              <button
                onClick={onToggleScreenShare}
                className={`p-2 rounded-md text-xs font-medium transition-colors ${
                  mediaState.screenSharing
                    ? 'bg-teal-700 text-white hover:bg-teal-600'
                    : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                }`}
                title={mediaState.screenSharing ? 'Stop sharing screen' : 'Share screen'}
              >
                <MonitorUp className="w-4 h-4" />
              </button>
              <button
                onClick={() => setExpanded((v) => !v)}
                className="p-2 rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors"
                title={expanded ? 'Compact view' : 'Expand gallery'}
              >
                {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                onClick={onLeaveMeetingRoom}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                <DoorOpen className="w-3.5 h-3.5" />
                Leave Room
              </button>
            </div>
          </div>

          {mediaNotice && (
            <div className="px-3 sm:px-4 py-1.5 bg-amber-950/50 border-b border-amber-800/40 text-[11px] text-amber-200">
              {mediaNotice}
            </div>
          )}

          <div
            className={`p-3 grid gap-3 overflow-y-auto ${
              expanded
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 flex-1 content-center'
                : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 max-h-48 sm:max-h-52'
            }`}
          >
            {/* Local user tile */}
            <VideoTile
              stream={localStream}
              name={`${selfUser.name} (You)`}
              designation="Meeting Room"
              avatarColor={selfUser.avatarColor}
              muted
              mirror={!mediaState.screenSharing}
              audioEnabled={mediaState.audio}
              videoEnabled={mediaState.video}
            />

            {/* Remote meeting room participants */}
            {meetingParticipants
              .filter((p) => p.id !== selfUser.id)
              .map((peer) => (
                <VideoTile
                  key={peer.id}
                  stream={remoteStreams[peer.id] ?? null}
                  name={peer.name}
                  designation={getDesignationForUser(peer)}
                  avatarColor={peer.avatarColor}
                  audioEnabled={peer.mediaState.audio}
                  videoEnabled={peer.mediaState.video}
                />
              ))}

            {meetingParticipants.length === 1 && (
              <div className="rounded-lg border border-dashed border-slate-700 bg-slate-900/50 p-4 flex flex-col items-center justify-center text-center aspect-video">
                <p className="text-xs font-medium text-slate-200">
                  Waiting for teammates to enter
                </p>
                <p className="text-[11px] text-slate-400 mt-1 max-w-[200px]">
                  Anyone who walks into the Meeting Room joins this video chat automatically.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Direct 1-on-1 PC-Side Video / Voice Call Bar (In-Flow) / Expanded */}
      {!inMeeting && inDirectCall && activeDirectCall && selfUser && (
        <div
          className={
            expanded
              ? 'fixed inset-2 sm:inset-6 z-40 rounded-xl bg-slate-950/98 border border-slate-800 shadow-2xl flex flex-col overflow-hidden'
              : 'shrink-0 w-full bg-slate-950 border-t border-slate-800 flex flex-col overflow-hidden'
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 sm:px-4 py-2.5 border-b border-slate-800">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="font-semibold text-white truncate">
                  {directPeer?.name ?? 'Teammate'}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-slate-300 font-mono tabular-nums whitespace-nowrap">
                  {activeDirectCall.state === 'ringing-out'
                    ? 'Calling...'
                    : formatDuration(elapsedSeconds)}
                </span>
                <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
                <span className="text-slate-400 truncate hidden sm:inline">
                  {getDesignationForUser(directPeer)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                onClick={onToggleMic}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  mediaState.audio
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-rose-600 text-white hover:bg-rose-700'
                }`}
              >
                {mediaState.audio ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{mediaState.audio ? 'Mute' : 'Unmute'}</span>
              </button>

              <button
                onClick={onToggleCamera}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  mediaState.video
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {mediaState.video ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{mediaState.video ? 'Camera Off' : 'Camera On'}</span>
              </button>

              <button
                onClick={onToggleScreenShare}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  mediaState.screenSharing
                    ? 'bg-teal-700 text-white hover:bg-teal-600'
                    : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                }`}
              >
                <MonitorUp className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Share</span>
              </button>

              <button
                onClick={() => setExpanded((v) => !v)}
                className="p-1.5 rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors shrink-0"
                title={expanded ? 'Compact view' : 'Expand call'}
              >
                {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              <button
                onClick={onEndCall}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white transition-colors whitespace-nowrap"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                End Call
              </button>
            </div>
          </div>

          {mediaNotice && (
            <div className="px-3 sm:px-4 py-1.5 bg-amber-950/50 border-b border-amber-800/40 text-[11px] text-amber-200">
              {mediaNotice}
            </div>
          )}

          <div
            className={`p-3 grid gap-3 overflow-y-auto ${
              expanded
                ? 'grid-cols-1 md:grid-cols-2 flex-1 content-center'
                : 'grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto w-full max-h-48 sm:max-h-52'
            }`}
          >
            <VideoTile
              stream={remoteStreams[activeDirectCall.peerUserId] ?? null}
              name={directPeer?.name ?? 'Teammate'}
              designation={getDesignationForUser(directPeer)}
              avatarColor={directPeer?.avatarColor ?? '#334155'}
              audioEnabled={directPeer?.mediaState.audio ?? true}
              videoEnabled={directPeer?.mediaState.video ?? false}
              voiceOnly={activeDirectCall.callType === 'voice'}
            />
            <VideoTile
              stream={localStream}
              name={`${selfUser.name} (You)`}
              designation={getDesignationForUser(selfUser)}
              avatarColor={selfUser.avatarColor}
              muted
              mirror={!mediaState.screenSharing}
              audioEnabled={mediaState.audio}
              videoEnabled={mediaState.video}
              voiceOnly={activeDirectCall.callType === 'voice' && !mediaState.video}
            />
          </div>
        </div>
      )}
    </>
  );
};
