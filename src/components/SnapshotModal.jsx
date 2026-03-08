import { useState } from 'react';
import { useMintNFT } from '../hooks/useMintNFT';

function generateSnapshotId(blockNumber) {
  const hex = (blockNumber || 0).toString(16).toUpperCase().slice(-4);
  return `ARB-${hex}-CITY-${String(Date.now()).slice(-4)}`;
}

function generateHash(blockNumber) {
  const chars = '0123456789abcdef';
  let hash = '0x';
  // Deterministic-ish from block number
  const seed = blockNumber || 12345;
  for (let i = 0; i < 64; i++) {
    hash += chars[(seed * (i + 1) * 7 + i * 13) % 16];
  }
  return hash;
}

export default function SnapshotModal({ blockData, cityStats, onClose, onDownload, canvasRef }) {
  const [copied, setCopied] = useState(false);
  const { mint, mintState, error: mintError, txHash, reset, isConnected } = useMintNFT(canvasRef);

  const handleMint = () => {
    mint(blockData, cityStats);
  };

  const getMintButton = () => {
    if (!isConnected) {
      return { label: '\u25C6 CONNECT WALLET', disabled: true, borderColor: 'var(--text-dim)', color: 'var(--text-dim)', onClick: null };
    }
    switch (mintState) {
      case 'uploading':
        return { label: '\u25C6 UPLOADING...', disabled: true, borderColor: 'var(--arb-blue)', color: 'var(--arb-blue)', onClick: null };
      case 'minting':
        return { label: '\u25C6 MINTING...', disabled: true, borderColor: 'var(--arb-blue)', color: 'var(--arb-blue)', onClick: null };
      case 'confirming':
        return { label: '\u25C6 CONFIRMING...', disabled: true, borderColor: 'var(--arb-blue)', color: 'var(--arb-blue)', onClick: null };
      case 'success':
        return { label: '\u2713 MINTED!', disabled: false, borderColor: 'var(--arb-green)', color: 'var(--arb-green)', onClick: () => window.open(`https://arbiscan.io/tx/${txHash}`, '_blank') };
      case 'error':
        return { label: '\u25C6 RETRY', disabled: false, borderColor: '#FF4466', color: '#FF4466', onClick: handleMint };
      default:
        return { label: '\u25C6 MINT NFT', disabled: false, borderColor: 'var(--arb-blue)', color: 'var(--arb-blue)', onClick: handleMint };
    }
  };

  const btn = getMintButton();

  const snapshotId = generateSnapshotId(blockData?.blockNumber);
  const hash = generateHash(blockData?.blockNumber);
  const shortHash = `${hash.slice(0, 8)}...${hash.slice(-6)}`;
  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

  const handleCopy = () => {
    navigator.clipboard?.writeText(hash).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{
        background: 'rgba(5, 10, 20, 0.9)',
        backdropFilter: 'blur(8px)',
      }}
    >
      <div
        style={{
          width: 520,
          maxWidth: '92vw',
          background: '#05080f',
          border: '2px solid var(--arb-blue)',
          padding: 4,
          position: 'relative',
          boxShadow: '0 0 60px rgba(18, 170, 255, 0.15), 0 0 120px rgba(18, 170, 255, 0.05)',
          animation: 'modalPop 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        }}
      >
        {/* Corner decorations */}
        <div className="corner-deco tl" />
        <div className="corner-deco tr" />
        <div className="corner-deco bl" />
        <div className="corner-deco br" />

        {/* Inner border */}
        <div
          style={{
            border: '1px solid var(--arb-blue)',
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
          }}
        >
          {/* ── Header ── */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              borderBottom: '1px solid rgba(18, 170, 255, 0.2)',
              paddingBottom: 16,
            }}
          >
            <div>
              <div
                className="font-pixel"
                style={{
                  fontSize: 14,
                  color: 'var(--arb-green)',
                  textShadow: '0 0 10px rgba(43, 198, 114, 0.5)',
                  marginBottom: 6,
                }}
              >
                {'>'} STATE CAPTURE
              </div>
              <div
                className="font-mono"
                style={{ fontSize: 11, color: 'var(--arb-blue)', letterSpacing: 1 }}
              >
                {snapshotId}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div
                className="font-pixel"
                style={{
                  fontSize: 7,
                  color: '#FF007A',
                  padding: '3px 6px',
                  border: '1px solid #FF007A',
                  textShadow: '0 0 4px rgba(255, 0, 122, 0.4)',
                }}
              >
                VERIFIED
              </div>
              <button
                onClick={onClose}
                className="cursor-pointer"
                style={{
                  color: 'var(--text-dim)',
                  background: 'none',
                  border: 'none',
                  fontSize: 18,
                  lineHeight: 1,
                }}
              >
                {'\u00D7'}
              </button>
            </div>
          </div>

          {/* ── Preview window with scanline sweep ── */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: 140,
              background: '#000',
              border: '1px solid var(--arb-blue)',
              overflow: 'hidden',
            }}
          >
            {/* Scanline sweep */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: 3,
                background: 'rgba(18, 170, 255, 0.5)',
                boxShadow: '0 0 12px var(--arb-blue)',
                animation: 'scanSweep 3s linear infinite',
                zIndex: 2,
              }}
            />
            {/* Grid overlay */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backgroundImage:
                  'linear-gradient(rgba(18, 170, 255, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(18, 170, 255, 0.06) 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}
            />
            {/* Center text */}
            <div
              className="font-pixel"
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'rgba(18, 170, 255, 0.35)',
                fontSize: 8,
                lineHeight: 2.2,
                textAlign: 'center',
              }}
            >
              <div>[ ARBITRUM CITY RENDER ]</div>
              <div style={{ color: 'var(--arb-blue)', opacity: 0.6 }}>
                BLOCK: #{blockData?.blockNumber || '---'}
              </div>
              <div style={{ color: 'var(--arb-teal)', opacity: 0.5 }}>
                BUILDINGS: {cityStats?.totalBuildings || 0} | POP: {cityStats?.population?.toLocaleString() || '0'}
              </div>
            </div>
          </div>

          {/* ── Metadata grid ── */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 16,
              background: 'rgba(18, 170, 255, 0.03)',
              padding: 14,
              border: '1px dashed rgba(18, 170, 255, 0.2)',
            }}
          >
            {[
              { label: 'TIMESTAMP', value: timestamp, color: 'var(--arb-blue)' },
              {
                label: 'NETWORK STATE',
                value: blockData?.gasPrice < 30 ? 'STABLE' : 'CONGESTED',
                color: blockData?.gasPrice < 30 ? 'var(--arb-green)' : '#FF007A',
              },
              {
                label: 'GAS PRICE',
                value: blockData?.gasPrice ? `${blockData.gasPrice} GWEI` : '---',
                color: 'var(--arb-orange)',
              },
              {
                label: 'ACTIVE PROTOCOLS',
                value: cityStats?.activeProtocols ?? 0,
                color: 'var(--arb-teal)',
              },
              {
                label: 'ETH PRICE',
                value: blockData?.ethPrice
                  ? `$${blockData.ethPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : '---',
                color: '#9B59B6',
              },
              {
                label: 'MARKET MOOD',
                value: (blockData?.ethPriceChange ?? 0) >= 0 ? 'BULLISH' : 'BEARISH',
                color: (blockData?.ethPriceChange ?? 0) >= 0 ? 'var(--arb-green)' : '#FF007A',
              },
              {
                label: 'CITY ACTIVITY',
                value: `${(cityStats?.activePedestrians || 0) + (cityStats?.activeVehicles || 0)} ENTITIES`,
                color: 'var(--arb-blue)',
              },
              {
                label: 'TX VOLUME',
                value: blockData?.transactionCount?.toLocaleString() ?? '---',
                color: 'var(--arb-orange)',
              },
            ].map(({ label, value, color }) => (
              <div key={label}>
                <div
                  style={{
                    fontSize: 9,
                    color: 'var(--text-dim)',
                    textTransform: 'uppercase',
                    marginBottom: 4,
                    fontFamily: "'Share Tech Mono', monospace",
                  }}
                >
                  {label}
                </div>
                <div
                  className="font-mono"
                  style={{ fontSize: 12, color }}
                >
                  {value}
                </div>
              </div>
            ))}
          </div>

          {/* ── Hash display ── */}
          <div
            style={{
              background: '#000',
              border: '1px solid var(--panel-border)',
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span
              className="font-mono"
              style={{ fontSize: 11, color: 'var(--arb-blue)' }}
            >
              HASH: {shortHash}
            </span>
            <span
              onClick={handleCopy}
              className="font-mono cursor-pointer"
              style={{
                fontSize: 9,
                color: copied ? 'var(--arb-green)' : 'var(--arb-teal)',
                textDecoration: 'underline',
              }}
            >
              {copied ? 'COPIED!' : 'COPY'}
            </span>
          </div>

          {/* ── Action buttons ── */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
            {/* Mint button — dynamic based on state */}
            <button
              onClick={btn.onClick}
              disabled={btn.disabled}
              className={`font-pixel ${btn.disabled ? 'cursor-not-allowed' : 'cursor-pointer transition-all hover:brightness-125'}`}
              style={{
                fontSize: 7,
                padding: '10px 8px',
                background: 'transparent',
                border: `1px solid ${btn.borderColor}`,
                color: btn.color,
                textShadow: btn.disabled ? 'none' : `0 0 4px ${btn.color}44`,
              }}
            >
              {btn.label}
            </button>

            {/* Download button */}
            <button
              onClick={onDownload}
              className="font-pixel cursor-pointer transition-all hover:brightness-125"
              style={{
                fontSize: 7,
                padding: '10px 8px',
                background: 'transparent',
                border: '1px solid var(--arb-blue)',
                color: 'var(--arb-blue)',
                textShadow: '0 0 4px rgba(18, 170, 255, 0.3)',
              }}
            >
              {'\u2B07'} DOWNLOAD
            </button>

            {/* Close / Acknowledge */}
            <button
              onClick={onClose}
              className="font-pixel cursor-pointer transition-all hover:brightness-125"
              style={{
                fontSize: 7,
                padding: '10px 8px',
                background: 'transparent',
                border: '1px solid var(--arb-orange)',
                color: 'var(--arb-orange)',
                textShadow: '0 0 4px rgba(229, 115, 16, 0.3)',
              }}
            >
              CLOSE
            </button>
          </div>

          {mintState === 'error' && mintError && (
            <div
              className="font-mono"
              style={{
                fontSize: 9,
                color: '#FF4466',
                padding: '6px 10px',
                border: '1px solid rgba(255, 68, 102, 0.3)',
                background: 'rgba(255, 68, 102, 0.05)',
              }}
            >
              {mintError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
