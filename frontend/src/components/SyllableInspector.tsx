import React from 'react';
import { Syllable } from '../types';
import { Volume2, Sparkles, Activity } from 'lucide-react';

interface SyllableInspectorProps {
  syllables: Syllable[];
  bandHz: [number, number];
  selectedSyllableId: number | null;
  onSelectSyllable: (id: number | null) => void;
  onPlaySyllable: (syl: Syllable) => void;
}

export const SyllableInspector: React.FC<SyllableInspectorProps> = ({
  syllables,
  bandHz,
  selectedSyllableId,
  onSelectSyllable,
  onPlaySyllable,
}) => {
  // Aggregate unique syllable types
  const uniqueTypesMap = new Map<string, { count: number; sample: Syllable }>();
  syllables.forEach((s) => {
    if (!uniqueTypesMap.has(s.typeCode)) {
      uniqueTypesMap.set(s.typeCode, { count: 1, sample: s });
    } else {
      uniqueTypesMap.get(s.typeCode)!.count += 1;
    }
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflowY: 'auto',
        padding: '16px',
        gap: 16,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={18} color="#00f2fe" />
          <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: '#f8fafc' }}>
            Candidate acoustic clusters ({uniqueTypesMap.size} types)
          </h3>
        </div>
        <span style={{ fontSize: 12, color: '#94a3b8' }}>{syllables.length} segments ({bandHz[0]}–{bandHz[1]} Hz)</span>
      </div>

      {/* Syllable Type Badges */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {Array.from(uniqueTypesMap.entries()).map(([code, { count, sample }]) => (
          <div
            key={code}
            onClick={() => {
              onSelectSyllable(sample.id);
              onPlaySyllable(sample);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              padding: '7px 12px',
              backgroundColor: 'rgba(255, 255, 255, 0.04)',
              border: `1px solid ${sample.colorHex}66`,
              borderRadius: 8,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = `${sample.colorHex}22`)}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.04)')}
          >
            <div
              style={{
                width: 22,
                height: 22,
                borderRadius: 5,
                backgroundColor: sample.colorHex,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                fontWeight: 'bold',
                color: '#07090e',
              }}
            >
              {code}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#f8fafc' }}>{sample.typeLabel}</span>
              <span style={{ fontSize: 11.5, color: '#94a3b8' }}>
                {count} {count === 1 ? 'occurrence' : 'occurrences'} • {sample.avgFrequency} Hz
              </span>
            </div>
          </div>
        ))}
      </div>

      <div style={{ height: 1, backgroundColor: 'rgba(255, 255, 255, 0.06)' }} />

      {/* Chronological detected syllables list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.6 }}>
          Chronological segment sequence
        </span>

        {syllables.map((syl, i) => {
          const isSelected = selectedSyllableId === syl.id;
          return (
            <div
              key={syl.id}
              onClick={() => onSelectSyllable(syl.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '11px 14px',
                backgroundColor: isSelected ? 'rgba(0, 242, 254, 0.14)' : 'rgba(15, 23, 42, 0.7)',
                border: isSelected ? `1px solid ${syl.colorHex}` : '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 8,
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 12, color: '#64748b', minWidth: 20 }}>#{i + 1}</span>
                <div
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 6,
                    backgroundColor: syl.colorHex,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 13,
                    fontWeight: 700,
                    color: '#07090e',
                    boxShadow: `0 0 8px ${syl.colorHex}66`,
                  }}
                >
                  {syl.typeCode}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 700, color: '#f8fafc' }}>{syl.typeLabel}</span>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 6px',
                        borderRadius: 4,
                        background: 'rgba(255, 255, 255, 0.1)',
                        color: syl.colorHex,
                        fontWeight: 700,
                      }}
                    >
                      {syl.morphologySymbol} {syl.morphologyType}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#94a3b8' }}>
                    <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{Math.round(syl.duration * 1000)} ms</span>
                    <span>•</span>
                    <span title={`STFT spectral peak range (${bandHz[0]}–${bandHz[1]} Hz)`}>
                      f_peak: {syl.minFrequency} – {syl.maxFrequency} Hz
                    </span>
                    <span>•</span>
                    <span style={{ color: '#94a3b8' }}>Δf: {syl.frequencyBandwidth} Hz</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: '#94a3b8' }}>
                    <span>Slope: {syl.frequencySlope > 0 ? '+' : ''}{Math.round(syl.frequencySlope)} Hz/s</span>
                    <span>•</span>
                    <span>Entropy H: {syl.avgEntropy}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSyllable(syl.id);
                  onPlaySyllable(syl);
                }}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: `1px solid ${syl.colorHex}66`,
                  color: syl.colorHex,
                  borderRadius: 6,
                  padding: '6px 10px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 12,
                  fontWeight: 600,
                }}
                title="Isolate and play this segment"
              >
                <Volume2 size={14} />
                <span>Listen</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
