import { useState, useCallback } from 'react';
import { Contract, parseUnits, formatUnits, MaxUint256 } from 'ethers';
import { useWallet } from './useWallet';
import { CHAINS, ChainInfo } from '../config/chains';
import { USDC_BRIDGE_ABI, ERC20_ABI, USDC_DECIMALS, DEFAULT_LZ_OPTIONS } from '../config/contracts';

export type BridgeStatus = 'idle' | 'approving' | 'quoting' | 'bridging' | 'success' | 'error';

interface BridgeState {
  status: BridgeStatus;
  error: string | null;
  txHash: string | null;
  quote: {
    nativeFee: bigint;
    bridgeFee: bigint;
  } | null;
}

interface BridgeParams {
  sourceChain: string;
  destChain: string;
  amount: string;
  recipient?: string;
}

export function useBridge() {
  const { signer, address, chain } = useWallet();
  
  const [state, setState] = useState<BridgeState>({
    status: 'idle',
    error: null,
    txHash: null,
    quote: null,
  });

  const [usdcBalance, setUsdcBalance] = useState<string>('0');

  // Get USDC balance
  const fetchUsdcBalance = useCallback(async (chainKey: string) => {
    if (!signer || !address || !chain) {
      setUsdcBalance('0');
      return;
    }

    const chainInfo = CHAINS[chainKey];
    if (!chainInfo?.usdcAddress || !chainInfo?.bridgeAddress) {
      console.log('Bridge not configured for chain:', chainKey);
      setUsdcBalance('0');
      return;
    }

    // Check if user is on the correct chain
    if (chain.id !== chainInfo.id) {
      console.log(`User on chain ${chain.id}, but trying to fetch from ${chainInfo.id}`);
      setUsdcBalance('0');
      return;
    }

    try {
      const usdc = new Contract(chainInfo.usdcAddress, ERC20_ABI, signer);
      const balance = await usdc.balanceOf(address);
      setUsdcBalance(formatUnits(balance, USDC_DECIMALS));
    } catch (error) {
      console.error('Error fetching USDC balance:', error);
      setUsdcBalance('0');
    }
  }, [signer, address, chain]);

  // Quote bridge fee
  const quoteBridge = useCallback(async (params: BridgeParams) => {
    if (!signer) return null;

    const sourceChainInfo = CHAINS[params.sourceChain];
    const destChainInfo = CHAINS[params.destChain];
    
    if (!sourceChainInfo?.bridgeAddress || !destChainInfo) {
      setState(s => ({ ...s, error: 'Bridge not configured for this chain' }));
      return null;
    }

    setState(s => ({ ...s, status: 'quoting', error: null }));

    try {
      const bridge = new Contract(sourceChainInfo.bridgeAddress, USDC_BRIDGE_ABI, signer);
      const amount = parseUnits(params.amount, USDC_DECIMALS);
      const recipient = params.recipient || address;

      const [messagingFee, bridgeFee] = await Promise.all([
        bridge.quoteBridge(destChainInfo.lzEid, recipient, amount, DEFAULT_LZ_OPTIONS),
        bridge.calculateFee(amount),
      ]);

      const quote = {
        nativeFee: messagingFee.nativeFee,
        bridgeFee: bridgeFee,
      };

      setState(s => ({ ...s, status: 'idle', quote }));
      return quote;
    } catch (error: unknown) {
      console.error('Error quoting bridge:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to quote bridge fee';
      setState(s => ({ ...s, status: 'error', error: errorMessage }));
      return null;
    }
  }, [signer, address]);

  // Execute bridge
  const executeBridge = useCallback(async (params: BridgeParams) => {
    if (!signer || !address) {
      setState(s => ({ ...s, error: 'Wallet not connected' }));
      return;
    }

    const sourceChainInfo = CHAINS[params.sourceChain];
    const destChainInfo = CHAINS[params.destChain];
    
    if (!sourceChainInfo?.bridgeAddress || !sourceChainInfo?.usdcAddress || !destChainInfo) {
      setState(s => ({ ...s, error: 'Bridge not configured' }));
      return;
    }

    setState(s => ({ ...s, status: 'approving', error: null, txHash: null }));

    try {
      const bridge = new Contract(sourceChainInfo.bridgeAddress, USDC_BRIDGE_ABI, signer);
      const usdc = new Contract(sourceChainInfo.usdcAddress, ERC20_ABI, signer);
      const amount = parseUnits(params.amount, USDC_DECIMALS);
      const recipient = params.recipient || address;

      // Check and approve USDC
      const allowance = await usdc.allowance(address, sourceChainInfo.bridgeAddress);
      if (allowance < amount) {
        const approveTx = await usdc.approve(sourceChainInfo.bridgeAddress, MaxUint256);
        await approveTx.wait();
      }

      // Get quote for native fee
      setState(s => ({ ...s, status: 'quoting' }));
      const messagingFee = await bridge.quoteBridge(
        destChainInfo.lzEid,
        recipient,
        amount,
        DEFAULT_LZ_OPTIONS
      );

      // Execute bridge
      setState(s => ({ ...s, status: 'bridging' }));
      const tx = await bridge.bridge(
        destChainInfo.lzEid,
        recipient,
        amount,
        DEFAULT_LZ_OPTIONS,
        { value: messagingFee.nativeFee }
      );

      setState(s => ({ ...s, txHash: tx.hash }));
      await tx.wait();

      setState(s => ({ ...s, status: 'success' }));
      
      // Refresh balance
      await fetchUsdcBalance(params.sourceChain);
    } catch (error: unknown) {
      console.error('Bridge error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Bridge transaction failed';
      setState(s => ({ ...s, status: 'error', error: errorMessage }));
    }
  }, [signer, address, fetchUsdcBalance]);

  // Request test USDC from faucet
  const requestFaucet = useCallback(async (chainKey: string) => {
    if (!signer) return;

    const chainInfo = CHAINS[chainKey];
    if (!chainInfo?.usdcAddress) return;

    try {
      const usdc = new Contract(chainInfo.usdcAddress, ERC20_ABI, signer);
      const tx = await usdc.faucet(parseUnits('1000', USDC_DECIMALS));
      await tx.wait();
      await fetchUsdcBalance(chainKey);
    } catch (error) {
      console.error('Faucet error:', error);
    }
  }, [signer, fetchUsdcBalance]);

  const reset = useCallback(() => {
    setState({
      status: 'idle',
      error: null,
      txHash: null,
      quote: null,
    });
  }, []);

  return {
    ...state,
    usdcBalance,
    fetchUsdcBalance,
    quoteBridge,
    executeBridge,
    requestFaucet,
    reset,
    isConnected: !!signer,
    currentChain: chain,
  };
}

