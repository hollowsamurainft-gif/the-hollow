"use client";

import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCanClaimToday,
  useClaimDailyTokens,
  useGetClaimAmount,
  useHollowBalance,
  useGetLastClaimTimestamp,
  formatTokenBalance
} from "@/lib/hooks";

export default function ClaimPage() {
  const { address, isConnected, chain } = useAccount();
  const queryClient = useQueryClient();
  const [timeLeft, setTimeLeft] = useState<string>("");

  const { data: canClaim, isLoading: isCheckingClaim } = useCanClaimToday(address);
  const { data: claimAmountData, isLoading: isLoadingAmount } = useGetClaimAmount(address);
  const { data: balance } = useHollowBalance(address);
  const { data: lastClaimTimestamp } = useGetLastClaimTimestamp(address);
  const { claimDailyTokens, isPending, isConfirming, isSuccess, error, reset } = useClaimDailyTokens();

  const claimAmount = claimAmountData?.[0];
  const tier = claimAmountData?.[1] as number | undefined;

  const tierLabels: Record<number, string> = {
    0: "🐋 KAT Whale",
    1: "💎 KAT Holder",
    2: "🆓 Katana community",
  };

  // Calculate countdown timer
  useEffect(() => {
    if (!lastClaimTimestamp || canClaim === true) {
      setTimeLeft("");
      return;
    }

    const updateTimer = () => {
      const lastClaimTime = Number(lastClaimTimestamp);

      if (lastClaimTime === 0) {
        setTimeLeft("");
        return;
      }

      // lastClaimTimestamp is in seconds, convert to milliseconds
      const lastClaimMs = lastClaimTime * 1000;
      const nextClaimMs = lastClaimMs + (24 * 60 * 60 * 1000); // Add 24 hours
      const now = Date.now();

      const diff = nextClaimMs - now;

      if (diff <= 0) {
        setTimeLeft("");
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft(`${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [lastClaimTimestamp, canClaim]);

  // Clear any previous errors when component mounts or address changes
  useEffect(() => {
    reset();
  }, [address, reset]);

  const handleClaim = () => {
    claimDailyTokens();
  };

  // Refetch all data after successful claim (including header balance)
  useEffect(() => {
    if (isSuccess) {
      queryClient.invalidateQueries();
    }
  }, [isSuccess, queryClient]);

  const isLoading = isCheckingClaim || isLoadingAmount;
  const isProcessing = isPending || isConfirming;

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6 lg:gap-8 px-4 py-6 lg:py-8">
      <div className="w-full max-w-5xl">
        <div className="ui-container p-6 sm:p-8 lg:p-12 rounded w-full">
          {!isConnected ? (
            <div className="p-4 bg-white/5 rounded border border-white/10 text-center">
              <p className="text-muted-blue text-xs sm:text-sm">Connect your wallet to claim tokens</p>
            </div>
          ) : isLoading ? (
            <div className="p-4 bg-white/5 rounded border border-white/10 text-center">
              <p className="text-muted-blue text-xs sm:text-sm">Loading...</p>
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
              {/* Left Side - Daily Tokens Claim */}
              <div className="flex-1 space-y-4 lg:space-y-6 flex flex-col items-center">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-[#F4FF1A] rounded-xl flex items-center justify-center mb-4 sm:mb-6 shadow-[0_0_30px_rgba(244,255,26,0.2)]">
                  <span className="material-symbols-outlined text-dark-navy" style={{ fontSize: 40 }}>redeem</span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-header mb-2 sm:mb-3 text-center">Daily Tokens</h1>
                <p className="text-muted-blue text-sm sm:text-base mb-6 sm:mb-8 text-center px-4">
                  Claim your free daily HOLLOW tokens! The amount you receive depends on your token holdings.
                </p>
                {/* Current Balance */}
                {balance !== undefined && (
                  <div className="p-4 bg-white/5 rounded border border-white/10 w-full text-center">
                    <p className="text-[10px] uppercase font-bold tracking-widest text-muted-blue mb-1">Your Balance</p>
                    <p className="text-2xl font-display font-bold text-[#F4FF1A]">
                      {formatTokenBalance(balance)} HOLLOW
                    </p>
                  </div>
                )}

                {/* Claim Amount Preview */}
                {claimAmount !== undefined && canClaim === true && (
                  <div className="p-4 bg-[#F4FF1A]/5 rounded border border-[#F4FF1A]/20 w-full text-center">
                    <p className="text-xl font-display font-bold text-white">
                      +{claimAmount.toString()} HOLLOW
                    </p>
                    {tier !== undefined && tier < 2 && (
                      <p className="text-xs text-[#F4FF1A] mt-1">You qualify for boosted rewards!</p>
                    )}
                  </div>
                )}

                {/* Claim Button or Already Claimed */}
                {canClaim === true ? (
                  <button
                    onClick={handleClaim}
                    disabled={isProcessing}
                    className="w-full py-4 sm:py-5 bg-[#F4FF1A] hover:brightness-110 text-dark-navy font-bold rounded uppercase tracking-[0.2em] text-xs sm:text-sm transition-all shadow-[0_0_30px_rgba(244,255,26,0.15)] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isPending ? "Confirm in Wallet..." : isConfirming ? "Claiming..." : "Claim Your Daily Tokens"}
                  </button>
                ) : canClaim === false && timeLeft ? (
                  <div className="p-5 sm:p-6 bg-white/5 rounded border border-white/10 w-full text-center">
                    <span className="material-symbols-outlined text-[#F4FF1A] text-2xl sm:text-3xl mb-2 sm:mb-3 block">schedule</span>
                    <p className="text-white font-bold mb-2 text-sm sm:text-base">Next Claim Available In</p>
                    <p className="text-[#F4FF1A] text-2xl sm:text-3xl font-display font-bold tracking-wider">{timeLeft}</p>
                    <p className="text-muted-blue text-[10px] sm:text-xs mt-2">Come back when the timer reaches zero!</p>
                  </div>
                ) : canClaim === false ? (
                  <div className="p-4 bg-white/5 rounded border border-white/10 w-full text-center">
                    <span className="material-symbols-outlined text-green-400 text-2xl mb-2 block">check_circle</span>
                    <p className="text-white font-bold">Already Claimed Today</p>
                    <p className="text-muted-blue text-sm mt-1">Come back tomorrow for more tokens!</p>
                  </div>
                ) : (
                  <div className="p-4 bg-yellow-500/10 rounded border border-yellow-500/20 w-full text-center">
                    <p className="text-yellow-400 text-sm">Unable to check claim status. Make sure you&#39;re on the correct network.</p>
                  </div>
                )}

                {/* Error Display */}
                {error && (
                  <div className="p-4 bg-red-500/10 rounded border border-red-500/20 w-full text-center">
                    <p className="text-red-400 text-sm">{error.message}</p>
                  </div>
                )}

                {/* Success Message */}
                {isSuccess && (
                  <div className="p-4 bg-green-500/10 rounded border border-green-500/20 w-full text-center">
                    <p className="text-green-400 text-sm">Tokens claimed successfully!</p>
                  </div>
                )}
              </div>

              {/* Vertical Separator */}
              <div className="hidden lg:block w-px bg-white/10"></div>

              {/* Right Side - Claim Tiers */}
              <div className="lg:w-80 flex-shrink-0 flex items-center">
                <div className="w-full">
                  <h2 className="text-base sm:text-lg font-header mb-3 sm:mb-4 text-center">Claim Tiers</h2>
                  <p className="text-muted-blue text-[10px] sm:text-xs text-center mb-4 sm:mb-5 px-4">
                    Your daily claim amount is determined by your KAT token holdings.
                  </p>
                  <div className="space-y-2 sm:space-y-3">
                    <div className={`flex items-center justify-between p-3 rounded border ${tier === 0 ? "bg-[#F4FF1A]/10 border-[#F4FF1A]/30" : "bg-white/5 border-white/10"}`}>
                      <div className="flex items-center gap-3">
                        <img src="https://katanascan.com/token/images/katanatoken_32.svg" alt="KAT" className="w-6 h-6" />
                        <div>
                          <p className={`text-sm font-bold ${tier === 0 ? "text-[#F4FF1A]" : "text-white"}`}>KAT Whale</p>
                          <p className="text-[10px] text-muted-blue">Hold ≥ 10,000 KAT</p>
                        </div>
                      </div>
                      <p className="text-sm font-display font-bold text-white">200 <span className="text-[10px] text-muted-blue">/ day</span></p>
                    </div>
                    <div className={`flex items-center justify-between p-3 rounded border ${tier === 1 ? "bg-[#F4FF1A]/10 border-[#F4FF1A]/30" : "bg-white/5 border-white/10"}`}>
                      <div className="flex items-center gap-3">
                        <img src="https://katanascan.com/token/images/katanatoken_32.svg" alt="KAT" className="w-6 h-6" />
                        <div>
                          <p className={`text-sm font-bold ${tier === 1 ? "text-[#F4FF1A]" : "text-white"}`}>KAT Holder</p>
                          <p className="text-[10px] text-muted-blue">Hold any amount of KAT</p>
                        </div>
                      </div>
                      <p className="text-sm font-display font-bold text-white">100 <span className="text-[10px] text-muted-blue">/ day</span></p>
                    </div>
                    <div className={`flex items-center justify-between p-3 rounded border ${tier === 2 ? "bg-[#F4FF1A]/10 border-[#F4FF1A]/30" : "bg-white/5 border-white/10"}`}>
                      <div className="flex items-center gap-3">
                        <img src="https://pbs.twimg.com/media/G96KV6FXkAE_0cy?format=jpg" alt="Katana community" className="w-6 h-6 opacity-50" />
                        <div>
                          <p className={`text-sm font-bold ${tier === 2 ? "text-[#F4FF1A]" : "text-white"}`}>Katana community</p>
                          <p className="text-[10px] text-muted-blue">Open to everyone</p>
                        </div>
                      </div>
                      <p className="text-sm font-display font-bold text-white">25 <span className="text-[10px] text-muted-blue">/ day</span></p>
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-blue text-center mt-4 uppercase tracking-widest">
                    Claim once every 24 hours
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
