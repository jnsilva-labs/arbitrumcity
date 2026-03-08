import { useState, useCallback } from 'react';
import { useAccount, useWriteContract } from 'wagmi';
import { ARBITRUM_CITY_NFT_ABI, CONTRACT_ADDRESS } from '../config/contractABI';
import { uploadImageToPinata, uploadMetadataToPinata } from '../utils/pinata';

export function useMintNFT(canvasRef) {
  const { address, isConnected } = useAccount();
  const [mintState, setMintState] = useState('idle'); // idle | uploading | minting | confirming | success | error
  const [error, setError] = useState(null);
  const [txHash, setTxHash] = useState(null);

  const { writeContractAsync } = useWriteContract();

  const mint = useCallback(async (blockData, cityStats) => {
    if (!isConnected || !address) {
      setError('Wallet not connected');
      return;
    }
    if (!CONTRACT_ADDRESS) {
      setError('Contract not deployed — set VITE_CONTRACT_ADDRESS in .env');
      return;
    }

    try {
      setMintState('uploading');
      setError(null);

      // 1. Capture canvas as blob
      const blob = await canvasRef.current.captureBlob();
      const blockNum = blockData?.blockNumber || 0;
      const filename = `arbitrum-city-block-${blockNum}.png`;

      // 2. Upload image to Pinata
      const imageURI = await uploadImageToPinata(blob, filename);

      // 3. Build metadata
      const snapshotId = `ARB-${blockNum.toString(16).toUpperCase().slice(-4)}-${Date.now().toString(36).toUpperCase()}`;
      const metadata = {
        name: `Arbitrum City #${snapshotId}`,
        description: `A snapshot of Arbitrum City at block #${blockNum}. A living visualization of the Arbitrum blockchain.`,
        image: imageURI,
        external_url: 'https://arbitrumcity.xyz',
        attributes: [
          { trait_type: 'Block Number', value: blockNum, display_type: 'number' },
          { trait_type: 'Gas Price (Gwei)', value: String(blockData?.gasPrice?.toFixed(3) || '0') },
          { trait_type: 'ETH Price', value: `$${blockData?.ethPrice?.toLocaleString(undefined, { maximumFractionDigits: 2 }) || '0'}` },
          { trait_type: 'Network State', value: (blockData?.gasPrice || 0) < 30 ? 'STABLE' : 'CONGESTED' },
          { trait_type: 'Active Protocols', value: cityStats?.activeProtocols || 0, display_type: 'number' },
          { trait_type: 'Market Mood', value: (blockData?.ethPriceChange ?? 0) >= 0 ? 'BULLISH' : 'BEARISH' },
          { trait_type: 'TX Count', value: blockData?.transactionCount || 0, display_type: 'number' },
        ],
      };

      // 4. Upload metadata to Pinata
      const tokenURI = await uploadMetadataToPinata(metadata, `${snapshotId}-metadata.json`);

      // 5. Call contract
      setMintState('minting');
      const hash = await writeContractAsync({
        address: CONTRACT_ADDRESS,
        abi: ARBITRUM_CITY_NFT_ABI,
        functionName: 'mintSnapshot',
        args: [tokenURI],
      });

      setTxHash(hash);
      setMintState('success');
    } catch (err) {
      console.error('Mint failed:', err);
      setError(err.shortMessage || err.message || 'Mint failed');
      setMintState('error');
    }
  }, [isConnected, address, canvasRef, writeContractAsync]);

  const reset = useCallback(() => {
    setMintState('idle');
    setError(null);
    setTxHash(null);
  }, []);

  return { mint, mintState, error, txHash, reset, isConnected };
}
