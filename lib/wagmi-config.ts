import './localStorage-polyfill'
import { createAppKit } from '@reown/appkit/react'
import { WagmiAdapter } from '@reown/appkit-adapter-wagmi'
import { defineChain } from '@reown/appkit/networks'

// WalletConnect project ID - you'll need to get this from https://cloud.reown.com/
const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '2f05ae7f1116030fde2d36508f472bfb'

// Define Katana network
const katana = defineChain({
  id: 747474,
  caipNetworkId: 'eip155:747474',
  chainNamespace: 'eip155',
  name: 'Katana',
  nativeCurrency: {
    decimals: 18,
    name: 'Ether',
    symbol: 'ETH',
  },
  rpcUrls: {
    default: {
      http: ['https://rpc.katana.network'],
      webSocket: ['wss://katana.drpc.org'],
    },
  },
  blockExplorers: {
    default: { name: 'Explorer', url: 'https://explorer.katanarpc.com' },
  },
  contracts: {},
})

// 1. Get the networks you want to connect with - only Katana
const networks = [katana]

// 2. Create a metadata object - optional
const metadata = {
  name: 'The Hollow',
  description: 'The Hollow - Katana Network Web3 Gaming Platform',
  url: 'https://the-hollow.com', // origin must match your domain & subdomain
  icons: ['https://the-hollow.com/the_hollow_icon.jpg']
}

// 3. Create Wagmi Adapter
const wagmiAdapter = new WagmiAdapter({
  networks,
  projectId,
  ssr: true // Enable for server-side rendering
})

// 4. Create the AppKit instance
createAppKit({
  adapters: [wagmiAdapter],
  networks: networks as any,
  metadata,
  projectId,
  features: {
    analytics: true // Optional - defaults to your Cloud configuration
  }
})

export const wagmiConfig = wagmiAdapter.wagmiConfig

export type SupportedChain = typeof networks[number]

// Export the modal functions for use in components
export { useAppKit, useAppKitAccount, useAppKitNetwork } from '@reown/appkit/react' 