import { useState, useEffect, useCallback } from "react"
import { useTheme } from "../context/ThemeContext"
import EducaLogo from "../components/EducaLogo"
import { PageSkeleton } from "../components/Skeleton"
import RankProgressCard from "../components/RankProgressCard"
import { getRoleLabel } from "../utils/roleLabels"

export default function PPCWallet({ setPage }) {
  const { isDark } = useTheme()
  const getCachedWallet = () => {
    try {
      const raw = sessionStorage.getItem("educa_ppc_wallet_cache")
      return raw ? JSON.parse(raw) : null
    } catch { return null }
  }
  const cachedWallet = getCachedWallet()

  const [walletData, setWalletData] = useState(() => cachedWallet?.data || null)
  const [loading, setLoading] = useState(() => !cachedWallet)
  const [error, setError] = useState("")
  const [showHistory, setShowHistory] = useState(false)
  const [showRoadmap, setShowRoadmap] = useState({})
  const [lastRefresh, setLastRefresh] = useState(null)

  // Reward claim state — walletType -> { [level]: { claimStatus, claimId } }
  const [claimsMap, setClaimsMap] = useState({})
  const [claimingKey, setClaimingKey] = useState("")
  const [claimMsg, setClaimMsg] = useState({ type: "", text: "" })

  const fetchClaims = useCallback(async () => {
    try {
      const token = localStorage.getItem("token")
      if (!token) return
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/rewards/my`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (!res.ok) return
      const data = await res.json()
      const map = {}
      for (const w of data.wallets || []) {
        map[w.walletType] = {}
        for (const lvl of w.levels || []) {
          map[w.walletType][lvl.level] = { claimStatus: lvl.claimStatus, claimId: lvl.claimId }
        }
      }
      setClaimsMap(map)
    } catch (err) {
      console.error("Fetch claims error:", err)
    }
  }, [])

  useEffect(() => { fetchClaims() }, [fetchClaims])

  const handleClaimReward = async (walletType, level) => {
    const key = `${walletType}_${level}`
    try {
      setClaimingKey(key)
      setClaimMsg({ type: "", text: "" })
      const token = localStorage.getItem("token")
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/rewards/claim`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ walletType, level })
      })
      const data = await res.json()
      if (res.ok) {
        setClaimMsg({ type: "success", text: "🎉 Reward claim admin ko bhej di gayi hai!" })
        fetchClaims()
      } else {
        setClaimMsg({ type: "error", text: data.message || "Claim fail ho gaya" })
      }
    } catch (err) {
      console.error("Claim reward error:", err)
      setClaimMsg({ type: "error", text: "Claim fail ho gaya" })
    } finally {
      setClaimingKey("")
    }
  }

  const ClaimButton = ({ walletType, level }) => {
    const info = claimsMap[walletType]?.[level]
    const status = info?.claimStatus || "not_claimed"
    const busy = claimingKey === `${walletType}_${level}`

    if (status === "paid") {
      return (
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border mt-1 inline-block ${
          isDark ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "bg-emerald-50 text-emerald-700 border-emerald-200"
        }`}>
          ✅ Paid
        </span>
      )
    }
    if (status === "pending") {
      return (
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border mt-1 inline-block ${
          isDark ? "bg-amber-500/15 text-amber-400 border-amber-500/30" : "bg-amber-50 text-amber-800 border-amber-200"
        }`}>
          ⏳ Admin approval pending
        </span>
      )
    }
    return (
      <button
        onClick={() => handleClaimReward(walletType, level)}
        disabled={busy}
        className={`text-[10px] font-bold mt-1 px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
          busy
            ? "bg-stone-700 text-stone-500 border-stone-600 cursor-not-allowed"
            : isDark
              ? "bg-purple-600 hover:bg-purple-500 text-white border-purple-400/40 active:scale-95"
              : "bg-purple-600 hover:bg-purple-700 text-white border-purple-600 active:scale-95"
        }`}
      >
        {busy ? "Sending..." : status === "rejected" ? "🔁 Re-Claim Reward" : "🎁 Claim Reward"}
      </button>
    )
  }

  const fetchWallet = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      const token = localStorage.getItem("token")
      if (!token) {
        setError("Please login first")
        setLoading(false)
        return
      }
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/ppc/wallet/me`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (!res.ok) throw new Error("Failed to fetch wallet")
      const data = await res.json()
      setWalletData(data)
      try {
        sessionStorage.setItem("educa_ppc_wallet_cache", JSON.stringify({ data, _ts: Date.now() }))
      } catch (_) {}
      setLastRefresh(new Date())
      setError("")
    } catch (err) {
      setError(err.message || "Failed to load wallet")
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    // If cache is fresh, do silent background update without spinner
    const isFresh = cachedWallet?._ts && (Date.now() - cachedWallet._ts < 20000)
    fetchWallet(isFresh)
  }, [fetchWallet])

  if (loading && !walletData) {
    return <PageSkeleton />
  }

  if (error) {
    return (
      <div className="p-4 sm:p-6 max-w-xl mx-auto">
        <div className={`p-4 rounded-2xl border text-center ${
          isDark ? "bg-red-500/10 border-red-500/20 text-red-400" : "bg-red-50 border-red-200 text-red-700"
        }`}>
          <p className="font-bold text-sm">Error: {error}</p>
          <button
            onClick={() => fetchWallet()}
            className="mt-3 px-4 py-1.5 bg-red-600 text-white rounded-xl text-xs font-bold"
          >
            Try Again
          </button>
        </div>
      </div>
    )
  }

  if (!walletData) {
    return <div className="text-center py-8 text-stone-400 text-xs">No wallet data found</div>
  }

  return (
    <div className={`max-w-6xl mx-auto space-y-5 px-2 sm:px-4 pb-20 transition-colors ${
      isDark ? "text-stone-200" : "text-stone-900"
    }`}>

      {/* ── Top Header ── */}
      <div className={`p-5 sm:p-6 rounded-3xl border transition-all ${
        isDark
          ? "bg-gradient-to-br from-[#121c16] via-[#101512] to-[#0c100e] border-emerald-500/25 shadow-xl shadow-emerald-950/20 text-white"
          : "bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white border-emerald-500/30 shadow-lg"
      }`}>
        <div className="flex justify-between items-start gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">💰</span>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">My PPC Wallet</h1>
            </div>
            <p className={`text-xs font-medium ${isDark ? "text-stone-400" : "text-emerald-100/90"}`}>
              Role: <span className="font-bold uppercase font-mono">{getRoleLabel(walletData.role)}</span>
            </p>
          </div>
          <button
            onClick={() => fetchWallet(false)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex flex-col items-center shrink-0 ${
              isDark
                ? "bg-white/[0.08] hover:bg-white/[0.15] border-white/15 text-white"
                : "bg-white/20 hover:bg-white/30 border-white/30 text-white"
            }`}
          >
            <span>🔄 Refresh</span>
            {lastRefresh && (
              <span className="text-[9px] opacity-75 font-mono">
                {lastRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ── Single-ID Rank Upgrade & Weekly Target Progress ── */}
      <RankProgressCard setPage={setPage} />

      {claimMsg.text && (
        <div className={`p-3 rounded-2xl text-xs font-bold border ${
          claimMsg.type === "success"
            ? isDark ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-emerald-50 text-emerald-800 border-emerald-200"
            : isDark ? "bg-red-500/10 text-red-400 border-red-500/20" : "bg-red-50 text-red-800 border-red-200"
        }`}>
          {claimMsg.text}
        </div>
      )}

      {/* ── Commission / Rate Banner ── */}
      <div className={`p-5 rounded-3xl border transition-all ${
        isDark
          ? "bg-gradient-to-r from-emerald-950/40 via-stone-900 to-teal-950/40 border-emerald-500/20 text-white shadow-lg"
          : "bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-md border-emerald-500/30"
      }`}>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          {walletData.role === "seller" ? (
            <div>
              <p className="text-xs opacity-80 uppercase tracking-wider font-bold">Direct Seller (DS) Mode</p>
              <p className="text-2xl sm:text-3xl font-black mt-0.5">Direct Retail Profit (DRP)</p>
              <p className="text-[10px] opacity-75 mt-0.5">DRP unlocked hai — Super DS & Team banne par DSP, DTP & DP unlock honge</p>
            </div>
          ) : (
            <div>
              <p className="text-xs opacity-80 uppercase tracking-wider font-bold">Current PPC Rate</p>
              <p className="text-2xl sm:text-3xl font-black mt-0.5">₹{walletData.currentPPCRate}</p>
              <p className="text-[10px] opacity-75 mt-0.5">
                per PPC {walletData.role === "super_ds" ? `· Team: ${walletData.teamCount || 0} member${(walletData.teamCount || 0) === 1 ? "" : "s"}` : ""}
              </p>
            </div>
          )}
          <div className="text-right">
            <p className="text-xs opacity-80 uppercase tracking-wider font-bold">
              {walletData.role === "seller" ? "Unlocked Wallets" : walletData.role === "distributor" ? "All 4 Wallets" : "PPC Status"}
            </p>
            <p className="text-2xl sm:text-3xl font-black mt-0.5">
              {walletData.role === "seller"
                ? "1 / 4 (DRP)"
                : walletData.role === "distributor"
                  ? "4 / 4 Unlocked"
                  : walletData.walletAccess?.dtp
                    ? "3 / 4 Unlocked"
                    : "2 / 4 Unlocked"}
            </p>
            <p className="text-[10px] opacity-75 mt-0.5">
              {walletData.role === "seller"
                ? "DRP Cash Commission"
                : walletData.role === "distributor"
                  ? "DRP · DSP · DTP · DP Active"
                  : walletData.walletAccess?.dtp
                    ? "DRP · DSP · DTP Active"
                    : "Add 1 team member to unlock DTP"}
            </p>
          </div>
        </div>
      </div>

      {/* ── Summary Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Total Earned */}
        <div className={`p-5 rounded-3xl border shadow-xl ${
          isDark ? "bg-[#111417] border-white/[0.08]" : "bg-white border-stone-200"
        }`}>
          <div className="flex items-center justify-between">
            <div>
              {walletData.role === "seller" ? (
                <>
                  <p className="text-xs text-stone-400 uppercase tracking-wider font-bold mb-1">Total DRP Earned</p>
                  <p className="text-2xl sm:text-3xl font-black text-emerald-500">
                    ₹{Number(walletData.totalDRPEarned || 0).toLocaleString("en-IN")}
                  </p>
                  <p className="text-xs text-stone-400 mt-1 font-medium">Direct Retail Profit (DRP) cash</p>
                </>
              ) : (
                <>
                  <p className="text-xs text-stone-400 uppercase tracking-wider font-bold mb-1">Total PPC & DRP Earned</p>
                  <p className="text-2xl sm:text-3xl font-black text-emerald-500">
                    {walletData.totalPPCEarned || 0} <span className="text-lg font-bold text-emerald-400/80">PPC</span>
                    <span className="text-sm font-bold text-stone-400 ml-2">+ ₹{Number(walletData.totalDRPEarned || 0).toLocaleString("en-IN")} DRP</span>
                  </p>
                  {(() => {
                    const totalEstVal = Object.entries(walletData.wallets || {})
                      .filter(([k]) => k !== "royaltyWallet" && k !== "drp")
                      .reduce((sum, [, w]) => sum + (w.estimatedValue || 0), 0)
                    const fallbackVal = (walletData.totalPPCEarned || 0) * (walletData.currentPPCRate || 40) * 0.3333
                    const displayEst = totalEstVal > 0 ? totalEstVal : fallbackVal
                    return (
                      <p className="text-xs text-stone-400 mt-1 font-medium">
                        PPC Est: ₹{displayEst.toFixed(2)}
                        {(walletData.royaltyWallet || 0) > 0 ? ` · Royalty Cash: ₹${Number(walletData.royaltyWallet).toLocaleString("en-IN")}` : ""}
                      </p>
                    )
                  })()}
                </>
              )}
            </div>
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl border ${
              isDark ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-emerald-50 text-emerald-600 border-emerald-200"
            }`}>
              💰
            </div>
          </div>
        </div>

        {/* Total Withdrawn */}
        <div className={`p-5 rounded-3xl border shadow-xl ${
          isDark ? "bg-[#111417] border-white/[0.08]" : "bg-white border-stone-200"
        }`}>
          <div className="flex items-center justify-between">
            <div>
              {walletData.role === "seller" ? (
                <>
                  <p className="text-xs text-stone-400 uppercase tracking-wider font-bold mb-1">Total DRP Withdrawn</p>
                  <p className="text-2xl sm:text-3xl font-black text-sky-500">
                    ₹{Number(walletData.totalDRPWithdrawn || 0).toLocaleString("en-IN")}
                  </p>
                  <p className="text-xs text-stone-400 mt-1 font-medium">Approved DRP payouts</p>
                </>
              ) : (
                <>
                  <p className="text-xs text-stone-400 uppercase tracking-wider font-bold mb-1">Total Withdrawn</p>
                  <p className="text-2xl sm:text-3xl font-black text-sky-500">
                    {walletData.totalWithdrawn || 0} <span className="text-lg font-bold text-sky-400/80">PPC</span>
                    {(walletData.totalDRPWithdrawn || 0) > 0 && (
                      <span className="text-sm font-bold text-stone-400 ml-2">+ ₹{Number(walletData.totalDRPWithdrawn).toLocaleString("en-IN")} DRP</span>
                    )}
                  </p>
                  {(() => {
                    const userShare = 0.3333
                    const withdrawnEst = (walletData.totalWithdrawn || 0) * (walletData.currentPPCRate || 40) * userShare
                    return (
                      <p className="text-xs text-stone-400 mt-1 font-medium">
                        PPC Est: ₹{withdrawnEst.toFixed(2)}
                      </p>
                    )
                  })()}
                </>
              )}
            </div>
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl border ${
              isDark ? "bg-sky-500/10 text-sky-400 border-sky-500/20" : "bg-sky-50 text-sky-600 border-sky-200"
            }`}>
              💳
            </div>
          </div>
        </div>
      </div>

      {/* ── Wallets Section ── */}
      {walletData.wallets && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base sm:text-lg font-bold uppercase tracking-wider text-stone-400">Your Wallets</h2>
            {["seller", "super_ds", "distributor"].includes(walletData.role) && (
              <span className="text-[11px] text-stone-400 font-medium">
                4 Unified Income Wallets · DRP, DSP, DTP & DP
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[
              ...["drp", "dsp", "dtp", "dp"].filter(k => walletData.wallets?.[k]).map(k => [k, walletData.wallets[k]]),
              ...Object.entries(walletData.wallets || {}).filter(([k]) => !["drp", "dsp", "dtp", "dp"].includes(k)),
            ].map(([key, wallet]) => (
              <div
                key={key}
                className={`p-5 sm:p-6 rounded-3xl border shadow-xl flex flex-col justify-between transition-all ${
                  isDark ? "bg-[#111417] border-white/[0.08]" : "bg-white border-stone-200"
                } ${wallet.withdrawable ? "border-l-4 border-l-emerald-500" : "border-l-4 border-l-amber-500/80 opacity-85"}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      {wallet.code && (
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${
                          wallet.withdrawable
                            ? isDark ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-emerald-100 text-emerald-800 border-emerald-300"
                            : isDark ? "bg-amber-500/15 text-amber-300 border-amber-500/30" : "bg-amber-100 text-amber-800 border-amber-300"
                        }`}>
                          {wallet.code}
                        </span>
                      )}
                      <h3 className="text-base font-bold">
                        {wallet.label || key}
                      </h3>
                    </div>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border shrink-0 ${
                      wallet.withdrawable
                        ? isDark ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : isDark ? "bg-amber-500/15 text-amber-400 border-amber-500/30" : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}>
                      {wallet.withdrawable ? "🔓 Unlocked" : "🔒 Locked"}
                    </span>
                  </div>

                  {/* Distributor Wallet — Level Progression */}
                  {key === "distributorWallet" ? (
                    <div className="space-y-3">
                      <div className="flex justify-between items-center text-xs">
                        <div className="text-[10px] text-stone-400">
                          Withdraw nahi hoga — Level progression ke liye
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                          isDark ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}>
                          Locked 🔒
                        </span>
                      </div>

                      {/* PPC Balance */}
                      <div className={`p-4 rounded-2xl border ${
                        isDark ? "bg-white/[0.02] border-white/[0.06]" : "bg-stone-50 border-stone-100"
                      }`}>
                        <div className="text-[10px] text-stone-400 font-bold uppercase tracking-wider mb-1">
                          Network PPC Collected
                        </div>
                        <div className="text-2xl sm:text-3xl font-black">
                          {wallet.ppcCount || 0} <span className="text-sm font-semibold text-stone-400">PPC</span>
                        </div>
                      </div>

                      {/* Current Level Badge */}
                      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 rounded-2xl p-3 text-white">
                        <div className="text-[10px] opacity-75">Current Level</div>
                        <div className="text-base font-black">{wallet.currentLevelName || "Distributor"}</div>
                      </div>

                      {/* Progress to next level */}
                      {wallet.nextLevelName ? (
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-stone-400">
                              Next: <strong className="text-purple-400">{wallet.nextLevelName}</strong>
                            </span>
                            <span className="font-bold text-purple-400">
                              {wallet.ppcCount || 0} / {wallet.nextThreshold} PPC
                            </span>
                          </div>
                          <div className={`h-2.5 rounded-full overflow-hidden ${
                            isDark ? "bg-purple-950/60" : "bg-purple-100"
                          }`}>
                            <div
                              style={{ width: `${wallet.progress || 0}%` }}
                              className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full transition-all duration-500"
                            />
                          </div>
                          <div className="text-[10px] text-stone-400">
                            {wallet.nextThreshold - (wallet.ppcCount || 0)} PPC aur chahiye level up ke liye
                          </div>
                        </div>
                      ) : (
                        <div className={`p-3 rounded-xl text-xs font-bold border ${
                          isDark ? "bg-amber-500/10 text-amber-300 border-amber-500/20" : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}>
                          🏆 Maximum level achieve kar liya!
                        </div>
                      )}

                      {/* All levels + Rewards */}
                      <div className="pt-2">
                        <button
                          onClick={() => setShowRoadmap(p => ({ ...p, [key]: !p[key] }))}
                          className="w-full flex items-center justify-between text-[11px] font-bold text-stone-400 hover:text-stone-200 py-1 cursor-pointer"
                        >
                          <span className="uppercase tracking-wider">Level Roadmap & Rewards</span>
                          <span className="text-purple-400">{showRoadmap[key] ? "▲ Chhupao" : "▼ Dikhao"}</span>
                        </button>
                        {showRoadmap[key] && wallet.thresholds && Object.entries(wallet.thresholds).map(([lvlKey, threshold]) => {
                          const lvlNum   = parseInt(lvlKey.replace("level", ""))
                          const lvlName  = wallet.levelNames?.[lvlKey] || lvlKey
                          const reward   = wallet.levelRewards?.[lvlKey] || ""
                          const done     = (wallet.ppcCount || 0) >= threshold
                          const current  = wallet.currentLevel === lvlNum
                          return (
                            <div
                              key={lvlKey}
                              className={`p-3 rounded-xl border mb-2 flex items-start gap-3 ${
                                current
                                  ? isDark ? "bg-purple-500/15 border-purple-500/30" : "bg-purple-50 border-purple-200"
                                  : done
                                    ? isDark ? "bg-emerald-500/10 border-emerald-500/20" : "bg-emerald-50 border-emerald-200"
                                    : isDark ? "bg-white/[0.02] border-white/[0.05]" : "bg-stone-50 border-stone-200"
                              }`}
                            >
                              <span className="text-sm shrink-0">{done ? "✅" : current ? "🔵" : "⭕"}</span>
                              <div className="flex-1 min-w-0">
                                <div className={`text-xs font-bold leading-tight ${current ? "text-purple-400" : ""}`}>
                                  {lvlName}
                                </div>
                                {reward && (
                                  <div className="text-[10px] text-stone-400 mt-1">
                                    {done ? "🎁 " : "💡 "}{reward}
                                  </div>
                                )}
                                {done && lvlNum > 0 && (
                                  <ClaimButton walletType="distributorWallet" level={lvlNum} />
                                )}
                              </div>
                              <span className="text-[10px] font-mono text-stone-400 font-bold shrink-0">
                                {threshold} PPC
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ) : wallet.isCash ? (
                    <div className="space-y-3">
                      <div className={`p-4 rounded-2xl border ${
                        isDark ? "bg-emerald-500/[0.06] border-emerald-500/20" : "bg-emerald-50 border-emerald-200"
                      }`}>
                        <p className="text-[10px] text-emerald-400 uppercase tracking-wider font-bold mb-1">Direct Cash Balance</p>
                        <p className="text-3xl font-black text-emerald-400">
                          ₹{Number(wallet.rupeeBalance || 0).toLocaleString("en-IN")}
                        </p>
                      </div>
                      {wallet.note && (
                        <p className="text-[11px] text-stone-400 leading-relaxed">{wallet.note}</p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className={`p-4 rounded-2xl border ${
                        isDark ? "bg-white/[0.02] border-white/[0.06]" : "bg-stone-50 border-stone-100"
                      }`}>
                        <p className="text-[10px] text-stone-400 uppercase tracking-wider font-bold mb-1">PPC Balance</p>
                        <p className="text-3xl font-black">
                          {wallet.ppcCount || 0} <span className="text-sm font-semibold text-stone-400">PPC</span>
                        </p>
                      </div>

                      <div className={`p-3 rounded-2xl border space-y-2 text-xs ${
                        isDark ? "bg-white/[0.02] border-white/[0.04]" : "bg-stone-50/70 border-stone-100"
                      }`}>
                        <div className="flex justify-between items-center">
                          <span className="text-stone-400">Your Share:</span>
                          <span className="font-bold text-purple-400">{wallet.percentage}%</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-stone-400">Estimated Value:</span>
                          <span className="font-black text-emerald-500">
                            ₹{wallet.estimatedValue?.toFixed(2) || "0.00"}
                          </span>
                        </div>
                        {key === "dp" && (
                          <div className="flex justify-between items-center pt-1.5 border-t border-white/[0.06]">
                            <span className="text-stone-400">Royalty & Salary Cash:</span>
                            <span className="font-black text-emerald-400">
                              ₹{Number(wallet.royaltyRupees || 0).toLocaleString("en-IN")}
                            </span>
                          </div>
                        )}
                      </div>

                      {!wallet.withdrawable && wallet.unlockRequirement ? (
                        <div className={`p-3 rounded-xl border text-[11px] font-semibold ${
                          isDark ? "bg-amber-500/10 border-amber-500/20 text-amber-300" : "bg-amber-50 border-amber-200 text-amber-800"
                        }`}>
                          🔒 {wallet.unlockRequirement}
                        </div>
                      ) : wallet.note ? (
                        <p className="text-[11px] text-stone-400 leading-relaxed">{wallet.note}</p>
                      ) : null}
                    </div>
                  )}
                </div>

                {wallet.withdrawable ? (() => {
                  const hasFunds = wallet.isCash
                    ? (wallet.rupeeBalance || 0) > 0
                    : ((wallet.ppcCount || 0) > 0 || (key === "dp" && (wallet.royaltyRupees || 0) > 0))
                  return (
                    <button
                      onClick={() => {
                        if (hasFunds) setPage("withdrawal-request")
                      }}
                      disabled={!hasFunds}
                      title={hasFunds ? "Request Withdrawal" : "Withdrawal ke liye balance hona zaroori hai"}
                      className={`w-full mt-4 py-3 rounded-xl font-black uppercase text-xs tracking-wider transition-all ${
                        hasFunds
                          ? "bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black cursor-pointer shadow-lg active:scale-98"
                          : isDark
                            ? "bg-white/[0.04] text-stone-500 border border-white/[0.06] cursor-not-allowed opacity-60"
                            : "bg-stone-100 text-stone-400 border border-stone-200 cursor-not-allowed opacity-70"
                      }`}
                    >
                      Request Withdrawal ➔
                    </button>
                  )
                })() : (
                  <div className={`w-full mt-4 py-2.5 px-3 rounded-xl text-center font-bold text-[11px] border ${
                    isDark ? "bg-amber-500/5 border-amber-500/20 text-amber-400/90" : "bg-amber-50 border-amber-200 text-amber-800"
                  }`}>
                    🔒 Locked — {wallet.unlockRequirement || "Higher rank required"}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* ⭐ UNIFIED SUPER DS / SELLER REWARD ROADMAP */}
          {["seller", "super_ds"].includes(walletData.role) && walletData.sellerLevelUpThresholds && Object.keys(walletData.sellerLevelUpThresholds).length > 0 && (() => {
            const thresholds = walletData.sellerLevelUpThresholds
            const levelNames = walletData.sellerLevelNames || {}
            const levelRewards = walletData.sellerLevelRewards || {}
            const ppc = walletData.totalSellerPPC !== undefined
              ? walletData.totalSellerPPC
              : ((walletData.wallets?.userWallet?.ppcCount || 0) + (walletData.wallets?.sellerWallet?.ppcCount || 0))
            
            const sortedLevels = Object.entries(thresholds)
              .map(([k, v]) => ({ n: parseInt(k.replace("level", "")), v: Number(v) }))
              .filter(l => !isNaN(l.n) && !isNaN(l.v))
              .sort((a, b) => a.n - b.n)

            let currentLevel = 0
            sortedLevels.forEach(({ n, v }) => { if (ppc >= v) currentLevel = n })
            const currentLevelName = levelNames[`level${currentLevel}`] || (currentLevel === 0 ? "Direct Seller" : `Level ${currentLevel}`)
            const nextLvl = sortedLevels.find(l => l.n > currentLevel)
            const nextLevelName = nextLvl ? (levelNames[`level${nextLvl.n}`] || `Level ${nextLvl.n}`) : null
            const nextThreshold = nextLvl?.v || null
            const prevThreshold = currentLevel > 0 ? (thresholds[`level${currentLevel}`] || 0) : 0
            const progress = nextThreshold
              ? Math.min(100, Math.round(((ppc - prevThreshold) / (nextThreshold - prevThreshold)) * 100))
              : 100

            return (
              <div className={`rounded-3xl border p-5 sm:p-7 shadow-xl space-y-5 ${
                isDark ? "bg-[#111417] border-white/[0.08]" : "bg-white border-stone-200"
              }`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase mb-1.5 border ${
                      isDark ? "bg-purple-500/10 text-purple-400 border-purple-500/20" : "bg-purple-50 text-purple-700 border-purple-200"
                    }`}>
                      🌟 Unified Seller Progression
                    </div>
                    <h3 className="text-lg font-black tracking-tight">Direct Seller Achievement Rewards</h3>
                    <p className="text-xs text-stone-400 mt-0.5">
                      User orders + Direct Seller team orders dono ka PPC mil kar rewards unlock karta hai!
                    </p>
                  </div>
                  <div className={`px-4 py-2.5 rounded-2xl border flex items-center justify-between sm:justify-end gap-3 ${
                    isDark ? "bg-white/[0.02] border-white/[0.06]" : "bg-stone-50 border-stone-100"
                  }`}>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Combined Total:</span>
                    <span className="text-xl font-black text-purple-400">{ppc} <span className="text-xs font-normal text-stone-400">PPC</span></span>
                  </div>
                </div>

                {/* Current Level Status Banner */}
                <div className="bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 rounded-2xl p-4 text-white shadow-lg">
                  <div className="text-[10px] uppercase font-mono tracking-wider opacity-80">Current Rank</div>
                  <div className="text-xl font-black mt-0.5">{currentLevelName}</div>
                </div>

                {/* Progress Bar to next level */}
                {nextLevelName ? (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-stone-400">
                        Agla Milestone: <strong className="text-purple-400">{nextLevelName}</strong>
                      </span>
                      <span className="font-bold text-purple-400">
                        {ppc} / {nextThreshold} PPC
                      </span>
                    </div>
                    <div className={`h-2.5 rounded-full overflow-hidden ${
                      isDark ? "bg-purple-950/60" : "bg-purple-100"
                    }`}>
                      <div
                        style={{ width: `${progress}%` }}
                        className="h-full bg-gradient-to-r from-purple-500 via-indigo-500 to-emerald-400 rounded-full transition-all duration-500"
                      />
                    </div>
                    <p className="text-[11px] text-stone-400">
                      🎉 Sirf <strong className="text-purple-400">{nextThreshold - ppc} PPC</strong> aur chahiye <strong>{nextLevelName}</strong> unlock karne ke liye!
                    </p>
                  </div>
                ) : (
                  <div className={`p-3.5 rounded-2xl text-xs font-bold border ${
                    isDark ? "bg-amber-500/10 text-amber-300 border-amber-500/20" : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}>
                    👑 Shandar! Aapne sabhi maximum achievement milestone levels complete kar liye hain!
                  </div>
                )}

                {/* Milestone Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                  {sortedLevels.map(({ n, v }) => {
                    const lvlName = levelNames[`level${n}`] || `Level ${n}`
                    const reward = levelRewards[`level${n}`] || ""
                    const done = ppc >= v
                    const current = currentLevel === n

                    return (
                      <div
                        key={n}
                        className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 transition-all ${
                          current
                            ? isDark ? "bg-purple-500/15 border-purple-500/40 shadow-lg shadow-purple-950/30" : "bg-purple-50 border-purple-300 shadow-sm"
                            : done
                              ? isDark ? "bg-emerald-500/10 border-emerald-500/20" : "bg-emerald-50/70 border-emerald-200"
                              : isDark ? "bg-white/[0.02] border-white/[0.05] opacity-75" : "bg-stone-50 border-stone-200 opacity-80"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold mb-1">
                            <span className={done ? "text-emerald-400" : current ? "text-purple-400" : "text-stone-400"}>
                              {done ? "✅ " : current ? "🔵 " : "⭕ "}{lvlName}
                            </span>
                            <span className="font-mono text-[10px] text-stone-400">{v} PPC</span>
                          </div>
                          {reward && (
                            <p className={`text-xs mt-1 font-medium ${
                              done ? "text-emerald-500 font-bold" : isDark ? "text-stone-400" : "text-stone-600"
                            }`}>
                              {done ? "🎁 " : "💡 "}{reward}
                            </p>
                          )}
                        </div>

                        {done && (
                          <div className="pt-2 border-t border-white/[0.06]">
                            <ClaimButton walletType="sellerWalletAsSeller" level={n} />
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })()}

          {/* DISTRIBUTOR LEVEL PROGRESSION ROADMAP */}
          {walletData.role === "distributor" && walletData.distributorLevelProgression && (() => {
            const prog = walletData.distributorLevelProgression
            const thresholds = prog.thresholds || {}
            const levelNames = prog.levelNames || {}
            const levelRewards = prog.levelRewards || {}
            const ppc = prog.totalPPC || 0
            const sortedLevels = Object.entries(thresholds)
              .map(([k, v]) => ({ n: parseInt(k.replace("level", "")), v: Number(v) }))
              .filter(l => !isNaN(l.n) && !isNaN(l.v))
              .sort((a, b) => a.n - b.n)

            return (
              <div className={`rounded-3xl border p-5 sm:p-7 shadow-xl space-y-5 ${
                isDark ? "bg-[#111417] border-white/[0.08]" : "bg-white border-stone-200"
              }`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase mb-1.5 border ${
                      isDark ? "bg-purple-500/10 text-purple-400 border-purple-500/20" : "bg-purple-50 text-purple-700 border-purple-200"
                    }`}>
                      Distributor Progression
                    </div>
                    <h3 className="text-lg font-black tracking-tight">Distributor Level & Rewards</h3>
                    <p className="text-xs text-stone-400 mt-0.5">
                      Downline network PPC volume se Distributor rank milestones unlock hote hain!
                    </p>
                  </div>
                  <div className={`px-4 py-2.5 rounded-2xl border flex items-center justify-between sm:justify-end gap-3 ${
                    isDark ? "bg-white/[0.02] border-white/[0.06]" : "bg-stone-50 border-stone-100"
                  }`}>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Network Pool:</span>
                    <span className="text-xl font-black text-purple-400">{ppc} <span className="text-xs font-normal text-stone-400">PPC</span></span>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 rounded-2xl p-4 text-white shadow-lg">
                  <div className="text-[10px] uppercase font-mono tracking-wider opacity-80">Current Distributor Level</div>
                  <div className="text-xl font-black mt-0.5">{prog.currentLevelName || "Distributor"}</div>
                </div>

                {prog.nextLevelName ? (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-stone-400">
                        Next: <strong className="text-purple-400">{prog.nextLevelName}</strong>
                      </span>
                      <span className="font-bold text-purple-400">{ppc} / {prog.nextThreshold} PPC</span>
                    </div>
                    <div className={`h-2.5 rounded-full overflow-hidden ${isDark ? "bg-purple-950/60" : "bg-purple-100"}`}>
                      <div style={{ width: `${prog.progress || 0}%` }} className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full transition-all duration-500" />
                    </div>
                    <p className="text-[11px] text-stone-400">
                      {Math.max(0, (prog.nextThreshold || 0) - ppc)} PPC aur chahiye next level unlock karne ke liye!
                    </p>
                  </div>
                ) : (
                  <div className={`p-3.5 rounded-2xl text-xs font-bold border ${
                    isDark ? "bg-amber-500/10 text-amber-300 border-amber-500/20" : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}>
                    Maximum Distributor level achieve kar liya!
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                  {sortedLevels.map(({ n, v }) => {
                    const lvlName = levelNames[`level${n}`] || `Level ${n}`
                    const reward = levelRewards[`level${n}`] || ""
                    const done = ppc >= v
                    const current = prog.currentLevel === n
                    return (
                      <div
                        key={n}
                        className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 transition-all ${
                          current
                            ? isDark ? "bg-purple-500/15 border-purple-500/40" : "bg-purple-50 border-purple-300"
                            : done
                              ? isDark ? "bg-emerald-500/10 border-emerald-500/20" : "bg-emerald-50/70 border-emerald-200"
                              : isDark ? "bg-white/[0.02] border-white/[0.05] opacity-75" : "bg-stone-50 border-stone-200 opacity-80"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold mb-1">
                            <span className={done ? "text-emerald-400" : current ? "text-purple-400" : "text-stone-400"}>{lvlName}</span>
                            <span className="font-mono text-[10px] text-stone-400">{v} PPC</span>
                          </div>
                          {reward && (
                            <p className={`text-xs mt-1 font-medium ${done ? "text-emerald-500 font-bold" : isDark ? "text-stone-400" : "text-stone-600"}`}>
                              {reward}
                            </p>
                          )}
                        </div>
                        {done && n > 0 && (
                          <div className="pt-2 border-t border-white/[0.06]">
                            <ClaimButton walletType="distributorWallet" level={n} />
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })()}
        </div>
      )}

      {/* ── Earnings History ── */}
      {walletData.history && walletData.history.length > 0 && (
        <div className={`rounded-3xl border overflow-hidden shadow-xl ${
          isDark ? "bg-[#111417] border-white/[0.08]" : "bg-white border-stone-200"
        }`}>
          <button
            onClick={() => setShowHistory(p => !p)}
            className={`w-full flex items-center justify-between p-5 transition text-left cursor-pointer ${
              isDark ? "hover:bg-white/[0.02]" : "hover:bg-stone-50"
            }`}
          >
            <div>
              <h2 className="text-base font-bold">📋 Earnings History</h2>
              <p className="text-[11px] text-stone-400 mt-0.5">
                Har entry mein — kahan se mila, kaunsa wallet, kya rate tha
              </p>
            </div>
            <span className="text-xs text-stone-400">{showHistory ? "▲" : "▼"}</span>
          </button>

          {showHistory && (
            <div className={`border-t overflow-x-auto ${isDark ? "border-white/[0.06]" : "border-stone-100"}`}>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className={`border-b ${isDark ? "border-white/[0.06] bg-black/20" : "border-stone-100 bg-stone-50"}`}>
                    {["Date & Time", "PPC Count", "Position / Source", "Rate × % = Value", "Wallet"].map(h => (
                      <th key={h} className="p-3 text-[10px] font-bold uppercase tracking-wider text-stone-400 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? "divide-white/[0.04]" : "divide-stone-100"}`}>
                  {walletData.history.filter(i => (i.ppcCount || 0) > 0 || (i.rupeeValue || 0) > 0).map((item, idx) => {
                    const rate  = item.ppcBaseRate || walletData.currentPPCRate || 0
                    const pct   = item.percentageShare || 50
                    const rupee = item.rupeeValue || (item.ppcCount * rate * pct / 100)
                    const isCashItem = item.commissionType === "drp" || item.commissionType === "vendor"
                    const walletLabel =
                      item.walletLabel
                      || (item.walletType === "drpWallet" ? "Direct Retail Profit (DRP)"
                          : item.walletType === "vendorWallet" ? "Vendor Cash Wallet"
                          : item.walletType === "userWallet" ? "Direct Selling Profit (DSP)"
                          : item.walletType === "sellerWalletAsSeller" ? "Direct Team Profit (DTP)"
                          : item.walletType === "sellerWallet" ? "Distributorship Profit (DP)"
                          : item.walletType === "distributorWallet" ? "Distributor Level Pool"
                          : item.walletType || "—")

                    return (
                      <tr key={idx} className={isDark ? "hover:bg-white/[0.02]" : "hover:bg-stone-50"}>
                        <td className="p-3 text-stone-400 whitespace-nowrap text-[11px]">
                          <div>{new Date(item.createdAt).toLocaleDateString("en-IN")}</div>
                          <div className="text-[10px] opacity-70">
                            {new Date(item.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                          </div>
                        </td>
                        <td className="p-3 font-black text-sm">
                          {isCashItem ? (
                            <span className="text-emerald-400">₹{Number(rupee || 0).toLocaleString("en-IN")} <span className="text-[10px] uppercase">({item.commissionType})</span></span>
                          ) : (
                            <span className="text-purple-400">{item.ppcCount} <span className="text-[10px] text-stone-400 font-normal">PPC</span></span>
                          )}
                        </td>
                        <td className="p-3">
                          {(() => {
                            const isUser = item.isUserOrder || item.sourceRole === "user" || item.fromUserRole === "user"
                            const isSeller = item.sourceRole === "seller" || item.fromUserRole === "seller" || (!item.isUserOrder && !item.chainInfo?.isUserOrder)
                            const label = item.sourceLabel || (isUser ? "Direct User" : isSeller ? "Direct Seller" : (item.positionType === "distributor" ? "Direct Seller" : item.positionType || "Direct Seller"))
                            return (
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                isUser
                                  ? "bg-violet-500/15 text-violet-400 border-violet-500/30"
                                  : "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                              }`}>
                                {label}
                              </span>
                            )
                          })()}
                        </td>
                        <td className="p-3 font-bold text-emerald-500">
                          ₹{rupee.toFixed(2)}
                          {item.commissionType === "drp" ? (
                            <div className="text-[10px] text-stone-400 font-normal mt-0.5">
                              {item.discountGiven > 0
                                ? `Base ₹${Number(item.drpGross || rupee).toFixed(0)} − Disc ₹${Number(item.discountGiven).toFixed(0)}`
                                : "Direct Sell DRP"}
                            </div>
                          ) : item.commissionType === "vendor" ? (
                            <div className="text-[10px] text-stone-400 font-normal mt-0.5">Base price payout</div>
                          ) : (
                            <div className="text-[10px] text-stone-400 font-normal mt-0.5">
                              {item.ppcCount} × ₹{rate} × {pct}%
                            </div>
                          )}
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono ${
                            isDark ? "bg-white/[0.03] text-stone-400" : "bg-stone-100 text-stone-600"
                          }`}>
                            {walletLabel}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

    </div>
  )
}