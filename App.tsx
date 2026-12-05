/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { FloorplanCanvas } from './components/FloorplanCanvas';
import { WorkspaceSidebar, type SidebarTab } from './components/WorkspaceSidebar';
import { CallOverlay } from './components/CallOverlay';
import { ConnectAlertCenter } from './components/ConnectAlertCenter';
import { JoinFlatScreen } from './components/JoinFlatScreen';
import { useOfficeRealtime, type JoinProfile } from './hooks/useOfficeRealtime';
import { getFloorMap } from './shared/floorplan';

function getInitialRoomFromUrl(): string {
  if (typeof window === 'undefined') return 'main-flat';
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('room')?.trim();
  if (raw && /^[a-zA-Z0-9_-]{1,40}$/.test(raw)) {
    return raw;
  }
  return 'main-flat';
}

export default function App() {
  const [joinProfile, setJoinProfile] = useState<JoinProfile | null>(null);
  const [pendingInitialPreset, setPendingInitialPreset] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<SidebarTab>('floorplan');
  const [selectedDeskId, setSelectedDeskId] = useState<string | null>(null);
  const [walkRequest, setWalkRequest] = useState<{ x: number; y: number; seq: number } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const appliedPresetRef = useRef(false);
  const office = useOfficeRealtime(joinProfile);

  // Apply chosen workforce preset when entering an otherwise empty flat
  useEffect(() => {
    if (
      pendingInitialPreset &&
      office.connected &&
      office.selfId &&
      !appliedPresetRef.current
    ) {
      appliedPresetRef.current = true;
      if (office.users.length <= 1 && pendingInitialPreset !== office.workforcePreset) {
        office.applyWorkforcePreset(pendingInitialPreset);
      }
      setPendingInitialPreset(null);
    }
  }, [office, pendingInitialPreset]);

  const handleJoin = (profile: JoinProfile, initialPresetId: string) => {
    appliedPresetRef.current = false;
    setPendingInitialPreset(initialPresetId);
    setJoinProfile(profile);

    // Sync URL room query param cleanly without reloading
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', profile.roomId);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history restrictions
    }
  };

  const handleCopyInviteLink = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', office.roomId);
      await navigator.clipboard.writeText(url.toString());
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      setCopiedInvite(false);
    }
  };

  const handleWalkToMeetingRoom = () => {
    const activeMap = getFloorMap(office.floorMapId);
    const seatIdx = office.meetingParticipants.length % activeMap.meetingRoomSeats.length;
    const seat = activeMap.meetingRoomSeats[seatIdx];
    setSelectedDeskId(null);
    setWalkRequest((prev) => ({
      x: seat.x,
      y: seat.y,
      seq: (prev?.seq ?? 0) + 1,
    }));
  };

  const handleLeaveMeetingRoom = () => {
    const activeMap = getFloorMap(office.floorMapId);
    const exitPoint = activeMap.meetingDoorway.outsidePoint;
    setWalkRequest((prev) => ({
      x: exitPoint.x,
      y: exitPoint.y,
      seq: (prev?.seq ?? 0) + 1,
    }));
  };

  if (!joinProfile) {
    return (
      <JoinFlatScreen
        initialRoomId={getInitialRoomFromUrl()}
        onJoin={handleJoin}
      />
    );
  }

  const navItems: Array<{ id: SidebarTab; label: string }> = [
    { id: 'floorplan', label: 'Floorplan' },
    { id: 'directory', label: 'Directory' },
    { id: 'workforce', label: 'Workforce' },
    { id: 'meeting', label: 'Meeting Room' },
  ];

  return (
    <div className="min-h-screen lg:h-screen w-full lg:overflow-hidden bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="h-14 shrink-0 px-3 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single text wordmark */}
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          the office
        </span>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative py-4 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-teal-800 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-teal-700" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            onClick={handleCopyInviteLink}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {copiedInvite ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Copy Invite Link</span>
                <span className="sm:hidden">Invite</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Compact single-row tab strip for narrow/minimized viewports (< 768px) */}
      <nav
        aria-label="Workspace sections"
        className="md:hidden shrink-0 bg-white border-b border-slate-200 px-3 flex items-center gap-5 overflow-x-auto text-xs font-medium"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`relative py-2.5 transition-colors whitespace-nowrap shrink-0 ${
                isActive ? 'text-teal-800 font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
              {isActive && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-teal-700" />}
            </button>
          );
        })}
      </nav>

      {/* Main Responsive 2D Top-Down Flat Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
        {/* Main Column: 2D Floorplan + In-Flow Meeting / Call Dock */}
        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          <FloorplanCanvas
            floorMapId={office.floorMapId}
            desks={office.desks}
            users={office.users}
            selfId={office.selfId}
            selectedDeskId={selectedDeskId}
            activeCallPeerId={office.activeDirectCall?.peerUserId ?? null}
            pingedDeskId={office.pingedDeskId}
            walkRequest={walkRequest}
            onSelectDesk={setSelectedDeskId}
            onMoveSelf={office.moveSelf}
            onClaimDesk={office.claimDesk}
            onLeaveDesk={office.leaveDesk}
            onSendAlert={office.sendConnectAlert}
            onStartCall={office.startDirectCall}
            onCopyInviteLink={handleCopyInviteLink}
          />

          {/* Live Video, Voice & Automatic Meeting Room Call Dock */}
          <CallOverlay
            selfUser={office.selfUser}
            users={office.users}
            desks={office.desks}
            meetingParticipants={office.meetingParticipants}
            incomingCall={office.incomingCall}
            activeDirectCall={office.activeDirectCall}
            localStream={office.localStream}
            remoteStreams={office.remoteStreams}
            mediaState={office.mediaState}
            mediaNotice={office.mediaNotice}
            onAcceptCall={office.acceptIncomingCall}
            onDeclineCall={office.declineIncomingCall}
            onEndCall={office.endDirectCall}
            onLeaveMeetingRoom={handleLeaveMeetingRoom}
            onToggleMic={office.toggleMic}
            onToggleCamera={office.toggleCamera}
            onToggleScreenShare={office.toggleScreenShare}
          />
        </div>

        <WorkspaceSidebar
          activeTab={activeTab}
          floorMapId={office.floorMapId}
          desks={office.desks}
          users={office.users}
          selfUser={office.selfUser}
          selectedDeskId={selectedDeskId}
          workforcePreset={office.workforcePreset}
          activeCallPeerId={office.activeDirectCall?.peerUserId ?? null}
          unreadChatPeers={office.unreadChatPeers}
          onSelectDesk={setSelectedDeskId}
          onClaimDesk={office.claimDesk}
          onLeaveDesk={office.leaveDesk}
          onUpdateDesignation={office.updateDeskDesignation}
          onAddDesk={office.addDesk}
          onApplyPreset={office.applyWorkforcePreset}
          onChangeFloorMap={office.changeFloorMap}
          onSendAlert={office.sendConnectAlert}
          onOpenChat={office.openDirectChat}
          onStartCall={office.startDirectCall}
          onWalkToMeetingRoom={handleWalkToMeetingRoom}
          onLeaveMeetingRoom={handleLeaveMeetingRoom}
        />
      </div>

      {/* Live On-Screen Connection Alerts & 1-on-1 Direct Chat */}
      <ConnectAlertCenter
        selfUser={office.selfUser}
        users={office.users}
        desks={office.desks}
        incomingAlerts={office.incomingAlerts}
        activeChatPeerId={office.activeChatPeerId}
        chatMessagesByPeer={office.chatMessagesByPeer}
        activeCallPeerId={office.activeDirectCall?.peerUserId ?? null}
        onRespondAlert={office.respondToAlert}
        onDismissAlert={office.dismissAlert}
        onOpenChat={office.openDirectChat}
        onCloseChat={office.closeDirectChat}
        onSendChatMessage={office.sendChatMessage}
        onStartCall={office.startDirectCall}
        onWalkToMeetingRoom={handleWalkToMeetingRoom}
      />

      {/* Quiet Reconnecting or Toast Feedback Banner */}
      {(office.reconnecting || office.toastMessage) && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-1.5rem)] px-4 py-2 rounded-md bg-slate-900 text-white text-xs font-medium shadow-lg flex items-center gap-3">
          <span className="truncate">
            {office.reconnecting
              ? 'Connection interrupted — reconnecting to flat...'
              : office.toastMessage}
          </span>
          {!office.reconnecting && office.toastMessage && (
            <button
              onClick={office.dismissToast}
              className="text-slate-400 hover:text-white transition-colors shrink-0"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
    </div>
  );
}