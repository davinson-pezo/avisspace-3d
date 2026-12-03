import React from 'react';
import { Play, Pause, RotateCcw, FastForward } from 'lucide-react';
import { Syllable } from '../types';

interface AudioControlsProps {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  syllables: Syllable[];
  selectedSyllableId: number | null;
  onPlayPause: () => void;
  onSeek: (time: number) => void;
  onSpeedChange: (speed: number) => void;
  onSelectSyllable: (id: number | null) => void;
}

export const AudioControls: React.FC<AudioControlsProps> = ({
  isPlaying,
  currentTime,
  duration,
  playbackRate,
  syllables,
  selectedSyllableId,
  onPlayPause,
  onSeek,
  onSpeedChange,
  onSelectSyllable,
}) => {
  const formatTime = (seconds: number) => {
    const s = Math.floor(seconds);
    const ms = Math.floor((seconds % 1) * 100);
    return `${s.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}s`;
  };

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  const speeds = [0.25, 0.5, 0.75, 1.0];

  return (
    <div
      style={{
        background: 'rgba(10, 14, 23, 0.9)',
        backdropFilter: 'blur(16px)',
        borderTop: '1px solid rgba(255, 255, 255, 0.08)',
        padding: '14px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      {/* Timeline with Syllable Markers */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8' }}>
          <span>Timeline & candidate segments</span>
          <span style={{ fontFamily: 'monospace' }}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>

        <div
          onClick={handleTimelineClick}
          style={{
            position: 'relative',
            height: 28,
            backgroundColor: 'rgba(15, 23, 42, 0.8)',
            borderRadius: 6,
            cursor: 'pointer',
            overflow: 'hidden',
            border: '1px solid rgba(255, 255, 255, 0.06)',
          }}
        >
          {/* Syllable blocks */}
          {syllables.map((s) => {
            const leftPct = (s.startTime / (duration || 1)) * 100;
            const widthPct = (s.duration / (duration || 1)) * 100;
            const isSelected = selectedSyllableId === s.id;
            return (
              <div
                key={s.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSyllable(s.id);
                  onSeek(s.startTime);
                }}
                title={`${s.typeLabel} (${s.avgFrequency} Hz)`}
                style={{
                  position: 'absolute',
                  left: `${leftPct}%`,
                  width: `${Math.max(widthPct, 1.2)}%`,
                  height: '100%',
                  backgroundColor: s.colorHex,
                  opacity: isSelected ? 0.95 : 0.45,
                  borderLeft: '1px solid rgba(255, 255, 255, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 10,
                  fontWeight: 'bold',
                  color: '#ffffff',
                  textShadow: '0 1px 3px rgba(0,0,0,0.8)',
                  transition: 'opacity 0.15s, transform 0.15s',
                  transform: isSelected ? 'scaleY(1.08)' : 'scaleY(1)',
                }}
              >
                {widthPct > 3 ? s.typeCode : ''}
              </div>
            );
          })}

          {/* Current playback needle */}
          <div
            style={{
              position: 'absolute',
              left: `${(currentTime / (duration || 1)) * 100}%`,
              top: 0,
              bottom: 0,
              width: 2,
              backgroundColor: '#ffffff',
              boxShadow: '0 0 8px #ffffff',
              pointerEvents: 'none',
              zIndex: 10,
            }}
          />
        </div>
      </div>

      {/* Main playback control bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Play/Pause Button */}
          <button
            onClick={onPlayPause}
            aria-label={isPlaying ? 'Pause playback' : 'Play sample'}
            title={isPlaying ? 'Pause playback' : 'Play sample'}
            style={{
              background: 'linear-gradient(135deg, #00f2fe 0%, #4facfe 100%)',
              border: 'none',
              width: 42,
              height: 42,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#07090e',
              boxShadow: '0 0 16px rgba(0, 242, 254, 0.4)',
              transition: 'transform 0.1s, box-shadow 0.2s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.06)')}
            onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1.0)')}
          >
            {isPlaying ? <Pause size={20} fill="#07090e" /> : <Play size={20} fill="#07090e" style={{ marginLeft: 2 }} />}
          </button>

          {/* Rewind */}
          <button
            onClick={() => onSeek(0)}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              width: 34,
              height: 34,
              borderRadius: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#cbd5e1',
            }}
            title="Restart playback"
          >
            <RotateCcw size={15} />
          </button>
        </div>

        {/* Speed Controls: Bird songs happen in fractions of a second */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#64748b', fontSize: 12, marginRight: 4 }}>
            <FastForward size={14} />
            <span>Playback speed:</span>
          </div>
          {speeds.map((s) => (
            <button
              key={s}
              onClick={() => onSpeedChange(s)}
              style={{
                background: playbackRate === s ? 'rgba(0, 242, 254, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                border: playbackRate === s ? '1px solid #00f2fe' : '1px solid rgba(255, 255, 255, 0.08)',
                color: playbackRate === s ? '#00f2fe' : '#94a3b8',
                padding: '4px 8px',
                borderRadius: 6,
                fontSize: 11,
                fontWeight: playbackRate === s ? 600 : 400,
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
