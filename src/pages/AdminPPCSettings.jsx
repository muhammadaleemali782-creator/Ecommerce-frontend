import { useState, useEffect } from "react"
import { useTheme } from "../context/ThemeContext"

const DIST_WALLET_PAGES = [
  { id: "dpc-dpm-dpq",    code: "01", label: "DPC / DPM / DPQ Counters",     sub: "Daily, Monthly, Quarterly & 4 Profits" },
  { id: "ppc-split",      code: "02", label: "PPC Value & Profit Split",     sub: "1 PPC Rate, 3-Way & User Sale %" },
  { id: "drp-rank",       code: "03", label: "DRP & Rank Conversion Rules",  sub: "DS DRP Rate, Rank & Weekly Rules" },
  { id: "closing-salary", code: "04", label: "Closing Pool & Monthly Salary",sub: "Distribution Closing & Payout Day" },
  { id: "levels",         code: "05", label: "Level Hierarchies & Rewards",  sub: "Distributor & Direct Seller Ranks" },
  { id: "company-wallet", code: "06", label: "Company Unclaimed Wallet",     sub: "Unclaimed PPC Slots & Ledger" },
]

export default function AdminPPCSettings() {
  const { isDark } = useTheme()
  const [activePage, setActivePage] = useState("dpc-dpm-dpq")
  const [loading, setLoading] = useState(false)
  const [settings, setSettings] = useState(null)
  const [message, setMessage] = useState({ type: "", text: "" })
  
  const [formData, setFormData] = useState({
    basePPCValue: "",
    equalThreeWaySplit: true,
    directRate: "",
    parentRate: "",
    distributorRate: "",
    userOrderDirectRate: "",
    userOrderDistributorRate: "",
    minimumWithdrawal: "",
    salaryPayoutDay: 1,
    drpDefaultType: "percent",
    drpDefaultValue: 10,
    dsUpgradeOrderPPC: 10,
    superDsUpgradeOrderPPC: 100,
    distributorUpgradeOrderPPC: 1000,
    weeklyMaintainEnabled: true,
    weeklyMaintainSuperDSPPC: 50,
    weeklyMaintainDistributorPPC: 500,
    reUpgradeSuperDSPPC: 150,
    reUpgradeDistributorPPC: 1500,
    rankCooldownDays: 7,
    allowAnyUserCreateUser: true,
    allowAnyUserCreateDS: true,
    vendorFeatureEnabled: true,
  })
  const [weeklyCheckBusy, setWeeklyCheckBusy] = useState(false)
  const [companyAccount, setCompanyAccount] = useState(null)
  const [distWallet, setDistWallet] = useState(null)
  const [closingBusy, setClosingBusy] = useState(false)

  // ✅ Dynamic Level Hierarchies
  const [distLevels, setDistLevels] = useState([
    { level: 0, name: "Distributor", threshold: 0, reward: "" },
    { level: 1, name: "Senior Distributor", threshold: 100, reward: "🎁 ₹500 bonus credit" },
    { level: 2, name: "Gold Distributor", threshold: 500, reward: "🎁 ₹1500 bonus credit" },
    { level: 3, name: "Platinum Distributor", threshold: 1000, reward: "🎁 ₹3000 + free kit" },
    { level: 4, name: "Diamond Distributor", threshold: 5000, reward: "🎁 ₹10000 + trip" },
  ])

  const [sellerLevels, setSellerLevels] = useState([
    { level: 0, name: "Seller", threshold: 0, reward: "" },
    { level: 1, name: "Silver Seller", threshold: 50, reward: "🎁 ₹250 bonus credit" },
    { level: 2, name: "Gold Seller", threshold: 200, reward: "🎁 ₹750 bonus credit" },
    { level: 3, name: "Platinum Seller", threshold: 500, reward: "🎁 ₹1500 + free kit" },
    { level: 4, name: "Diamond Seller", threshold: 2000, reward: "🎁 ₹5000 + trip" },
  ])
  
  const [salaryPayoutBusy, setSalaryPayoutBusy] = useState(false)
  
  useEffect(() => {
    fetchSettings()
  }, [])
  
  const fetchSettings = async () => {
    try {
      const token = localStorage.getItem("token")
      if (!token) return
      
      const [res, compRes, dwRes] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL}/api/ppc-settings`, {
          headers: { "Authorization": `Bearer ${token}` }
        }),
        fetch(`${import.meta.env.VITE_API_URL}/api/ppc-settings/company-account`, {
          headers: { "Authorization": `Bearer ${token}` }
        }).catch(() => null),
        fetch(`${import.meta.env.VITE_API_URL}/api/ppc-settings/distribution-wallet`, {
          headers: { "Authorization": `Bearer ${token}` }
        }).catch(() => null),
      ])

      if (dwRes && dwRes.ok) {
        const dwData = await dwRes.json()
        if (dwData?.success) setDistWallet(dwData)
      }

      if (compRes && compRes.ok) {
        const compData = await compRes.json()
        if (compData?.success) {
          const groupedMap = new Map()
          const groupedLedger = []
          for (const item of (compData.ledger || [])) {
            const ordId = item.orderId?._id || item.orderId
            if (ordId) {
              const k = String(ordId)
              const prev = groupedMap.get(k)
              if (!prev) {
                const entry = { ...item, slotCount: 1, positionType: `Order #${k.slice(-6)} (1 slot)` }
                groupedMap.set(k, entry)
                groupedLedger.push(entry)
              } else {
                prev.rupeeValue = Math.round(((prev.rupeeValue || 0) + (item.rupeeValue || 0)) * 100) / 100
                prev.slotCount += 1
                prev.positionType = `Order #${k.slice(-6)} (${prev.slotCount} unclaimed slots)`
              }
            } else {
              groupedLedger.push(item)
            }
          }
          setCompanyAccount({ ...compData, ledger: groupedLedger })
        }
      }
      
      if (res.ok) {
        const data = await res.json()
        setSettings(data)
        setFormData({
          basePPCValue:             data.basePPCValue || "",
          equalThreeWaySplit:       data.equalThreeWaySplit !== false,
          directRate:               data.distributionRates?.direct || "",
          parentRate:               data.distributionRates?.parent || "",
          distributorRate:          data.distributionRates?.distributor || "",
          userOrderDirectRate:      data.userOrderDistributionRates?.directSeller ?? 50,
          userOrderDistributorRate: data.userOrderDistributionRates?.distributor  ?? 50,
          minimumWithdrawal:        data.minimumWithdrawal || "",
          salaryPayoutDay:          data.salaryPayoutDay ?? 1,
          drpDefaultType:           data.drpDefaultType || "percent",
          drpDefaultValue:          data.drpDefaultValue ?? 10,
          dsUpgradeOrderPPC:          data.rankRules?.dsUpgradeOrderPPC ?? 10,
          superDsUpgradeOrderPPC:     data.rankRules?.superDsUpgradeOrderPPC ?? 100,
          distributorUpgradeOrderPPC: data.rankRules?.distributorUpgradeOrderPPC ?? 1000,
          weeklyMaintainEnabled:      data.rankRules?.weeklyMaintainEnabled !== false,
          weeklyMaintainSuperDSPPC:   data.rankRules?.weeklyMaintainSuperDSPPC ?? 50,
          weeklyMaintainDistributorPPC: data.rankRules?.weeklyMaintainDistributorPPC ?? 500,
          reUpgradeSuperDSPPC:        data.rankRules?.reUpgradeSuperDSPPC ?? 150,
          reUpgradeDistributorPPC:  data.rankRules?.reUpgradeDistributorPPC ?? 1500,
          rankCooldownDays:           data.rankRules?.rankCooldownDays ?? 7,
          allowAnyUserCreateUser:     data.creationControls?.allowAnyUserCreateUser !== false,
          allowAnyUserCreateDS:       data.creationControls?.allowAnyUserCreateDS !== false,
          vendorFeatureEnabled:       data.creationControls?.vendorFeatureEnabled !== false,
        })

        // Parse distributor levels
        const distThresholds = data.levelUpThresholds || { level1: 100, level2: 500, level3: 1000, level4: 5000 }
        const distNames = data.levelNames || { level0: "Distributor", level1: "Senior Distributor", level2: "Gold Distributor", level3: "Platinum Distributor", level4: "Diamond Distributor" }
        const distRewards = data.levelRewards || { level1: "🎁 ₹500 bonus credit", level2: "🎁 ₹1500 bonus credit", level3: "🎁 ₹3000 + free kit", level4: "🎁 ₹10000 + trip" }

        const distNums = Array.from(new Set([
          ...Object.keys(distThresholds).map(k => parseInt(k.replace("level", ""))),
          ...Object.keys(distNames).map(k => parseInt(k.replace("level", ""))),
          ...Object.keys(distRewards).map(k => parseInt(k.replace("level", "")))
        ])).filter(n => !isNaN(n)).sort((a, b) => a - b)

        if (!distNums.includes(0)) distNums.unshift(0)
        if (distNums.length === 1) [1, 2, 3, 4].forEach(n => distNums.push(n))

        setDistLevels(distNums.map(n => ({
          level: n,
          name: distNames[`level${n}`] || (n === 0 ? "Distributor" : `Level ${n}`),
          threshold: n === 0 ? 0 : (distThresholds[`level${n}`] ?? ""),
          reward: n === 0 ? "" : (distRewards[`level${n}`] ?? "")
        })))

        // Parse seller levels
        const sThresholds = data.sellerLevelUpThresholds || { level1: 50, level2: 200, level3: 500, level4: 2000 }
        const sNames = data.sellerLevelNames || { level0: "Seller", level1: "Silver Seller", level2: "Gold Seller", level3: "Platinum Seller", level4: "Diamond Seller" }
        const sRewards = data.sellerLevelRewards || { level1: "🎁 ₹250 bonus credit", level2: "🎁 ₹750 bonus credit", level3: "🎁 ₹1500 + free kit", level4: "🎁 ₹5000 + trip" }

        const sNums = Array.from(new Set([
          ...Object.keys(sThresholds).map(k => parseInt(k.replace("level", ""))),
          ...Object.keys(sNames).map(k => parseInt(k.replace("level", ""))),
          ...Object.keys(sRewards).map(k => parseInt(k.replace("level", "")))
        ])).filter(n => !isNaN(n)).sort((a, b) => a - b)

        if (!sNums.includes(0)) sNums.unshift(0)
        if (sNums.length === 1) [1, 2, 3, 4].forEach(n => sNums.push(n))

        setSellerLevels(sNums.map(n => ({
          level: n,
          name: sNames[`level${n}`] || (n === 0 ? "Seller" : `Level ${n}`),
          threshold: n === 0 ? 0 : (sThresholds[`level${n}`] ?? ""),
          reward: n === 0 ? "" : (sRewards[`level${n}`] ?? "")
        })))
      }
      
    } catch (err) {
      console.error("Fetch settings error:", err)
    }
  }

  // ✅ Dynamic Level Helpers
  const addDistLevel = () => {
    setDistLevels(prev => {
      const maxLvl = prev.reduce((m, l) => Math.max(m, l.level), 0)
      const nextLvl = maxLvl + 1
      return [
        ...prev,
        {
          level: nextLvl,
          name: `Level ${nextLvl} Distributor`,
          threshold: "",
          reward: `🎁 ₹${(nextLvl * 2500)} bonus credit`
        }
      ]
    })
  }

  const removeDistLevel = (lvlNum) => {
    if (lvlNum <= 1) return
    setDistLevels(prev => prev.filter(l => l.level !== lvlNum))
  }

  const updateDistLevel = (lvlNum, field, value) => {
    setDistLevels(prev => prev.map(l => l.level === lvlNum ? { ...l, [field]: value } : l))
  }

  const addSellerLevel = () => {
    setSellerLevels(prev => {
      const maxLvl = prev.reduce((m, l) => Math.max(m, l.level), 0)
      const nextLvl = maxLvl + 1
      return [
        ...prev,
        {
          level: nextLvl,
          name: `Level ${nextLvl} Seller`,
          threshold: "",
          reward: `🎁 ₹${(nextLvl * 1000)} bonus credit`
        }
      ]
    })
  }

  const removeSellerLevel = (lvlNum) => {
    if (lvlNum <= 1) return
    setSellerLevels(prev => prev.filter(l => l.level !== lvlNum))
  }

  const updateSellerLevel = (lvlNum, field, value) => {
    setSellerLevels(prev => prev.map(l => l.level === lvlNum ? { ...l, [field]: value } : l))
  }
  
  const handleRunSalaryPayout = async () => {
    if (!window.confirm("Kya aap sabhi eligible qualified users ko is mahine ki lifetime salary abhi distribute karna chahte hain?")) return
    try {
      setSalaryPayoutBusy(true)
      const token = localStorage.getItem("token")
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/ppc-settings/run-salary-payout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      if (res.ok && data.success) {
        alert(`✅ Lifetime Salary Payout Success!\nMonth: ${data.month}\nUsers Credited: ${data.creditedCount}\nTotal Amount: ₹${data.totalAmountCredited?.toLocaleString("en-IN")}`)
        fetchSettings()
      } else {
        alert(`❌ ${data.message || data.error || "Payout run failed"}`)
      }
    } catch (e) {
      alert(`Error: ${e.message}`)
    } finally {
      setSalaryPayoutBusy(false)
    }
  }

  const handleRunWeeklyCheck = async () => {
    if (!window.confirm("Kya aap abhi sabhi Super DS aur Distributors ka weekly PPC check chalana chahte hain?")) return
    try {
      setWeeklyCheckBusy(true)
      const token = localStorage.getItem("token")
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/ppc-settings/run-weekly-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ force: true })
      })
      const data = await res.json()
      if (res.ok && data.success) {
        alert(`✅ Weekly Check Complete!\nChecked: ${data.checked}\nMaintained: ${data.maintained}\nDemoted: ${data.demoted}`)
      } else {
        alert(`❌ ${data.message || "Weekly check failed"}`)
      }
    } catch (e) {
      alert(`Error: ${e.message}`)
    } finally {
      setWeeklyCheckBusy(false)
    }
  }
  
  const handleSubmit = async (e) => {
    e.preventDefault()
    
    try {
      setLoading(true)
      setMessage({ type: "", text: "" })
      
      const token = localStorage.getItem("token")
      if (!token) {
        setMessage({ type: "error", text: "Unauthorized" })
        setLoading(false)
        return
      }
      
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/ppc-settings/update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          basePPCValue: formData.basePPCValue,
          equalThreeWaySplit: Boolean(formData.equalThreeWaySplit),
          salaryPayoutDay: Number(formData.salaryPayoutDay) || 1,
          distributionRates: {
            direct:      formData.directRate,
            parent:      formData.parentRate,
            distributor: formData.distributorRate
          },
          // ⭐ NEW — user's own sale split (no seller in between)
          userOrderDistributionRates: {
            directSeller: formData.userOrderDirectRate,
            distributor:  formData.userOrderDistributorRate
          },
          minimumWithdrawal: formData.minimumWithdrawal,
          levelUpThresholds: Object.fromEntries(
            distLevels.filter(l => l.level > 0).map(l => [`level${l.level}`, Number(l.threshold) || 0])
          ),
          levelNames: Object.fromEntries(
            distLevels.map(l => [`level${l.level}`, l.name || `Level ${l.level}`])
          ),
          levelRewards: Object.fromEntries(
            distLevels.filter(l => l.level > 0).map(l => [`level${l.level}`, l.reward || ""])
          ),
          sellerLevelUpThresholds: Object.fromEntries(
            sellerLevels.filter(l => l.level > 0).map(l => [`level${l.level}`, Number(l.threshold) || 0])
          ),
          sellerLevelNames: Object.fromEntries(
            sellerLevels.map(l => [`level${l.level}`, l.name || `Level ${l.level}`])
          ),
          sellerLevelRewards: Object.fromEntries(
            sellerLevels.filter(l => l.level > 0).map(l => [`level${l.level}`, l.reward || ""])
          ),
          // Backward compatibility mirroring for user wallet settings
          userWalletLevelUpThresholds: Object.fromEntries(
            sellerLevels.filter(l => l.level > 0).map(l => [`level${l.level}`, Number(l.threshold) || 0])
          ),
          userWalletLevelNames: Object.fromEntries(
            sellerLevels.map(l => [`level${l.level}`, l.name || `Level ${l.level}`])
          ),
          userWalletLevelRewards: Object.fromEntries(
            sellerLevels.filter(l => l.level > 0).map(l => [`level${l.level}`, l.reward || ""])
          ),
          drpDefaultType: formData.drpDefaultType,
          drpDefaultValue: Number(formData.drpDefaultValue) || 0,
          rankRules: {
            dsUpgradeOrderPPC: Number(formData.dsUpgradeOrderPPC) || 10,
            superDsUpgradeOrderPPC: Number(formData.superDsUpgradeOrderPPC) || 100,
            distributorUpgradeOrderPPC: Number(formData.distributorUpgradeOrderPPC) || 1000,
            weeklyMaintainEnabled: Boolean(formData.weeklyMaintainEnabled),
            weeklyMaintainSuperDSPPC: Number(formData.weeklyMaintainSuperDSPPC) || 50,
            weeklyMaintainDistributorPPC: Number(formData.weeklyMaintainDistributorPPC) || 500,
            reUpgradeSuperDSPPC: Number(formData.reUpgradeSuperDSPPC) || 150,
            reUpgradeDistributorPPC: Number(formData.reUpgradeDistributorPPC) || 1500,
            rankCooldownDays: Math.max(1, Number(formData.rankCooldownDays) || 7),
          },
          creationControls: {
            allowAnyUserCreateUser: Boolean(formData.allowAnyUserCreateUser),
            allowAnyUserCreateDS: Boolean(formData.allowAnyUserCreateDS),
            vendorFeatureEnabled: Boolean(formData.vendorFeatureEnabled),
          },
        })
      })
      
      const data = await res.json()
      
      if (res.ok) {
        setMessage({ type: "success", text: "PPC settings updated successfully!" })
        setSettings(data.settings)
      } else {
        setMessage({ type: "error", text: data.message || "Failed to update" })
      }
      
    } catch (err) {
      console.error("Update error:", err)
      setMessage({ type: "error", text: "Failed to update settings" })
    } finally {
      setLoading(false)
    }
  }

  const handleRunDistributionClosing = async () => {
    if (!window.confirm("Distribute open Royalty Closing Pool to active Distributors now?")) return
    try {
      setClosingBusy(true)
      const token = localStorage.getItem("token")
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/royalty/disburse`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({})
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.message || "Closing failed")
      alert(d.message || "Closing distributed!")
      fetchSettings()
    } catch (err) {
      alert(err.message)
    } finally {
      setClosingBusy(false)
    }
  }
  
  return (
    <div className={`space-y-6 select-none max-w-5xl mx-auto transition-colors duration-200 ${
      isDark ? "text-white" : "text-stone-900"
    }`}>
      
      {/* ── HEADER ── */}
      <div className={`p-5 sm:p-6 rounded-3xl border transition-colors flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
        isDark ? "bg-[#121814] border-white/[0.08]" : "bg-white border-stone-200 shadow-sm"
      }`}>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-[#fbbf24]/10 text-amber-600 dark:text-[#fbbf24] border border-blue-500/20 text-[9.5px] font-black uppercase tracking-widest font-mono">
              ✦ COMMISSION & LEVEL ENGINE
            </span>
          </div>
          <h1 className={`text-xl sm:text-2xl font-black uppercase tracking-tight ${
            isDark ? "text-white" : "text-stone-900"
          }`}>
            Distribution Wallet
          </h1>
          <p className={`text-xs font-medium mt-0.5 ${
            isDark ? "text-stone-400" : "text-stone-600"
          }`}>
            Har module (DPC / DPM / DPQ, PPC Value &amp; Split, DRP &amp; Rank Rules, Closing &amp; Salary, Levels, Company Wallet) ko alag-alag page me organize kiya gaya hai.
          </p>
        </div>
      </div>

      {/* SUB-PAGE DIRECTORY NAVIGATION */}
      <div className={`p-3 rounded-2xl border ${
        isDark ? "bg-[#0d120f] border-white/[0.08]" : "bg-white border-stone-200 shadow-sm"
      }`}>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {DIST_WALLET_PAGES.map(pg => {
            const active = activePage === pg.id
            return (
              <button
                key={pg.id}
                type="button"
                onClick={() => setActivePage(pg.id)}
                className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? isDark
                      ? "bg-amber-500/15 border-amber-400/50 text-amber-300 shadow-sm"
                      : "bg-amber-50 border-amber-400 text-amber-900 shadow-sm"
                    : isDark
                      ? "bg-white/[0.02] border-white/[0.06] text-stone-300 hover:bg-white/[0.06]"
                      : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`text-[9px] font-mono font-black px-1.5 py-0.5 rounded ${
                    active ? "bg-amber-500 text-black" : isDark ? "bg-white/10 text-stone-400" : "bg-stone-200 text-stone-600"
                  }`}>
                    {pg.code}
                  </span>
                </div>
                <div className="text-[11px] font-black leading-tight mt-1.5">{pg.label}</div>
                <div className={`text-[9.5px] leading-tight mt-0.5 ${isDark ? "text-stone-400" : "text-stone-500"}`}>
                  {pg.sub}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {activePage === "dpc-dpm-dpq" && !distWallet && (
        <div className={`p-6 rounded-2xl border text-center text-xs font-mono ${
          isDark ? "bg-[#111713] border-white/[0.08] text-stone-400" : "bg-white border-stone-200 text-stone-500"
        }`}>
          Loading DPC / DPM / DPQ qualification counters...
        </div>
      )}

      {/* DISTRIBUTION WALLET (DPC / DPM / DPQ) & CLOSING */}
      {activePage === "dpc-dpm-dpq" && distWallet && (
        <div className={`p-5 sm:p-6 rounded-3xl border space-y-5 ${
          isDark ? "bg-[#111713] border-amber-500/25" : "bg-white border-amber-200 shadow-sm"
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-mono font-black uppercase tracking-widest text-amber-500">
                DISTRIBUTION WALLET (DPC / DPM / DPQ) & CLOSING
              </div>
              <h2 className="text-base sm:text-lg font-black mt-0.5">
                Qualification Point Counters & Distribution Per Closing
              </h2>
            </div>
            <button
              type="button"
              disabled={closingBusy}
              onClick={handleRunDistributionClosing}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50 shrink-0"
            >
              {closingBusy ? "Closing..." : "Run Distribution Closing"}
            </button>
          </div>

          {/* DPC / DPM / DPQ Qualification Counters */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { code: "DPC", title: "Daily Point Counter (Today IST)", data: distWallet.counters?.dpc, border: "border-emerald-500/30", badge: "text-emerald-400" },
              { code: "DPM", title: "Monthly Point Counter (This Month)", data: distWallet.counters?.dpm, border: "border-sky-500/30", badge: "text-sky-400" },
              { code: "DPQ", title: `Quarterly Point Counter (Q${distWallet.windows?.currentQuarter || 1})`, data: distWallet.counters?.dpq, border: "border-purple-500/30", badge: "text-purple-400" },
            ].map(item => (
              <div key={item.code} className={`p-4 rounded-2xl border space-y-2 ${
                isDark ? `bg-black/35 ${item.border}` : `bg-stone-50 ${item.border}`
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded-full bg-white/10 ${item.badge}`}>
                    {item.code}
                  </span>
                  <span className="text-[11px] font-mono text-stone-400">
                    {item.data?.orders || 0} confirmed orders
                  </span>
                </div>
                <div className="text-xl sm:text-2xl font-black font-mono">
                  {(item.data?.totalPPC || 0).toLocaleString("en-IN")} <span className="text-xs font-bold text-amber-400">PPC Pts</span>
                </div>
                <div className="text-[11px] font-mono text-stone-400 flex justify-between">
                  <span>Turnover: &#8377;{(item.data?.salesRupees || 0).toLocaleString("en-IN")}</span>
                  <span>Pool Est: &#8377;{(item.data?.royaltyPoolEstimateRupees || 0).toLocaleString("en-IN")}</span>
                </div>
                <p className="text-[10px] text-stone-400">{item.title}</p>
              </div>
            ))}
          </div>

          {/* 4 Profit Heads & Closing Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className={`p-3.5 rounded-2xl border ${isDark ? "bg-emerald-500/10 border-emerald-500/25" : "bg-emerald-50 border-emerald-200"}`}>
              <div className="text-[10px] font-mono font-black uppercase text-emerald-500">1. Direct Retail Profit</div>
              <div className="text-lg font-black font-mono mt-1">&#8377;{(distWallet.counters?.dpm?.directRetailProfit || 0).toLocaleString("en-IN")}</div>
              <div className="text-[10.5px] text-stone-400 mt-0.5">
                Rate: {distWallet.rates?.drpDefaultType === "fixed" ? `\u20B9${distWallet.rates?.drpDefaultValue} fixed` : `${distWallet.rates?.drpDefaultValue ?? 10}%`} · Today: &#8377;{(distWallet.counters?.dpc?.directRetailProfit || 0).toLocaleString("en-IN")}
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isDark ? "bg-sky-500/10 border-sky-500/25" : "bg-sky-50 border-sky-200"}`}>
              <div className="text-[10px] font-mono font-black uppercase text-sky-500">2. Direct Selling Profit</div>
              <div className="text-lg font-black font-mono mt-1">&#8377;{(distWallet.counters?.dpm?.directSellingProfit || 0).toLocaleString("en-IN")}</div>
              <div className="text-[10.5px] text-stone-400 mt-0.5">
                Slot 1 Share: {distWallet.rates?.equalThreeWaySplit ? "33.34%" : `${distWallet.rates?.distributionRates?.direct || 50}%`} · Today: &#8377;{(distWallet.counters?.dpc?.directSellingProfit || 0).toLocaleString("en-IN")}
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isDark ? "bg-indigo-500/10 border-indigo-500/25" : "bg-indigo-50 border-indigo-200"}`}>
              <div className="text-[10px] font-mono font-black uppercase text-indigo-400">3. Direct Team Profit</div>
              <div className="text-lg font-black font-mono mt-1">&#8377;{(distWallet.counters?.dpm?.directTeamProfit || 0).toLocaleString("en-IN")}</div>
              <div className="text-[10.5px] text-stone-400 mt-0.5">
                Slot 2 Share: {distWallet.rates?.equalThreeWaySplit ? "33.33%" : `${distWallet.rates?.distributionRates?.parent || 25}%`} · Today: &#8377;{(distWallet.counters?.dpc?.directTeamProfit || 0).toLocaleString("en-IN")}
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isDark ? "bg-purple-500/10 border-purple-500/25" : "bg-purple-50 border-purple-200"}`}>
              <div className="text-[10px] font-mono font-black uppercase text-purple-400">4. Distributorship Profit</div>
              <div className="text-lg font-black font-mono mt-1">&#8377;{(distWallet.counters?.dpm?.distributorshipProfit || 0).toLocaleString("en-IN")}</div>
              <div className="text-[10.5px] text-stone-400 mt-0.5">
                Slot 3: {distWallet.rates?.equalThreeWaySplit ? "33.33%" : `${distWallet.rates?.distributionRates?.distributor || 25}%`} + Open Closing Pool: &#8377;{(distWallet.closing?.openCyclePoolRupees || 0).toLocaleString("en-IN")}
              </div>
            </div>
          </div>

          <div className={`p-3 rounded-xl border text-[11px] font-mono flex flex-wrap items-center justify-between gap-2 ${
            isDark ? "bg-black/30 border-white/10 text-stone-300" : "bg-stone-50 border-stone-200 text-stone-700"
          }`}>
            <span>Closing Payout Day: <strong>{distWallet.rates?.salaryPayoutDay || 1} of Month</strong> | Open Closing Cycle: <strong>{distWallet.closing?.openCycleTotalPPC || 0} PPC</strong> (&#8377;{(distWallet.closing?.openCyclePoolRupees || 0).toLocaleString("en-IN")})</span>
            <span>All-Time Vendor Base Settled: <strong>&#8377;{(distWallet.counters?.allTime?.vendorPayoutRupees || 0).toLocaleString("en-IN")}</strong> | Last Closing: <strong>{distWallet.closing?.lastDistributedAt ? new Date(distWallet.closing.lastDistributedAt).toLocaleDateString("en-IN") : "Not closed yet"}</strong></span>
          </div>
        </div>
      )}

      {/* ── DISTRIBUTION QUICK CARDS ── */}
      {activePage === "dpc-dpm-dpq" && (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className={`p-4 rounded-2xl border transition-colors ${
          isDark ? "bg-[#111713] border-emerald-500/30" : "bg-white border-emerald-300 shadow-sm"
        }`}>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">💚</span>
            <h3 className="font-bold text-xs text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Direct Seller</h3>
          </div>
          <p className={`text-xs ${isDark ? "text-stone-400" : "text-stone-600"}`}>
            Receives <span className={`font-black ${isDark ? "text-white" : "text-stone-900"}`}>{formData.directRate || 50}%</span> of generated PPC value
          </p>
        </div>

        <div className={`p-4 rounded-2xl border transition-colors ${
          isDark ? "bg-[#111713] border-sky-500/30" : "bg-white border-sky-300 shadow-sm"
        }`}>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">💙</span>
            <h3 className="font-bold text-xs text-sky-600 dark:text-sky-400 uppercase tracking-wider">Parent Seller</h3>
          </div>
          <p className={`text-xs ${isDark ? "text-stone-400" : "text-stone-600"}`}>
            Receives <span className={`font-black ${isDark ? "text-white" : "text-stone-900"}`}>{formData.parentRate || 25}%</span> of generated PPC value
          </p>
        </div>

        <div className={`p-4 rounded-2xl border transition-colors ${
          isDark ? "bg-[#111713] border-purple-500/30" : "bg-white border-purple-300 shadow-sm"
        }`}>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">💜</span>
            <h3 className="font-bold text-xs text-purple-600 dark:text-purple-400 uppercase tracking-wider">Distributor</h3>
          </div>
          <p className={`text-xs ${isDark ? "text-stone-400" : "text-stone-600"}`}>
            Receives <span className={`font-black ${isDark ? "text-white" : "text-stone-900"}`}>{formData.distributorRate || 25}%</span> of generated PPC value
          </p>
        </div>
      </div>
      )}

      {/* ── SETTINGS FORM ── */}
      {["ppc-split", "drp-rank", "closing-salary", "levels"].includes(activePage) && (
      <div className={`rounded-3xl border p-5 sm:p-7 shadow-xl ${
        isDark ? "bg-[#111713] border-white/[0.08]" : "bg-white border-stone-200"
      }`}>
        <div className="text-[10px] font-mono font-black uppercase tracking-widest text-amber-500 mb-1">
          PAGE {DIST_WALLET_PAGES.find(p => p.id === activePage)?.code} &middot; {DIST_WALLET_PAGES.find(p => p.id === activePage)?.label}
        </div>
        <h2 className={`text-lg font-black uppercase tracking-tight mb-4 flex items-center gap-2 ${
          isDark ? "text-white" : "text-stone-900"
        }`}>
          <span>⚙️</span> Financial & Threshold Parameters
        </h2>

        {message.text && (
          <div className={`p-4 rounded-2xl mb-6 text-xs font-bold border flex items-center gap-2 ${
            message.type === "success"
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
              : "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30"
          }`}>
            <span>{message.type === "success" ? "✅" : "❌"}</span>
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          
          {/* Section 1: Base PPC & Withdrawal */}
          {activePage === "ppc-split" && (
          <div className={`p-5 rounded-2xl border space-y-4 ${
            isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
          }`}>
            <h3 className={`text-sm font-black uppercase tracking-wider flex items-center gap-2 ${
              isDark ? "text-white" : "text-stone-900"
            }`}>
              <span className="text-blue-500">💰</span> Base PPC Valuation & Payout Constraints
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={`block text-[11px] font-mono font-bold uppercase tracking-wider mb-1.5 ${
                  isDark ? "text-stone-400" : "text-stone-600"
                }`}>
                  1 PPC Value (₹) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.basePPCValue}
                  onChange={(e) => setFormData({ ...formData, basePPCValue: e.target.value })}
                  required
                  className={`w-full px-4 py-2.5 font-mono font-bold border rounded-xl focus:outline-none ${
                    isDark ? "bg-[#121814] text-white border-white/10 focus:border-[#fbbf24]" : "bg-white text-stone-900 border-stone-300 focus:border-blue-500 shadow-sm"
                  }`}
                  placeholder="40"
                />
                <p className="text-[10px] text-stone-400 mt-1">Base rupee exchange value per PPC point</p>
              </div>

              <div>
                <label className={`block text-[11px] font-mono font-bold uppercase tracking-wider mb-1.5 ${
                  isDark ? "text-stone-400" : "text-stone-600"
                }`}>
                  Minimum Withdrawal Limit (PPC) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={formData.minimumWithdrawal}
                  onChange={(e) => setFormData({ ...formData, minimumWithdrawal: e.target.value })}
                  required
                  className={`w-full px-4 py-2.5 font-mono font-bold border rounded-xl focus:outline-none ${
                    isDark ? "bg-[#121814] text-white border-white/10 focus:border-[#fbbf24]" : "bg-white text-stone-900 border-stone-300 focus:border-blue-500 shadow-sm"
                  }`}
                  placeholder="1"
                />
                <p className="text-[10px] text-stone-400 mt-1">Minimum PPC required for user/distributor to request withdrawal (e.g. 1 PPC)</p>
              </div>
            </div>
          </div>
          )}

          {/* Section: Monthly Lifetime Salary Payout & Closing Pool */}
          {activePage === "closing-salary" && (
          <>
          {distWallet && (
            <div className={`p-5 rounded-2xl border space-y-3 ${
              isDark ? "bg-black/40 border-amber-500/25" : "bg-amber-50/50 border-amber-200"
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className={`text-sm font-black uppercase tracking-wider ${
                    isDark ? "text-amber-300" : "text-amber-900"
                  }`}>
                    Distribution Closing Cycle Pool
                  </h3>
                  <p className={`text-xs mt-0.5 ${isDark ? "text-stone-400" : "text-stone-600"}`}>
                    Open Cycle: <strong>{distWallet.closing?.openCycleTotalPPC || 0} PPC</strong> (&#8377;{(distWallet.closing?.openCyclePoolRupees || 0).toLocaleString("en-IN")}) | Last Closing: <strong>{distWallet.closing?.lastDistributedAt ? new Date(distWallet.closing.lastDistributedAt).toLocaleDateString("en-IN") : "Not closed yet"}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={closingBusy}
                  onClick={handleRunDistributionClosing}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {closingBusy ? "Closing..." : "Run Distribution Closing"}
                </button>
              </div>
            </div>
          )}
          <div className={`p-5 rounded-2xl border space-y-4 ${
            isDark ? "bg-black/40 border-purple-500/20" : "bg-purple-50/50 border-purple-200"
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className={`text-sm font-black uppercase tracking-wider flex items-center gap-2 ${
                  isDark ? "text-white" : "text-stone-900"
                }`}>
                  <span className="text-purple-400">📅</span> Lifetime Monthly Salary Payout
                </h3>
                <p className={`text-xs mt-1 ${isDark ? "text-stone-400" : "text-stone-600"}`}>
                  Jinhone level complete karke claim kiya hai, unko har mahine is date ko automatic lifetime salary wallet me add hogi.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRunSalaryPayout}
                disabled={salaryPayoutBusy}
                className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                  salaryPayoutBusy
                    ? "bg-purple-700/50 text-purple-300 cursor-not-allowed"
                    : "bg-purple-600 hover:bg-purple-500 active:scale-95 text-white shadow-md shadow-purple-600/30"
                }`}
              >
                {salaryPayoutBusy ? "Processing..." : "🚀 Run Salary Payout Now"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className={`block text-[11px] font-mono font-bold uppercase tracking-wider mb-1.5 ${
                  isDark ? "text-stone-400" : "text-stone-600"
                }`}>
                  Monthly Payout Day (1 se 28) <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="28"
                    value={formData.salaryPayoutDay}
                    onChange={(e) => setFormData({ ...formData, salaryPayoutDay: e.target.value })}
                    required
                    className={`w-full px-4 py-2.5 font-mono font-bold border rounded-xl focus:outline-none ${
                      isDark ? "bg-[#121814] text-white border-white/10 focus:border-purple-400" : "bg-white text-stone-900 border-stone-300 focus:border-purple-500 shadow-sm"
                    }`}
                    placeholder="1"
                  />
                  <span className={`text-xs font-bold whitespace-nowrap ${isDark ? "text-stone-400" : "text-stone-500"}`}>
                    tareekh ko
                  </span>
                </div>
                <p className="text-[10px] text-stone-400 mt-1">Aap jo bhi tareekh choose karenge, har mahine usi din salary credit hogi</p>
              </div>

              {settings?.lastSalaryPayoutMonth && (
                <div className={`p-3 rounded-xl border flex flex-col justify-center ${
                  isDark ? "bg-white/[0.02] border-white/[0.06]" : "bg-white border-stone-200"
                }`}>
                  <span className="text-[10px] uppercase font-mono tracking-wider text-stone-400">Last Payout Processed Month</span>
                  <span className="text-sm font-mono font-bold text-purple-400 mt-1">
                    ✅ {settings.lastSalaryPayoutMonth}
                  </span>
                </div>
              )}
            </div>
          </div>
          </>
          )}

          {/* Section 2: Distribution Rates */}
          {activePage === "ppc-split" && (
          <>
          <div className={`p-5 rounded-2xl border space-y-4 ${
            isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
          }`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={`text-sm font-black uppercase tracking-wider flex items-center gap-2 ${
                isDark ? "text-white" : "text-stone-900"
              }`}>
                <span className="text-emerald-500">📊</span> 3-Way PPC Split (Closest 2 Super DS + Distributor → Missing = Company Account)
              </h3>
              <label className="flex items-center gap-2 text-xs font-black text-emerald-500 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(formData.equalThreeWaySplit)}
                  onChange={e => setFormData({ ...formData, equalThreeWaySplit: e.target.checked })}
                />
                <span>Equal 3-Way (1/3 + 1/3 + 1/3 e.g. 10/10/10)</span>
              </label>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1.5">
                  Direct Seller (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={formData.directRate}
                  onChange={(e) => setFormData({ ...formData, directRate: e.target.value })}
                  required
                  className={`w-full px-3.5 py-2.5 font-bold border rounded-xl focus:outline-none ${
                    isDark ? "bg-[#121814] text-white border-emerald-500/30 focus:border-emerald-400" : "bg-white text-stone-900 border-emerald-300 focus:border-emerald-500 shadow-sm"
                  }`}
                  placeholder="50"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400 mb-1.5">
                  Parent Seller (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={formData.parentRate}
                  onChange={(e) => setFormData({ ...formData, parentRate: e.target.value })}
                  required
                  className={`w-full px-3.5 py-2.5 font-bold border rounded-xl focus:outline-none ${
                    isDark ? "bg-[#121814] text-white border-sky-500/30 focus:border-sky-400" : "bg-white text-stone-900 border-sky-300 focus:border-sky-500 shadow-sm"
                  }`}
                  placeholder="25"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-1.5">
                  Distributor (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={formData.distributorRate}
                  onChange={(e) => setFormData({ ...formData, distributorRate: e.target.value })}
                  required
                  className={`w-full px-3.5 py-2.5 font-bold border rounded-xl focus:outline-none ${
                    isDark ? "bg-[#121814] text-white border-purple-500/30 focus:border-purple-400" : "bg-white text-stone-900 border-purple-300 focus:border-purple-500 shadow-sm"
                  }`}
                  placeholder="25"
                />
              </div>
            </div>

            <div className="text-[11px] p-2.5 rounded-xl bg-blue-600/10 border border-blue-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-between">
              <span>⚠️ Must sum to exactly 100%</span>
              <span className="font-mono font-bold">
                Current Total: {(Number(formData.directRate || 0) + Number(formData.parentRate || 0) + Number(formData.distributorRate || 0))}%
              </span>
            </div>
          </div>

          {/* Section 3: Direct User Order Distribution */}
          <div className={`p-5 rounded-2xl border space-y-4 ${
            isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
          }`}>
            <div>
              <h3 className={`text-sm font-black uppercase tracking-wider flex items-center gap-2 ${
                isDark ? "text-white" : "text-stone-900"
              }`}>
                <span className="text-sky-500">👤</span> User Direct Sale Split (%)
              </h3>
              <p className={`text-xs mt-1 ${isDark ? "text-stone-400" : "text-stone-600"}`}>
                When a plain customer makes a purchase directly without an intermediary seller.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1.5">
                  Parent Seller / Sponsor (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={formData.userOrderDirectRate}
                  onChange={(e) => setFormData({ ...formData, userOrderDirectRate: e.target.value })}
                  required
                  className={`w-full px-3.5 py-2.5 font-bold border rounded-xl focus:outline-none ${
                    isDark ? "bg-[#121814] text-white border-white/10 focus:border-[#fbbf24]" : "bg-white text-stone-900 border-stone-300 focus:border-blue-500 shadow-sm"
                  }`}
                  placeholder="50"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-1.5">
                  Distributor (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={formData.userOrderDistributorRate}
                  onChange={(e) => setFormData({ ...formData, userOrderDistributorRate: e.target.value })}
                  required
                  className={`w-full px-3.5 py-2.5 font-bold border rounded-xl focus:outline-none ${
                    isDark ? "bg-[#121814] text-white border-white/10 focus:border-[#fbbf24]" : "bg-white text-stone-900 border-stone-300 focus:border-blue-500 shadow-sm"
                  }`}
                  placeholder="50"
                />
              </div>
            </div>
          </div>
          </>
          )}

          {/* Section 4: Distributor Level Up Settings (Dynamic) */}
          {activePage === "levels" && (
          <div className="space-y-6">
          <div className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${
            isDark ? "bg-[#121814] border-purple-500/30" : "bg-purple-50/40 border-purple-200"
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-purple-700 dark:text-purple-300 uppercase tracking-wider flex items-center gap-2">
                  <span>🏆</span> Distributor Level Hierarchy & Rewards
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Distributor wallet ke PPC milestones aur unlockable rewards yahan se customize karein
                </p>
              </div>
              <button
                type="button"
                onClick={addDistLevel}
                className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer self-start sm:self-auto"
              >
                <span>➕</span> Add Level
              </button>
            </div>

            <div className="space-y-3">
              {distLevels.map(l => (
                <div
                  key={l.level}
                  className={`p-4 rounded-2xl border transition-all ${
                    isDark ? "bg-black/40 border-white/[0.06]" : "bg-white border-purple-100 shadow-sm"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-purple-500/10">
                    <span className="font-bold text-xs text-purple-400 font-mono uppercase tracking-wider">
                      {l.level === 0 ? "Initial Starting Rank (Level 0)" : `Level ${l.level} Milestone`}
                    </span>
                    {l.level > 1 && (
                      <button
                        type="button"
                        onClick={() => removeDistLevel(l.level)}
                        className="text-[11px] font-bold text-red-500 hover:text-red-400 px-2 py-0.5 rounded-lg border border-red-500/20 hover:bg-red-500/10 transition-all cursor-pointer"
                      >
                        🗑️ Delete Level
                      </button>
                    )}
                  </div>

                  <div className={`grid grid-cols-1 ${l.level > 0 ? "sm:grid-cols-3" : "sm:grid-cols-1"} gap-3`}>
                    <div>
                      <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-1">
                        Rank Title
                      </label>
                      <input
                        type="text"
                        value={l.name}
                        onChange={e => updateDistLevel(l.level, "name", e.target.value)}
                        className={`w-full p-2.5 text-xs font-bold border rounded-xl focus:outline-none focus:border-purple-400 ${
                          isDark ? "bg-[#121814] text-white border-white/10" : "bg-stone-50 text-stone-900 border-stone-200"
                        }`}
                        placeholder={l.level === 0 ? "Distributor" : `Level ${l.level} Title`}
                      />
                    </div>

                    {l.level > 0 && (
                      <>
                        <div>
                          <label className={`block text-[10px] font-mono font-bold uppercase tracking-wider mb-1 ${
                            isDark ? "text-stone-400" : "text-stone-600"
                          }`}>
                            PPC Required
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={l.threshold}
                            onChange={e => updateDistLevel(l.level, "threshold", e.target.value)}
                            className={`w-full p-2.5 text-xs font-mono font-bold border rounded-xl focus:outline-none focus:border-purple-400 ${
                              isDark ? "bg-[#121814] text-white border-white/10" : "bg-stone-50 text-stone-900 border-stone-200"
                            }`}
                            placeholder="e.g. 100"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
                            Milestone Reward
                          </label>
                          <input
                            type="text"
                            value={l.reward}
                            onChange={e => updateDistLevel(l.level, "reward", e.target.value)}
                            className={`w-full p-2.5 text-xs font-medium border rounded-xl focus:outline-none focus:border-emerald-400 ${
                              isDark ? "bg-[#121814] text-white border-emerald-500/30" : "bg-stone-50 text-stone-900 border-emerald-200"
                            }`}
                            placeholder="e.g. 🎁 ₹500 bonus credit"
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 5: Direct Seller Level Up Settings (Dynamic) */}
          <div className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${
            isDark ? "bg-[#121814] border-emerald-500/30" : "bg-emerald-50/40 border-emerald-200"
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-emerald-700 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-2">
                  <span>🌟</span> Direct Seller Level Hierarchy & Rewards (Unified)
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Direct seller ID ke user wallet + direct seller wallet total PPC milestones aur rewards yahan se customize karein
                </p>
              </div>
              <button
                type="button"
                onClick={addSellerLevel}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer self-start sm:self-auto"
              >
                <span>➕</span> Add Level
              </button>
            </div>

            <div className="space-y-3">
              {sellerLevels.map(l => (
                <div
                  key={l.level}
                  className={`p-4 rounded-2xl border transition-all ${
                    isDark ? "bg-black/40 border-white/[0.06]" : "bg-white border-emerald-100 shadow-sm"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-emerald-500/10">
                    <span className="font-bold text-xs text-emerald-400 font-mono uppercase tracking-wider">
                      {l.level === 0 ? "Initial Starting Rank (Level 0)" : `Level ${l.level} Milestone`}
                    </span>
                    {l.level > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSellerLevel(l.level)}
                        className="text-[11px] font-bold text-red-500 hover:text-red-400 px-2 py-0.5 rounded-lg border border-red-500/20 hover:bg-red-500/10 transition-all cursor-pointer"
                      >
                        🗑️ Delete Level
                      </button>
                    )}
                  </div>

                  <div className={`grid grid-cols-1 ${l.level > 0 ? "sm:grid-cols-3" : "sm:grid-cols-1"} gap-3`}>
                    <div>
                      <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
                        Rank Title
                      </label>
                      <input
                        type="text"
                        value={l.name}
                        onChange={e => updateSellerLevel(l.level, "name", e.target.value)}
                        className={`w-full p-2.5 text-xs font-bold border rounded-xl focus:outline-none focus:border-emerald-400 ${
                          isDark ? "bg-[#121814] text-white border-white/10" : "bg-stone-50 text-stone-900 border-stone-200"
                        }`}
                        placeholder={l.level === 0 ? "Seller" : `Level ${l.level} Title`}
                      />
                    </div>

                    {l.level > 0 && (
                      <>
                        <div>
                          <label className={`block text-[10px] font-mono font-bold uppercase tracking-wider mb-1 ${
                            isDark ? "text-stone-400" : "text-stone-600"
                          }`}>
                            PPC Required
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={l.threshold}
                            onChange={e => updateSellerLevel(l.level, "threshold", e.target.value)}
                            className={`w-full p-2.5 text-xs font-mono font-bold border rounded-xl focus:outline-none focus:border-emerald-400 ${
                              isDark ? "bg-[#121814] text-white border-white/10" : "bg-stone-50 text-stone-900 border-stone-200"
                            }`}
                            placeholder="e.g. 50"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
                            Milestone Reward
                          </label>
                          <input
                            type="text"
                            value={l.reward}
                            onChange={e => updateSellerLevel(l.level, "reward", e.target.value)}
                            className={`w-full p-2.5 text-xs font-medium border rounded-xl focus:outline-none focus:border-emerald-400 ${
                              isDark ? "bg-[#121814] text-white border-emerald-500/30" : "bg-stone-50 text-stone-900 border-emerald-200"
                            }`}
                            placeholder="e.g. 🎁 ₹250 bonus credit"
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          </div>
          )}

          {/* DRP + SINGLE-ID RANK UPGRADE & WEEKLY MAINTENANCE RULES */}
          {activePage === "drp-rank" && (
          <div className={`p-5 rounded-2xl border space-y-4 ${
            isDark ? "bg-emerald-500/[0.04] border-emerald-500/20" : "bg-emerald-50/50 border-emerald-200"
          }`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black">💵 DS DRP & Rank & ID Rules</h3>
                <p className={`text-[11px] ${isDark ? "text-stone-400" : "text-stone-600"}`}>
                  DS earns DRP only; Super DS & Distributor earn PPC only. Weekly target miss par rank auto-demote hoti hai.
                </p>
              </div>
              <button
                type="button"
                disabled={weeklyCheckBusy}
                onClick={handleRunWeeklyCheck}
                className="px-3 py-1.5 rounded-xl bg-amber-500 text-black text-[11px] font-black cursor-pointer hover:brightness-110 disabled:opacity-50"
              >
                {weeklyCheckBusy ? "Checking..." : "⚡ Run Weekly Check Now"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase mb-1">Global DS DRP Type</label>
                <select
                  value={formData.drpDefaultType}
                  onChange={e => setFormData({ ...formData, drpDefaultType: e.target.value })}
                  className={`w-full p-2.5 rounded-xl border ${isDark ? "bg-[#121814] border-white/10" : "bg-white border-stone-200"}`}
                >
                  <option value="percent">% of Price</option>
                  <option value="fixed">₹ Fixed per Unit</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase mb-1">Global DS DRP Value ({formData.drpDefaultType === "fixed" ? "₹" : "%"})</label>
                <input type="number" min="0" step="0.01" value={formData.drpDefaultValue} onChange={e => setFormData({ ...formData, drpDefaultValue: e.target.value })} className={`w-full p-2.5 rounded-xl border ${isDark ? "bg-[#121814] border-white/10" : "bg-white border-stone-200"}`} />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase mb-1">User → DS Single Order PPC</label>
                <input type="number" min="1" value={formData.dsUpgradeOrderPPC} onChange={e => setFormData({ ...formData, dsUpgradeOrderPPC: e.target.value })} className={`w-full p-2.5 rounded-xl border ${isDark ? "bg-[#121814] border-white/10" : "bg-white border-stone-200"}`} />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase mb-1">DS → Super DS Order PPC</label>
                <input type="number" min="1" value={formData.superDsUpgradeOrderPPC} onChange={e => setFormData({ ...formData, superDsUpgradeOrderPPC: e.target.value })} className={`w-full p-2.5 rounded-xl border ${isDark ? "bg-[#121814] border-white/10" : "bg-white border-stone-200"}`} />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase mb-1">Super DS → Dist Order PPC</label>
                <input type="number" min="1" value={formData.distributorUpgradeOrderPPC} onChange={e => setFormData({ ...formData, distributorUpgradeOrderPPC: e.target.value })} className={`w-full p-2.5 rounded-xl border ${isDark ? "bg-[#121814] border-white/10" : "bg-white border-stone-200"}`} />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase mb-1">Weekly Keep Super DS (PPC)</label>
                <input type="number" min="0" value={formData.weeklyMaintainSuperDSPPC} onChange={e => setFormData({ ...formData, weeklyMaintainSuperDSPPC: e.target.value })} className={`w-full p-2.5 rounded-xl border ${isDark ? "bg-[#121814] border-white/10" : "bg-white border-stone-200"}`} />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase mb-1">Weekly Keep Dist (PPC)</label>
                <input type="number" min="0" value={formData.weeklyMaintainDistributorPPC} onChange={e => setFormData({ ...formData, weeklyMaintainDistributorPPC: e.target.value })} className={`w-full p-2.5 rounded-xl border ${isDark ? "bg-[#121814] border-white/10" : "bg-white border-stone-200"}`} />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase mb-1">Reject Cooldown (Days)</label>
                <input type="number" min="1" value={formData.rankCooldownDays} onChange={e => setFormData({ ...formData, rankCooldownDays: e.target.value })} title="Days user must wait after upgrade rejection" className={`w-full p-2.5 rounded-xl border ${isDark ? "bg-[#121814] border-white/10" : "bg-white border-stone-200"}`} />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase mb-1">Re-Upgrade Super DS / Dist PPC</label>
                <div className="flex gap-1.5">
                  <input type="number" min="1" value={formData.reUpgradeSuperDSPPC} onChange={e => setFormData({ ...formData, reUpgradeSuperDSPPC: e.target.value })} title="Re-upgrade Super DS PPC" className={`w-1/2 p-2.5 rounded-xl border ${isDark ? "bg-[#121814] border-white/10" : "bg-white border-stone-200"}`} />
                  <input type="number" min="1" value={formData.reUpgradeDistributorPPC} onChange={e => setFormData({ ...formData, reUpgradeDistributorPPC: e.target.value })} title="Re-upgrade Distributor PPC" className={`w-1/2 p-2.5 rounded-xl border ${isDark ? "bg-[#121814] border-white/10" : "bg-white border-stone-200"}`} />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-bold">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={formData.weeklyMaintainEnabled} onChange={e => setFormData({ ...formData, weeklyMaintainEnabled: e.target.checked })} />
                <span>Enable Auto Weekly Downgrade</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={formData.allowAnyUserCreateUser} onChange={e => setFormData({ ...formData, allowAnyUserCreateUser: e.target.checked })} />
                <span>Allow Members to Create Users</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={formData.allowAnyUserCreateDS} onChange={e => setFormData({ ...formData, allowAnyUserCreateDS: e.target.checked })} />
                <span>Allow Members to Create DS</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={formData.vendorFeatureEnabled} onChange={e => setFormData({ ...formData, vendorFeatureEnabled: e.target.checked })} />
                <span>Enable Vendor Portal System</span>
              </label>
            </div>
          </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className={`w-full py-4 rounded-2xl font-black text-sm uppercase tracking-wider transition-all cursor-pointer shadow-lg active:scale-95 ${
              loading
                ? "bg-stone-200 dark:bg-stone-800 text-stone-400 dark:text-stone-500 cursor-not-allowed border border-stone-300 dark:border-white/10"
                : "bg-emerald-600 hover:bg-emerald-500 text-white"
            }`}
          >
            {loading ? "Saving Configuration..." : "💾 Save & Deploy PPC Configuration"}
          </button>
          
        </form>
      </div>
      )}
      
      {/* ── ACTIVE SETTINGS SNAPSHOT ── */}
      {activePage === "ppc-split" && settings && (
        <div className={`rounded-3xl border p-5 sm:p-7 space-y-4 ${
          isDark ? "bg-[#111713] border-white/[0.08]" : "bg-white border-stone-200 shadow-sm"
        }`}>
          <h2 className={`text-sm font-black uppercase tracking-wider flex items-center gap-2 ${
            isDark ? "text-white" : "text-stone-900"
          }`}>
            <span>⚡</span> Active Deployed Parameters
          </h2>
          
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className={`p-3.5 rounded-xl border ${
              isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
            }`}>
              <p className={`text-[10px] font-mono uppercase ${isDark ? "text-stone-400" : "text-stone-500"}`}>Base PPC</p>
              <p className="text-lg font-black text-amber-600 dark:text-[#fbbf24] mt-0.5">₹{settings.basePPCValue}</p>
            </div>
            
            <div className={`p-3.5 rounded-xl border ${
              isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
            }`}>
              <p className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 uppercase">Direct Rate</p>
              <p className={`text-lg font-black mt-0.5 ${isDark ? "text-white" : "text-stone-900"}`}>{settings.distributionRates?.direct}%</p>
            </div>
            
            <div className={`p-3.5 rounded-xl border ${
              isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
            }`}>
              <p className="text-[10px] font-mono text-sky-600 dark:text-sky-400 uppercase">Parent Rate</p>
              <p className={`text-lg font-black mt-0.5 ${isDark ? "text-white" : "text-stone-900"}`}>{settings.distributionRates?.parent}%</p>
            </div>
            
            <div className={`p-3.5 rounded-xl border ${
              isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
            }`}>
              <p className="text-[10px] font-mono text-purple-600 dark:text-purple-400 uppercase">Distributor</p>
              <p className={`text-lg font-black mt-0.5 ${isDark ? "text-white" : "text-stone-900"}`}>{settings.distributionRates?.distributor}%</p>
            </div>

            <div className={`p-3.5 rounded-xl border ${
              isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
            }`}>
              <p className="text-[10px] font-mono text-amber-600 dark:text-blue-400 uppercase">Min Withdraw</p>
              <p className={`text-lg font-black mt-0.5 ${isDark ? "text-white" : "text-stone-900"}`}>{settings.minimumWithdrawal} PPC</p>
            </div>
          </div>
          
          <div className={`text-[10px] font-mono pt-2 border-t ${
            isDark ? "text-stone-500 border-white/[0.04]" : "text-stone-400 border-stone-100"
          }`}>
            Last updated: {new Date(settings.updatedAt).toLocaleString("en-IN")}
          </div>
        </div>
      )}

      {/* ── 🏦 COMPANY ACCOUNT (UNCLAIMED PPC WALLET) ── */}
      {activePage === "company-wallet" && !companyAccount && (
        <div className={`p-6 rounded-2xl border text-center text-xs font-mono ${
          isDark ? "bg-[#111713] border-white/[0.08] text-stone-400" : "bg-white border-stone-200 text-stone-500"
        }`}>
          Loading Company Account Wallet...
        </div>
      )}

      {activePage === "company-wallet" && companyAccount && (
        <div className={`rounded-3xl border p-5 sm:p-7 space-y-4 ${
          isDark ? "bg-[#111713] border-amber-500/25" : "bg-white border-amber-200 shadow-sm"
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className={`text-sm font-black uppercase tracking-wider flex items-center gap-2 ${
                isDark ? "text-white" : "text-stone-900"
              }`}>
                <span>🏦</span> Company Account Wallet (Unclaimed PPC Slots)
              </h2>
              <p className={`text-xs mt-0.5 ${isDark ? "text-stone-400" : "text-stone-600"}`}>
                Jab 2nd Super DS, 1st Super DS ya Distributor chain me absent hota hai, us slot ka PPC hissa automatically yahan jama hota hai.
              </p>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-mono uppercase text-amber-400 font-bold">Total Company Balance</div>
              <div className="text-2xl font-black text-emerald-400">
                ₹{Number(companyAccount.companyWallet || 0).toLocaleString("en-IN")}
              </div>
            </div>
          </div>

          {Array.isArray(companyAccount.ledger) && companyAccount.ledger.length > 0 ? (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {companyAccount.ledger.slice(0, 15).map(item => (
                <div
                  key={item._id}
                  className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                    isDark ? "bg-black/30 border-white/[0.06]" : "bg-stone-50 border-stone-200"
                  }`}
                >
                  <div>
                    <span className="font-black text-amber-400">+₹{item.rupeeValue}</span>
                    <span className="mx-2 opacity-40">•</span>
                    <span className="font-mono text-[11px]">{item.positionType}</span>
                    {item.fromUser?.name && (
                      <span className="ml-2 opacity-70">from {item.fromUser.fullName || item.fromUser.name} ({item.fromUser.name})</span>
                    )}
                  </div>
                  <div className="text-[11px] opacity-60">
                    {new Date(item.createdAt).toLocaleString("en-IN")}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={`text-xs py-4 text-center rounded-xl border ${isDark ? "border-white/[0.05] text-stone-400" : "border-stone-200 text-stone-500"}`}>
              Abhi koi unclaimed company PPC credit nahi hua hai.
            </div>
          )}
        </div>
      )}
      
    </div>
  )
}