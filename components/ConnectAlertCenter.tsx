/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  MessageSquare,
  Phone,
  Send,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {
  CallMediaType,
  ConnectAlert,
  DeskState,
  DirectChatMessage,
  OfficeUser,
} from '../shared/officeTypes';

interface ConnectAlertCenterProps {
  selfUser: OfficeUser | null;
  users: OfficeUser[];
  desks: DeskState[];
  incomingAlerts: ConnectAlert[];
  activeChatPeerId: string | null;
  chatMessagesByPeer: Record<string, DirectChatMessage[]>;
  activeCallPeerId: string | null;
  onRespondAlert: (alert: ConnectAlert, action: 'accepted' | 'declined') => void;
  onDismissAlert: (alertId: string) => void;
  onOpenChat: (peerUserId: string) => void;
  onCloseChat: () => void;
  onSendChatMessage: (peerUserId: string, text: string) => void;
  onStartCall: (peerUserId: string, callType: CallMediaType) => void;
  onWalkToMeetingRoom: () => void;
}

export const ConnectAlertCenter: React.FC<ConnectAlertCenterProps> = ({
  selfUser,
  users,
  desks,
  incomingAlerts,
  activeChatPeerId,
  chatMessagesByPeer,
  activeCallPeerId,
  onRespondAlert,
  onDismissAlert,
  onOpenChat,
  onCloseChat,
  onSendChatMessage,
  onStartCall,
  onWalkToMeetingRoom,
}) => {
  const [draft, setDraft] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const chatPeer = activeChatPeerId
    ? users.find((u) => u.id === activeChatPeerId) ?? null
    : null;
  const chatMessages = activeChatPeerId ? chatMessagesByPeer[activeChatPeerId] ?? [] : [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length, activeChatPeerId]);

  const getDesignation = (user: OfficeUser | null): string => {
    if (!user) return 'Studio Floor';
    if (user.inMeetingRoom) return 'Meeting Room';
    const desk = desks.find((d) => d.id === user.deskId);
    return desk ? `${desk.designation} · ${desk.code}` : 'Studio Floor';
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatPeerId || !draft.trim()) return;
    onSendChatMessage(activeChatPeerId, draft);
    setDraft('');
  };

  const alertHeadline = (alert: ConnectAlert) => {
    if (alert.kind === 'chat') return 'wants to chat with you';
    if (alert.kind === 'meeting') return 'wants to have a meeting with you';
    return 'wants to connect with you';
  };

  const alertIcon = (kind: ConnectAlert['kind']) => {
    if (kind === 'chat') return <MessageSquare className="w-4 h-4" />;
    if (kind === 'meeting') return <Users className="w-4 h-4" />;
    return <BellRing className="w-4 h-4" />;
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <>
      {/* 1. Prominent On-Screen Connection Alerts Stack */}
      {incomingAlerts.length > 0 && (
        <div
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[min(440px,calc(100vw-1.5rem))] max-h-[calc(100vh-5rem)] overflow-y-auto flex flex-col gap-2.5"
          role="region"
          aria-label="Incoming connection alerts"
        >
          {incomingAlerts.map((alert) => (
            <div
              key={alert.alertId}
              className="rounded-xl bg-white border border-teal-700/35 shadow-xl p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: alert.fromColor }}
                  >
                    {alertIcon(alert.kind)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 leading-snug">
                      {alert.fromName}{' '}
                      <span className="font-normal text-slate-600">
                        {alertHeadline(alert)}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {alert.fromDesignation}
                    </p>
                    {alert.note && (
                      <p className="mt-2 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5">
                        “{alert.note}”
                      </p>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => onDismissAlert(alert.alertId)}
                  className="p-1 rounded text-slate-400 hover:text-slate-700 transition-colors shrink-0"
                  title="Dismiss alert"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Action Buttons Tailored to the Alert Type */}
              <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                {alert.kind === 'meeting' ? (
                  <>
                    <button
                      onClick={() => {
                        onRespondAlert(alert, 'accepted');
                        onWalkToMeetingRoom();
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Join in Meeting Room
                    </button>
                    <button
                      onClick={() => {
                        onRespondAlert(alert, 'accepted');
                        onOpenChat(alert.fromUserId);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Reply in Chat
                    </button>
                    <button
                      onClick={() => onRespondAlert(alert, 'declined')}
                      className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap"
                    >
                      Not Now
                    </button>
                  </>
                ) : alert.kind === 'chat' ? (
                  <>
                    <button
                      onClick={() => {
                        onRespondAlert(alert, 'accepted');
                        onOpenChat(alert.fromUserId);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Open Chat
                    </button>
                    <button
                      onClick={() => {
                        onRespondAlert(alert, 'accepted');
                        onStartCall(alert.fromUserId, 'voice');
                      }}
                      disabled={Boolean(activeCallPeerId)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Voice Call
                    </button>
                    <button
                      onClick={() => onRespondAlert(alert, 'declined')}
                      className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap"
                    >
                      Not Now
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        onRespondAlert(alert, 'accepted');
                        onOpenChat(alert.fromUserId);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Chat
                    </button>
                    <button
                      onClick={() => {
                        onRespondAlert(alert, 'accepted');
                        onStartCall(alert.fromUserId, 'voice');
                      }}
                      disabled={Boolean(activeCallPeerId)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Voice Call
                    </button>
                    <button
                      onClick={() => {
                        onRespondAlert(alert, 'accepted');
                        onStartCall(alert.fromUserId, 'video');
                      }}
                      disabled={Boolean(activeCallPeerId)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Video
                    </button>
                    <button
                      onClick={() => {
                        onRespondAlert(alert, 'accepted');
                        onWalkToMeetingRoom();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Meet
                    </button>
                    <button
                      onClick={() => onRespondAlert(alert, 'declined')}
                      className="ml-auto px-2.5 py-2 text-xs font-medium text-slate-500 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap"
                    >
                      Busy
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. Live 1-on-1 Direct Chat Drawer */}
      {activeChatPeerId && (
        <div className="fixed bottom-3 right-3 lg:right-[336px] z-40 w-[min(320px,calc(100vw-1.5rem))] max-h-[min(420px,calc(100vh-5rem))] rounded-xl bg-white border border-slate-200 shadow-xl flex flex-col overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold text-white shrink-0"
                style={{ backgroundColor: chatPeer?.avatarColor ?? '#475569' }}
              >
                {(chatPeer?.name ?? 'U').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {chatPeer?.name ?? 'Disconnected teammate'}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {getDesignation(chatPeer)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {chatPeer && (
                <>
                  <button
                    onClick={() => onStartCall(chatPeer.id, 'voice')}
                    disabled={Boolean(activeCallPeerId)}
                    className="p-1.5 rounded-md text-slate-600 hover:text-teal-800 hover:bg-teal-50 disabled:opacity-40 transition-colors"
                    title="Voice call"
                  >
                    <Phone className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onStartCall(chatPeer.id, 'video')}
                    disabled={Boolean(activeCallPeerId)}
                    className="p-1.5 rounded-md text-slate-600 hover:text-teal-800 hover:bg-teal-50 disabled:opacity-40 transition-colors"
                    title="Video call"
                  >
                    <Video className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <button
                onClick={onCloseChat}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 transition-colors"
                title="Close chat"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="h-60 overflow-y-auto p-3 space-y-2.5 bg-white">
            {chatMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <p className="text-xs font-medium text-slate-700">
                  Direct chat with {chatPeer?.name ?? 'teammate'}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Messages are delivered live to their screen.
                </p>
              </div>
            ) : (
              chatMessages.map((msg) => {
                const isMine = msg.fromUserId === selfUser?.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed ${
                        isMine
                          ? 'bg-teal-700 text-white'
                          : 'bg-slate-100 text-slate-900'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="mt-0.5 text-[10px] text-slate-400 font-mono tabular-nums">
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleChatSubmit}
            className="p-2.5 border-t border-slate-200 bg-slate-50 flex items-center gap-2"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={!chatPeer}
              maxLength={500}
              placeholder={chatPeer ? `Message ${chatPeer.name}...` : 'Teammate offline'}
              className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 disabled:bg-slate-100"
            />
            <button
              type="submit"
              disabled={!chatPeer || !draft.trim()}
              className="p-2 rounded-md bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white transition-colors shrink-0"
              title="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
