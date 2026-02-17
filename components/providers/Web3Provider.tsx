"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider, createConfig, createStorage, http } from "wagmi";
import { ConnectKitProvider, getDefaultConfig } from "connectkit";
import { katanaNetwork, hardhatLocal } from "@/lib/contracts";
import { ReactNode, useState, useEffect } from "react";

// Use hardhat local RPC in development
const isDev = process.env.NODE_ENV === "development";

const config = createConfig(
  getDefaultConfig({
    chains: [katanaNetwork],
    transports: {
      [katanaNetwork.id]: http(isDev ? "https://katana.drpc.org" : undefined),
    },
    walletConnectProjectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID!,
    appName: "Katana Raffles",
    appDescription: "Decentralized raffles platform on Katana Network",
    appUrl: typeof window !== 'undefined' ? window.location.origin : "http://localhost:3000",
    appIcon: typeof window !== 'undefined' ? `${window.location.origin}/favicon.ico` : undefined,
    storage: typeof window !== 'undefined'
      ? createStorage({ storage: window.localStorage })
      : undefined,
  })
);

// Custom ConnectKit theme matching our design system
const connectKitTheme = {
  "--ck-font-family": "'Plus Jakarta Sans', sans-serif",
  "--ck-border-radius": "2px",

  // Colors
  "--ck-accent-color": "#F4FF1A",
  "--ck-accent-text-color": "#0B1E3A",

  // Modal
  "--ck-modal-heading-font-weight": "700",
  "--ck-body-background": "#0B1E3A",
  "--ck-body-background-secondary": "#14357A",
  "--ck-body-background-tertiary": "rgba(255, 255, 255, 0.05)",
  "--ck-body-color": "#ffffff",
  "--ck-body-color-muted": "#6B86A5",
  "--ck-body-color-muted-hover": "#ffffff",

  // Primary button
  "--ck-primary-button-background": "#F4FF1A",
  "--ck-primary-button-color": "#0B1E3A",
  "--ck-primary-button-hover-background": "#e5f018",
  "--ck-primary-button-font-weight": "700",
  "--ck-primary-button-border-radius": "2px",

  // Secondary button  
  "--ck-secondary-button-background": "rgba(255, 255, 255, 0.05)",
  "--ck-secondary-button-color": "#ffffff",
  "--ck-secondary-button-hover-background": "rgba(255, 255, 255, 0.1)",
  "--ck-secondary-button-border-radius": "2px",

  // Tertiary button
  "--ck-tertiary-button-background": "rgba(255, 255, 255, 0.05)",
  "--ck-tertiary-button-color": "#ffffff",
  "--ck-tertiary-button-hover-background": "rgba(255, 255, 255, 0.1)",

  // Focus ring
  "--ck-focus-color": "#F4FF1A",

  // Misc
  "--ck-overlay-background": "rgba(11, 30, 58, 0.9)",
  "--ck-overlay-backdrop-filter": "blur(8px)",
  "--ck-modal-box-shadow": "0 0 40px rgba(244, 255, 26, 0.1)",

  // Connector buttons
  "--ck-connectbutton-font-size": "14px",
  "--ck-connectbutton-font-weight": "700",
  "--ck-connectbutton-background": "#F4FF1A",
  "--ck-connectbutton-color": "#0B1E3A",
  "--ck-connectbutton-hover-background": "#e5f018",
  "--ck-connectbutton-border-radius": "2px",

  // Tooltip
  "--ck-tooltip-background": "#14357A",
  "--ck-tooltip-color": "#ffffff",

  // QR code
  "--ck-qr-background": "#ffffff",
  "--ck-qr-dot-color": "#0B1E3A",
  "--ck-qr-border-color": "rgba(255, 255, 255, 0.1)",
};

export function Web3Provider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60, // 1 minute
        gcTime: 1000 * 60 * 5, // 5 minutes
        refetchOnWindowFocus: false, // Prevent unnecessary refetches
        retry: 1,
      },
    },
  }));

  // Suppress Aave Wallet connector errors and WalletConnect warnings
  useEffect(() => {
    const originalError = console.error;
    const originalWarn = console.warn;
    const originalLog = console.log;
    
    console.error = (...args) => {
      const message = JSON.stringify(args[0] || '');
      if (
        message.includes('Aave Wallet') ||
        message.includes('Family Accounts') ||
        message.includes('FamilyAccountsSdk') ||
        message.includes('WebSocket connection closed') ||
        message.includes('Fatal socket error') ||
        message.includes('Connection interrupted') ||
        message.includes('core/relayer') ||
        message.includes('origin not allowed')
      ) {
        return; // Suppress these errors
      }
      originalError.apply(console, args);
    };

    console.warn = (...args) => {
      const message = JSON.stringify(args[0] || '');
      if (
        message.includes('WalletConnect') ||
        message.includes('relay') ||
        message.includes('core/relayer')
      ) {
        return; // Suppress WalletConnect warnings
      }
      originalWarn.apply(console, args);
    };

    console.log = (...args) => {
      const message = JSON.stringify(args[0] || '');
      if (
        message.includes('Fatal socket error') ||
        message.includes('core/relayer') ||
        message.includes('origin not allowed')
      ) {
        return; // Suppress WalletConnect logs
      }
      originalLog.apply(console, args);
    };

    return () => {
      console.error = originalError;
      console.warn = originalWarn;
      console.log = originalLog;
    };
  }, []);

  return (
    <WagmiProvider config={config} reconnectOnMount={true}>
      <QueryClientProvider client={queryClient}>
        <ConnectKitProvider
          customTheme={connectKitTheme}
          options={{
            hideBalance: false,
            hideTooltips: false,
            hideQuestionMarkCTA: true,
            hideNoWalletCTA: false,
            walletConnectName: "WalletConnect",
            enforceSupportedChains: true,
            embedGoogleFonts: false,
            initialChainId: katanaNetwork.id,
          }}
        >
          {children}
        </ConnectKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
