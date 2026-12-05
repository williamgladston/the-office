/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { AVATAR_COLORS, WORKFORCE_PRESETS } from '../shared/floorplan';
import type { JoinProfile } from '../hooks/useOfficeRealtime';

interface JoinFlatScreenProps {
  initialRoomId: string;
  onJoin: (profile: JoinProfile, initialPresetId: string) => void;
}

export const JoinFlatScreen: React.FC<JoinFlatScreenProps> = ({ initialRoomId, onJoin }) => {
  const [name, setName] = useState('');
  const [roomId, setRoomId] = useState(initialRoomId);
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [presetId, setPresetId] = useState(WORKFORCE_PRESETS[0].id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || 'Alex Morgan';
    const cleanRoom = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'main-flat';
    onJoin(
      {
        roomId: cleanRoom,
        name: cleanName,
        avatarColor,
      },
      presetId
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="h-14 px-6 border-b border-slate-200 bg-white flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          the office
        </span>
        <span className="text-xs text-slate-500 hidden sm:inline">
          2D Top-Down Virtual Studio Flat
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Left Column: Architectural Flat Overview */}
          <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-8">
            <div>
              <p className="text-xs font-medium text-teal-700">
                Top-Down Shared Workspace
              </p>
              <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 mt-2 text-balance">
                A quiet studio flat where every team connects face to face.
              </h1>
              <p className="text-sm text-slate-600 mt-4 leading-relaxed max-w-xl">
                Take a designated PC seat tailored to any workforce, click a teammate’s workstation to start a direct video or voice call, or step into the glass Meeting Room to connect everyone inside automatically.
              </p>
            </div>

            {/* Clean inline architectural SVG preview of the 2D top-down flat */}
            <div className="mt-8 rounded-lg bg-[#EEF2F6] border border-slate-200 p-4">
              <svg
                viewBox="0 0 600 340"
                className="w-full h-auto block"
                role="img"
                aria-label="Top-down studio flat floorplan diagram showing workstations and glass meeting room"
              >
                <rect x="20" y="20" width="560" height="300" rx="6" fill="#F2E8D8" stroke="#1E293B" strokeWidth="5" />
                {/* Meeting Room */}
                <rect x="380" y="22.5" width="197.5" height="190" fill="#E3F0ED" />
                <line x1="380" y1="22" x2="380" y2="95" stroke="#334155" strokeWidth="4" />
                <line x1="380" y1="150" x2="380" y2="214" stroke="#334155" strokeWidth="4" />
                <line x1="380" y1="98" x2="380" y2="147" stroke="#0F766E" strokeWidth="2" strokeDasharray="4 4" />
                <line x1="380" y1="214" x2="578" y2="214" stroke="#1E293B" strokeWidth="4" />
                <ellipse cx="480" cy="118" rx="48" ry="26" fill="#7C5A3E" stroke="#5C402B" strokeWidth="1.5" />
                <text x="394" y="42" fill="#0F766E" fontSize="10" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
                  MEETING ROOM
                </text>

                {/* Kitchenette & Lounge */}
                <rect x="22.5" y="228" width="170" height="89.5" fill="#EAECEF" />
                <rect x="210" y="242" width="142" height="64" rx="6" fill="#DCE3DE" />
                <rect x="224" y="274" width="84" height="22" rx="4" fill="#5B6E74" />

                {/* 8 Workstation PCs */}
                {[
                  { x: 46, y: 54, occupied: true },
                  { x: 124, y: 54, occupied: true },
                  { x: 210, y: 54, occupied: false },
                  { x: 288, y: 54, occupied: true },
                  { x: 46, y: 152, occupied: false },
                  { x: 124, y: 152, occupied: true },
                  { x: 210, y: 152, occupied: false },
                  { x: 288, y: 152, occupied: false },
                ].map((d, i) => (
                  <g key={i}>
                    <rect
                      x={d.x}
                      y={d.y}
                      width="62"
                      height="30"
                      rx="4"
                      fill="#FFFFFF"
                      stroke={d.occupied ? '#0F766E' : '#CBD5E1'}
                      strokeWidth="1.5"
                    />
                    <rect x={d.x + 14} y={d.y + 6} width="34" height="5" rx="2" fill="#0F172A" />
                    <rect
                      x={d.x + 16}
                      y={d.y + 10}
                      width="30"
                      height="1.5"
                      fill={d.occupied ? '#14B8A6' : '#94A3B8'}
                    />
                  </g>
                ))}
              </svg>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-4 pt-5 border-t border-slate-100 text-xs">
              <div>
                <p className="font-semibold text-slate-900">Any Workforce</p>
                <p className="text-slate-500 mt-0.5">Edit any PC role or apply team templates</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Click PC to Call</p>
                <p className="text-slate-500 mt-0.5">Direct WebRTC video & voice calls</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Auto Meeting Room</p>
                <p className="text-slate-500 mt-0.5">Walk in to join shared video chat</p>
              </div>
            </div>
          </div>

          {/* Right Column: Join Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between"
          >
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Step Into the Flat
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Share the same room code or invite link to connect live with your team.
                </p>
              </div>

              <div>
                <label
                  htmlFor="join-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Your Name
                </label>
                <input
                  id="join-name"
                  type="text"
                  required
                  maxLength={28}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Maya Patel"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label
                  htmlFor="join-workforce"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Workforce Designation Set
                </label>
                <select
                  id="join-workforce"
                  value={presetId}
                  onChange={(e) => setPresetId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
                >
                  {WORKFORCE_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="join-room"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Office Flat Room Code
                </label>
                <input
                  id="join-room"
                  type="text"
                  maxLength={40}
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  placeholder="main-flat"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">
                  Avatar Jacket Color
                </span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {AVATAR_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setAvatarColor(color)}
                      aria-label={`Select color ${color}`}
                      className={`w-7 h-7 rounded-full transition-transform ${
                        avatarColor === color
                          ? 'ring-2 ring-offset-2 ring-slate-900 scale-105'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="mt-8 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
            >
              Enter Studio Flat
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
