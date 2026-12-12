import { useState, useEffect } from "react"
import { useAuth } from "../context/AuthContext"
import { useTheme } from "../context/ThemeContext"
import { saveFormDraft, getFormDraft, clearFormDraft, hasFormDraft } from "../utils/formDraftManager"
import DraftBanner from "../components/DraftBanner"

export default function CreateUser() {
  const { user } = useAuth()
  const { isDark } = useTheme()

  const isPrivileged = ["admin", "semi_admin"].includes(user?.role)
  const DRAFT_KEY = "admin_create_user"
  const defaultValues = {
    name: "",
    email: "",
    phone: "",
    address: "",
    password: "",
    parentId: "",
    role: isPrivileged ? "seller" : "user"
  }

  /* ================= FORM STATE ================= */
  const [form, setForm] = useState(() => getFormDraft(DRAFT_KEY, defaultValues))
  const [hasRestoredDraft, setHasRestoredDraft] = useState(() => hasFormDraft(DRAFT_KEY))
  const [loading, setLoading] = useState(false)
  const [parents, setParents] = useState([])

  useEffect(() => {
    if (!isPrivileged) return
    const token = localStorage.getItem("token")
    if (!token) return
    fetch(`${import.meta.env.VITE_API_URL}/users/all-for-product`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => (r.ok ? r.json() : []))
      .then(list => {
        if (Array.isArray(list)) {
          setParents(list.filter(u => !u.isDeleted && ["semi_admin", "distributor", "super_ds", "seller"].includes(u.role)))
        }
      })
      .catch(() => {})
  }, [isPrivileged])

  // Auto-save draft
  useEffect(() => {
    if (form.name || form.email || form.phone || form.address) {
      saveFormDraft(DRAFT_KEY, form)
    }
  }, [form])

  // Flush on phone call / tab suspend
  useEffect(() => {
    const flush = () => {
      if (form.name || form.email || form.phone || form.address) {
        saveFormDraft(DRAFT_KEY, form)
      }
    }
    window.addEventListener("pagehide", flush)
    window.addEventListener("beforeunload", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      window.removeEventListener("beforeunload", flush)
    }
  }, [form])

  const handleClearDraft = () => {
    clearFormDraft(DRAFT_KEY)
    setForm(defaultValues)
    setHasRestoredDraft(false)
  }

  /* ================= HANDLE CHANGE ================= */
  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    })
  }

  /* ================= HANDLE SUBMIT ================= */
  const handleSubmit = async () => {
    if (!form.name || !form.email || !form.password) {
      return alert("Name, Email and Password are required")
    }

    const allowedForActor = user?.role === "admin"
      ? ["semi_admin", "vendor", "distributor", "super_ds", "seller", "digital_marketing", "user"]
      : user?.role === "semi_admin"
        ? ["semi_admin", "vendor", "distributor", "super_ds", "seller", "user"]
        : ["user"]

    if (!allowedForActor.includes(form.role)) {
      return alert("Aap yeh role create karne ke liye authorized nahi hain.")
    }

    try {
      setLoading(true)

      const token = localStorage.getItem("token")
      if (!token) {
        throw new Error("Session expired. Please login again.")
      }

      const canPickParent = ["semi_admin", "distributor", "super_ds", "seller", "user"].includes(form.role)
      const resolvedParentId = isPrivileged
        ? (canPickParent && form.parentId ? form.parentId : (user?.role === "semi_admin" ? user?.id : null))
        : user?.id

      const res = await fetch(`${import.meta.env.VITE_API_URL}/users/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          parentId: resolvedParentId,
          fullName: form.name.trim(),
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role
        })
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        throw new Error(
          data.message || data.error || "Failed to create user"
        )
      }

      alert(`${form.role.toUpperCase()} created successfully! System ID: ${data.user?.name || "-"}`)
      clearFormDraft(DRAFT_KEY)
      setHasRestoredDraft(false)

      setForm({
        name: "",
        email: "",
        phone: "",
        address: "",
        password: "",
        parentId: "",
        role: isPrivileged ? "seller" : "user"
      })
    } catch (err) {
      console.error("Create user error:", err)
      alert(err.message)
    } finally {
      setLoading(false)
    }
  }

  /* ================= UI ================= */
  return (
    <div className={`p-6 sm:p-7 rounded-3xl border shadow-xl max-w-md transition-colors duration-200 ${
      isDark ? "bg-[#111713] border-white/[0.08] text-white" : "bg-white border-stone-200 text-stone-900"
    }`}>
      <div className="flex items-center gap-2 mb-1">
        <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-300 border border-blue-500/20 text-[9.5px] font-black uppercase font-mono">
          USER REGISTRATION
        </span>
      </div>
      <h2 className="font-black text-lg sm:text-xl uppercase tracking-tight">
        {isPrivileged
          ? "Create Vendor / Distributor / Member"
          : user?.role === "distributor"
            ? "Create Distributor / Seller"
            : user?.role === "seller"
              ? "Create Seller / User"
              : "Create New User"}
      </h2>
      <p className={`text-xs font-medium mb-4 ${isDark ? "text-stone-400" : "text-stone-500"}`}>
        Logged in as: <b className={isDark ? "text-white" : "text-stone-900"}>{user?.name}</b> ({user?.role})
      </p>

      {hasRestoredDraft && (
        <DraftBanner
          onClear={handleClearDraft}
          message="Restored user details from your previous session."
        />
      )}

      <div className="mb-2.5">
        <label className={`block text-[10.5px] font-mono font-bold uppercase tracking-wider mb-1 ${
          isDark ? "text-stone-300" : "text-stone-700"
        }`}>
          Full Name
        </label>
        <input
          name="name"
          placeholder="e.g. John Doe"
          className={`w-full p-2.5 rounded-xl border text-xs font-medium focus:outline-none ${
            isDark ? "bg-black/40 text-white border-white/10 focus:border-[#fbbf24]" : "bg-stone-50 text-stone-900 border-stone-300 focus:border-blue-500 shadow-sm"
          }`}
          value={form.name}
          onChange={handleChange}
        />
      </div>

      <div className="mb-2.5">
        <label className={`block text-[10.5px] font-mono font-bold uppercase tracking-wider mb-1 ${
          isDark ? "text-stone-300" : "text-stone-700"
        }`}>
          Corporate / Personal Email
        </label>
        <input
          name="email"
          type="email"
          placeholder="e.g. john@company.com"
          className={`w-full p-2.5 rounded-xl border text-xs font-medium focus:outline-none ${
            isDark ? "bg-black/40 text-white border-white/10 focus:border-[#fbbf24]" : "bg-stone-50 text-stone-900 border-stone-300 focus:border-blue-500 shadow-sm"
          }`}
          value={form.email}
          onChange={handleChange}
        />
      </div>

      <div className="mb-2.5">
        <label className={`block text-[10.5px] font-mono font-bold uppercase tracking-wider mb-1 ${
          isDark ? "text-stone-300" : "text-stone-700"
        }`}>
          Mobile / Phone Number
        </label>
        <input
          name="phone"
          type="tel"
          placeholder="e.g. 9876543210"
          className={`w-full p-2.5 rounded-xl border text-xs font-medium focus:outline-none ${
            isDark ? "bg-black/40 text-white border-white/10 focus:border-[#fbbf24]" : "bg-stone-50 text-stone-900 border-stone-300 focus:border-blue-500 shadow-sm"
          }`}
          value={form.phone}
          onChange={handleChange}
        />
      </div>

      <div className="mb-2.5">
        <label className={`block text-[10.5px] font-mono font-bold uppercase tracking-wider mb-1 ${
          isDark ? "text-stone-300" : "text-stone-700"
        }`}>
          Address / Location
        </label>
        <input
          name="address"
          placeholder="e.g. New Delhi, Delhi - 110001"
          className={`w-full p-2.5 rounded-xl border text-xs font-medium focus:outline-none ${
            isDark ? "bg-black/40 text-white border-white/10 focus:border-[#fbbf24]" : "bg-stone-50 text-stone-900 border-stone-300 focus:border-blue-500 shadow-sm"
          }`}
          value={form.address}
          onChange={handleChange}
        />
      </div>

      <div className="mb-3">
        <label className={`block text-[10.5px] font-mono font-bold uppercase tracking-wider mb-1 ${
          isDark ? "text-stone-300" : "text-stone-700"
        }`}>
          Initial Password
        </label>
        <input
          name="password"
          type="password"
          placeholder="********"
          className={`w-full p-2.5 rounded-xl border text-xs font-medium focus:outline-none ${
            isDark ? "bg-black/40 text-white border-white/10 focus:border-[#fbbf24]" : "bg-stone-50 text-stone-900 border-stone-300 focus:border-blue-500 shadow-sm"
          }`}
          value={form.password}
          onChange={handleChange}
        />
      </div>

      <div className="mb-3">
        <label className={`block text-[10.5px] font-mono font-bold uppercase tracking-wider mb-1 ${
          isDark ? "text-stone-300" : "text-stone-700"
        }`}>
          Assigned User Role
        </label>
        <select
          name="role"
          className={`w-full p-2.5 rounded-xl border text-xs font-bold focus:outline-none ${
            isDark ? "bg-black/40 text-white border-white/10 focus:border-[#fbbf24]" : "bg-stone-50 text-stone-900 border-stone-300 focus:border-blue-500 shadow-sm"
          }`}
          value={form.role}
          onChange={handleChange}
        >
          {user?.role === "admin" && (
            <>
              <option value="semi_admin">Semi-Admin (Operations &amp; Wallet)</option>
              <option value="vendor">Vendor (Supplier Partner - VN001)</option>
              <option value="distributor">Distributor (DB001)</option>
              <option value="super_ds">Super DS (SDS001)</option>
              <option value="seller">Direct Seller / DS (DS001)</option>
              <option value="digital_marketing">Digital Marketing (Routing Only)</option>
              <option value="user">Customer / User (US001)</option>
            </>
          )}
          {user?.role === "semi_admin" && (
            <>
              <option value="semi_admin">Semi-Admin (Operations &amp; Wallet)</option>
              <option value="vendor">Vendor (Supplier Partner - VN001)</option>
              <option value="distributor">Distributor (DB001)</option>
              <option value="super_ds">Super DS (SDS001)</option>
              <option value="seller">Direct Seller / DS (DS001)</option>
              <option value="user">Customer / User (US001)</option>
            </>
          )}
          {!isPrivileged && (
            <option value="user">Customer / User (Referral &amp; Member Creation = User Only)</option>
          )}
        </select>
      </div>

      {isPrivileged && ["semi_admin", "distributor", "user", "seller", "super_ds"].includes(form.role) && (
        <div className="mb-4">
          <label className={`block text-[10.5px] font-mono font-bold uppercase tracking-wider mb-1 ${
            isDark ? "text-stone-300" : "text-stone-700"
          }`}>
            {form.role === "semi_admin" ? "Optional Upline (Admin / Semi-Admin Only)" : "Optional Upline / Sponsor"}
          </label>
          <select
            name="parentId"
            value={form.parentId}
            onChange={handleChange}
            className={`w-full p-2.5 rounded-xl border text-xs font-medium focus:outline-none ${
              isDark ? "bg-black/40 text-white border-white/10 focus:border-[#fbbf24]" : "bg-stone-50 text-stone-900 border-stone-300 focus:border-blue-500 shadow-sm"
            }`}
          >
            <option value="">
              {user?.role === "semi_admin" ? `Direct Under Me (${user?.name || "Semi-Admin"})` : "Direct / Root (Admin)"}
            </option>
            {parents
              .filter(p => form.role === "semi_admin" ? p.role === "semi_admin" : ["semi_admin", "distributor", "super_ds", "seller"].includes(p.role))
              .map(p => (
                <option key={p._id} value={p._id}>
                  [{p.role}] {p.fullName || p.name} ({p.name})
                </option>
              ))}
          </select>
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={loading}
        className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-stone-950 font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-lg active:scale-95 disabled:opacity-50"
      >
        {loading ? "Creating..." : "Create Account"}
      </button>
    </div>
  )
}
