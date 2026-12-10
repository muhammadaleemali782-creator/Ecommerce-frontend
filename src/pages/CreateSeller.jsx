import { useState, useEffect } from "react"
import { useAuth } from "../context/AuthContext"
import { useStore } from "../context/StoreContext"
import ProductAssignSection from "../components/ProductAssignSection"
import { saveFormDraft, getFormDraft, clearFormDraft, hasFormDraft } from "../utils/formDraftManager"
import DraftBanner from "../components/DraftBanner"
import TermsSecurityBox from "../components/TermsSecurityBox"

export default function CreateSeller() {

  const { user } = useAuth()
  const { fetchProducts } = useStore()   // 🔥 important

  const DRAFT_KEY = "create_seller"
  const draft = getFormDraft(DRAFT_KEY, {})
  const [name, setName] = useState(draft.name || "")
  const [email, setEmail] = useState(draft.email || "")
  const [phone, setPhone] = useState(draft.phone || "")
  const [address, setAddress] = useState(draft.address || "")
  const [password, setPassword] = useState(draft.password || "")
  const [role, setRole] = useState(() => (user?.role === "admin" ? (draft.role || "seller") : "user"))
  const [category, setCategory] = useState(draft.category || "")
  const [hasRestoredDraft, setHasRestoredDraft] = useState(() => hasFormDraft(DRAFT_KEY))
  const [termsTelemetry, setTermsTelemetry] = useState(null)

  // Auto-save draft
  useEffect(() => {
    if (name || email || phone || address || category) {
      saveFormDraft(DRAFT_KEY, { name, email, phone, address, password, role, category })
    }
  }, [name, email, phone, address, password, role, category])

  // Flush on phone call / tab suspend
  useEffect(() => {
    const flush = () => {
      if (name || email || phone || address || category) {
        saveFormDraft(DRAFT_KEY, { name, email, phone, address, password, role, category })
      }
    }
    window.addEventListener("pagehide", flush)
    window.addEventListener("beforeunload", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      window.removeEventListener("beforeunload", flush)
    }
  }, [name, email, phone, address, password, role, category])

  const handleClearDraft = () => {
    clearFormDraft(DRAFT_KEY)
    setName("")
    setEmail("")
    setPhone("")
    setAddress("")
    setPassword("")
    setRole("seller")
    setCategory("")
    setHasRestoredDraft(false)
  }

  /* ================= ASSIGNED PRODUCTS ================= */
  const [assignedProducts, setAssignedProducts] = useState([])

  const [loading, setLoading] = useState(false)

  /* ================= LOAD PRODUCTS ================= */
  useEffect(() => {
    fetchProducts()   // 🔥 seller create page me products load honge
  }, [])

  /* ================= SAFETY ================= */
  if (!user) {
    return (
      <div className="bg-white p-6 rounded shadow">
        <p className="text-red-500 font-semibold">
          Unauthorized access. Please login again.
        </p>
      </div>
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!name.trim() || !email.trim() || !password.trim()) {
      alert("Please fill all required fields (Name, Email, Password)")
      return
    }

    if (phone && phone.trim()) {
      const cleanP = phone.replace(/\D/g, "")
      if (cleanP.length !== 10) {
        alert("Mobile number exactly 10 digit ka hona chahiye (na kam, na zyada).")
        return
      }
    }

    if (user?.role !== "admin" && user?.role !== "semi_admin" && !termsTelemetry?.termsAccepted) {
      alert("Terms & Conditions accept karna zaroori hai (phone model & location verification ke liye).")
      return
    }

    try {
      setLoading(true)

      const token = localStorage.getItem("token")
      if (!token) {
        alert("Please login again")
        return
      }

      const cleanProducts = assignedProducts.map(id => String(id))

      const res = await fetch(`${import.meta.env.VITE_API_URL}/users/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: name.trim(),
          fullName: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          email: email.trim(),
          password,
          role,
          category: category.trim(),
          termsAccepted: Boolean(termsTelemetry?.termsAccepted),
          securityTelemetry: termsTelemetry || undefined,
          assignedProducts: cleanProducts   // 🔥 important fix
        })
      })

      const data = await res.json()

      if (!res.ok) {
        alert(data.message || "User creation failed")
        return
      }

      alert("User created successfully!")
      clearFormDraft(DRAFT_KEY)
      setHasRestoredDraft(false)

      /* ================= RESET ================= */
      setName("")
      setEmail("")
      setPhone("")
      setAddress("")
      setPassword("")
      setCategory("")
      setAssignedProducts([])
      setTermsTelemetry(null)

    } catch (err) {
      alert("Something went wrong")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white p-6 rounded shadow max-w-md">
      <h2 className="text-xl font-bold mb-4">
        {user?.role === "admin" ? "Create Member / Seller" : "Create User (Customer)"}
      </h2>

      {hasRestoredDraft && (
        <DraftBanner
          onClear={handleClearDraft}
          message="Restored details from your previous session."
        />
      )}

      <form onSubmit={handleSubmit}>

        <input
          className="border p-2 w-full mb-3 rounded"
          placeholder="Full Name *"
          value={name}
          onChange={e => setName(e.target.value)}
        />

        <input
          className="border p-2 w-full mb-3 rounded"
          placeholder="Email *"
          value={email}
          onChange={e => setEmail(e.target.value)}
        />

        <input
          className="border p-2 w-full mb-3 rounded"
          placeholder="Mobile Number (10 digits)"
          value={phone}
          maxLength={10}
          onChange={e => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
        />

        <input
          className="border p-2 w-full mb-3 rounded"
          placeholder="Address / Location (optional)"
          value={address}
          onChange={e => setAddress(e.target.value)}
        />

        <input
          type="password"
          className="border p-2 w-full mb-3 rounded"
          placeholder="Password *"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />

        <select
          className="border p-2 w-full mb-3"
          value={role}
          onChange={e => setRole(e.target.value)}
        >
          {/* Non-Admin → Strictly User only */}
          {user?.role !== "admin" && (
            <option value="user">User (Customer)</option>
          )}
          {/* Admin → sab bana sakta hai */}
          {user?.role === "admin" && (
            <>
              <option value="distributor">Distributor</option>
              <option value="super_ds">Super DS</option>
              <option value="seller">Seller (DS)</option>
              <option value="user">User</option>
            </>
          )}
        </select>

        <div className="mb-3">
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Category / Tag (Optional)
          </label>
          <select
            className="border p-2 w-full rounded text-sm mb-1.5"
            value={["", "Diabetic / Sugar", "BP / Hypertension", "Loan", "Investment", "Health / Rogsetu", "General"].includes(category) ? category : "custom"}
            onChange={e => {
              if (e.target.value !== "custom") setCategory(e.target.value)
              else setCategory("custom")
            }}
          >
            <option value="">-- Koi Category Select Karein (Optional) --</option>
            <option value="Diabetic / Sugar">🩸 Diabetic / Sugar</option>
            <option value="BP / Hypertension">💓 BP / Hypertension</option>
            <option value="Loan">💳 Loan</option>
            <option value="Investment">📈 Investment</option>
            <option value="Health / Rogsetu">🌿 Health / Rogsetu</option>
            <option value="General">🏷️ General</option>
            <option value="custom">✏️ Custom Category Likhein...</option>
          </select>
          {(!["", "Diabetic / Sugar", "BP / Hypertension", "Loan", "Investment", "Health / Rogsetu", "General"].includes(category) || category === "custom") && (
            <input
              className="border p-2 w-full rounded text-sm"
              placeholder="Custom category type karein..."
              value={category === "custom" ? "" : category}
              onChange={e => setCategory(e.target.value)}
            />
          )}
        </div>

        {/* 🔥 PRODUCT ASSIGN SECTION — only for seller/distributor */}
        {(role === "seller" || role === "distributor") && (
          <ProductAssignSection onChange={setAssignedProducts} />
        )}

        <div className="mt-3">
          <TermsSecurityBox
            value={termsTelemetry}
            onChange={setTermsTelemetry}
            contextLabel={user?.role === "admin" || user?.role === "semi_admin" ? "Member Creation (Optional)" : "New Member Creation"}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`bg-blue-600 text-white w-full py-2 rounded mt-4 ${
            loading ? "opacity-50 cursor-not-allowed" : ""
          }`}
        >
          {loading ? "Creating..." : "Create User"}
        </button>

      </form>
    </div>
  )
}
