import { useEffect, useRef } from 'react';

function getProtocolColor(protocol) {
  const colors = {
    'GMX': 'var(--proto-gmx)',
    'Uniswap': 'var(--proto-uni)',
    'Aave': 'var(--proto-aave)',
    'Camelot': 'var(--proto-camelot)',
    'SushiSwap': 'var(--proto-sushi)',
    'Pendle': 'var(--proto-pendle)',
    'Treasure': 'var(--proto-treasure)',
    'Radiant': 'var(--proto-radiant)',
    'Stargate': 'var(--proto-stargate)',
    'Gains': 'var(--proto-gains)',
  };
  return colors[protocol] || 'var(--text-dim)';
}

export default function DataPanel({ blockData, recentTxs, protocolActivity }) {
  const feedRef = useRef(null);
  const activity = protocolActivity || blockData?.protocolTxCounts || {};

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = 0;
    }
  }, [recentTxs]);

  const activeProtocols = Object.entries(activity)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const maxProtoCount = activeProtocols.length > 0
    ? Math.max(...activeProtocols.map(([, c]) => c))
    : 1;

  return (
    <div
      className="flex flex-col h-full"
      style={{
        width: 280,
        minWidth: 280,
        background: 'var(--panel-bg)',
        borderRight: '1px solid #12AAFF',
        boxShadow: 'inset -2px 0 12px rgba(18, 170, 255, 0.08)',
        backdropFilter: 'blur(4px)',
      }}
    >
      {/* Panel header — Alchemy branded */}
      <div className="px-4 pt-4 pb-2" style={{ borderBottom: '1px dashed rgba(18, 170, 255, 0.2)' }}>
        <div className="flex items-center justify-between">
          <div className="font-pixel text-[8px]" style={{ color: '#12AAFF', textShadow: '0 0 4px rgba(18, 170, 255, 0.4)' }}>
            REAL-TIME DATA
          </div>
          <span
            className="live-pulse inline-block"
            style={{ width: 6, height: 6, background: '#12AAFF', boxShadow: '0 0 5px #12AAFF' }}
          />
        </div>
        <div className="text-[7px] mt-0.5" style={{ color: 'var(--text-dim)', opacity: 0.7 }}>
          Powered by Alchemy
        </div>
      </div>

      {/* Block info card */}
      <div className="px-4 pb-3" style={{ borderBottom: '1px solid var(--panel-border)' }}>
        <div className="flex justify-between items-center mb-1">
          <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>BLOCK</span>
          <span className="font-pixel text-[10px]" style={{ color: 'var(--text-bright)' }}>
            #{blockData?.blockNumber || '---'}
          </span>
        </div>
        <div className="flex justify-between items-center mb-1">
          <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>TXS</span>
          <span className="text-xs" style={{ color: 'var(--text-bright)' }}>
            {blockData?.transactionCount || '---'}
          </span>
        </div>
        <div className="flex justify-between items-center mb-1">
          <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>GAS</span>
          <span className="text-xs" style={{ color: 'var(--gold)' }}>
            {blockData?.gasPrice ? `${blockData.gasPrice} gwei` : '---'}
          </span>
        </div>
        <div className="flex justify-between items-center mb-1">
          <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>ETH VALUE</span>
          <span className="text-xs" style={{ color: 'var(--teal)' }}>
            {blockData?.totalValue ? `${blockData.totalValue} ETH` : '---'}
          </span>
        </div>
        <div className="flex justify-between items-center mb-1">
          <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>CONTRACTS</span>
          <span className="text-xs" style={{ color: 'var(--cool)' }}>
            {blockData?.contractInteractions ?? '---'}
          </span>
        </div>
        <div className="flex justify-between items-center mb-1">
          <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>SWAPS</span>
          <span className="text-xs" style={{ color: '#FF007A' }}>
            {blockData?.swapCount ?? '---'}
          </span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>BRIDGES</span>
          <span className="text-xs" style={{ color: '#00D4FF' }}>
            {blockData?.bridgeCount ?? '---'}
          </span>
        </div>
      </div>

      {/* Protocol activity */}
      {activeProtocols.length > 0 && (
        <div className="px-4 py-2" style={{ borderBottom: '1px solid var(--panel-border)' }}>
          <div className="font-pixel text-[7px] mb-2" style={{ color: 'var(--text-dim)' }}>
            PROTOCOL ACTIVITY
          </div>
          {activeProtocols.map(([protocol, count]) => (
            <div key={protocol} className="flex items-center gap-2 mb-1">
              <span
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: '50%',
                  background: getProtocolColor(protocol),
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <span className="text-[9px] w-14 truncate" style={{ color: getProtocolColor(protocol) }}>
                {protocol}
              </span>
              <div className="flex-1 h-1" style={{ background: 'var(--panel-border)', borderRadius: 1 }}>
                <div
                  style={{
                    width: `${(count / maxProtoCount) * 100}%`,
                    height: '100%',
                    background: getProtocolColor(protocol),
                    borderRadius: 1,
                    opacity: 0.7,
                  }}
                />
              </div>
              <span className="text-[9px]" style={{ color: 'var(--text-dim)', minWidth: 14, textAlign: 'right' }}>
                {count}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Tx count header */}
      <div className="px-4 py-2">
        <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>
          {blockData ? `\u25CF ${blockData.transactionCount} txs this block` : '\u25CF Waiting...'}
        </span>
      </div>

      {/* Transaction feed */}
      <div ref={feedRef} className="flex-1 overflow-y-auto panel-scroll px-4 pb-4">
        {recentTxs.length === 0 ? (
          <div className="text-[10px] py-2" style={{ color: 'var(--text-dim)' }}>
            No notable transactions yet...
          </div>
        ) : (
          recentTxs.map((tx, i) => (
            <div
              key={tx.hash + i}
              className="fade-in-up flex items-start gap-2 py-1.5"
              style={{
                opacity: Math.max(0.3, 1 - i * 0.05),
                borderLeft: `2px solid ${
                  tx.protocol
                    ? getProtocolColor(tx.protocol)
                    : parseFloat(tx.value) > 10
                    ? 'var(--gold)'
                    : 'var(--cool)'
                }`,
                paddingLeft: 8,
              }}
            >
              <div className="flex-1 min-w-0">
                {tx.protocol && (
                  <span className="proto-badge mb-0.5" style={{ color: getProtocolColor(tx.protocol) }}>
                    {tx.protocol}
                  </span>
                )}
                <div className="text-[10px] truncate" style={{ color: 'var(--text-bright)' }}>
                  {tx.hash}
                </div>
                <div className="text-[9px] flex items-center gap-1" style={{ color: 'var(--text-dim)' }}>
                  {tx.action && tx.action !== 'transfer' && tx.action !== 'contract_call' && (
                    <span className="text-[7px] px-1 py-0" style={{
                      color: tx.action === 'swap' ? '#FF007A' :
                             tx.action === 'bridge' ? '#00D4FF' :
                             tx.action === 'deposit' ? '#2BC672' :
                             tx.action === 'withdraw' ? '#FFA500' :
                             tx.action === 'stake' ? '#1E90FF' :
                             'var(--text-dim)',
                      border: '1px solid currentColor',
                      borderRadius: 2,
                      opacity: 0.8,
                    }}>
                      {tx.action.toUpperCase()}
                    </span>
                  )}
                  <span>{parseFloat(tx.value) > 0 ? `${tx.value} ETH` : ''} {'\u2192'} {tx.to}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
