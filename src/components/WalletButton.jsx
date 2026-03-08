import { ConnectButton } from '@rainbow-me/rainbowkit';

export default function WalletButton() {
  return (
    <ConnectButton.Custom>
      {({ account, chain, openAccountModal, openChainModal, openConnectModal, mounted }) => {
        const connected = mounted && account && chain;

        return (
          <div style={{ opacity: mounted ? 1 : 0, pointerEvents: mounted ? 'auto' : 'none' }}>
            {!connected ? (
              <button
                onClick={openConnectModal}
                className="font-pixel cursor-pointer transition-all hover:brightness-125"
                style={{
                  fontSize: 7,
                  padding: '4px 8px',
                  background: 'transparent',
                  border: '1px solid var(--arb-blue)',
                  color: 'var(--arb-blue)',
                  textShadow: '0 0 4px rgba(18, 170, 255, 0.3)',
                }}
              >
                CONNECT
              </button>
            ) : chain.unsupported ? (
              <button
                onClick={openChainModal}
                className="font-pixel cursor-pointer"
                style={{
                  fontSize: 7,
                  padding: '4px 8px',
                  background: 'transparent',
                  border: '1px solid #FF4466',
                  color: '#FF4466',
                }}
              >
                WRONG CHAIN
              </button>
            ) : (
              <button
                onClick={openAccountModal}
                className="font-pixel cursor-pointer transition-all hover:brightness-125"
                style={{
                  fontSize: 7,
                  padding: '4px 8px',
                  background: 'transparent',
                  border: '1px solid var(--arb-green)',
                  color: 'var(--arb-green)',
                  textShadow: '0 0 4px rgba(43, 198, 114, 0.3)',
                }}
              >
                {account.displayName}
              </button>
            )}
          </div>
        );
      }}
    </ConnectButton.Custom>
  );
}
