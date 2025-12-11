import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Toaster, toast } from 'react-hot-toast';
import { formatUnits } from 'ethers';
import { useWallet } from './hooks/useWallet';
import { useBridge } from './hooks/useBridge';
import { CHAINS, getChainKeyById } from './config/chains';
import { USDC_DECIMALS } from './config/contracts';

// Icons
const ArrowIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M5 12h14M12 5l7 7-7 7" />
  </svg>
);

const WalletIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M19 7V4a1 1 0 00-1-1H5a2 2 0 00-2 2v14a2 2 0 002 2h13a1 1 0 001-1v-3" />
    <path d="M16 7h4a1 1 0 011 1v8a1 1 0 01-1 1h-4a2 2 0 01-2-2v-6a2 2 0 012-2z" />
    <circle cx="17" cy="12" r="1" />
  </svg>
);

const SwapIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M7 16V4M7 4L3 8M7 4l4 4M17 8v12M17 20l4-4M17 20l-4-4" />
  </svg>
);

const ExternalLinkIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3" />
  </svg>
);

// Chain Selector Component
function ChainSelector({ 
  label, 
  selected, 
  onSelect, 
  exclude 
}: { 
  label: string;
  selected: string;
  onSelect: (key: string) => void;
  exclude?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedChain = CHAINS[selected];

  return (
    <div className="relative">
      <label className="block text-sm text-gray-400 mb-2 font-medium">{label}</label>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="chain-selector w-full"
      >
        <span className="text-2xl">{selectedChain?.icon}</span>
        <div className="flex-1 text-left">
          <div className="font-semibold">{selectedChain?.name}</div>
          <div className="text-xs text-gray-400">Chain ID: {selectedChain?.id}</div>
        </div>
        <svg 
          className={`w-5 h-5 transition-transform ${isOpen ? 'rotate-180' : ''}`} 
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute z-20 w-full mt-2 py-2 bg-void-700 border border-void-500 rounded-xl shadow-xl"
          >
            {Object.entries(CHAINS).map(([key, chain]) => (
              key !== exclude && (
                <button
                  key={key}
                  onClick={() => {
                    onSelect(key);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-void-600 transition-colors ${
                    selected === key ? 'bg-rsk-500/10 text-rsk-400' : ''
                  }`}
                >
                  <span className="text-xl">{chain.icon}</span>
                  <span className="font-medium">{chain.name}</span>
                </button>
              )
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Status Badge Component
function StatusBadge({ status }: { status: string }) {
  const styles = {
    idle: 'bg-gray-500/20 text-gray-400',
    approving: 'bg-yellow-500/20 text-yellow-400',
    quoting: 'bg-blue-500/20 text-blue-400',
    bridging: 'bg-rsk-500/20 text-rsk-400',
    success: 'bg-green-500/20 text-green-400',
    error: 'bg-red-500/20 text-red-400',
  };

  const labels = {
    idle: 'Ready',
    approving: 'Approving USDC...',
    quoting: 'Getting Quote...',
    bridging: 'Bridging...',
    success: 'Success!',
    error: 'Failed',
  };

  return (
    <span className={`px-3 py-1 rounded-full text-sm font-medium ${styles[status as keyof typeof styles] || styles.idle}`}>
      {labels[status as keyof typeof labels] || status}
    </span>
  );
}

export default function App() {
  const wallet = useWallet();
  const bridge = useBridge();
  
  const [sourceChain, setSourceChain] = useState('rootstockTestnet');
  const [destChain, setDestChain] = useState('sepolia');
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');

  // Detect connected chain and check if it's supported
  const connectedChainKey = useMemo(() => {
    if (!wallet.chainId) return null;
    return getChainKeyById(wallet.chainId);
  }, [wallet.chainId]);

  const isOnSupportedChain = !!connectedChainKey;
  const isOnCorrectChain = connectedChainKey === sourceChain;

  // Auto-set source chain when wallet connects to a supported chain
  useEffect(() => {
    if (connectedChainKey && connectedChainKey !== sourceChain) {
      setSourceChain(connectedChainKey);
      // Make sure dest chain is different
      if (connectedChainKey === destChain) {
        const otherChain = Object.keys(CHAINS).find(k => k !== connectedChainKey);
        if (otherChain) setDestChain(otherChain);
      }
    }
  }, [connectedChainKey]);

  // Fetch balance when chain changes and user is on correct chain
  useEffect(() => {
    if (wallet.isConnected && isOnCorrectChain) {
      bridge.fetchUsdcBalance(sourceChain);
    }
  }, [wallet.isConnected, sourceChain, isOnCorrectChain, bridge.fetchUsdcBalance]);

  // Swap chains
  const handleSwapChains = () => {
    setSourceChain(destChain);
    setDestChain(sourceChain);
  };

  // Handle bridge
  const handleBridge = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    try {
      await bridge.executeBridge({
        sourceChain,
        destChain,
        amount,
        recipient: recipient || undefined,
      });
      toast.success('Bridge transaction submitted!');
    } catch {
      toast.error('Bridge failed');
    }
  };

  // Handle faucet
  const handleFaucet = async () => {
    if (!isOnCorrectChain) {
      toast.error(`Please switch to ${CHAINS[sourceChain]?.name} first`);
      return;
    }
    try {
      await bridge.requestFaucet(sourceChain);
      toast.success('Received 1000 test USDC!');
    } catch {
      toast.error('Faucet request failed');
    }
  };

  return (
    <div className="min-h-screen bg-void-900 bg-grid">
      <Toaster 
        position="top-right"
        toastOptions={{
          style: {
            background: '#1a1a26',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.1)',
          },
        }}
      />
      
      {/* Animated background orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="orb orb-orange w-96 h-96 -top-48 -left-48" />
        <div className="orb orb-blue w-80 h-80 top-1/2 -right-40" style={{ animationDelay: '-3s' }} />
        <div className="orb orb-orange w-64 h-64 -bottom-32 left-1/3" style={{ animationDelay: '-5s' }} />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-white/5">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rsk-500 to-rsk-600 flex items-center justify-center">
              <span className="text-xl font-bold">⚡</span>
            </div>
            <div>
              <h1 className="text-xl font-bold">USDC Bridge</h1>
              <p className="text-xs text-gray-400">Rootstock × LayerZero</p>
            </div>
          </div>

          {wallet.isConnected ? (
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-sm text-gray-400">Connected</div>
                <div className="font-mono text-sm">
                  {wallet.address?.slice(0, 6)}...{wallet.address?.slice(-4)}
                </div>
              </div>
              <button
                onClick={wallet.disconnect}
                className="btn-secondary text-sm"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              onClick={wallet.connect}
              disabled={wallet.isConnecting}
              className="btn-primary flex items-center gap-2"
            >
              <WalletIcon />
              {wallet.isConnecting ? 'Connecting...' : 'Connect Wallet'}
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-xl mx-auto px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <h2 className="text-4xl font-bold mb-4">
            Bridge <span className="text-rsk-500">USDC</span> Cross-Chain
          </h2>
          <p className="text-gray-400 text-lg">
            Transfer USDC between Rootstock and other EVM chains using LayerZero's omnichain messaging
          </p>
        </motion.div>

        {/* Bridge Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass-card gradient-border p-6 space-y-6"
        >
          {/* Chain Selection */}
          <div className="grid grid-cols-[1fr,auto,1fr] gap-4 items-end">
            <ChainSelector
              label="From"
              selected={sourceChain}
              onSelect={setSourceChain}
              exclude={destChain}
            />
            
            <button
              onClick={handleSwapChains}
              className="p-3 rounded-xl bg-void-700 border border-void-500 hover:border-rsk-500/50 hover:bg-void-600 transition-all mb-0.5"
            >
              <SwapIcon />
            </button>
            
            <ChainSelector
              label="To"
              selected={destChain}
              onSelect={setDestChain}
              exclude={sourceChain}
            />
          </div>

          {/* Amount Input */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-gray-400 font-medium">Amount</label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-400">
                  Balance: {parseFloat(bridge.usdcBalance).toFixed(2)} USDC
                </span>
                <button
                  onClick={handleFaucet}
                  className="text-xs text-rsk-400 hover:text-rsk-300"
                >
                  Faucet
                </button>
              </div>
            </div>
            <div className="relative">
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="input-field pr-24"
              />
              <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                <button
                  onClick={() => setAmount(bridge.usdcBalance)}
                  className="text-xs text-rsk-400 hover:text-rsk-300 font-medium"
                >
                  MAX
                </button>
                <span className="text-gray-400 font-medium">USDC</span>
              </div>
            </div>
          </div>

          {/* Recipient Input (Optional) */}
          <div>
            <label className="block text-sm text-gray-400 mb-2 font-medium">
              Recipient (optional)
            </label>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder={wallet.address || '0x...'}
              className="input-field text-sm"
            />
            <p className="text-xs text-gray-500 mt-1">
              Leave empty to send to your own address
            </p>
          </div>

          {/* Fee Info */}
          {bridge.quote && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="p-4 rounded-xl bg-void-800 border border-void-600 space-y-2"
            >
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Bridge Fee (0.1%)</span>
                <span>{formatUnits(bridge.quote.bridgeFee, USDC_DECIMALS)} USDC</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">LayerZero Fee</span>
                <span>{formatUnits(bridge.quote.nativeFee, 18).slice(0, 8)} {CHAINS[sourceChain]?.nativeCurrency.symbol}</span>
              </div>
            </motion.div>
          )}

          {/* Status */}
          {bridge.status !== 'idle' && (
            <div className="flex items-center justify-between p-4 rounded-xl bg-void-800 border border-void-600">
              <StatusBadge status={bridge.status} />
              {bridge.txHash && (
                <a
                  href={`${CHAINS[sourceChain]?.explorer}/tx/${bridge.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-sm text-rsk-400 hover:text-rsk-300"
                >
                  View TX <ExternalLinkIcon />
                </a>
              )}
            </div>
          )}

          {/* Error */}
          {bridge.error && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
              {bridge.error}
            </div>
          )}

          {/* Bridge Button */}
          <button
            onClick={handleBridge}
            disabled={!wallet.isConnected || !amount || !isOnCorrectChain || bridge.status === 'bridging' || bridge.status === 'approving'}
            className="btn-primary w-full flex items-center justify-center gap-3 text-lg"
          >
            {bridge.status === 'bridging' || bridge.status === 'approving' ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Processing...
              </>
            ) : (
              <>
                Bridge USDC <ArrowIcon />
              </>
            )}
          </button>

          {!wallet.isConnected && (
            <p className="text-center text-gray-500 text-sm">
              Connect your wallet to start bridging
            </p>
          )}

          {wallet.isConnected && !isOnSupportedChain && (
            <div className="p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-sm">
              ⚠️ You're connected to an unsupported chain (ID: {wallet.chainId}). 
              Please switch to Rootstock Testnet or another supported network.
            </div>
          )}

          {wallet.isConnected && isOnSupportedChain && !isOnCorrectChain && (
            <div className="p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-sm">
              ⚠️ You're connected to {wallet.chain?.name} but source chain is set to {CHAINS[sourceChain]?.name}. 
              <button 
                onClick={() => wallet.switchChain(sourceChain)}
                className="ml-2 underline hover:text-yellow-300"
              >
                Switch to {CHAINS[sourceChain]?.name}
              </button>
            </div>
          )}
        </motion.div>

        {/* Info Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-8 grid grid-cols-3 gap-4"
        >
          {[
            { label: 'Protocol', value: 'LayerZero V2' },
            { label: 'Security', value: 'DVNs + Executors' },
            { label: 'Speed', value: '~1-5 min' },
          ].map((item, i) => (
            <div key={i} className="text-center p-4 rounded-xl bg-void-800/50 border border-void-600">
              <div className="text-xs text-gray-500 mb-1">{item.label}</div>
              <div className="font-semibold text-sm">{item.value}</div>
            </div>
          ))}
        </motion.div>

        {/* LayerZero Scan Link */}
        {bridge.status === 'success' && bridge.txHash && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 text-center"
          >
            <a
              href={`https://layerzeroscan.com/tx/${bridge.txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-rsk-400 hover:text-rsk-300"
            >
              Track on LayerZero Scan <ExternalLinkIcon />
            </a>
          </motion.div>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/5 mt-20">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between text-sm text-gray-500">
          <div>
            Built for the Rootstock ecosystem
          </div>
          <div className="flex items-center gap-6">
            <a href="https://rootstock.io" target="_blank" rel="noopener noreferrer" className="hover:text-gray-300">
              Rootstock
            </a>
            <a href="https://layerzero.network" target="_blank" rel="noopener noreferrer" className="hover:text-gray-300">
              LayerZero
            </a>
            <a href="https://docs.layerzero.network" target="_blank" rel="noopener noreferrer" className="hover:text-gray-300">
              Docs
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

