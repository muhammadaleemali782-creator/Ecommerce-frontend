import { useEffect, useRef, useState } from "react"
import jsPDF from "jspdf"
import html2canvas from "html2canvas"

export default function VendorDocsModal({ docType = "welcome", profile, companySettings, onClose, onAcceptMou }) {
  const [activeDoc, setActiveDoc] = useState(docType)
  const [company, setCompany] = useState(companySettings || null)
  const [downloading, setDownloading] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const printRef = useRef(null)

  useEffect(() => {
    setActiveDoc(docType)
  }, [docType])

  useEffect(() => {
    if (companySettings) {
      setCompany(companySettings)
      return
    }
    const token = localStorage.getItem("token")
    if (!token) return
    fetch(`${import.meta.env.VITE_API_URL}/api/invoice-settings`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(d => setCompany(d))
      .catch(() => {})
  }, [companySettings])

  const companyName = company?.companyName || "EDUCA VEDA"
  const companyTagline = company?.tagline || "RESULTS NOT PROMISES"
  const companyAddress = company?.address || "Registered Office, India"
  const companyPhone = company?.phone || "-"
  const companyEmail = company?.email || "-"
  const companyGST = company?.gst || ""

  const vName = profile?.fullName || profile?.name || "Vendor Partner"
  const vId = profile?.name || "VN001"
  const vEmail = profile?.email || "-"
  const vPhone = profile?.phone || "-"
  const vAddress = profile?.address || "-"
  const biz = profile?.vendorBusinessDetails || {}
  const pay = profile?.vendorPaymentDetails || {}
  const bizName = biz.businessName || vName
  const issuedDate = new Date(biz.certificateIssuedAt || profile?.createdAt || Date.now()).toLocaleDateString("en-IN", {
    day: "2-digit", month: "long", year: "numeric"
  })
  const mouDate = biz.mouAcceptedAt
    ? new Date(biz.mouAcceptedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })
    : null

  const handleDownloadPDF = async () => {
    if (!printRef.current) return
    try {
      setDownloading(true)
      const canvas = await html2canvas(printRef.current, { scale: 2, useCORS: true, backgroundColor: "#ffffff" })
      const imgData = canvas.toDataURL("image/png")
      const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4" })
      const pdfW = pdf.internal.pageSize.getWidth()
      const pdfH = (canvas.height * pdfW) / canvas.width
      pdf.addImage(imgData, "PNG", 0, 0, pdfW, Math.min(pdfH, 297))
      pdf.save(`${vId}-${activeDoc}.pdf`)
    } catch (e) {
      alert("PDF export failed: " + e.message)
    } finally {
      setDownloading(false)
    }
  }

  const handlePrint = () => {
    if (!printRef.current) return
    const win = window.open("", "_blank", "width=900,height=700")
    if (!win) return window.print()
    win.document.write(`<html><head><title>${vId} - ${activeDoc}</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#0f172a;} @media print{body{padding:0;}}</style></head><body>${printRef.current.innerHTML}</body></html>`)
    win.document.close()
    win.focus()
    setTimeout(() => { win.print(); win.close() }, 300)
  }

  const handleAccept = async () => {
    if (!onAcceptMou) return
    try {
      setAccepting(true)
      await onAcceptMou()
    } finally {
      setAccepting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-stone-900 border border-white/15 rounded-3xl w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Top Controls */}
        <div className="sticky top-0 z-10 bg-stone-950/95 backdrop-blur border-b border-white/10 p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: "welcome", label: "Welcome Letter" },
              { key: "certificate", label: "Registration Certificate" },
              { key: "mou", label: "MOU / Agreement" },
            ].map(t => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveDoc(t.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                  activeDoc === t.key ? "bg-amber-400 text-stone-950" : "bg-white/10 text-stone-300 hover:bg-white/20"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {activeDoc === "mou" && !mouDate && onAcceptMou && (
              <button
                type="button"
                disabled={accepting}
                onClick={handleAccept}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 text-stone-950 text-xs font-black cursor-pointer hover:brightness-110 disabled:opacity-50"
              >
                {accepting ? "Signing..." : "Accept & Sign MOU"}
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-400/30 text-xs font-bold cursor-pointer hover:bg-sky-500/30"
            >
              Print
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPDF}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-bold cursor-pointer hover:bg-emerald-500/30"
            >
              {downloading ? "Generating..." : "Download PDF"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 text-white text-sm font-bold cursor-pointer hover:bg-white/20"
            >
              X
            </button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        <div className="p-4 sm:p-6">
          <div ref={printRef} className="bg-white text-stone-900 rounded-2xl p-6 sm:p-10 shadow-xl border-4 border-double border-amber-600/40 space-y-6">
            {/* Company Letterhead */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-stone-200 pb-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-black tracking-wider text-emerald-900 uppercase">{companyName}</h2>
                <p className="text-[11px] font-bold tracking-widest text-amber-700 uppercase">{companyTagline}</p>
                <p className="text-xs text-stone-600 mt-1">{companyAddress}</p>
              </div>
              <div className="text-xs text-stone-600 sm:text-right font-mono space-y-0.5">
                {companyGST && <div>GSTIN: {companyGST}</div>}
                <div>Email: {companyEmail}</div>
                <div>Phone: {companyPhone}</div>
                <div>Doc Ref: EV-{vId}-{activeDoc.toUpperCase()}</div>
              </div>
            </div>

            {activeDoc === "welcome" && (
              <div className="space-y-4 text-sm leading-relaxed">
                <div className="flex justify-between text-xs font-mono text-stone-600">
                  <div><strong>To:</strong> {vName} ({bizName})</div>
                  <div><strong>Date:</strong> {issuedDate}</div>
                </div>
                <div className="text-xs font-mono text-stone-600">
                  Vendor ID: <strong>{vId}</strong> | Email: {vEmail} | Phone: {vPhone}
                  <br />Address: {vAddress}
                </div>
                <h3 className="text-lg font-black text-emerald-900 pt-2 underline">
                  OFFICIAL VENDOR PARTNER WELCOME LETTER
                </h3>
                <p>Dear <strong>{vName}</strong>,</p>
                <p>
                  Warm greetings from <strong>{companyName}</strong>! We are delighted to welcome <strong>{bizName}</strong> as an authorized Vendor Supply Partner in the Educa-Veda ecosystem under Vendor ID <strong>{vId}</strong>.
                </p>
                <p>
                  Your Vendor Panel grants you dedicated capabilities to submit product catalogs with complete product specifications and your agreed Base Vendor Supply Price. Upon verification and quality approval by {companyName}, our administration configures the store retail pricing and makes your products live across the Educa-Veda Store network.
                </p>
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                  <div><strong>Registered Payout Account:</strong> {pay.bankName || "Not set"} {pay.accountNumber ? `(A/C: ****${String(pay.accountNumber).slice(-4)})` : ""} {pay.upiId ? `| UPI: ${pay.upiId}` : ""}</div>
                  <div><strong>Order Flow Policy:</strong> User Order Placed -&gt; Distributor Approval -&gt; Your Vendor Approval -&gt; Admin Final Approval.</div>
                  <div><strong>Wallet Credit Policy:</strong> Your fixed Vendor Base Price payout is credited immediately to My Wallet upon Admin Final Approval.</div>
                </div>
                <p>We look forward to a transparent, long-term, and mutually rewarding partnership.</p>
                <div className="pt-8 flex justify-between items-end text-xs">
                  <div>
                    <div className="font-bold text-stone-800">{vName}</div>
                    <div className="text-stone-500">Vendor Partner ({vId})</div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-emerald-900">Authorized Signatory</div>
                    <div className="text-stone-600">{companyName} Administration</div>
                  </div>
                </div>
              </div>
            )}

            {activeDoc === "certificate" && (
              <div className="text-center space-y-5 py-4 border-2 border-amber-500/40 rounded-2xl p-6 bg-amber-50/20">
                <div className="text-xs font-mono uppercase tracking-[0.25em] text-amber-700 font-bold">
                  Authorized Supply Partner
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-emerald-950 uppercase tracking-tight">
                  CERTIFICATE OF VENDOR REGISTRATION
                </h3>
                <p className="text-xs text-stone-600">This is to certify that the undermentioned entity is officially registered with <strong>{companyName}</strong></p>
                <div className="max-w-lg mx-auto p-5 rounded-xl bg-white border border-stone-200 shadow-sm text-left space-y-2 text-xs font-mono">
                  <div className="flex justify-between border-b pb-1"><span>Certificate No:</span><strong>EV-REG-{vId}</strong></div>
                  <div className="flex justify-between border-b pb-1"><span>Vendor Name:</span><strong>{vName}</strong></div>
                  <div className="flex justify-between border-b pb-1"><span>Business / Firm:</span><strong>{bizName}</strong></div>
                  <div className="flex justify-between border-b pb-1"><span>System Vendor ID:</span><strong>{vId}</strong></div>
                  <div className="flex justify-between border-b pb-1"><span>GST / PAN:</span><strong>{biz.gstNumber || "N/A"} / {biz.panNumber || "N/A"}</strong></div>
                  <div className="flex justify-between border-b pb-1"><span>Registered Phone:</span><strong>{vPhone}</strong></div>
                  <div className="flex justify-between"><span>Registration Date:</span><strong>{issuedDate}</strong></div>
                </div>
                <p className="text-xs text-stone-600 max-w-xl mx-auto">
                  The partner is authorized to submit products for catalog review, verify incoming customer orders assigned to their Vendor ID, and receive approved base-price settlements in their Vendor Wallet.
                </p>
                <div className="pt-6 flex justify-between items-end text-xs px-4">
                  <div className="text-left">
                    <div className="font-mono font-bold text-stone-700">Status: ACTIVE & VERIFIED</div>
                    <div className="text-stone-500">Issued: {issuedDate}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-emerald-900 uppercase">{companyName}</div>
                    <div className="text-stone-500">Digital Verification Seal</div>
                  </div>
                </div>
              </div>
            )}

            {activeDoc === "mou" && (
              <div className="space-y-3.5 text-xs leading-relaxed">
                <h3 className="text-base sm:text-lg font-black text-center text-emerald-900 uppercase underline">
                  MEMORANDUM OF UNDERSTANDING (MOU) & VENDOR SUPPLY AGREEMENT
                </h3>
                <p>
                  This Memorandum of Understanding ("Agreement") is entered into as of <strong>{mouDate || issuedDate}</strong> between <strong>{companyName}</strong> ("Platform / Educa-Veda") and <strong>{bizName}</strong> represented by <strong>{vName}</strong> (Vendor ID: <strong>{vId}</strong>, Phone: {vPhone}, Address: {vAddress}) ("Vendor").
                </p>
                <div className="space-y-2 bg-stone-50 p-4 rounded-xl border border-stone-200">
                  <p><strong>1. Product Submission & Pricing Governance:</strong> Vendor submits authentic product details and the fixed Base Supply Price ("&#8377; Base Price"). Final Educa-Veda Store selling price, customer MRP, promotional margin, and commission allocations (DRP/PPC) are exclusively decided and controlled by {companyName} Admin/Semi-Admin upon quality verification.</p>
                  <p><strong>2. Platform Role Restriction:</strong> Dedicated Vendor accounts are restricted solely to catalog management and processing/approving incoming orders for their own products. Vendors shall not place consumer or self-orders through the Store checkout.</p>
                  <p><strong>3. 4-Stage Order Fulfillment Workflow:</strong> Every order containing Vendor products follows: (i) User Order Placed -&gt; (ii) Distributor Approval -&gt; (iii) Vendor Approval -&gt; (iv) Admin Final Approval. Rejection at any stage cancels fulfillment cleanly.</p>
                  <p><strong>4. Financial Settlement & Wallet Payouts:</strong> Vendor Base Price is credited to the Vendor Cash Wallet ("My Wallet") exclusively after Stage 4 Admin Final Approval. Withdrawals are processed to the verified Bank Account / UPI recorded in Vendor Profile ({pay.bankName || "Pending Bank Setup"} {pay.upiId ? `/ ${pay.upiId}` : ""}).</p>
                  <p><strong>5. Quality & Authenticity Compliance:</strong> Vendor warrants all supplied goods meet statutory labeling, quality, and safety standards. Non-compliance permits immediate delisting and hold of unsettled payouts.</p>
                </div>
                <div className="pt-6 grid grid-cols-2 gap-6 text-xs">
                  <div className="border-t border-stone-300 pt-2">
                    <div className="font-bold">For Vendor: {vName} ({vId})</div>
                    <div>MOU Status: {mouDate ? `Accepted & Digitally Signed on ${mouDate}` : "Pending Digital Acceptance"}</div>
                  </div>
                  <div className="border-t border-stone-300 pt-2 text-right">
                    <div className="font-bold">For {companyName}</div>
                    <div>Authorized Signatory</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
