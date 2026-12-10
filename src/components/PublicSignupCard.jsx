import { useState, useEffect } from "react"
import { useAuth } from "../context/AuthContext"
import { useTheme } from "../context/ThemeContext"
import { getActiveReferralCode } from "../utils/referral"
import TermsSecurityBox from "./TermsSecurityBox"

const EDUCA_MAIL_URL = "https://educa-mail.vercel.app"

export default function PublicSignupCard({ setPage, onSwitchToLogin }) {
  const { setAuthSession } = useAuth() || {}
  const { theme } = useTheme() || { theme: "dark" }
  const isDark = theme === "dark"

  const [refCode] = useState(() => getActiveReferralCode())
  const [referrerInfo, setReferrerInfo] = useState(null)
  const [refChecking, setRefChecking] = useState(Boolean(refCode))

  const [emailDomain, setEmailDomain] = useState("@educa.com")
  const [fullName, setFullName] = useState("")
  const [emailUsername, setEmailUsername] = useState("")
  const [usernameEdited, setUsernameEdited] = useState(false)
  const [emailAvailable, setEmailAvailable] = useState(null)
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const [showPass, setShowPass] = useState(false)
  const [address, setAddress] = useState("")
  const [showAadhar, setShowAadhar] = useState(false)
  const [idNumber, setIdNumber] = useState("")

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [createdAccount, setCreatedAccount] = useState(null)
  const [termsTelemetry, setTermsTelemetry] = useState(null)

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/settings/email-domain`)
      .then(r => r.json())
      .then(d => {
        if (d?.domain) setEmailDomain(d.domain.startsWith("@") ? d.domain : `@${d.domain}`)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!refCode) {
      setRefChecking(false)
      setReferrerInfo(null)
      return
    }
    setRefChecking(true)
    fetch(`${import.meta.env.VITE_API_URL}/requests/referral-info?ref=${encodeURIComponent(refCode)}`)
      .then(r => r.json())
      .then(data => {
        if (data?.valid && data?.referrer) {
          setReferrerInfo(data.referrer)
        } else {
          setReferrerInfo(null)
        }
      })
      .catch(() => setReferrerInfo(null))
      .finally(() => setRefChecking(false))
  }, [refCode])

  useEffect(() => {
    if (usernameEdited) return
    const slug = fullName.trim().toLowerCase().replace(/[^a-z0-9]/g, "")
    setEmailUsername(slug)
  }, [fullName, usernameEdited])

  useEffect(() => {
    const clean = emailUsername.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "")
    if (!clean || clean.length < 2) {
      setEmailAvailable(null)
      return
    }
    const timer = setTimeout(() => {
      const candidate = `${clean}${emailDomain}`
      fetch(`${import.meta.env.VITE_API_URL}/check-email?email=${encodeURIComponent(candidate)}`)
        .then(r => r.json())
        .then(d => setEmailAvailable(!d?.exists))
        .catch(() => setEmailAvailable(null))
    }, 350)
    return () => clearTimeout(timer)
  }, [emailUsername, emailDomain])

  const handleSignup = async (e) => {
    e.preventDefault()
    setError("")
    const cleanName = fullName.trim()
    const cleanUser = emailUsername.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "")
    const cleanPhone = phone.replace(/\D/g, "")
    const cleanPass = password.trim()

    if (!cleanName) return setError("Kripya apna pura naam likhein")
    if (cleanUser && cleanUser.length < 2) return setError("EDUCA Mail username kam se kam 2 letters/digits ka hona chahiye")
    if (cleanPhone.length !== 10) return setError("Kripya 10 digit ka valid mobile number likhein")
    if (cleanPass.length < 4) return setError("Password kam se kam 4 characters ka hona chahiye")
    if (!termsTelemetry?.termsAccepted) return setError("Terms & Conditions accept karna zaroori hai (phone & location verification ke liye)")

    setLoading(true)
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ref: referrerInfo?.name || "",
          fullName: cleanName,
          emailUsername: cleanUser || undefined,
          phone: cleanPhone,
          address: address.trim(),
          idNumber: showAadhar && idNumber.trim() ? idNumber.trim() : undefined,
          password: cleanPass,
          termsAccepted: true,
          securityTelemetry: termsTelemetry,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data?.success) {
        setError(data?.message || "Signup failed — kripya dobara try karein")
        return
      }

      if (setAuthSession && data.user && data.token) {
        setAuthSession(data.user, data.token)
      }
      setCreatedAccount(data)
    } catch {
      setError("Server se connection nahi ho paya — thodi der baad try karein")
    } finally {
      setLoading(false)
    }
  }

  const inputClass = `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all ${
    isDark
      ? "bg-white/[0.04] border-white/10 text-white placeholder-white/30 focus:border-emerald-500/60"
      : "bg-white border-stone-200 text-stone-900 placeholder-stone-400 focus:border-emerald-500"
  }`

  if (createdAccount?.user) {
    const u = createdAccount.user
    const isRef = createdAccount.stem === "referral" && createdAccount.referrer
    return (
      <div className="space-y-4">
        <div className={`p-4 rounded-2xl border ${isDark ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-900"}`}>
          <div className="text-base font-black mb-1">🎉 Account Created Successfully!</div>
          <p className="text-xs opacity-90">Aapki EDUCA Store ID aur EDUCA Mail ID dono ek saath active ho gayi hain.</p>
        </div>

        <div className={`p-4 rounded-2xl border space-y-2.5 text-xs ${isDark ? "bg-white/[0.03] border-white/10 text-white" : "bg-stone-50 border-stone-200 text-stone-800"}`}>
          <div className="flex justify-between items-center gap-2">
            <span className="opacity-60 font-semibold">📧 EDUCA Mail ID:</span>
            <span className="font-mono font-black text-emerald-400 break-all">{u.email}</span>
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="opacity-60 font-semibold">🛍️ Store System ID:</span>
            <span className="font-mono font-black text-amber-400">{u.name}</span>
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="opacity-60 font-semibold">🌐 Assigned Stem:</span>
            <span className="font-bold text-right">
              {isRef
                ? `${createdAccount.referrer.fullName} (${createdAccount.referrer.name})`
                : "Digital Marketing Team (Routing Stem)"}
            </span>
          </div>
          <div className="pt-2 border-t border-white/10 text-[11px] opacity-75">
            Login ke liye aap <b>{u.email}</b> ya <b>{u.name}</b> aur apna set kiya hua password dono platforms (EDUCA Store &amp; EDUCA Mail) par use kar sakte hain.
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setPage && setPage("store")}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider cursor-pointer"
          >
            🛍️ Open EDUCA Store
          </button>
          <a
            href={EDUCA_MAIL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`w-full py-3 rounded-xl font-black text-xs uppercase tracking-wider text-center border transition-all ${
              isDark ? "bg-white/10 hover:bg-white/15 border-white/15 text-white" : "bg-stone-900 hover:bg-stone-800 border-stone-900 text-white"
            }`}
          >
            📧 Open EDUCA Mail ↗
          </a>
        </div>
        <button
          type="button"
          onClick={() => setPage && setPage("dashboard")}
          className={`w-full py-2.5 rounded-xl font-bold text-xs border cursor-pointer ${
            isDark ? "border-white/10 text-white/70 hover:text-white" : "border-stone-300 text-stone-700 hover:bg-stone-100"
          }`}
        >
          Go to Dashboard →
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSignup} className="space-y-3.5">
      {/* Attribution / Stem Status Banner */}
      {refChecking ? (
        <div className={`px-3.5 py-2.5 rounded-xl border text-xs ${isDark ? "bg-white/5 border-white/10 text-white/60" : "bg-stone-100 border-stone-200 text-stone-600"}`}>
          🔍 Verifying referral link...
        </div>
      ) : referrerInfo ? (
        <div className={`px-3.5 py-2.5 rounded-xl border text-xs ${isDark ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-900"}`}>
          <div className="font-black">🤝 Referral Sponsor: {referrerInfo.fullName} ({referrerInfo.name})</div>
          <div className="text-[11px] opacity-80 mt-0.5">Aap seedhe link generator ({referrerInfo.name}) ke niche join hoge.</div>
        </div>
      ) : (
        <div className={`px-3.5 py-2.5 rounded-xl border text-xs ${isDark ? "bg-fuchsia-500/10 border-fuchsia-500/30 text-fuchsia-200" : "bg-purple-50 border-purple-200 text-purple-900"}`}>
          <div className="font-black">📣 Direct Website Sign Up</div>
          <div className="text-[11px] opacity-80 mt-0.5">
            {refCode
              ? `Referral code "${refCode}" valid nahi mila — aapko Digital Marketing stem me add kiya jayega.`
              : "Aapka EDUCA Store + EDUCA Mail account create hoga aur Digital Marketing team aapko assign karegi."}
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-bold">
          {error}
        </div>
      )}

      <div>
        <label className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${isDark ? "text-white/60" : "text-stone-600"}`}>
          Full Name *
        </label>
        <input
          type="text"
          value={fullName}
          onChange={e => setFullName(e.target.value)}
          placeholder="e.g. Rahul Sharma"
          className={inputClass}
          required
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? "text-white/60" : "text-stone-600"}`}>
            Choose EDUCA Mail ID *
          </label>
          {emailAvailable !== null && (
            <span className={`text-[10px] font-bold ${emailAvailable ? "text-emerald-400" : "text-red-400"}`}>
              {emailAvailable ? "✅ Available" : "❌ Already taken"}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={emailUsername}
            onChange={e => {
              setUsernameEdited(true)
              setEmailUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ""))
            }}
            placeholder="rahul.sharma"
            className={inputClass}
          />
          <span className={`px-3 py-2.5 rounded-xl border text-xs font-mono font-bold shrink-0 ${
            isDark ? "bg-white/[0.06] border-white/10 text-emerald-300" : "bg-stone-100 border-stone-200 text-stone-700"
          }`}>
            {emailDomain}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${isDark ? "text-white/60" : "text-stone-600"}`}>
            Mobile Number *
          </label>
          <input
            type="tel"
            value={phone}
            onChange={e => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder="10-digit mobile"
            className={inputClass}
            required
          />
        </div>

        <div>
          <label className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${isDark ? "text-white/60" : "text-stone-600"}`}>
            Password *
          </label>
          <div className="relative">
            <input
              type={showPass ? "text" : "password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Min 4 chars"
              className={`${inputClass} pr-10`}
              required
            />
            <button
              type="button"
              onClick={() => setShowPass(s => !s)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs opacity-60 hover:opacity-100 cursor-pointer"
            >
              {showPass ? "🙈" : "👁️"}
            </button>
          </div>
        </div>
      </div>

      <div>
        <label className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${isDark ? "text-white/60" : "text-stone-600"}`}>
          City / Address (Optional)
        </label>
        <input
          type="text"
          value={address}
          onChange={e => setAddress(e.target.value)}
          placeholder="City, State"
          className={inputClass}
        />
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowAadhar(v => !v)}
          className={`text-[11px] font-bold underline cursor-pointer ${isDark ? "text-white/50 hover:text-white/80" : "text-stone-500 hover:text-stone-800"}`}
        >
          {showAadhar ? "− Hide Aadhar field" : "+ Add Aadhar Number (Optional)"}
        </button>
        {showAadhar && (
          <input
            type="text"
            value={idNumber}
            onChange={e => setIdNumber(e.target.value.replace(/\D/g, "").slice(0, 12))}
            placeholder="12-digit Aadhar (optional)"
            className={`${inputClass} mt-1.5`}
          />
        )}
      </div>

      <TermsSecurityBox
        isDark={isDark}
        value={termsTelemetry}
        onChange={setTermsTelemetry}
        contextLabel="New Store & EDUCA Mail ID"
      />

      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-widest transition-all cursor-pointer shadow-lg shadow-emerald-600/20"
      >
        {loading ? "⏳ Creating Store & EDUCA Mail ID..." : "✨ Create Store + EDUCA Mail Account"}
      </button>

      {onSwitchToLogin && (
        <div className={`text-center text-xs pt-1 ${isDark ? "text-white/50" : "text-stone-500"}`}>
          Pehle se account hai?{" "}
          <button type="button" onClick={onSwitchToLogin} className="text-emerald-400 font-bold hover:underline cursor-pointer">
            Sign In karein
          </button>
        </div>
      )}
    </form>
  )
}
