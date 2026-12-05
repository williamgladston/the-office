/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState } from 'react';
import {
  BellRing,
  Check,
  DoorOpen,
  Edit2,
  MessageSquare,
  Monitor,
  Phone,
  Plus,
  Search,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {
  CallMediaType,
  ConnectAlertKind,
  DeskState,
  FloorMapId,
  OfficeUser,
} from '../shared/officeTypes';
import { WORKFORCE_PRESETS } from '../shared/floorplan';
import { FloorMapSelector } from './FloorMapSelector';

export type SidebarTab = 'floorplan' | 'directory' | 'workforce' | 'meeting';

interface WorkspaceSidebarProps {
  activeTab: SidebarTab;
  floorMapId: FloorMapId;
  desks: DeskState[];
  users: OfficeUser[];
  selfUser: OfficeUser | null;
  selectedDeskId: string | null;
  workforcePreset: string;
  activeCallPeerId: string | null;
  unreadChatPeers: Record<string, number>;
  onSelectDesk: (deskId: string | null) => void;
  onClaimDesk: (deskId: string) => void;
  onLeaveDesk: () => void;
  onUpdateDesignation: (deskId: string, designation: string) => void;
  onAddDesk: (designation: string) => void;
  onApplyPreset: (presetId: string) => void;
  onChangeFloorMap: (floorMapId: FloorMapId) => void;
  onSendAlert: (
    targetUserId: string,
    kind: ConnectAlertKind,
    targetDeskId?: string | null,
    note?: string
  ) => void;
  onOpenChat: (peerUserId: string) => void;
  onStartCall: (targetUserId: string, callType: CallMediaType) => void;
  onWalkToMeetingRoom: () => void;
  onLeaveMeetingRoom: () => void;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  activeTab,
  floorMapId,
  desks,
  users,
  selfUser,
  selectedDeskId,
  workforcePreset,
  activeCallPeerId,
  unreadChatPeers,
  onSelectDesk,
  onClaimDesk,
  onLeaveDesk,
  onUpdateDesignation,
  onAddDesk,
  onApplyPreset,
  onChangeFloorMap,
  onSendAlert,
  onOpenChat,
  onStartCall,
  onWalkToMeetingRoom,
  onLeaveMeetingRoom,
}) => {
  const [editingDeskId, setEditingDeskId] = useState<string | null>(null);
  const [designationDraft, setDesignationDraft] = useState('');
  const [newDeskLabel, setNewDeskLabel] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const activeDesks = desks.filter((d) => d.active);
  const canAddMoreDesks = desks.some((d) => !d.active);
  const selectedDesk = activeDesks.find((d) => d.id === selectedDeskId) ?? null;
  const selectedOccupant = selectedDesk?.occupantId
    ? users.find((u) => u.id === selectedDesk.occupantId) ?? null
    : null;
  const meetingParticipants = users.filter((u) => u.inMeetingRoom);

  useEffect(() => {
    setEditingDeskId(null);
  }, [selectedDeskId]);

  const startEditing = (desk: DeskState) => {
    setEditingDeskId(desk.id);
    setDesignationDraft(desk.designation);
  };

  const commitDesignation = (deskId: string) => {
    if (designationDraft.trim()) {
      onUpdateDesignation(deskId, designationDraft.trim());
    }
    setEditingDeskId(null);
  };

  const handleAddDeskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAddMoreDesks) return;
    onAddDesk(newDeskLabel.trim() || `Specialist ${activeDesks.length + 1}`);
    setNewDeskLabel('');
  };

  const statusLabel = (status: OfficeUser['status']) => {
    if (status === 'in-meeting') return 'In meeting';
    if (status === 'in-call') return 'On a call';
    return 'Available';
  };

  const filteredDesks = activeDesks.filter((d) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const occupant = users.find((u) => u.id === d.occupantId);
    return (
      d.designation.toLowerCase().includes(q) ||
      d.code.toLowerCase().includes(q) ||
      (occupant?.name.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <aside className="w-full lg:w-80 xl:w-[340px] shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col lg:min-h-0 lg:overflow-hidden">
      {/* Selected PC Inspector (Always prioritized when a user clicks a PC side on the 2D flat) */}
      {selectedDesk && (
        <div className="p-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono">
                <span>{selectedDesk.code}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedOccupant ? 'Occupied' : 'Open seat'}</span>
              </div>

              {editingDeskId === selectedDesk.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitDesignation(selectedDesk.id);
                  }}
                  className="mt-1.5 flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={designationDraft}
                    onChange={(e) => setDesignationDraft(e.target.value)}
                    maxLength={36}
                    autoFocus
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-teal-600 rounded-md text-slate-900 focus:outline-none"
                    placeholder="Enter PC designation"
                  />
                  <button
                    type="submit"
                    className="p-1.5 rounded-md bg-teal-700 text-white hover:bg-teal-800"
                    title="Save designation"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingDeskId(null)}
                    className="p-1.5 rounded-md bg-slate-200 text-slate-700 hover:bg-slate-300"
                    title="Cancel"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <div className="mt-1 flex items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900 truncate">
                    {selectedDesk.designation}
                  </h2>
                  <button
                    onClick={() => startEditing(selectedDesk)}
                    className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors shrink-0"
                    title="Edit designation"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => onSelectDesk(null)}
              className="p-1 rounded text-slate-400 hover:text-slate-700 transition-colors"
              title="Close workstation panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {selectedOccupant ? (
            <div className="mt-3 pt-3 border-t border-slate-200">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                  style={{ backgroundColor: selectedOccupant.avatarColor }}
                >
                  {selectedOccupant.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {selectedOccupant.name}
                    {selectedOccupant.id === selfUser?.id ? ' (You)' : ''}
                  </p>
                  <p className="text-xs text-slate-500">
                    {statusLabel(selectedOccupant.status)}
                  </p>
                </div>
              </div>

              {selectedOccupant.id === selfUser?.id ? (
                <button
                  onClick={onLeaveDesk}
                  className="mt-3 w-full px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors"
                >
                  Stand Up From Desk
                </button>
              ) : (
                <div className="mt-3 space-y-1.5">
                  <button
                    onClick={() => onSendAlert(selectedOccupant.id, 'ping', selectedDesk.id)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    Send Screen Alert
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => onSendAlert(selectedOccupant.id, 'chat', selectedDesk.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Want to Chat
                    </button>
                    <button
                      onClick={() => onSendAlert(selectedOccupant.id, 'meeting', selectedDesk.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Meet Invite
                    </button>
                    <button
                      onClick={() => onStartCall(selectedOccupant.id, 'voice')}
                      disabled={Boolean(activeCallPeerId)}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Voice Call
                    </button>
                    <button
                      onClick={() => onStartCall(selectedOccupant.id, 'video')}
                      disabled={Boolean(activeCallPeerId)}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Video Call
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-3 pt-3 border-t border-slate-200">
              <p className="text-xs text-slate-500">
                No teammate is currently seated at this PC.
              </p>
              <button
                onClick={() => onClaimDesk(selectedDesk.id)}
                className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5" />
                Sit at This PC
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Contextual Sidebar View */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === 'workforce' && (
          <div className="space-y-5">
            <div className="pb-4 border-b border-slate-200">
              <FloorMapSelector
                value={floorMapId}
                onChange={onChangeFloorMap}
                label="Room Floor Map"
                compact
                previewSide="left"
              />
              <p className="text-[11px] text-slate-500 mt-1.5">
                Switching maps updates the live floorplan for everyone in this room.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">Workforce Templates</h3>
              <p className="text-xs text-slate-500 mt-1">
                Apply a team structure across all PC designations, or click any PC to rename it individually.
              </p>
              <div className="mt-3 divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                {WORKFORCE_PRESETS.map((preset) => {
                  const isCurrent = workforcePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => onApplyPreset(preset.id)}
                      className={`w-full text-left px-3.5 py-2.5 transition-colors ${
                        isCurrent ? 'bg-teal-50/70' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {preset.name}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] font-medium text-teal-700">Active</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{preset.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Add Workstation PC</h3>
              <p className="text-xs text-slate-500 mt-1">
                {activeDesks.length} of {desks.length} floor slots active.
              </p>
              <form onSubmit={handleAddDeskSubmit} className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={newDeskLabel}
                  onChange={(e) => setNewDeskLabel(e.target.value)}
                  disabled={!canAddMoreDesks}
                  maxLength={36}
                  placeholder="Role designation..."
                  className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 disabled:bg-slate-100"
                />
                <button
                  type="submit"
                  disabled={!canAddMoreDesks}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'meeting' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Glass Meeting Room</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Walking inside the Meeting Room connects your camera and microphone automatically to everyone inside.
              </p>

              <div className="mt-3">
                {selfUser?.inMeetingRoom ? (
                  <button
                    onClick={onLeaveMeetingRoom}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-md transition-colors"
                  >
                    <DoorOpen className="w-4 h-4" />
                    Walk Out of Meeting Room
                  </button>
                ) : (
                  <button
                    onClick={onWalkToMeetingRoom}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
                  >
                    <Video className="w-4 h-4" />
                    Walk Into Meeting Room
                  </button>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                <span className="font-medium text-slate-700">Currently Inside</span>
                <span className="font-mono tabular-nums">{meetingParticipants.length}</span>
              </div>

              {meetingParticipants.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  The meeting room is open. Walk through the glass doorway on the right side of the flat to start a group video chat.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {meetingParticipants.map((member) => (
                    <li key={member.id} className="py-2.5 flex items-center gap-2.5">
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold text-white shrink-0"
                        style={{ backgroundColor: member.avatarColor }}
                      >
                        {member.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {member.name}
                          {member.id === selfUser?.id ? ' (You)' : ''}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {member.mediaState.audio ? 'Mic on' : 'Muted'}
                          {' · '}
                          {member.mediaState.video ? 'Video on' : 'Camera off'}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {(activeTab === 'floorplan' || activeTab === 'directory') && (
          <div className="space-y-4">
            {/* Live Floor Map Switcher with Hover Preview Pop-Up */}
            {activeTab === 'floorplan' && (
              <div className="pb-4 border-b border-slate-200">
                <FloorMapSelector
                  value={floorMapId}
                  onChange={onChangeFloorMap}
                  label="Office Floor Map"
                  compact
                  previewSide="left"
                />
              </div>
            )}

            {/* Quick Meeting Room Shortcut */}
            <div className="pb-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">Meeting Room</p>
                <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                  {meetingParticipants.length}{' '}
                  {meetingParticipants.length === 1 ? 'person' : 'people'} inside
                </p>
              </div>
              {selfUser?.inMeetingRoom ? (
                <button
                  onClick={onLeaveMeetingRoom}
                  className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Leave Room
                </button>
              ) : (
                <button
                  onClick={onWalkToMeetingRoom}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Enter Room
                </button>
              )}
            </div>

            {/* Search Filter */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter designations or teammates..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-700"
              />
            </div>

            {/* Workstation Directory */}
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                <span className="font-medium text-slate-700">Workstation PCs</span>
                <span className="font-mono tabular-nums">
                  {users.length} online · {activeDesks.length} PCs
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {filteredDesks.map((desk) => {
                  const occupant = desk.occupantId
                    ? users.find((u) => u.id === desk.occupantId) ?? null
                    : null;
                  const isSelf = occupant?.id === selfUser?.id;
                  const isSelected = selectedDeskId === desk.id;

                  return (
                    <div
                      key={desk.id}
                      onClick={() => onSelectDesk(desk.id)}
                      className={`py-2.5 px-2 -mx-2 rounded-md cursor-pointer transition-colors ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {desk.designation}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            <span className="font-mono">{desk.code}</span>
                            <span aria-hidden="true"> · </span>
                            {occupant ? (
                              <span className="text-teal-800 font-medium">
                                {occupant.name}
                                {isSelf ? ' (You)' : ''}
                              </span>
                            ) : (
                              <span>Open</span>
                            )}
                          </p>
                        </div>

                        {occupant && !isSelf ? (
                          <div
                            className="flex items-center gap-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => onSendAlert(occupant.id, 'ping', desk.id)}
                              className="p-1.5 rounded-md text-teal-700 hover:bg-teal-100/80 transition-colors"
                              title={`Send alert to ${occupant.name}`}
                            >
                              <BellRing className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => onOpenChat(occupant.id)}
                              className="relative p-1.5 rounded-md text-slate-700 hover:bg-slate-200/80 transition-colors"
                              title={`Chat with ${occupant.name}`}
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              {(unreadChatPeers[occupant.id] ?? 0) > 0 && (
                                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-teal-700 text-white text-[9px] font-mono flex items-center justify-center">
                                  {unreadChatPeers[occupant.id]}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={() => onStartCall(occupant.id, 'voice')}
                              disabled={Boolean(activeCallPeerId)}
                              className="p-1.5 rounded-md text-slate-700 hover:bg-slate-200/80 disabled:opacity-40 transition-colors"
                              title={`Voice call ${occupant.name}`}
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => onStartCall(occupant.id, 'video')}
                              disabled={Boolean(activeCallPeerId)}
                              className="p-1.5 rounded-md text-slate-700 hover:bg-slate-200/80 disabled:opacity-40 transition-colors"
                              title={`Video call ${occupant.name}`}
                            >
                              <Video className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : !occupant ? (
                          <Monitor className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Teammates currently walking or in meeting room (not seated at a PC) */}
            {users.some((u) => !u.deskId) && (
              <div className="pt-3 border-t border-slate-200">
                <p className="text-xs font-medium text-slate-700 mb-2">Around the Flat</p>
                <div className="divide-y divide-slate-100">
                  {users
                    .filter((u) => !u.deskId)
                    .map((u) => {
                      const isSelf = u.id === selfUser?.id;
                      return (
                        <div key={u.id} className="py-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 truncate">
                              {u.name}
                              {isSelf ? ' (You)' : ''}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {u.inMeetingRoom ? 'Meeting Room' : 'Walking'}
                            </p>
                          </div>
                          {!isSelf && (
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                onClick={() => onSendAlert(u.id, 'ping', null)}
                                className="p-1.5 rounded-md text-teal-700 hover:bg-teal-100/80 transition-colors"
                                title={`Send alert to ${u.name}`}
                              >
                                <BellRing className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => onOpenChat(u.id)}
                                className="relative p-1.5 rounded-md text-slate-700 hover:bg-slate-200/80 transition-colors"
                                title={`Chat with ${u.name}`}
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                {(unreadChatPeers[u.id] ?? 0) > 0 && (
                                  <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-teal-700 text-white text-[9px] font-mono flex items-center justify-center">
                                    {unreadChatPeers[u.id]}
                                  </span>
                                )}
                              </button>
                              <button
                                onClick={() => onStartCall(u.id, 'voice')}
                                disabled={Boolean(activeCallPeerId)}
                                className="p-1.5 rounded-md text-slate-700 hover:bg-slate-200/80 disabled:opacity-40 transition-colors"
                                title={`Voice call ${u.name}`}
                              >
                                <Phone className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => onStartCall(u.id, 'video')}
                                disabled={Boolean(activeCallPeerId)}
                                className="p-1.5 rounded-md text-slate-700 hover:bg-slate-200/80 disabled:opacity-40 transition-colors"
                                title={`Video call ${u.name}`}
                              >
                                <Video className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
