import { useState, useEffect, useCallback } from 'react';
import { BrowserProvider, JsonRpcSigner, formatEther } from 'ethers';
import { CHAINS, getChainById, ChainInfo } from '../config/chains';

declare global {
  interface Window {
    ethereum?: {
      isMetaMask?: boolean;
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
      on: (event: string, callback: (...args: unknown[]) => void) => void;
      removeListener: (event: string, callback: (...args: unknown[]) => void) => void;
    };
  }
}

interface WalletState {
  address: string | null;
  chainId: number | null;
  chain: ChainInfo | null;
  balance: string;
  isConnected: boolean;
  isConnecting: boolean;
  provider: BrowserProvider | null;
  signer: JsonRpcSigner | null;
}

export function useWallet() {
  const [state, setState] = useState<WalletState>({
    address: null,
    chainId: null,
    chain: null,
    balance: '0',
    isConnected: false,
    isConnecting: false,
    provider: null,
    signer: null,
  });

  const updateBalance = useCallback(async (provider: BrowserProvider, address: string) => {
    try {
      const balance = await provider.getBalance(address);
      setState(s => ({ ...s, balance: formatEther(balance) }));
    } catch (error) {
      console.error('Error fetching balance:', error);
    }
  }, []);

  const connect = useCallback(async () => {
    if (!window.ethereum) {
      alert('Please install MetaMask or another Web3 wallet');
      return;
    }

    setState(s => ({ ...s, isConnecting: true }));

    try {
      const provider = new BrowserProvider(window.ethereum);
      const accounts = await provider.send('eth_requestAccounts', []);
      const signer = await provider.getSigner();
      const network = await provider.getNetwork();
      const chainId = Number(network.chainId);
      const chain = getChainById(chainId);

      setState({
        address: accounts[0],
        chainId,
        chain: chain || null,
        balance: '0',
        isConnected: true,
        isConnecting: false,
        provider,
        signer,
      });

      await updateBalance(provider, accounts[0]);
    } catch (error) {
      console.error('Error connecting wallet:', error);
      setState(s => ({ ...s, isConnecting: false }));
    }
  }, [updateBalance]);

  const disconnect = useCallback(() => {
    setState({
      address: null,
      chainId: null,
      chain: null,
      balance: '0',
      isConnected: false,
      isConnecting: false,
      provider: null,
      signer: null,
    });
  }, []);

  const switchChain = useCallback(async (chainKey: string) => {
    if (!window.ethereum) return;

    const chainInfo = CHAINS[chainKey];
    if (!chainInfo) return;

    const chainIdHex = `0x${chainInfo.id.toString(16)}`;

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: chainIdHex }],
      });
    } catch (error: unknown) {
      // Chain not added, try to add it
      if ((error as { code?: number })?.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: chainIdHex,
              chainName: chainInfo.name,
              nativeCurrency: chainInfo.nativeCurrency,
              rpcUrls: [chainInfo.rpcUrl],
              blockExplorerUrls: [chainInfo.explorer],
            }],
          });
        } catch (addError) {
          console.error('Error adding chain:', addError);
        }
      } else {
        console.error('Error switching chain:', error);
      }
    }
  }, []);

  // Listen for account and chain changes
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = async (accounts: unknown) => {
      const accountsArray = accounts as string[];
      if (accountsArray.length === 0) {
        disconnect();
      } else if (state.provider) {
        setState(s => ({ ...s, address: accountsArray[0] }));
        await updateBalance(state.provider, accountsArray[0]);
      }
    };

    const handleChainChanged = () => {
      window.location.reload();
    };

    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);

    return () => {
      window.ethereum?.removeListener('accountsChanged', handleAccountsChanged);
      window.ethereum?.removeListener('chainChanged', handleChainChanged);
    };
  }, [state.provider, disconnect, updateBalance]);

  // Auto-connect if previously connected
  useEffect(() => {
    const checkConnection = async () => {
      if (!window.ethereum) return;
      
      try {
        const provider = new BrowserProvider(window.ethereum);
        const accounts = await provider.send('eth_accounts', []);
        
        if (accounts.length > 0) {
          await connect();
        }
      } catch (error) {
        console.error('Error checking connection:', error);
      }
    };

    checkConnection();
  }, [connect]);

  return {
    ...state,
    connect,
    disconnect,
    switchChain,
  };
}

