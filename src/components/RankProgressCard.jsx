import { useState, useEffect, useCallback } from "react"
import { useTheme } from "../context/ThemeContext"
import { useAuth } from "../context/AuthContext"
import TermsSecurityBox from "./TermsSecurityBox"

const API = import.meta.env.VITE_API_URL

export default function RankProgressCard({ setPage, compact = false }) {
  const { isDark } = useTheme()
  const { fetchFreshProfile } = useAuth()
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [msg, setMsg] = useState(null)
  const [termsTelemetry, setTermsTelemetry] = useState(null)

  const loadRankStatus = useCallback(async () => {
    try {
      const token = localStorage.getItem("token")
      if (!token) return
      const res = await fetch(`${API}/api/rank/status`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setStatus(data)
      }
    } catch (err) {
      console.error("Rank status load failed:", err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRankStatus()
  }, [loadRankStatus])

  const handleRequestUpgrade = async () => {
    if (!termsTelemetry?.termsAccepted) {
      setMsg({ type: "error", text: "Pehle Terms & Conditions accept karein (phone & location verification ke liye)." })
      return
    }
    setSubmitting(true)
    setMsg(null)
    try {
      const token = localStorage.getItem("token")
      const res = await fetch(`${API}/api/rank/request-upgrade`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          termsAccepted: true,
          securityTelemetry: termsTelemetry,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setMsg({ type: "error", text: data.message || "Request failed" })
      } else {
        setMsg({ type: "success", text: data.message || "Upgrade request Admin ko bhej di gayi hai!" })
        await loadRankStatus()
        if (fetchFreshProfile) fetchFreshProfile()
      }
    } catch {
      setMsg({ type: "error", text: "Network error — kripya dobara koshish karein" })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading || !status) return null
  if (status.currentRole === "admin") return null

  const {
    systemId,
    currentRole,
    currentRoleLabel,
    rankLocked,
    nextRole,
    nextRoleLabel,
    requiredOrderPPC,
    isReUpgrade,
    bestOrderPPC,
    eligibleForUpgrade,
    pendingRequest,
    inCooldown,
    cooldownUntil,
    cooldownDaysLeft,
    cooldownReason,
    requiresDistributorApproval,
    nearestDistributor,
    weeklyMaintenance,
  } = status

  const upgradePct = requiredOrderPPC > 0
    ? Math.min(100, Math.round(((bestOrderPPC || 0) / requiredOrderPPC) * 100))
    : 100

  const weeklyPct = weeklyMaintenance && weeklyMaintenance.requiredPPC > 0
    ? Math.min(100, Math.round(((weeklyMaintenance.achievedPPC || 0) / weeklyMaintenance.requiredPPC) * 100))
    : 100

  const incomeRuleText =
    currentRole === "seller"
      ? "Aapko abhi har sale par Direct Cash (DRP) milta hai. Super DS banne par PPC income shuru hogi."
      : currentRole === "super_ds"
        ? "Aap Super DS hain — aapko direct sale par DRP cash aur team/sales se PPC income dono milti hai."
        : currentRole === "distributor"
          ? "Aap Distributor hain — aapko Network PPC + Royalty Pool income milti hai."
          : "Ek confirmed order me required PPC poora karke DS upgrade request kar sakte hain."

  return (
    <div className={`rounded-3xl border shadow-sm overflow-hidden transition-all ${
      isDark
        ? "bg-gradient-to-br from-[#121915] via-[#0e1411] to-[#0a0f0c] border-emerald-500/25 text-stone-100"
        : "bg-gradient-to-br from-emerald-50/70 via-white to-amber-50/50 border-emerald-200 text-stone-900"
    } ${compact ? "p-4 space-y-3" : "p-5 sm:p-6 space-y-4"}`}>
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
              currentRole === "distributor"
                ? (isDark ? "bg-amber-500/15 text-amber-400 border-amber-500/30" : "bg-amber-100 text-amber-800 border-amber-300")
                : currentRole === "super_ds"
                  ? (isDark ? "bg-cyan-500/15 text-cyan-400 border-cyan-500/30" : "bg-cyan-100 text-cyan-800 border-cyan-300")
                  : currentRole === "seller"
                    ? (isDark ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "bg-emerald-100 text-emerald-800 border-emerald-300")
                    : (isDark ? "bg-violet-500/15 text-violet-400 border-violet-500/30" : "bg-violet-100 text-violet-800 border-violet-300")
            }`}>
              🏅 {currentRoleLabel}
            </span>
            <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg ${
              isDark ? "bg-white/[0.06] text-stone-300" : "bg-stone-100 text-stone-700"
            }`}>
              🆔 {systemId} (System ID)
            </span>
            {rankLocked && (
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                isDark ? "bg-sky-500/15 text-sky-400 border-sky-500/30" : "bg-sky-100 text-sky-800 border-sky-300"
              }`}>
                🔒 Admin Fixed Rank
              </span>
            )}
            {isReUpgrade && (
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                isDark ? "bg-rose-500/15 text-rose-400 border-rose-500/30" : "bg-rose-100 text-rose-700 border-rose-300"
              }`}>
                🔄 Re-Upgrade Mode
              </span>
            )}
          </div>
          <p className={`text-xs mt-1.5 ${isDark ? "text-stone-400" : "text-stone-600"}`}>
            {incomeRuleText}
          </p>
        </div>

        {setPage && currentRole !== "user" && (
          <button
            type="button"
            onClick={() => setPage("store")}
            className={`px-3.5 py-2 rounded-xl text-xs font-black border cursor-pointer transition-colors ${
              isDark
                ? "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border-emerald-500/30"
                : "bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border-emerald-300"
            }`}
          >
            🛒 Shop for PPC
          </button>
        )}
      </div>

      {/* Feedback Banner */}
      {msg && (
        <div className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border ${
          msg.type === "error"
            ? (isDark ? "bg-red-500/10 text-red-400 border-red-500/30" : "bg-red-50 text-red-700 border-red-200")
            : (isDark ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "bg-emerald-50 text-emerald-800 border-emerald-200")
        }`}>
          {msg.text}
        </div>
      )}

      {/* Grid: Upgrade Progress + Weekly Maintenance */}
      <div className={`grid gap-4 ${nextRole && weeklyMaintenance ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"}`}>
        {/* Single-Order Upgrade Box */}
        {nextRole && (
          <div className={`p-4 rounded-2xl border space-y-2.5 ${
            isDark ? "bg-white/[0.03] border-white/[0.08]" : "bg-white border-stone-200"
          }`}>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-black">
                🚀 Next Rank: <span className={isDark ? "text-amber-400" : "text-amber-700"}>{nextRoleLabel}</span>
              </div>
              <div className="text-[11px] font-mono font-bold">
                {bestOrderPPC || 0} / {requiredOrderPPC} PPC
              </div>
            </div>

            <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? "bg-white/10" : "bg-stone-200"}`}>
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  eligibleForUpgrade ? "bg-gradient-to-r from-emerald-400 to-amber-400" : "bg-sky-500"
                }`}
                style={{ width: `${upgradePct}%` }}
              />
            </div>

            <p className={`text-[11px] leading-relaxed ${isDark ? "text-stone-400" : "text-stone-600"}`}>
              {isReUpgrade
                ? `Downgrade ke baad wapas ${nextRoleLabel} banne ke liye ek single confirmed order me ${requiredOrderPPC} PPC chahiye.`
                : `${nextRoleLabel} banne ke liye ek single confirmed order me kam se kam ${requiredOrderPPC} PPC chahiye.`}
            </p>

            {rankLocked ? (
              <div className={`text-[11px] font-bold px-3 py-2 rounded-xl border ${
                isDark ? "bg-sky-500/10 border-sky-500/30 text-sky-300" : "bg-sky-50 border-sky-200 text-sky-800"
              }`}>
                🔒 Admin ne aapka rank ({currentRoleLabel}) par fixed/lock rakha hai — auto-upgrade aur downgrade band hain.
              </div>
            ) : inCooldown ? (
              <div className={`px-3 py-2.5 rounded-xl border text-xs font-bold space-y-1 ${
                isDark ? "bg-rose-500/15 border-rose-500/35 text-rose-300" : "bg-rose-50 border-rose-300 text-rose-800"
              }`}>
                <div>⏳ Cooldown Active — {cooldownDaysLeft} din baad ({new Date(cooldownUntil).toLocaleDateString("en-IN")}) dobara apply karein</div>
                {cooldownReason && <div className="text-[11px] opacity-80">Reason: {cooldownReason}</div>}
              </div>
            ) : pendingRequest ? (
              <div className={`px-3 py-2.5 rounded-xl border text-xs font-black text-center space-y-0.5 ${
                isDark ? "bg-amber-500/15 border-amber-500/30 text-amber-300" : "bg-amber-50 border-amber-300 text-amber-800"
              }`}>
                <div>
                  {pendingRequest.approvalStage === "distributor_pending"
                    ? `⏳ Stage 1: Distributor (${nearestDistributor?.fullName || nearestDistributor?.name || "Distributor"}) Approval Pending (${pendingRequest.qualifyingPPC} PPC)`
                    : `✅ Distributor Approved → Stage 2: Admin Final Approval Pending (${pendingRequest.qualifyingPPC} PPC)`}
                </div>
              </div>
            ) : eligibleForUpgrade ? (
              <div className="space-y-2.5">
                <TermsSecurityBox
                  isDark={isDark}
                  value={termsTelemetry}
                  onChange={setTermsTelemetry}
                  contextLabel="Rank & ID Upgrade"
                />
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleRequestUpgrade}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-500 to-teal-500 text-black shadow-lg shadow-emerald-500/20 hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
                >
                {submitting ? "Sending Request..." : `🚀 Request ${nextRoleLabel}${requiresDistributorApproval ? " (Distributor → Admin)" : " (Admin)"}`}
                </button>
              </div>
            ) : (
              <div className={`text-[11px] font-semibold px-3 py-2 rounded-xl border ${
                isDark ? "bg-white/[0.03] border-white/[0.06] text-stone-400" : "bg-stone-50 border-stone-200 text-stone-500"
              }`}>
                🔒 {Math.max(0, requiredOrderPPC - (bestOrderPPC || 0))} PPC aur ek single confirmed order me lagayein — button khud unlock ho jayega!
              </div>
            )}
          </div>
        )}

        {/* Weekly Maintenance Box */}
        {weeklyMaintenance && weeklyMaintenance.enabled && (
          <div className={`p-4 rounded-2xl border space-y-2.5 ${
            weeklyMaintenance.met
              ? (isDark ? "bg-emerald-500/[0.05] border-emerald-500/25" : "bg-emerald-50/70 border-emerald-200")
              : (isDark ? "bg-rose-500/[0.06] border-rose-500/25" : "bg-rose-50/70 border-rose-200")
          }`}>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-black">
                📆 Weekly Target ({weeklyMaintenance.daysLeft}d left)
              </div>
              <div className="text-[11px] font-mono font-bold">
                {weeklyMaintenance.achievedPPC || 0} / {weeklyMaintenance.requiredPPC} PPC
              </div>
            </div>

            <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? "bg-white/10" : "bg-stone-200"}`}>
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  weeklyMaintenance.met ? "bg-emerald-400" : "bg-amber-500"
                }`}
                style={{ width: `${weeklyPct}%` }}
              />
            </div>

            <p className={`text-[11px] leading-relaxed ${
              rankLocked
                ? (isDark ? "text-sky-300 font-semibold" : "text-sky-800 font-semibold")
                : weeklyMaintenance.met
                  ? (isDark ? "text-emerald-400 font-semibold" : "text-emerald-700 font-semibold")
                  : (isDark ? "text-amber-300/90" : "text-amber-800")
            }`}>
              {rankLocked
                ? `🔒 Admin ne aapka rank (${currentRoleLabel}) par lock kar rakha hai — weekly downgrade nahi hoga.`
                : weeklyMaintenance.met
                  ? `✅ Is hafte ka ${weeklyMaintenance.requiredPPC} PPC maintenance target complete hai!`
                  : `⚠️ Hafte me ${weeklyMaintenance.requiredPPC} PPC maintain na karne par rank wapas ${weeklyMaintenance.demoteToLabel} par aa jayegi.`}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
