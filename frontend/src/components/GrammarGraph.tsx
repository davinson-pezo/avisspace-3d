import React from 'react';
import { SongGrammar } from '../types';
import { GitBranch, Network, ArrowRight, Info } from 'lucide-react';

interface GrammarGraphProps {
  grammar: SongGrammar;
}

export const GrammarGraph: React.FC<GrammarGraphProps> = ({ grammar }) => {
  const { transitions, alphabet, sequence, transitionsCount, stereotypyEstimable } = grammar;

  let branchingStates = 0;
  alphabet.forEach((a) => {
    const outs = transitions.filter((t) => t.from === a);
    if (outs.length > 1) branchingStates += 1;
  });

  const syntaxType =
    !stereotypyEstimable
      ? 'Insufficient repeated states to estimate determinism'
      : branchingStates === 0
      ? 'Deterministic transitions observed in this sample'
      : 'First-order Markov chain with branching';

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
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Network size={18} color="#00ff88" />
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#f1f5f9' }}>
          Sequence structure (first-order Markov)
        </h3>
      </div>

      {/* Secuencia de clusters acústicos */}
      <div
        style={{
          background: 'rgba(15, 23, 42, 0.7)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: 10,
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13, color: '#cbd5e1', fontWeight: 600 }}>
            Detected acoustic cluster sequence:
          </span>
          <span style={{ fontSize: 11.5, color: '#94a3b8' }}>
            N = {transitionsCount ?? Math.max(0, sequence.length - 1)} transitions
          </span>
        </div>
        {sequence.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 7 }}>
            {sequence.map((code, idx) => (
              <React.Fragment key={idx}>
                <span
                  style={{
                    background: 'rgba(0, 242, 254, 0.18)',
                    border: '1px solid #00f2fe',
                    color: '#00f2fe',
                    padding: '3px 9px',
                    borderRadius: 5,
                    fontSize: 13.5,
                    fontWeight: 'bold',
                  }}
                >
                  {code}
                </span>
                {idx < sequence.length - 1 && <ArrowRight size={13} color="#94a3b8" />}
              </React.Fragment>
            ))}
          </div>
        ) : (
          <span style={{ fontSize: 12.5, color: '#94a3b8', fontStyle: 'italic' }}>
            No candidate segments exceeded the energy threshold.
          </span>
        )}
      </div>

      {/* Métricas de Teoría de la Información con unidades explícitas (H07, H10) */}
      <div
        style={{
          background: 'rgba(0, 255, 136, 0.1)',
          border: '1px solid rgba(0, 255, 136, 0.35)',
          borderRadius: 10,
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <GitBranch size={18} color="#00ff88" />
          <span style={{ fontSize: 13.5, fontWeight: 700, color: '#00ff88' }}>
            {syntaxType}
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, color: '#e2e8f0' }}>
          <div>
            Conditional entropy rate (Shannon):{' '}
            <strong style={{ color: '#00f2fe' }}>{grammar.entropyRate || 0} bits/transition</strong>
          </div>
          <div>
            Repeated-pair determinism (stereotypy):{' '}
            {stereotypyEstimable ? (
              <strong style={{ color: '#f59e0b' }}>
                {grammar.stereotypyIndex.toFixed(2)} ({Math.round(grammar.stereotypyIndex * 100)}%)
              </strong>
            ) : (
              <strong style={{ color: '#94a3b8' }}>
                Not estimable (no state has at least two outgoing transitions)
              </strong>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>
          <Info size={13} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            {alphabet.length} unsupervised acoustic clusters with {transitions.length} distinct transition pairs (finite sample N={transitionsCount ?? 0}).
          </span>
        </div>
      </div>

      {/* Transition Probabilities Table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.6 }}>
          Empirical transition frequencies P(Xₜ₊₁ | Xₜ)
        </span>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {transitions.map((t, idx) => {
            const pct = Math.round(t.probability * 100);
            return (
              <div
                key={idx}
                style={{
                  background: 'rgba(15, 23, 42, 0.5)',
                  border: '1px solid rgba(255, 255, 255, 0.04)',
                  borderRadius: 6,
                  padding: '8px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <span
                    style={{
                      width: 25,
                      height: 25,
                      borderRadius: 5,
                      backgroundColor: '#1e293b',
                      color: '#00f2fe',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12.5,
                      fontWeight: 'bold',
                      border: '1px solid rgba(0, 242, 254, 0.4)',
                    }}
                  >
                    {t.from}
                  </span>
                  <ArrowRight size={13} color="#94a3b8" />
                  <span
                    style={{
                      width: 25,
                      height: 25,
                      borderRadius: 5,
                      backgroundColor: '#1e293b',
                      color: '#ff007f',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12.5,
                      fontWeight: 'bold',
                      border: '1px solid rgba(255, 0, 127, 0.4)',
                    }}
                  >
                    {t.to}
                  </span>
                  <span style={{ fontSize: 12.5, color: '#94a3b8' }}>({t.count}x)</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, width: '45%' }}>
                  <div
                    style={{
                      flex: 1,
                      height: 7,
                      backgroundColor: 'rgba(255, 255, 255, 0.1)',
                      borderRadius: 4,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, #00f2fe, #00ff88)',
                        borderRadius: 4,
                      }}
                    />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 'bold', color: '#f8fafc', minWidth: 36, textAlign: 'right' }}>
                    {pct}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
