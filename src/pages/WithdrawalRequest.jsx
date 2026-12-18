import { useState, useEffect } from "react"
import { useTheme } from "../context/ThemeContext"
import EducaLogo from "../components/EducaLogo"
import { saveFormDraft, getFormDraft, clearFormDraft, hasFormDraft } from "../utils/formDraftManager"
import DraftBanner from "../components/DraftBanner"
import PaymentProofModal from "../components/PaymentProofModal"

/* ── Format User Name with System ID ── */
const formatUser = (name, fullName) => {
  if (fullName && fullName.trim() && fullName.trim() !== name) {
    return `${fullName.trim()} (${name})`
  }
  return name || "—"
}

/* ── Collapsible Source Card ── */
function CollapsibleCard({ orderBy, src, myRupees, chain, rate, isUserOrd, isDark }) {
  const [open, setOpen] = useState(false)
  const [showProducts, setShowProducts] = useState(false)

  return (
    <div className={`rounded-2xl border overflow-hidden transition-all ${
      isDark ? "bg-[#14181c] border-white/[0.08] shadow-md" : "bg-white border-stone-200 shadow-sm"
    }`}>

      {/* Header — click to collapse */}
      <div
        onClick={() => setOpen(p => !p)}
        className={`p-3 sm:p-4 flex items-center justify-between cursor-pointer select-none transition-colors ${
          isDark ? "bg-[#181d22] hover:bg-[#1d232a]" : "bg-stone-50 hover:bg-stone-100/80"
        } ${open ? (isDark ? "border-b border-white/[0.06]" : "border-b border-stone-200") : ""}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xl shrink-0">{orderBy.icon}</span>
          <div className="min-w-0">
            <div className={`text-xs font-bold truncate ${isDark ? "text-white" : "text-stone-900"}`}>
              {orderBy.label}
            </div>
            <div className="text-[10px] text-stone-400 flex items-center gap-1.5 flex-wrap mt-0.5">
              <span>Is order se <strong className="text-purple-400">{src.remainingPPC} PPC</strong></span>
              {src.products && src.products.length > 0 && (
                <span className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md text-[9.5px] font-bold border ${
                  isDark ? "bg-amber-400/10 text-amber-300 border-amber-400/20" : "bg-amber-50 text-amber-700 border-amber-200"
                }`}>
                  📦 {src.products.length} {src.products.length === 1 ? "Product" : "Products"}
                </span>
              )}
            </div>
            {src.role === "user" && (
              <div className={`mt-1 text-[10px] font-semibold rounded-md px-2 py-0.5 inline-block border ${
                isDark
                  ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                  : "bg-blue-50 text-blue-700 border-blue-200"
              }`}>
                ℹ️ User wallet nahi hota — aapko mili PPC kyunki aap uske <b>Parent Seller</b> hain
              </div>
            )}
            {src.role === "distributor" && (
              <div className={`mt-1 text-[10px] font-semibold rounded-md px-2 py-0.5 inline-block border ${
                isDark
                  ? "bg-purple-500/10 text-purple-400 border-purple-500/20"
                  : "bg-purple-50 text-purple-700 border-purple-200"
              }`}>
                ℹ️ Aap is network ke <b>Parent Distributor</b> hain
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0 ml-2">
          <div className="text-right">
            <div className="font-black text-sm text-purple-400">{src.remainingPPC} PPC</div>
            <div className="text-xs text-emerald-500 font-bold">≈ ₹{myRupees.toFixed(2)}</div>
          </div>
          <span className={`text-xs text-stone-400 transition-transform duration-200 inline-block ${
            open ? "rotate-180" : "rotate-0"
          }`}>▼</span>
        </div>
      </div>

      {/* Collapsible body */}
      {open && (
        <div className="p-3 sm:p-4 overflow-x-auto">
          {/* Products that generated this PPC - Collapsible & Clean UI */}
          {src.products && src.products.length > 0 && (
            <div className={`mb-3.5 rounded-xl border transition-all overflow-hidden ${
              isDark ? "bg-[#111713]/80 border-white/[0.08]" : "bg-stone-50/90 border-stone-200"
            }`}>
              {/* Toggle bar */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setShowProducts(p => !p)
                }}
                className={`w-full p-2.5 px-3 flex items-center justify-between text-left transition-colors cursor-pointer select-none ${
                  isDark ? "hover:bg-white/[0.04]" : "hover:bg-stone-100"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm">📦</span>
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className={`text-[11px] font-bold uppercase tracking-wider ${
                      isDark ? "text-stone-300" : "text-stone-700"
                    }`}>
                      Order Products
                    </span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border font-mono ${
                      isDark ? "bg-amber-500/15 text-amber-400 border-amber-500/30" : "bg-amber-100 text-amber-800 border-amber-300"
                    }`}>
                      {src.products.length} items • {src.products.reduce((s, p) => s + (p.qty || 1), 0)} qty
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 text-amber-500 font-bold text-[10px] uppercase tracking-wider">
                  <span>{showProducts ? "Band Karein" : "Details Dekhein"}</span>
                  <span className={`text-xs transition-transform duration-200 inline-block ${showProducts ? "rotate-180" : ""}`}>
                    ▼
                  </span>
                </div>
              </button>

              {/* Collapsed/Expanded Content */}
              {showProducts && (
                <div className={`p-2.5 sm:p-3 border-t divide-y ${
                  isDark ? "border-white/[0.06] divide-white/[0.04]" : "border-stone-200 divide-stone-200/70"
                }`}>
                  {src.products.map((p, pi) => {
                    const totalPPC = (p.ppcReward || 1) * (p.qty || 1)
                    return (
                      <div
                        key={pi}
                        className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs shrink-0 text-emerald-500">🍃</span>
                          <div className="min-w-0">
                            <div className="font-bold truncate text-stone-900 dark:text-stone-100">
                              {p.name}
                            </div>
                            <div className="text-[10px] text-stone-400 font-mono">
                              Quantity: <strong className="text-stone-300 dark:text-stone-300">{p.qty}</strong>
                              {p.ppcReward ? ` • ${p.ppcReward} PPC / pc` : ""}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`inline-block text-[11px] font-black px-2 py-0.5 rounded-lg border font-mono ${
                            isDark
                              ? "bg-amber-500/10 text-amber-400 border-amber-500/25"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}>
                            +{totalPPC} PPC
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          <div className="text-[10px] text-stone-400 font-bold tracking-wider uppercase mb-2">
            PPC Distribution — {src.remainingPPC} PPC × ₹{rate}
          </div>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className={`border-b ${isDark ? "border-white/[0.06]" : "border-stone-100"}`}>
                {["User / System ID", "%", `PPC × ₹${rate} × %`, "Rupees"].map(h => (
                  <th key={h} className="text-[10px] font-bold text-stone-400 p-2 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chain.map((row, ri) => (
                <tr
                  key={ri}
                  className={row.you ? (isDark ? "bg-purple-500/10" : "bg-purple-50") : "transparent"}
                >
                  <td className={`p-2 font-medium ${
                    row.you ? "font-black text-purple-400" : isDark ? "text-stone-300" : "text-stone-700"
                  }`}>
                    {row.you ? "⭐ " : ""}{row.who}
                  </td>
                  <td className={`p-2 font-bold ${row.you ? "text-purple-400" : "text-stone-400"}`}>
                    {row.pct}%
                  </td>
                  <td className="p-2 text-stone-400 whitespace-nowrap text-[11px]">
                    {src.remainingPPC} × ₹{rate} × {row.pct}%
                  </td>
                  <td className={`p-2 font-bold whitespace-nowrap ${
                    row.you ? "text-emerald-400" : isDark ? "text-stone-300" : "text-stone-700"
                  }`}>
                    ₹{row.rupee.toFixed(2)}
                    {row.you && (
                      <span className={`ml-1.5 text-[9px] px-1.5 py-0.5 rounded border ${
                        isDark ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}>
                        ← aapka
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              <tr className={`border-t font-black ${isDark ? "border-white/[0.08]" : "border-stone-200"}`}>
                <td colSpan={3} className="p-2 text-xs">Total</td>
                <td className="p-2 text-xs text-emerald-500">
                  ₹{(src.remainingPPC * rate).toFixed(2)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default function WithdrawalRequest() {
  const { isDark } = useTheme()
  const [loading, setLoading] = useState(false)
  const [walletData, setWalletData] = useState(null)
  const [requests, setRequests] = useState([])
  const [settings, setSettings] = useState(null)
  const [historyFilter, setHistoryFilter] = useState("all")
  const [showHistory, setShowHistory] = useState(false)
  const [viewProofModal, setViewProofModal] = useState({ show: false, url: "", req: null })

  const DRAFT_KEY = "withdrawal_request"
  const defaultForm = {
    walletType: "",
    amount: "",
    paymentMethod: "",
    paymentDetails: "",
    qrBase64: ""
  }
  const [formData, setFormData] = useState(() => getFormDraft(DRAFT_KEY, defaultForm))
  const [hasRestoredDraft, setHasRestoredDraft] = useState(() => hasFormDraft(DRAFT_KEY))

  // Auto-save draft
  useEffect(() => {
    if (formData.amount || formData.paymentMethod || formData.paymentDetails || formData.walletType) {
      saveFormDraft(DRAFT_KEY, formData)
    }
  }, [formData])

  // Immediate flush on phone call / background
  useEffect(() => {
    const flush = () => {
      if (formData.amount || formData.paymentMethod || formData.paymentDetails || formData.walletType) {
        saveFormDraft(DRAFT_KEY, formData)
      }
    }
    window.addEventListener("pagehide", flush)
    window.addEventListener("beforeunload", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      window.removeEventListener("beforeunload", flush)
    }
  }, [formData])

  const handleClearDraft = () => {
    clearFormDraft(DRAFT_KEY)
    setFormData(defaultForm)
    setHasRestoredDraft(false)
  }

  const [message, setMessage] = useState({ type: "", text: "" })

  useEffect(() => { fetchData() }, [])

  const fetchData = async () => {
    try {
      const token = localStorage.getItem("token")
      if (!token) return

      const [walletRes, reqRes, settingsRes] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL}/api/ppc/wallet/me`,          { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${import.meta.env.VITE_API_URL}/api/withdrawal/my-requests`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${import.meta.env.VITE_API_URL}/api/ppc-settings`,           { headers: { Authorization: `Bearer ${token}` } }),
      ])
      if (walletRes.ok)    setWalletData(await walletRes.json())
      if (reqRes.ok)       setRequests(await reqRes.json())
      if (settingsRes.ok)  setSettings(await settingsRes.json())
    } catch (err) {
      console.error("Fetch error:", err)
    }
  }

  const CASH_WALLETS = ["drp", "dp_royalty", "royaltyWallet", "drpWallet", "vendorWallet"]
  const isCashKey = (k) => CASH_WALLETS.includes(k)

  const getWithdrawableWallets = () => {
    if (!walletData?.wallets) return []
    const items = []
    for (const [key, w] of Object.entries(walletData.wallets)) {
      const hasMainFunds = w.isCash ? (w.rupeeBalance || 0) > 0 : (w.ppcCount || 0) > 0
      if (w.withdrawable && hasMainFunds) {
        items.push({
          key,
          dbField: w.dbField || key,
          ...w,
          estimatedValue: w.isCash ? (w.rupeeBalance || 0) : (w.estimatedValue || 0)
        })
      }
      if (key === "dp" && w.withdrawable && (w.royaltyRupees || 0) > 0) {
        items.push({
          key: "dp_royalty",
          dbField: "royaltyWallet",
          label: "Distributorship Profit (DP) - Royalty Cash",
          isCash: true,
          rupeeBalance: w.royaltyRupees,
          estimatedValue: w.royaltyRupees,
          withdrawable: true
        })
      }
    }
    if ((walletData.vendorWallet || 0) > 0 && !items.some(i => i.dbField === "vendorWallet")) {
      items.push({
        key: "vendorWallet",
        dbField: "vendorWallet",
        label: "Vendor Product Cash Wallet",
        isCash: true,
        rupeeBalance: walletData.vendorWallet,
        estimatedValue: walletData.vendorWallet,
        withdrawable: true
      })
    }
    return items
  }

  const withdrawableWallets = getWithdrawableWallets()
  const currentBalance = withdrawableWallets.filter(w => !w.isCash).reduce((s, w) => s + (w.ppcCount || 0), 0)
  const totalPPCEarned  = walletData?.totalPPCEarned || 0
  const totalWithdrawn  = Math.max(0, totalPPCEarned - currentBalance)
  const currentRate     = walletData?.currentPPCRate || 0

  const walletLabel = (key) => {
    if (key === "drp" || key === "drpWallet") return "Direct Retail Profit (DRP)"
    if (key === "dsp" || key === "userWallet" || key === "userWalletAsSeller") return "Direct Selling Profit (DSP)"
    if (key === "dtp" || key === "sellerWalletAsSeller") return "Direct Team Profit (DTP)"
    if (key === "dp" || key === "sellerWallet" || key === "distributorWallet" || key === "distBalanceWallet") return "Distributorship Profit (DP)"
    if (key === "dp_royalty" || key === "royaltyWallet") return "Distributorship Profit (DP) - Royalty"
    if (key === "vendorWallet") return "Vendor Product Cash Wallet"
    return key
  }

  const drpSources = (walletData?.history || []).filter(e => e.commissionType === "drp")
  const drpSummary = walletData?.drpSummary || {
    grossDRPEarned: drpSources.reduce((s, d) => s + Number(d.drpGross || d.rupeeValue || 0), 0),
    totalDiscountGiven: drpSources.reduce((s, d) => s + Number(d.discountGiven || 0), 0),
    netDRPEarned: Number(walletData?.totalDRPEarned || drpSources.reduce((s, d) => s + Number(d.rupeeValue || 0), 0)),
  }

  const activeSources = (() => {
    if (!walletData?.history) return []
    const sourceMap = {}
    walletData.history.filter(e => (e.remainingPPC || 0) > 0).forEach(entry => {
      const uid = (entry.fromUser?._id || "deleted") + "_" + (entry.positionType || "x")
      if (!sourceMap[uid]) {
        sourceMap[uid] = {
          name:            entry.fromUser?.name || entry.fromUserName || null,
          fullName:        entry.fromUser?.fullName || entry.fromUserFullName || "",
          toUserName:      entry.toUserName || "",
          toUserFullName:  entry.toUserFullName || "",
          role:            entry.fromUser?.role || "",
          isUserOrder:     entry.isUserOrder || (entry.fromUser?.role === "user") || false,
          positionType:    entry.positionType,
          percentageShare: entry.percentageShare || 0,
          ppcBaseRate:     entry.ppcBaseRate || 0,
          remainingPPC:    0,
          totalRupees:     0,
          chainInfo:       entry.chainInfo || {},
        }
      }
      if (entry.chainInfo?.directSellerName) {
        sourceMap[uid].chainInfo = { ...sourceMap[uid].chainInfo, ...entry.chainInfo }
      }
      if (entry.toUserFullName && !sourceMap[uid].toUserFullName) {
        sourceMap[uid].toUserFullName = entry.toUserFullName
      }
      if ((entry.fromUser?.fullName || entry.fromUserFullName) && !sourceMap[uid].fullName) {
        sourceMap[uid].fullName = entry.fromUser?.fullName || entry.fromUserFullName
      }
      if (entry.isUserOrder || entry.fromUser?.role === "user") {
        sourceMap[uid].isUserOrder = true
      }
      if (!sourceMap[uid].products) sourceMap[uid].products = []
      if (Array.isArray(entry.items) && entry.items.length > 0) {
        entry.items.forEach(it => {
          const name = it.productName || it.title || it.name || "Product"
          const existing = sourceMap[uid].products.find(p => p.name === name)
          if (existing) {
            existing.qty = (existing.qty || 1) + (it.qty || 1)
          } else {
            sourceMap[uid].products.push({
              name,
              qty: it.qty || 1,
              ppcReward: it.ppcReward !== undefined ? it.ppcReward : 1
            })
          }
        })
      }
      sourceMap[uid].remainingPPC += (entry.remainingPPC || 0)
      sourceMap[uid].totalRupees  += (entry.rupeeValue   || 0)
    })

    return Object.values(sourceMap)
      .filter(s => s.remainingPPC > 0)
      .sort((a, b) => b.remainingPPC - a.remainingPPC)
  })()

  const filteredRequests = requests.filter(r =>
    historyFilter === "all" ? true : r.status === historyFilter
  )

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      setLoading(true)
      setMessage({ type: "", text: "" })
      const token = localStorage.getItem("token")
      if (!token) { setMessage({ type: "error", text: "Please login first" }); return }
      const selectedWallet = withdrawableWallets.find(w => w.key === formData.walletType)
      const actualWalletType = selectedWallet?.dbField || formData.walletType
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/withdrawal/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...formData, walletType: actualWalletType })
      })
      const data = await res.json()
      if (res.ok) {
        clearFormDraft(DRAFT_KEY)
        setHasRestoredDraft(false)
        setMessage({ type: "success", text: "Withdrawal request submitted successfully!" })
        setFormData({ walletType: "", amount: "", paymentMethod: "", paymentDetails: "", qrBase64: "" })
        fetchData()
      } else {
        setMessage({ type: "error", text: data.message || "Failed to submit request" })
      }
    } catch (err) {
      setMessage({ type: "error", text: "Failed to submit request" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`max-w-3xl mx-auto space-y-5 px-2 sm:px-4 pb-20 transition-colors ${
      isDark ? "text-stone-200" : "text-stone-900"
    }`}>

      {/* ── Header Card ── */}
      <div className={`p-6 rounded-3xl border transition-all ${
        isDark
          ? "bg-gradient-to-br from-[#121c16] via-[#101512] to-[#0c100e] border-emerald-500/25 shadow-xl shadow-emerald-950/20 text-white"
          : "bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white border-emerald-500/30 shadow-lg"
      }`}>
        <div className="flex items-center gap-3 mb-1">
          <span className="text-2xl">💸</span>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">Withdrawal Request</h1>
        </div>
        <p className={`text-xs font-medium ${isDark ? "text-stone-400" : "text-emerald-100/90"}`}>
          Request to withdraw your PPC earnings into your bank account or UPI
        </p>
      </div>

      {/* ── Rate Info Pill ── */}
      {settings && (
        <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
          isDark
            ? "bg-blue-500/10 border-blue-500/20 text-blue-300"
            : "bg-blue-50 border-blue-200 text-blue-800"
        }`}>
          <div>
            <span className="font-bold">Min Withdrawal:</span> {settings.minimumWithdrawal || 1} PPC
          </div>
          <div>
            <span className="font-bold">Current PPC Rate:</span> 1 PPC = ₹{currentRate}
          </div>
        </div>
      )}

      {/* ── SUMMARY CARDS & BREAKDOWN ── */}
      <div className={`rounded-3xl border overflow-hidden shadow-xl ${
        isDark ? "bg-[#111417] border-white/[0.08]" : "bg-white border-stone-200"
      }`}>

        {/* Show only WITHDRAWABLE wallets */}
        {walletData?.wallets && (
          <div className={`grid border-b ${isDark ? "border-white/[0.06]" : "border-stone-100"} ${
            withdrawableWallets.length === 1 ? "grid-cols-1" : "grid-cols-2"
          }`}>
            {withdrawableWallets.map((w, idx) => (
              <div
                key={w.key}
                className={`p-5 text-center ${
                  isCashKey(w.key)
                    ? (isDark ? "bg-amber-500/10" : "bg-amber-50/80")
                    : (isDark ? "bg-emerald-500/5" : "bg-emerald-50/60")
                } ${idx < withdrawableWallets.length - 1 ? (isDark ? "border-r border-white/[0.06]" : "border-r border-stone-100") : ""}`}
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                  {walletLabel(w.key)} ✅
                </p>
                <p className={`text-2xl sm:text-3xl font-black ${
                  isCashKey(w.key) ? "text-amber-400" : "text-emerald-500"
                }`}>
                  {isCashKey(w.key) ? (
                    <>₹{(w.rupeeBalance || 0).toLocaleString("en-IN")}</>
                  ) : (
                    <>{w.ppcCount || 0} <span className="text-sm font-semibold">PPC</span></>
                  )}
                </p>
                <p className={`text-[11px] font-medium mt-1 ${
                  isCashKey(w.key) ? "text-amber-400" : "text-emerald-500/80"
                }`}>
                  {isCashKey(w.key) ? "💵 Direct Cash ₹ Payout" : "Withdraw kar sakte ho"}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Small summary row */}
        <div className={`grid grid-cols-2 border-b text-center text-xs py-3 ${
          isDark ? "border-white/[0.06] bg-black/20 text-stone-400" : "border-stone-100 bg-stone-50 text-stone-600"
        }`}>
          {walletData?.role === "seller" ? (
            <>
              <div className={isDark ? "border-r border-white/[0.06]" : "border-r border-stone-200"}>
                Net DRP Earned: <span className="font-black text-emerald-500">₹{Number(drpSummary.netDRPEarned || 0).toLocaleString("en-IN")}</span>
              </div>
              <div>
                Discounts Passed: <span className="font-black text-amber-500">−₹{Number(drpSummary.totalDiscountGiven || 0).toLocaleString("en-IN")}</span>
              </div>
            </>
          ) : (
            <>
              <div className={isDark ? "border-r border-white/[0.06]" : "border-r border-stone-200"}>
                Total Earned: <span className="font-black text-purple-400">{totalPPCEarned} PPC</span>
              </div>
              <div>
                Withdrawn: <span className="font-black text-rose-400">{totalWithdrawn.toFixed(2)} PPC</span>
              </div>
            </>
          )}
        </div>

        {/* ── DRP Income & Customer Discount Breakdown (For DS & Super DS Direct Sales) ── */}
        {(drpSources.length > 0 || (walletData?.drpWallet || 0) > 0 || ["seller", "super_ds", "distributor"].includes(walletData?.role)) && (
          <div className={`p-4 sm:p-6 border-b space-y-3 ${isDark ? "border-white/[0.06]" : "border-stone-100"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                💵 DRP Income & Customer Discount Breakdown
              </p>
              <span className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                isDark ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-emerald-50 border-emerald-200 text-emerald-800"
              }`}>
                Base ₹{drpSummary.grossDRPEarned.toLocaleString("en-IN")} − Disc ₹{drpSummary.totalDiscountGiven.toLocaleString("en-IN")} = Net ₹{drpSummary.netDRPEarned.toLocaleString("en-IN")}
              </span>
            </div>

            {drpSources.length === 0 ? (
              <p className="text-xs text-stone-400">Abhi koi confirmed direct-sale DRP order nahi hai.</p>
            ) : (
              <div className="space-y-2.5">
                {drpSources.map((src, idx) => {
                  const gross = Number(src.drpGross || src.rupeeValue || 0)
                  const disc  = Number(src.discountGiven || 0)
                  const net   = Number(src.rupeeValue || 0)
                  const ordId = src.orderId?._id ? `#${String(src.orderId._id).slice(-6)}` : ""
                  return (
                    <div
                      key={src._id || idx}
                      className={`p-3.5 rounded-2xl border space-y-2 ${
                        isDark ? "bg-emerald-500/[0.04] border-emerald-500/20" : "bg-emerald-50/50 border-emerald-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-black">
                            {src.sourceLabel || "Direct Sale"} {ordId && <span className="font-mono text-sky-500">{ordId}</span>}
                          </div>
                          <div className="text-[10.5px] text-stone-400">
                            {src.fromUserFullName || src.fromUserName || "Customer"} {src.fromUserName ? `(${src.fromUserName})` : ""} • {src.createdAt ? new Date(src.createdAt).toLocaleDateString("en-IN") : ""}
                          </div>
                        </div>
                        <div className="text-right font-mono text-xs">
                          <div className="text-emerald-500 font-black text-sm">+₹{net.toLocaleString("en-IN")} DRP</div>
                          {disc > 0 && (
                            <div className="text-[10.5px] text-amber-500 font-bold">
                              Base ₹{gross.toLocaleString("en-IN")} − Disc ₹{disc.toLocaleString("en-IN")}
                            </div>
                          )}
                        </div>
                      </div>
                      {Array.isArray(src.items) && src.items.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {src.items.map((it, ii) => (
                            <span
                              key={ii}
                              className={`text-[10px] px-2 py-0.5 rounded-md border font-mono ${
                                isDark ? "bg-black/30 border-white/10 text-stone-300" : "bg-white border-stone-200 text-stone-700"
                              }`}
                            >
                              {it.productName || it.title || "Item"} × {it.qty || 1}
                              {(it.sellerDiscount || 0) > 0 ? ` (Disc −₹${it.sellerDiscount})` : ""}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ── Active PPC Sources Breakdown ── */}
        {(walletData?.role !== "seller" || currentBalance > 0) && (
        <div className="p-4 sm:p-6 space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
            💎 Meri PPC Kahan Se Aayi — Breakdown
          </p>

          {currentBalance === 0 ? (
            <div className="text-center py-10">
              <p className="text-4xl mb-3">🚀</p>
              <p className={`font-black text-base ${isDark ? "text-white" : "text-stone-800"}`}>
                Shabash! Poori PPC withdraw kar li!
              </p>
              <p className="text-xs text-stone-400 mt-1">
                Aur sell karo — nayi PPC aate hi yahan dikh jaayegi ✨
              </p>
            </div>
          ) : activeSources.length === 0 ? (
            <p className="text-center text-stone-400 py-6 text-xs">Koi active PPC source nahi mila</p>
          ) : (
            <>
              <p className="text-xs text-stone-400">
                Aapki <strong className="text-purple-400">{currentBalance} PPC</strong> neeche di gayi sales se aayi hai:
              </p>
              <div className="space-y-3">
                {activeSources.map((src, idx) => {
                  const rate     = src.ppcBaseRate || walletData?.currentPPCRate || 0
                  const pct      = src.percentageShare || 0
                  const myRupees = src.remainingPPC * rate * (pct / 100)
                  const ci       = src.chainInfo || {}
                  const isUserOrd = src.isUserOrder || ci.isUserOrder || src.role === "user"

                  const sellerName     = ci.directSellerName || (src.role === "seller" ? src.name : "—") || "—"
                  const sellerFullName = ci.directSellerFullName || (src.role === "seller" ? src.fullName : "") || ""
                  const parentName     = ci.parentSellerName || ""
                  const parentFullName = ci.parentSellerFullName || ""
                  const myName         = src.toUserName || walletData?.name || "You"
                  const myFullName     = src.toUserFullName || walletData?.fullName || ""
                  const distName       = ci.distributorName || "—"
                  const distFullName   = ci.distributorFullName || ""

                  const sellerDisplay = formatUser(sellerName, sellerFullName)
                  const parentDisplay = formatUser(parentName, parentFullName)
                  const myDisplay     = formatUser(myName, myFullName)
                  const distDisplay   = formatUser(distName, distFullName)
                  const fromDisplay   = formatUser(src.name, src.fullName)

                  const orderBy =
                    src.role === "user"   ? { icon: "👤", label: `User — ${fromDisplay}` }
                  : src.role === "seller" ? { icon: "🛍️", label: `Seller — ${sellerDisplay}` }
                  : { icon: "📦", label: fromDisplay }

                  const chain =
                    isUserOrd && src.positionType === "direct"
                      ? [
                          { who: `${myDisplay} (You)`, pct: 50, rupee: src.remainingPPC*rate*0.50, you: true  },
                          { who: distDisplay,          pct: 50, rupee: src.remainingPPC*rate*0.50, you: false },
                        ]
                    : isUserOrd && src.positionType === "distributor"
                      ? [
                          { who: sellerDisplay,        pct: 50, rupee: src.remainingPPC*rate*0.50, you: false },
                          { who: `${myDisplay} (You)`, pct: 50, rupee: src.remainingPPC*rate*0.50, you: true  },
                        ]
                    : src.positionType === "direct"
                      ? parentName
                        ? [
                            { who: `${myDisplay} (You)`, pct: 50, rupee: src.remainingPPC*rate*0.50, you: true  },
                            { who: parentDisplay,        pct: 25, rupee: src.remainingPPC*rate*0.25, you: false },
                            { who: distDisplay,          pct: 25, rupee: src.remainingPPC*rate*0.25, you: false },
                          ]
                        : [
                            { who: `${myDisplay} (You)`, pct: 50, rupee: src.remainingPPC*rate*0.50, you: true  },
                            { who: distDisplay,          pct: 50, rupee: src.remainingPPC*rate*0.50, you: false },
                          ]
                    : src.positionType === "parent"
                      ? [
                          { who: sellerDisplay,        pct: 50, rupee: src.remainingPPC*rate*0.50, you: false },
                          { who: `${myDisplay} (You)`, pct: 25, rupee: src.remainingPPC*rate*0.25, you: true  },
                          { who: distDisplay,          pct: 25, rupee: src.remainingPPC*rate*0.25, you: false },
                        ]
                    : src.positionType === "distributor"
                      ? pct === 25
                        ? [
                            { who: sellerDisplay,        pct: 50, rupee: src.remainingPPC*rate*0.50, you: false },
                            { who: parentDisplay || "—", pct: 25, rupee: src.remainingPPC*rate*0.25, you: false },
                            { who: `${myDisplay} (You)`, pct: 25, rupee: src.remainingPPC*rate*0.25, you: true  },
                          ]
                        : [
                            { who: sellerDisplay,        pct: 50, rupee: src.remainingPPC*rate*0.50, you: false },
                            { who: `${myDisplay} (You)`, pct: 50, rupee: src.remainingPPC*rate*0.50, you: true  },
                          ]
                    : []

                  return (
                    <CollapsibleCard
                      key={idx}
                      orderBy={orderBy}
                      src={src}
                      myRupees={myRupees}
                      chain={chain}
                      rate={rate}
                      isUserOrd={isUserOrd}
                      isDark={isDark}
                    />
                  )
                })}
              </div>

              {/* Total bar */}
              <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                isDark ? "bg-purple-500/10 border-purple-500/25" : "bg-purple-50 border-purple-200"
              }`}>
                <span className="text-xs sm:text-sm font-bold text-purple-400">
                  💰 Total Withdraw Kar Sakte Ho
                </span>
                <div className="text-right">
                  <span className="text-base sm:text-lg font-black text-purple-400">
                    {currentBalance} PPC
                  </span>
                  <div className="text-xs text-emerald-500 font-bold">
                    ≈ ₹{activeSources.reduce((s, src) => {
                      const rate = src.ppcBaseRate || walletData?.currentPPCRate || 0
                      const pct  = src.percentageShare || 0
                      return s + src.remainingPPC * rate * pct / 100
                    }, 0).toFixed(2)}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
        )}
      </div>

      {/* ── NEW WITHDRAWAL FORM ── */}
      <div className={`p-5 sm:p-6 rounded-3xl border shadow-xl ${
        isDark ? "bg-[#111417] border-white/[0.08]" : "bg-white border-stone-200"
      }`}>
        <h2 className="text-base sm:text-lg font-bold mb-4">New Withdrawal Request</h2>

        {message.text && (
          <div className={`p-3.5 rounded-xl mb-4 text-xs font-bold border ${
            message.type === "success"
              ? isDark ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-emerald-50 text-emerald-800 border-emerald-200"
              : isDark ? "bg-red-500/10 text-red-400 border-red-500/20" : "bg-red-50 text-red-800 border-red-200"
          }`}>
            {message.text}
          </div>
        )}

        {withdrawableWallets.length === 0 ? (
          <div className="text-center py-8 text-stone-400 text-xs">
            <p className="text-3xl mb-2">💳</p>
            <p>No withdrawable balance available</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {hasRestoredDraft && (
              <DraftBanner
                onClear={handleClearDraft}
                message="Restored withdrawal form details from your previous session."
              />
            )}
            <div>
              <label className="block text-xs font-bold mb-1 text-stone-400">Select Wallet *</label>
              <select
                value={formData.walletType}
                onChange={e => setFormData({ ...formData, walletType: e.target.value })}
                required
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs border outline-none transition-all ${
                  isDark
                    ? "bg-black/40 border-white/10 text-white focus:border-emerald-500"
                    : "bg-stone-50 border-stone-200 text-stone-900 focus:border-emerald-500"
                }`}
              >
                <option value="">-- Choose Wallet --</option>
                {withdrawableWallets.map(w => (
                  <option key={w.key} value={w.key}>
                    {isCashKey(w.key)
                      ? `${walletLabel(w.key)} — ₹${(w.rupeeBalance || 0).toLocaleString("en-IN")} (Direct Cash)`
                      : `${walletLabel(w.key)} — ₹${(w.estimatedValue || 0).toFixed(2)} (${w.ppcCount} PPC)`
                    }
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1 text-stone-400">
                {isCashKey(formData.walletType) ? "Amount (₹ Rupees) *" : "Amount (PPC) *"}
              </label>
              <input
                type="number"
                step="1"
                min="1"
                required
                value={formData.amount}
                onChange={e => setFormData({ ...formData, amount: e.target.value })}
                placeholder={
                  isCashKey(formData.walletType)
                    ? "Kitne Rupees withdraw karna hai (e.g. 1000)"
                    : "Kitne PPC withdraw karna hai"
                }
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs border outline-none transition-all ${
                  isDark
                    ? "bg-black/40 border-white/10 text-white focus:border-emerald-500 placeholder-stone-500"
                    : "bg-stone-50 border-stone-200 text-stone-900 focus:border-emerald-500 placeholder-stone-400"
                }`}
              />
              {formData.amount && (
                isCashKey(formData.walletType) ? (
                  <p className="text-[11px] text-amber-400 font-bold mt-1">
                    Direct Payout: ₹{Number(formData.amount).toLocaleString("en-IN")}
                  </p>
                ) : currentRate > 0 && (() => {
                  const selectedW = withdrawableWallets.find(w => w.key === formData.walletType)
                  const perPPC = selectedW && selectedW.ppcCount > 0
                    ? (selectedW.estimatedValue / selectedW.ppcCount)
                    : currentRate * 0.5
                  return (
                    <p className="text-[11px] text-emerald-400 font-bold mt-1">
                      ≈ ₹{(formData.amount * perPPC).toFixed(2)} estimated
                    </p>
                  )
                })()
              )}
            </div>

            <div>
              <label className="block text-xs font-bold mb-1 text-stone-400">Payment Method</label>
              <select
                value={formData.paymentMethod}
                onChange={e => setFormData({ ...formData, paymentMethod: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs border outline-none transition-all ${
                  isDark
                    ? "bg-black/40 border-white/10 text-white focus:border-emerald-500"
                    : "bg-stone-50 border-stone-200 text-stone-900 focus:border-emerald-500"
                }`}
              >
                <option value="">-- Select Method --</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="paytm">Paytm</option>
                <option value="phonepe">PhonePe</option>
                <option value="gpay">Google Pay</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1 text-stone-400">Payment Details</label>
              <textarea
                value={formData.paymentDetails}
                onChange={e => setFormData({ ...formData, paymentDetails: e.target.value })}
                rows="2"
                placeholder="Bank account details / UPI ID"
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs border outline-none transition-all ${
                  isDark
                    ? "bg-black/40 border-white/10 text-white focus:border-emerald-500 placeholder-stone-500"
                    : "bg-stone-50 border-stone-200 text-stone-900 focus:border-emerald-500 placeholder-stone-400"
                }`}
              />
            </div>

            {/* Payment QR Code Upload */}
            <div>
              <label className="block text-xs font-bold mb-1 text-stone-400">
                Payment QR Code (Optional)
              </label>
              <div className="flex items-center gap-2">
                <label className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap flex items-center gap-1.5 transition-all shadow-sm ${
                  isDark ? "bg-stone-800 hover:bg-stone-700 text-stone-200 border-white/10" : "bg-stone-100 hover:bg-stone-200 text-stone-800 border-stone-300"
                }`}>
                  <span>📷 Upload UPI QR Code</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        const reader = new FileReader()
                        reader.onload = (ev) => {
                          const img = new Image()
                          img.onload = () => {
                            const canvas = document.createElement("canvas")
                            const maxDim = 800
                            let { width, height } = img
                            if (width > maxDim || height > maxDim) {
                              if (width > height) {
                                height = Math.round((height * maxDim) / width)
                                width = maxDim
                              } else {
                                width = Math.round((width * maxDim) / height)
                                height = maxDim
                              }
                            }
                            canvas.width = width
                            canvas.height = height
                            const ctx = canvas.getContext("2d")
                            ctx.drawImage(img, 0, 0, width, height)
                            setFormData((prev) => ({ ...prev, qrBase64: canvas.toDataURL("image/jpeg", 0.75) }))
                          }
                          img.src = ev.target.result
                        }
                        reader.readAsDataURL(file)
                      }
                    }}
                  />
                </label>
                {formData.qrBase64 && (
                  <span className="text-[11px] text-emerald-400 font-bold">✓ QR Attached</span>
                )}
              </div>
              {formData.qrBase64 && (
                <div className="mt-2 flex items-center gap-2 p-2 rounded-xl border border-white/10 bg-black/20 w-fit">
                  <img src={formData.qrBase64} alt="QR Preview" className="w-14 h-14 object-contain rounded-lg border border-white/20" />
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, qrBase64: "" })}
                    className="text-xs text-red-400 hover:underline cursor-pointer ml-2"
                  >
                    Remove QR
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                loading
                  ? "bg-stone-700 text-stone-400 cursor-not-allowed"
                  : "bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black shadow-lg shadow-emerald-500/20 active:scale-98"
              }`}
            >
              {loading ? "Submitting..." : "Submit Withdrawal Request ➔"}
            </button>
          </form>
        )}
      </div>

      {/* ── WITHDRAWAL HISTORY ── */}
      <div className={`rounded-3xl border overflow-hidden shadow-xl ${
        isDark ? "bg-[#111417] border-white/[0.08]" : "bg-white border-stone-200"
      }`}>
        <button
          onClick={() => setShowHistory(p => !p)}
          className={`w-full flex items-center justify-between p-4 sm:p-5 transition text-left cursor-pointer ${
            isDark ? "hover:bg-white/[0.02]" : "hover:bg-stone-50"
          }`}
        >
          <span className="text-sm sm:text-base font-bold">📋 Withdrawal History</span>
          <span className="text-xs text-stone-400">{showHistory ? "▲" : "▼"}</span>
        </button>

        {showHistory && (
          <div className={`border-t ${isDark ? "border-white/[0.06]" : "border-stone-100"}`}>
            {/* Filter Tabs */}
            <div className={`flex gap-1.5 p-3 border-b overflow-x-auto ${
              isDark ? "border-white/[0.06]" : "border-stone-100"
            }`}>
              {[
                { key: "all",      label: "All" },
                { key: "pending",  label: "⏳ Pending" },
                { key: "approved", label: "✅ Approved" },
                { key: "rejected", label: "❌ Rejected" },
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setHistoryFilter(tab.key)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all border ${
                    historyFilter === tab.key
                      ? "bg-emerald-500 text-black border-emerald-400"
                      : isDark
                        ? "bg-white/[0.04] text-stone-400 border-white/[0.08]"
                        : "bg-stone-100 text-stone-600 border-stone-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* List */}
            {filteredRequests.length === 0 ? (
              <p className="text-center text-stone-400 py-8 text-xs">
                No {historyFilter === "all" ? "" : historyFilter} requests yet
              </p>
            ) : (
              <div className={`divide-y ${isDark ? "divide-white/[0.04]" : "divide-stone-100"}`}>
                {filteredRequests.map(req => (
                  <div key={req._id} className="p-4 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-black">
                          {req.amount} <span className="text-xs text-purple-400 font-bold">PPC</span>
                        </p>
                        {req.ppcRateAtRequest > 0 && (
                          <p className="text-xs text-emerald-500 font-medium">
                            🔒 ₹{req.ppcRateAtRequest}/PPC → ₹{req.rupeeValueAtRequest?.toFixed(2)}
                          </p>
                        )}
                        <p className="text-[11px] text-stone-400 capitalize mt-0.5">
                          {req.paymentMethod?.replace("_", " ") || "—"} • {walletLabel(req.walletType)}
                        </p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                        req.status === "pending"
                          ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                          : req.status === "approved"
                            ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                            : "bg-red-500/15 text-red-400 border-red-500/30"
                      }`}>
                        {req.status?.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-[10px] text-stone-400">
                      {new Date(req.createdAt).toLocaleString("en-IN", {
                        day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
                      })}
                    </p>
                    {(req.utrNumber || req.transactionId) && (
                      <p className="text-xs text-emerald-400 font-mono mt-1">UTR / Ref: {req.utrNumber || req.transactionId}</p>
                    )}
                    {req.qrCodeUrl && (
                      <div className="pt-1.5">
                        <button
                          type="button"
                          onClick={() => setViewProofModal({ show: true, url: req.qrCodeUrl, req })}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${
                            isDark
                              ? "bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border-sky-500/30"
                              : "bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200"
                          }`}
                        >
                          <span>📷 View My QR Photo</span>
                        </button>
                      </div>
                    )}
                    {req.paymentProof && (
                      <div className="pt-1.5">
                        <button
                          type="button"
                          onClick={() => setViewProofModal({ show: true, url: req.paymentProof, req })}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${
                            isDark
                              ? "bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border-purple-500/30"
                              : "bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200"
                          }`}
                        >
                          <span>🖼️ View Payment Slip / Proof</span>
                        </button>
                      </div>
                    )}
                    {req.adminNote && (
                      <p className="text-xs text-stone-400 italic mt-1">Note: {req.adminNote}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── PAYMENT PROOF VIEWER MODAL ── */}
      <PaymentProofModal
        show={viewProofModal.show}
        onClose={() => setViewProofModal({ show: false, url: "", req: null })}
        url={viewProofModal.url}
        request={viewProofModal.req}
      />

    </div>
  )
}
