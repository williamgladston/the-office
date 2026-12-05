/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { FloorMapId } from '../shared/officeTypes';
import {
  AVATAR_COLORS,
  DEFAULT_FLOOR_MAP_ID,
  WORKFORCE_PRESETS,
  getFloorMap,
} from '../shared/floorplan';
import type { JoinProfile } from '../hooks/useOfficeRealtime';
import { FloorMapPreviewGraphic, FloorMapSelector } from './FloorMapSelector';

interface JoinFlatScreenProps {
  initialRoomId: string;
  onJoin: (profile: JoinProfile, initialPresetId: string) => void;
}

export const JoinFlatScreen: React.FC<JoinFlatScreenProps> = ({ initialRoomId, onJoin }) => {
  const [name, setName] = useState('');
  const [roomId, setRoomId] = useState(initialRoomId);
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [presetId, setPresetId] = useState(WORKFORCE_PRESETS[0].id);
  const [floorMapId, setFloorMapId] = useState<FloorMapId>(DEFAULT_FLOOR_MAP_ID);

  const selectedMap = getFloorMap(floorMapId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || 'Alex Morgan';
    const cleanRoom = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'main-flat';
    onJoin(
      {
        roomId: cleanRoom,
        name: cleanName,
        avatarColor,
        floorMapId,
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

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          {/* Left Column: Selected Floor Map Preview */}
          <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-5 sm:p-8">
            <div>
              <p className="text-xs font-medium text-teal-700">
                Top-Down Shared Workspace
              </p>
              <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 mt-2 text-balance">
                A shared 2D office where every team connects face to face.
              </h1>
              <p className="text-sm text-slate-600 mt-3 leading-relaxed max-w-xl">
                Choose your office floor map as you create a room, claim a designated PC seat, click any teammate’s PC to alert, chat, or call, or step into the Meeting Room to connect everyone inside automatically.
              </p>
            </div>

            {/* Live Selected Floor Map Diagram */}
            <div className="mt-6 rounded-lg bg-[#EEF2F6] border border-slate-200 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 px-0.5">
                <span className="text-xs font-semibold text-slate-900">
                  {selectedMap.name}
                </span>
                <span className="text-[11px] font-medium text-teal-800">
                  {selectedMap.styleLabel}
                </span>
              </div>
              <div className="rounded-md overflow-hidden border border-slate-200/80 bg-white">
                <FloorMapPreviewGraphic floorMapId={floorMapId} />
              </div>
              <p className="mt-2.5 text-[11px] text-slate-600 px-0.5">
                {selectedMap.zonesSummary}
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-slate-100 text-xs">
              <div>
                <p className="font-semibold text-slate-900">Multiple Floor Maps</p>
                <p className="text-slate-500 mt-0.5">Architectural flat, Pixel RPG HQ, or Central Loft</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Click PC to Connect</p>
                <p className="text-slate-500 mt-0.5">Alerts, chat, voice & WebRTC video calls</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Auto Meeting Room</p>
                <p className="text-slate-500 mt-0.5">Walk in to join shared video chat</p>
              </div>
            </div>
          </div>

          {/* Right Column: Room Creation & Floor Map Selector Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-8 flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Create or Join an Office
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Pick a floor map and share the room code to collaborate live with your team.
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

              {/* Floor Map Custom Dropdown with Hover Preview Pop-Up */}
              <FloorMapSelector
                value={floorMapId}
                onChange={setFloorMapId}
                label="Choose Floor Map"
                previewSide="left"
              />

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
                  Office Room Code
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
              className="mt-6 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
            >
              Enter {selectedMap.name}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
