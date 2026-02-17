"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAccount, useSignMessage } from "wagmi";
import { format } from "date-fns";
import Link from "next/link";
import type { Raffle } from "@/lib/supabase";
import { getRaffleStatus } from "@/lib/utils/raffles";

interface RaffleDetail {
  raffle: Raffle;
  entries: Array<{
    id: string;
    wallet_address: string;
    tokens_spent: number;
    created_at: string;
  }>;
  winners: Array<{
    id: string;
    wallet_address: string;
    prize_id: string | null;
    created_at: string;
  }>;
  prizes: Array<{
    id: string;
    prize_type: string;
    prize_token_address: string;
    prize_amount: string | null;
    prize_token_id: string | null;
  }>;
  chainStatus?: string;
}

export default function RaffleDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [data, setData] = useState<RaffleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<{ [key: string]: boolean }>({});
  const authRef = useRef<{ wallet: string; signature: string; timestamp: string } | null>(null);
  const authPromiseRef = useRef<Promise<{ wallet: string; signature: string; timestamp: string }> | null>(null);
  const walletLower = address?.toLowerCase();
  const raffleId = params.id as string;

  const getAdminAuth = useCallback(async () => {
    if (!walletLower) {
      throw new Error("Wallet not connected");
    }

    const now = Date.now();
    const cached = authRef.current;
    if (cached && cached.wallet === walletLower && now - Number(cached.timestamp) < 5 * 60 * 1000) {
      return cached;
    }

    if (authPromiseRef.current) {
      return authPromiseRef.current;
    }

    const timestamp = now.toString();
    const message = `Katana Raffles Admin\nTimestamp: ${timestamp}`;

    authPromiseRef.current = signMessageAsync({ message })
      .then((signature) => {
        const auth = { wallet: walletLower, signature, timestamp };
        authRef.current = auth;
        authPromiseRef.current = null;
        return auth;
      })
      .catch((error) => {
        authPromiseRef.current = null;
        throw error;
      });

    return authPromiseRef.current;
  }, [walletLower, signMessageAsync]);

  const fetchData = useCallback(async () => {
    if (!walletLower) return;
    setLoading(true);

    try {
      const auth = await getAdminAuth();

      const response = await fetch(`/api/admin/raffles/${raffleId}`, {
        headers: {
          "x-admin-wallet": auth.wallet,
          "x-admin-signature": auth.signature,
          "x-admin-timestamp": auth.timestamp,
        },
      });

      if (response.ok) {
        const result = await response.json();
        setData(result);
      }
    } catch (error) {
      console.error("Error fetching raffle data:", error);
    } finally {
      setLoading(false);
    }
  }, [walletLower, getAdminAuth, raffleId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleActivateRaffle = async () => {
    if (!walletLower) return;
    
    setActionLoading((prev) => ({ ...prev, activate: true }));
    
    try {
      const auth = await getAdminAuth();
      
      const response = await fetch(`/api/admin/raffles/${raffleId}/activate`, {
        method: "POST",
        headers: {
          "x-admin-wallet": auth.wallet,
          "x-admin-signature": auth.signature,
          "x-admin-timestamp": auth.timestamp,
        },
      });

      if (response.ok) {
        alert("Raffle activated successfully!");
        await fetchData();
      } else {
        const error = await response.json();
        alert(`Failed to activate raffle: ${error.error || "Unknown error"}`);
      }
    } catch (error) {
      console.error("Error activating raffle:", error);
      alert("Failed to activate raffle");
    } finally {
      setActionLoading((prev) => ({ ...prev, activate: false }));
    }
  };

  const handleEndRaffle = async () => {
    if (!walletLower) return;
    
    if (!confirm("Are you sure you want to end this raffle? This will select winners and cannot be undone.")) {
      return;
    }
    
    setActionLoading((prev) => ({ ...prev, end: true }));
    
    try {
      const auth = await getAdminAuth();
      
      const response = await fetch(`/api/admin/raffles/${raffleId}/end`, {
        method: "POST",
        headers: {
          "x-admin-wallet": auth.wallet,
          "x-admin-signature": auth.signature,
          "x-admin-timestamp": auth.timestamp,
        },
      });

      if (response.ok) {
        const result = await response.json();
        alert(`Raffle ended successfully! ${result.winners.length} winner(s) selected from ${result.participantCount} participant(s).`);
        await fetchData();
      } else {
        const error = await response.json();
        alert(`Failed to end raffle: ${error.error || "Unknown error"}`);
      }
    } catch (error) {
      console.error("Error ending raffle:", error);
      alert("Failed to end raffle");
    } finally {
      setActionLoading((prev) => ({ ...prev, end: false }));
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="ui-container rounded h-32 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="ui-container rounded p-8 text-center">
        <p className="text-muted-blue">Raffle not found</p>
      </div>
    );
  }

  const { raffle, entries, winners, prizes, chainStatus } = data;
  const status = getRaffleStatus(raffle.start_date, raffle.end_date, undefined, chainStatus as any);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin">
            <button className="p-2 bg-white/5 hover:bg-white/10 text-white rounded transition-all border border-white/10">
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
          </Link>
          <h2 className="text-5xl font-header text-white">{raffle.title}</h2>
        </div>
        <div className="flex items-center gap-3">
          {status === "pending" && (
            <button
              onClick={handleActivateRaffle}
              disabled={actionLoading.activate}
              className="px-6 py-3 bg-emerald-500 hover:brightness-110 text-white font-bold rounded uppercase tracking-widest text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {actionLoading.activate ? "Activating..." : "Activate Raffle"}
            </button>
          )}
          {status === "active" && (
            <button
              onClick={handleEndRaffle}
              disabled={actionLoading.end}
              className="px-6 py-3 bg-orange-500 hover:brightness-110 text-white font-bold rounded uppercase tracking-widest text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {actionLoading.end ? "Ending..." : "End Raffle"}
            </button>
          )}
        </div>
      </div>

      {/* Status and Info */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="ui-container p-6 rounded">
          <p className="text-muted-blue text-[10px] font-bold uppercase tracking-widest mb-2">Status</p>
          <span className={`inline-block px-3 py-1 text-[10px] font-bold uppercase tracking-widest rounded border ${
            status === "active"
              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
              : status === "pending"
              ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
              : "bg-white/5 text-muted-blue border-white/10"
          }`}>
            {status}
          </span>
        </div>
        <div className="ui-container p-6 rounded">
          <p className="text-muted-blue text-[10px] font-bold uppercase tracking-widest mb-2">Participants</p>
          <p className="text-3xl font-display font-bold text-white">{entries.length}</p>
        </div>
        <div className="ui-container p-6 rounded">
          <p className="text-muted-blue text-[10px] font-bold uppercase tracking-widest mb-2">Prizes</p>
          <p className="text-3xl font-display font-bold text-white">{prizes.length}</p>
        </div>
        <div className="ui-container p-6 rounded">
          <p className="text-muted-blue text-[10px] font-bold uppercase tracking-widest mb-2">Winners</p>
          <p className="text-3xl font-display font-bold text-white">{winners.length}</p>
        </div>
      </div>

      {/* Description */}
      <div className="ui-container rounded p-6">
        <h3 className="text-xl font-header text-white mb-4">Description</h3>
        <p className="text-white/80">{raffle.description}</p>
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-muted-blue">Start Date:</span>
            <span className="text-white ml-2">{format(new Date(raffle.start_date), "MMM d, yyyy HH:mm")}</span>
          </div>
          <div>
            <span className="text-muted-blue">End Date:</span>
            <span className="text-white ml-2">{format(new Date(raffle.end_date), "MMM d, yyyy HH:mm")}</span>
          </div>
          <div>
            <span className="text-muted-blue">Tokens Required:</span>
            <span className="text-white ml-2">{raffle.tokens_required}</span>
          </div>
          <div>
            <span className="text-muted-blue">Max Tokens Per User:</span>
            <span className="text-white ml-2">{raffle.max_tokens_per_user}</span>
          </div>
        </div>
      </div>

      {/* Prizes */}
      <div className="ui-container rounded overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10">
          <h3 className="text-xl font-header text-white">Prizes</h3>
        </div>
        {prizes.length > 0 ? (
          <table className="w-full text-left border-collapse">
            <thead className="bg-white/5 border-b border-white/10">
              <tr>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-muted-blue">Type</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-muted-blue">Token Address</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-muted-blue">Amount/ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {prizes.map((prize) => (
                <tr key={prize.id} className="hover:bg-white/5 transition-colors">
                  <td className="px-6 py-5">
                    <span className="text-sm text-white uppercase">{prize.prize_type}</span>
                  </td>
                  <td className="px-6 py-5">
                    <span className="text-sm text-white font-mono">{prize.prize_token_address.slice(0, 10)}...{prize.prize_token_address.slice(-8)}</span>
                  </td>
                  <td className="px-6 py-5">
                    <span className="text-sm text-white">{prize.prize_amount || prize.prize_token_id || "N/A"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="p-8 text-center">
            <p className="text-muted-blue">No prizes</p>
          </div>
        )}
      </div>

      {/* Winners */}
      {winners.length > 0 && (
        <div className="ui-container rounded overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10">
            <h3 className="text-xl font-header text-white">Winners</h3>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-white/5 border-b border-white/10">
              <tr>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-muted-blue">Wallet Address</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-muted-blue">Won At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {winners.map((winner) => (
                <tr key={winner.id} className="hover:bg-white/5 transition-colors">
                  <td className="px-6 py-5">
                    <span className="text-sm text-white font-mono">{winner.wallet_address}</span>
                  </td>
                  <td className="px-6 py-5">
                    <span className="text-sm text-white">{format(new Date(winner.created_at), "MMM d, yyyy HH:mm")}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Entries */}
      <div className="ui-container rounded overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10">
          <h3 className="text-xl font-header text-white">Entries ({entries.length})</h3>
        </div>
        {entries.length > 0 ? (
          <table className="w-full text-left border-collapse">
            <thead className="bg-white/5 border-b border-white/10">
              <tr>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-muted-blue">Wallet Address</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-muted-blue">Tokens Spent</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-muted-blue">Entry Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-white/5 transition-colors">
                  <td className="px-6 py-5">
                    <span className="text-sm text-white font-mono">{entry.wallet_address}</span>
                  </td>
                  <td className="px-6 py-5">
                    <span className="text-sm font-display font-bold text-white">{entry.tokens_spent}</span>
                  </td>
                  <td className="px-6 py-5">
                    <span className="text-sm text-white">{format(new Date(entry.created_at), "MMM d, yyyy HH:mm")}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="p-8 text-center">
            <span className="material-symbols-outlined text-muted-blue text-4xl mb-2 block">person_off</span>
            <p className="text-muted-blue">No entries yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
