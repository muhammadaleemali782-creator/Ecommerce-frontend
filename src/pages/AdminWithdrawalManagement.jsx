import { useState, useEffect } from "react"
import InlineLoader from "../components/InlineLoader"
import { useTheme } from "../context/ThemeContext"
import { CardSkeleton } from "../components/Skeleton"
import PaymentProofModal, { getProofUrl } from "../components/PaymentProofModal"

/* =====================================================
   ADMIN WITHDRAWAL MANAGEMENT (MOBILE RESPONSIVE)
   Approve/Reject withdrawal requests
===================================================== */

export default function AdminWithdrawalManagement() {
  const { isDark } = useTheme()
  const [view, setView] = useState("withdrawal") // "withdrawal" | "rewards"

  const [loading, setLoading] = useState(true)
  const [requests, setRequests] = useState([])
  const [filter, setFilter] = useState("pending")
  const [message, setMessage] = useState({ type: "", text: "", reqForWhatsApp: null })
  const [ppcRate, setPpcRate] = useState(0)
  const [cardUtr, setCardUtr] = useState({})
  const [cardProof, setCardProof] = useState({})
  const [uploadingProof, setUploadingProof] = useState({})
  const [viewProofModal, setViewProofModal] = useState({ show: false, url: "", req: null })
  const [editingProofId, setEditingProofId] = useState(null)
  const [editProofUrl, setEditProofUrl] = useState("")
  const [copiedId, setCopiedId] = useState(null)
  const [copiedAll, setCopiedAll] = useState(false)

  const [rewardRequests, setRewardRequests] = useState([])
  const [googleSheetWebhookUrl, setGoogleSheetWebhookUrl] = useState("")
  const [showSheetSettings, setShowSheetSettings] = useState(false)
  const [sheetUrlInput, setSheetUrlInput] = useState("")
  const [savingSheetUrl, setSavingSheetUrl] = useState(false)
  const [copiedScript, setCopiedScript] = useState(false)
  
  const [modalData, setModalData] = useState({
    show: false,
    action: "",
    context: "withdrawal", // "withdrawal" | "reward"
    request: null,
    transactionId: "",
    note: "",
    paymentProof: ""
  })

  const switchView = (v) => {
    setView(v)
    setFilter("pending")
    setMessage({ type: "", text: "" })
  }
  
  useEffect(() => {
    fetchPPCRate()
  }, [])

  useEffect(() => {
    if (view === "withdrawal") fetchRequests()
    else fetchRewardRequests()
  }, [filter, view])

  const fetchRewardRequests = async () => {
    try {
      setLoading(true)

      const token = localStorage.getItem("token")
      if (!token) return

      const url = filter && filter !== "pending"
        ? `${import.meta.env.VITE_API_URL}/api/rewards/admin/all?status=${filter}`
        : filter === "pending"
          ? `${import.meta.env.VITE_API_URL}/api/rewards/admin/pending`
          : `${import.meta.env.VITE_API_URL}/api/rewards/admin/all`

      const res = await fetch(url, {
        headers: { "Authorization": `Bearer ${token}` }
      })

      if (res.ok) {
        const data = await res.json()
        setRewardRequests(data)
      }
    } catch (err) {
      console.error("Fetch reward requests error:", err)
    } finally {
      setLoading(false)
    }
  }

  const handlePayReward = async () => {
    try {
      setLoading(true)
      const token = localStorage.getItem("token")
      if (!token) return

      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/rewards/admin/pay/${modalData.request._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({})
      })

      const data = await res.json()

      if (res.ok) {
        setMessage({ type: "success", text: "Reward marked as paid!" })
        closeModal()
        fetchRewardRequests()
      } else {
        setMessage({ type: "error", text: data.message || "Failed to mark as paid" })
      }
    } catch (err) {
      console.error("Pay reward error:", err)
      setMessage({ type: "error", text: "Failed to mark reward as paid" })
    } finally {
      setLoading(false)
    }
  }

  const handleRejectReward = async () => {
    try {
      setLoading(true)
      const token = localStorage.getItem("token")
      if (!token) return

      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/rewards/admin/reject/${modalData.request._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ note: modalData.note || "Rejected by admin" })
      })

      const data = await res.json()

      if (res.ok) {
        setMessage({ type: "success", text: "Reward claim rejected" })
        closeModal()
        fetchRewardRequests()
      } else {
        setMessage({ type: "error", text: data.message || "Failed to reject" })
      }
    } catch (err) {
      console.error("Reject reward error:", err)
      setMessage({ type: "error", text: "Failed to reject reward claim" })
    } finally {
      setLoading(false)
    }
  }

  const fetchPPCRate = async () => {
    try {
      const token = localStorage.getItem("token")
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/ppc-settings`, {
        headers: { "Authorization": `Bearer ${token}` }
      })
      if (res.ok) {
        const data = await res.json()
        setPpcRate(data.basePPCValue || 0)
        setGoogleSheetWebhookUrl(data.googleSheetWebhookUrl || "")
        setSheetUrlInput(data.googleSheetWebhookUrl || "")
      }
    } catch (err) {
      console.error("PPC rate fetch error:", err)
    }
  }

  const handleSaveSheetUrl = async () => {
    try {
      setSavingSheetUrl(true)
      const token = localStorage.getItem("token")
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/ppc-settings/update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ googleSheetWebhookUrl: sheetUrlInput.trim() })
      })
      if (res.ok) {
        setGoogleSheetWebhookUrl(sheetUrlInput.trim())
        setShowSheetSettings(false)
        setMessage({ type: "success", text: "Google Sheet Webhook URL saved successfully!" })
      } else {
        alert("Failed to save Sheet Webhook URL")
      }
    } catch {
      alert("Error saving Sheet Webhook URL")
    } finally {
      setSavingSheetUrl(false)
    }
  }
  
  const fetchRequests = async () => {
    try {
      setLoading(true)
      
      const token = localStorage.getItem("token")
      if (!token) return
      
      const url = filter 
        ? `${import.meta.env.VITE_API_URL}/api/withdrawal/admin/all?status=${filter}`
        : `${import.meta.env.VITE_API_URL}/api/withdrawal/admin/all`
      
      const res = await fetch(url, {
        headers: { "Authorization": `Bearer ${token}` }
      })
      
      if (res.ok) {
        const data = await res.json()
        setRequests(data)
      }
      
    } catch (err) {
      console.error("Fetch requests error:", err)
    } finally {
      setLoading(false)
    }
  }
  
  const cleanPhoneForWhatsApp = (raw) => {
    if (!raw) return ""
    let digits = String(raw).replace(/\D/g, "")
    if (digits.startsWith("0")) digits = digits.slice(1)
    if (digits.length === 10) digits = "91" + digits
    else if (digits.length === 9) digits = "91" + digits
    else if (!digits.startsWith("91") && digits.length > 5) digits = "91" + digits
    return digits
  }

  const sendWhatsAppApproval = (req, utrOverride) => {
    const rawPhone = req?.userId?.phone
    const phone = cleanPhoneForWhatsApp(rawPhone)
    if (!phone) {
      alert("Is user ka phone number nahi mila!")
      return
    }
    const name = req?.userId?.fullName || req?.userId?.name || "Partner"
    const isCashReq = ["royaltyWallet", "drpWallet", "vendorWallet"].includes(req?.walletType)
    const amountPPC = req?.amount || 0
    const rupeeVal = isCashReq
      ? Number(req?.amount || 0).toFixed(2)
      : (req?.ppcRateAtRequest > 0
        ? (req?.rupeeValueAtRequest?.toFixed(2) || (req?.amount * req?.ppcRateAtRequest * (req?.percentageAtRequest / 100)).toFixed(2))
        : (ppcRate > 0 ? (req?.amount * ppcRate * 0.25).toFixed(2) : (req?.amount * 10).toFixed(2)))
    const utr = utrOverride || req?.utrNumber || req?.transactionId || cardUtr[req?._id] || "N/A"

    const message = `Namaste ${name} ji! 🙏\n\nAapka EDUCA-VEDA Withdrawal Request APPROVED ho gaya hai aur payment transfer kar diya gaya hai.\n\n💰 Amount: ₹${rupeeVal}\n${isCashReq ? `💼 Wallet: ${getWalletLabel(req?.walletType)}` : `🪙 PPC Withdrawn: ${amountPPC} PPC`}\n🏦 Payment Mode: ${req?.paymentMethod || "UPI / Bank"}\n📋 Account Details: ${req?.paymentDetails || "N/A"}\n🔢 Payment UTR / Ref No: ${utr}\n\nPayment aapke account me verify kar lein. Thank you for working with EDUCA-VEDA!`

    const url = `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(message)}`
    window.open(url, "_blank")
  }

  const openModal = (action, request, context = "withdrawal") => {
    setModalData({
      show: true,
      action,
      context,
      request,
      transactionId: cardUtr[request?._id] || "",
      note: "",
      paymentProof: cardProof[request?._id] || request?.paymentProof || ""
    })
    setMessage({ type: "", text: "", reqForWhatsApp: null })
  }
  
  const closeModal = () => {
    setModalData({
      show: false,
      action: "",
      context: "withdrawal",
      request: null,
      transactionId: "",
      note: "",
      paymentProof: ""
    })
  }

  const handleFileUpload = async (file, reqId) => {
    if (!file) return
    try {
      setUploadingProof(prev => ({ ...prev, [reqId]: true }))
      const token = localStorage.getItem("token")
      const formData = new FormData()
      formData.append("proof", file)

      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/withdrawal/admin/upload-proof`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` },
        body: formData
      })
      const data = await res.json()
      if (res.ok && data.url) {
        setCardProof(prev => ({ ...prev, [reqId]: data.url }))
      } else {
        alert(data.message || "Failed to upload file")
      }
    } catch (err) {
      console.error("Upload error:", err)
      alert("Error uploading screenshot")
    } finally {
      setUploadingProof(prev => ({ ...prev, [reqId]: false }))
    }
  }

  const handleUpdateProof = async (reqId, proofUrl) => {
    try {
      setLoading(true)
      const token = localStorage.getItem("token")
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/withdrawal/admin/update-proof/${reqId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ paymentProof: proofUrl })
      })
      const data = await res.json()
      if (res.ok) {
        setMessage({ type: "success", text: "Payment slip/proof updated successfully!" })
        setEditingProofId(null)
        setEditProofUrl("")
        fetchRequests()
      } else {
        setMessage({ type: "error", text: data.message || "Failed to update proof" })
      }
    } catch (err) {
      console.error("Update proof error:", err)
      setMessage({ type: "error", text: "Failed to update payment proof" })
    } finally {
      setLoading(false)
    }
  }

  const handleDirectCardApprove = async (req) => {
    const utr = (cardUtr[req._id] || "").trim()
    if (!utr) {
      // If UTR is empty on card, open modal so admin can enter it
      openModal("approve", req)
      return
    }

    try {
      setLoading(true)
      const token = localStorage.getItem("token")
      if (!token) return

      const proof = (cardProof[req._id] || "").trim()

      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/withdrawal/admin/approve/${req._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          transactionId: utr,
          utrNumber: utr,
          note: "Approved via quick UTR",
          paymentProof: proof
        })
      })

      const data = await res.json()

      if (res.ok) {
        const approvedReq = { ...req, utrNumber: utr, paymentProof: proof }
        setMessage({ 
          type: "success", 
          text: `Withdrawal approved successfully! UTR: ${utr}`,
          reqForWhatsApp: approvedReq
        })
        fetchRequests()
      } else {
        setMessage({ type: "error", text: data.message || "Failed to approve" })
      }
    } catch (err) {
      console.error("Direct approve error:", err)
      setMessage({ type: "error", text: "Failed to approve withdrawal" })
    } finally {
      setLoading(false)
    }
  }
  
  const handleApprove = async () => {
    try {
      if (modalData.context === "withdrawal" && !modalData.transactionId?.trim()) {
        alert("Payment UTR / Bank Reference Number dalna zaroori hai!")
        return
      }

      setLoading(true)
      
      const token = localStorage.getItem("token")
      if (!token) return
      
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/withdrawal/admin/approve/${modalData.request._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          transactionId: modalData.transactionId?.trim(),
          utrNumber: modalData.transactionId?.trim(),
          note: modalData.note,
          paymentProof: (modalData.paymentProof || "").trim()
        })
      })
      
      const data = await res.json()
      
      if (res.ok) {
        const approvedReq = { ...modalData.request, utrNumber: modalData.transactionId?.trim(), paymentProof: (modalData.paymentProof || "").trim() }
        setMessage({ 
          type: "success", 
          text: `Withdrawal approved successfully! UTR: ${modalData.transactionId?.trim()}`,
          reqForWhatsApp: approvedReq
        })
        closeModal()
        fetchRequests()
      } else {
        setMessage({ type: "error", text: data.message || "Failed to approve" })
      }
      
    } catch (err) {
      console.error("Approve error:", err)
      setMessage({ type: "error", text: "Failed to approve withdrawal" })
    } finally {
      setLoading(false)
    }
  }
  
  const handleReject = async () => {
    try {
      setLoading(true)
      
      const token = localStorage.getItem("token")
      if (!token) return
      
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/withdrawal/admin/reject/${modalData.request._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          reason: modalData.note || "Rejected by admin"
        })
      })
      
      const data = await res.json()
      
      if (res.ok) {
        setMessage({ type: "success", text: "Withdrawal rejected" })
        closeModal()
        fetchRequests()
      } else {
        setMessage({ type: "error", text: data.message || "Failed to reject" })
      }
      
    } catch (err) {
      console.error("Reject error:", err)
      setMessage({ type: "error", text: "Failed to reject withdrawal" })
    } finally {
      setLoading(false)
    }
  }
  
  const getWalletLabel = (type) => {
    if (type === "sellerWallet") return "Direct Seller / Network Wallet"
    if (type === "sellerWalletAsSeller") return "Team Super DS / Seller Wallet"
    if (type === "userWalletAsSeller") return "Direct PPC Wallet"
    if (type === "distSellerWallet") return "Distributor's Direct Seller Wallet"
    if (type === "distributorWallet") return "Distributor Wallet"
    if (type === "drpWallet") return "DRP Cash Wallet (DS)"
    if (type === "vendorWallet") return "Vendor Cash Wallet"
    if (type === "royaltyWallet") return "Royalty & Salary Cash Wallet"
    return type
  }

  const getRequestRowData = (req, idx = 1) => {
    const rupeeVal = req.ppcRateAtRequest > 0 
      ? (req.rupeeValueAtRequest?.toFixed(2) || (req.amount * req.ppcRateAtRequest * (req.percentageAtRequest / 100)).toFixed(2))
      : (ppcRate > 0 ? (req.amount * ppcRate * 0.25).toFixed(2) : (req.amount || 0))
    const utr = cardUtr[req._id] || req.utrNumber || req.transactionId || ""
    const d = req.createdAt ? new Date(req.createdAt) : new Date()
    const day = d.toLocaleDateString("en-IN", { weekday: "long" })
    const dateStr = `${day}, ${d.toLocaleString("en-IN")}`
    const name = req.userId?.fullName || req.userId?.name || "Unknown"
    const sysId = req.userId?.name || "—"
    const role = req.userRole || req.userId?.role || "—"
    const email = req.userId?.email || "—"
    const phone = req.userId?.phone || "—"
    const wallet = getWalletLabel(req.walletType)
    const ppc = req.amount || 0
    const paymentMode = req.paymentMethod || "—"
    const paymentDetails = req.paymentDetails || "—"
    const qrLink = req.qrCodeUrl ? (req.qrCodeUrl.startsWith("http") ? req.qrCodeUrl : `${window.location.origin}${req.qrCodeUrl}`) : ""
    const status = req.status?.toUpperCase() || "PENDING"
    const screenshot = req.paymentProof ? (req.paymentProof.startsWith("http") ? req.paymentProof : `${window.location.origin}${req.paymentProof}`) : ""
    const remarks = req.adminNote || (req.status === "approved" ? "PAYMENT DONE" : req.status === "rejected" ? (req.rejectionReason || "REJECTED") : "")

    return [idx, dateStr, name, sysId, role, phone, email, wallet, ppc, rupeeVal, paymentMode, paymentDetails, qrLink, utr, status, screenshot, remarks]
  }

  const copyForExcel = (req) => {
    const headers = ["S no", "Date", "Name", "System ID", "Role", "Phone", "Email", "Origin Wallet", "PPC Amount", "Payout (₹)", "Payment Mode", "Account Details", "QR Code", "UTR / Ref No", "Status", "Screenshot", "REMARKS"]
    const row = getRequestRowData(req, 1)
    const tsv = headers.join("\t") + "\n" + row.join("\t")

    navigator.clipboard.writeText(tsv).then(() => {
      setCopiedId(req._id)
      setTimeout(() => setCopiedId(null), 2500)
    }).catch(err => {
      console.error("Clipboard copy error:", err)
    })
  }

  const copyAllForExcel = () => {
    if (!requests.length) return
    const headers = ["S no", "Date", "Name", "System ID", "Role", "Phone", "Email", "Origin Wallet", "PPC Amount", "Payout (₹)", "Payment Mode", "Account Details", "QR Code", "UTR / Ref No", "Status", "Screenshot", "REMARKS"]
    const rows = requests.map((r, i) => getRequestRowData(r, i + 1).join("\t"))
    const tsv = headers.join("\t") + "\n" + rows.join("\n")

    navigator.clipboard.writeText(tsv).then(() => {
      setCopiedAll(true)
      setTimeout(() => setCopiedAll(false), 2500)
    }).catch(err => {
      console.error("Clipboard copy error:", err)
    })
  }

  const copyAppsScriptCode = () => {
    const scriptCode = `function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return ContentService.createTextOutput(JSON.stringify({ status: "error", message: "No post data received" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName("Withdrawals") || ss.getActiveSheet();
    
    var headers = [
      "S no", "Date", "Name", "System ID", "Role", "Phone", "Email",
      "Origin Wallet", "PPC Amount", "Payout (₹)", "Payment Mode", "Account Details",
      "QR Code", "UTR / Ref No", "Status", "Screenshot", "REMARKS"
    ];
    
    // Set headers if new/empty sheet
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers);
      var headerRange = sheet.getRange(1, 1, 1, headers.length);
      headerRange.setFontWeight("bold");
      headerRange.setBackground("#d9d9d9");
      headerRange.setHorizontalAlignment("center");
      headerRange.setBorder(true, true, true, true, true, true, "#555555", SpreadsheetApp.BorderStyle.SOLID);
    }
    
    // Standalone file upload to Google Drive (Admin attaches proof/screenshot)
    if (data.action === "UPLOAD_FILE" && data.fileBase64) {
      try {
        var pParts = data.fileBase64.split(",");
        var pMime = pParts[0].match(/:(.*?);/)[1];
        var pDecoded = Utilities.base64Decode(pParts[1]);
        var pBlob = Utilities.newBlob(pDecoded, pMime, (data.fileName || "Slip-" + Date.now()) + ".jpg");
        var pFolders = DriveApp.getFoldersByName("Educa_Withdrawal_QR");
        var pFolder = pFolders.hasNext() ? pFolders.next() : DriveApp.createFolder("Educa_Withdrawal_QR");
        pFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        var pFile = pFolder.createFile(pBlob);
        pFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        return ContentService.createTextOutput(JSON.stringify({ status: "success", url: pFile.getUrl() }))
          .setMimeType(ContentService.MimeType.JSON);
      } catch (err) {
        return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
          .setMimeType(ContentService.MimeType.JSON);
      }
    }

    // If UPDATE action (Admin approved / rejected / attached proof on website)
    if (data.action === "UPDATE") {
      var lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        var dataRange = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
        for (var i = dataRange.length - 1; i >= 0; i--) {
          var rowSysId = String(dataRange[i][3] || "").trim(); // System ID is Col D
          var rowStatus = String(dataRange[i][14] || "").trim(); // Status is Col O
          
          if ((data.systemId && rowSysId === String(data.systemId).trim()) || (rowStatus === "PENDING")) {
            var targetRow = i + 2;
            if (data.utrNumber) sheet.getRange(targetRow, 14).setValue(data.utrNumber);
            if (data.status) {
              var statusCell = sheet.getRange(targetRow, 15);
              statusCell.setValue(data.status);
              if (data.status === "APPROVED") {
                statusCell.setFontColor("#15803d").setFontWeight("bold");
              } else if (data.status === "REJECTED") {
                statusCell.setFontColor("#b91c1c").setFontWeight("bold");
              }
            }
            if (data.screenshot) {
              var slipUrl = data.screenshot;
              if (slipUrl.indexOf("data:image") === 0) {
                try {
                  var sParts = slipUrl.split(",");
                  var sMime = sParts[0].match(/:(.*?);/)[1];
                  var sDecoded = Utilities.base64Decode(sParts[1]);
                  var sBlob = Utilities.newBlob(sDecoded, sMime, "Slip-" + (data.systemId || "slip") + "-" + Date.now() + ".jpg");
                  var sFolders = DriveApp.getFoldersByName("Educa_Withdrawal_QR");
                  var sFolder = sFolders.hasNext() ? sFolders.next() : DriveApp.createFolder("Educa_Withdrawal_QR");
                  sFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
                  var sFile = sFolder.createFile(sBlob);
                  sFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
                  slipUrl = sFile.getUrl();
                } catch (_) {}
              }
              sheet.getRange(targetRow, 16).setFormula('=HYPERLINK("' + slipUrl + '", "👁️ View Slip")');
            }
            if (data.remarks) sheet.getRange(targetRow, 17).setValue(data.remarks);
            
            // Reapply borders
            sheet.getRange(targetRow, 1, 1, headers.length).setBorder(true, true, true, true, true, true, "#999999", SpreadsheetApp.BorderStyle.SOLID);
            break;
          }
        }
      }
      return ContentService.createTextOutput(JSON.stringify({ status: "success", updated: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    // Save QR to Google Drive and provide direct View/Download link
    var qrViewUrl = "";
    if (data.qrBase64 && data.qrBase64.indexOf("data:image") === 0) {
      try {
        var parts = data.qrBase64.split(",");
        var mime = parts[0].match(/:(.*?);/)[1];
        var decoded = Utilities.base64Decode(parts[1]);
        var blob = Utilities.newBlob(decoded, mime, "QR-" + (data.userId || "user") + "-" + new Date().getTime() + ".jpg");
        var folder;
        var folders = DriveApp.getFoldersByName("Educa_Withdrawal_QR");
        if (folders.hasNext()) {
          folder = folders.next();
        } else {
          folder = DriveApp.createFolder("Educa_Withdrawal_QR");
        }
        folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        var file = folder.createFile(blob);
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        qrViewUrl = file.getUrl();
      } catch (e) {
        Logger.log("Drive save error: " + e.message);
      }
    } else if (data.qrCodeUrl) {
      qrViewUrl = data.qrCodeUrl;
    }
    
    var qrDirectDownload = "";
    if (file) {
      qrDirectDownload = "https://drive.google.com/uc?export=download&id=" + file.getId();
    } else if (data.qrCodeUrl) {
      var matchId = data.qrCodeUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
      qrDirectDownload = matchId ? ("https://drive.google.com/uc?export=download&id=" + matchId[1]) : data.qrCodeUrl;
    }
    var qrFormula = qrDirectDownload ? '=HYPERLINK("' + qrDirectDownload + '", "⬇️ Download QR")' : "—";
    var slipFormula = data.screenshot ? '=HYPERLINK("' + data.screenshot + '", "👁️ View Slip")' : "";
    
    var newRow = [
      sNo,
      data.date || new Date().toLocaleString("en-IN"),
      data.name || "",
      data.userId || "",
      data.role || "",
      data.phone ? "'" + data.phone : "",
      data.email || "",
      data.originWallet || "",
      data.amountPPC || 0,
      data.rupeeValue || 0,
      data.paymentMethod || "",
      data.paymentDetails || "",
      qrFormula,
      data.utrNumber || "",
      data.status || "PENDING",
      slipFormula,
      data.remarks || ""
    ];
    
    sheet.appendRow(newRow);
    var currentRow = sheet.getLastRow();
    sheet.getRange(currentRow, 1).setNumberFormat("0"); // Ensure S.No is never formatted as date
    var rowRange = sheet.getRange(currentRow, 1, 1, headers.length);
    
    // Border formatting on entire row
    rowRange.setBorder(true, true, true, true, true, true, "#888888", SpreadsheetApp.BorderStyle.SOLID);
    
    // Alignment and Styling
    sheet.getRange(currentRow, 1).setHorizontalAlignment("center");
    sheet.getRange(currentRow, 5).setHorizontalAlignment("center");
    sheet.getRange(currentRow, 9, 1, 2).setHorizontalAlignment("right");
    sheet.getRange(currentRow, 13).setHorizontalAlignment("center").setFontColor("#0284c7").setFontWeight("bold");
    
    // Status Dropdown & Color formatting
    var statusCell = sheet.getRange(currentRow, 15);
    statusCell.setHorizontalAlignment("center").setFontWeight("bold");
    var statusRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(["PENDING", "APPROVED", "REJECTED"], true)
      .setAllowInvalid(false)
      .build();
    statusCell.setDataValidation(statusRule);

    if (data.status === "APPROVED") {
      statusCell.setFontColor("#15803d");
    } else if (data.status === "REJECTED") {
      statusCell.setFontColor("#b91c1c");
    } else {
      statusCell.setFontColor("#d97706");
    }
    
    return ContentService.createTextOutput(JSON.stringify({ status: "success", qrUrl: qrViewUrl, qrDownload: qrDirectDownload }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// ⭐ CUSTOM MENU IN GOOGLE SHEETS FOR INSERTING SCREENSHOT / SLIP
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("📸 Educa Actions")
    .addItem("📎 Attach Screenshot to Selected Row", "showUploadDialog")
    .addToUi();
}

function showUploadDialog() {
  var html = HtmlService.createHtmlOutput(
    '<!DOCTYPE html><html><head><base target="_top"><style>' +
    'body { font-family: sans-serif; padding: 16px; margin: 0; background: #f8fafc; color: #1e293b; }' +
    'h3 { margin: 0 0 6px 0; font-size: 15px; font-weight: 700; color: #0f172a; }' +
    'p { font-size: 12px; color: #64748b; margin: 0 0 14px 0; }' +
    '.file-box { border: 2px dashed #94a3b8; border-radius: 10px; padding: 20px; text-align: center; background: white; cursor: pointer; display: block; }' +
    '.file-box:hover { border-color: #0284c7; background: #f0f9ff; }' +
    'input[type="file"] { display: none; }' +
    'button { width: 100%; margin-top: 12px; background: #0284c7; color: white; border: none; padding: 10px; border-radius: 8px; font-weight: 700; font-size: 13px; cursor: pointer; }' +
    '#msg { margin-top: 10px; font-size: 12px; font-weight: 600; text-align: center; }' +
    '</style></head><body>' +
    '<h3>📎 Attach Payment Screenshot</h3>' +
    '<p>Selected row me screenshot attach ho jayega aur website pe sync ho jayega.</p>' +
    '<label class="file-box" for="slipInput">' +
    '  <span id="labelTxt">📁 Choose Screenshot / Receipt</span>' +
    '  <input type="file" id="slipInput" accept="image/*" onchange="onFile(this)" />' +
    '</label>' +
    '<button id="uploadBtn" onclick="doUpload()" style="display:none;">Upload & Attach to Row</button>' +
    '<div id="msg"></div>' +
    '<script>' +
    'var selectedFile = null;' +
    'function onFile(input) {' +
    '  if (input.files && input.files[0]) {' +
    '    selectedFile = input.files[0];' +
    '    document.getElementById("labelTxt").innerText = "✓ " + selectedFile.name;' +
    '    document.getElementById("uploadBtn").style.display = "block";' +
    '  }' +
    '}' +
    'function doUpload() {' +
    '  if (!selectedFile) return;' +
    '  var btn = document.getElementById("uploadBtn");' +
    '  btn.disabled = true; btn.innerText = "Uploading to Drive...";' +
    '  var reader = new FileReader();' +
    '  reader.onload = function(e) {' +
    '    google.script.run' +
    '      .withSuccessHandler(function(res) {' +
    '        document.getElementById("msg").innerHTML = "<span style=\'color:#16a34a\'>✓ Attached! Closing...</span>";' +
    '        setTimeout(function() { google.script.host.close(); }, 1200);' +
    '      })' +
    '      .withFailureHandler(function(err) {' +
    '        document.getElementById("msg").innerHTML = "<span style=\'color:#dc2626\'>Error: " + err.message + "</span>";' +
    '        btn.disabled = false; btn.innerText = "Retry Upload";' +
    '      })' +
    '      .saveSlipToActiveRow(e.target.result, selectedFile.name);' +
    '  };' +
    '  reader.readAsDataURL(selectedFile);' +
    '}' +
    '</script></body></html>'
  ).setWidth(400).setHeight(270);
  SpreadsheetApp.getUi().showModalDialog(html, "Attach Screenshot");
}

function saveSlipToActiveRow(base64Data, fileName) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var row = sheet.getActiveCell().getRow();
  if (row < 2) throw new Error("Kripya row 2 ya uske neeche wali data row select karein!");
  
  var parts = base64Data.split(",");
  var mime = parts[0].match(/:(.*?);/)[1];
  var decoded = Utilities.base64Decode(parts[1]);
  var blob = Utilities.newBlob(decoded, mime, fileName || ("Slip-" + Date.now() + ".jpg"));
  
  var folders = DriveApp.getFoldersByName("Educa_Withdrawal_QR");
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder("Educa_Withdrawal_QR");
  folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  
  var slipUrl = file.getUrl();
  sheet.getRange(row, 16).setFormula('=HYPERLINK("' + slipUrl + '", "👁️ View Slip")');
  
  var systemId = sheet.getRange(row, 4).getValue();
  var utrNumber = String(sheet.getRange(row, 14).getValue() || "").trim();
  var status = String(sheet.getRange(row, 15).getValue() || "PENDING").trim();
  var remarks = String(sheet.getRange(row, 17).getValue() || "").trim();
  
  if (systemId) {
    var backendUrl = "https://e-commerce-backend-80q6.onrender.com/api/withdrawal/sheet-sync";
    try {
      UrlFetchApp.fetch(backendUrl, {
        method: "POST",
        contentType: "application/json",
        muteHttpExceptions: true,
        payload: JSON.stringify({
          systemId: systemId,
          utrNumber: utrNumber,
          status: status,
          screenshot: slipUrl,
          remarks: remarks
        })
      });
    } catch (_) {}
  }
  return { success: true, url: slipUrl };
}

// ⭐ TWO-WAY SYNC: Jab bhi Google Sheet me Status, UTR ya Screenshot edit hoga, website pe auto update ho jayega!
function onEdit(e) {
  try {
    var sheet = e.source.getActiveSheet();
    var range = e.range;
    var row = range.getRow();
    var col = range.getColumn();
    if (row < 2) return; // Skip header
    
    // Columns: UTR (14), Status (15), Screenshot (16), Remarks (17)
    if (col >= 14 && col <= 17) {
      var systemId = sheet.getRange(row, 4).getValue(); // Col D: System ID
      if (!systemId) return;
      
      var utrNumber = String(sheet.getRange(row, 14).getValue() || "").trim();
      var status = String(sheet.getRange(row, 15).getValue() || "").trim();
      var screenshot = String(sheet.getRange(row, 16).getValue() || "").trim();
      var remarks = String(sheet.getRange(row, 17).getValue() || "").trim();
      
      // Update cell color if status changed
      if (col === 15) {
        var statusCell = sheet.getRange(row, 15);
        if (status === "APPROVED") statusCell.setFontColor("#15803d").setFontWeight("bold");
        else if (status === "REJECTED") statusCell.setFontColor("#b91c1c").setFontWeight("bold");
        else statusCell.setFontColor("#d97706").setFontWeight("bold");
      }
      
      var backendUrl = "https://e-commerce-backend-80q6.onrender.com/api/withdrawal/sheet-sync";
      UrlFetchApp.fetch(backendUrl, {
        method: "POST",
        contentType: "application/json",
        muteHttpExceptions: true,
        payload: JSON.stringify({
          systemId: systemId,
          utrNumber: utrNumber,
          status: status,
          screenshot: screenshot,
          remarks: remarks
        })
      });
    }
  } catch (err) {
    Logger.log("onEdit sync error: " + err.toString());
  }
}

// ⭐ RUN THIS ONCE TO CLEAN & MERGE ALL DATA FROM SHEET 2 & SHEET 1
function fixAndMergeAllData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("Withdrawals") || ss.getActiveSheet();
  
  var headers = [
    "S no", "Date", "Name", "System ID", "Role", "Phone", "Email",
    "Origin Wallet", "PPC Amount", "Payout (₹)", "Payment Mode", "Account Details",
    "QR Code", "UTR / Ref No", "Status", "Screenshot", "REMARKS"
  ];
  
  sheet.clear();
  sheet.getRange("A:A").setNumberFormat("0"); // Clear any old Date formatting from Column A
  sheet.appendRow(headers);
  
  var headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setFontWeight("bold").setBackground("#d9d9d9").setHorizontalAlignment("center");
  headerRange.setBorder(true, true, true, true, true, true, "#555555", SpreadsheetApp.BorderStyle.SOLID);
  
  var allData = [
    [1, "23/9/2026, 22:20:08", "DB001/DS024", "DB001/DS024", "seller", "'6361438937", "vivek@educa.com", "User Wallet", 55, 1100, "gpay", "Kotak mahindra ban-5915 7267965160-g2d3-3@ybl", "—", "", "REJECTED", "", "UPI NOT FOUND"],
    [2, "23/9/2026, 20:56:14", "DB001/DS001", "DB001/DS001", "seller", "'7457908475", "akgupta0004@educa.com", "Direct Seller Wallet", 10, 100, "phonepe", "7457908475.wallet@phonepe", "—", "", "REJECTED", "", ""],
    [3, "26/9/2026, 20:02:49", "DB001/DS001", "DB001/DS001", "seller", "'7457908475", "akgupta0004@educa.com", "Direct Seller Wallet", 12, 120, "upi", "7457908475@fam", "—", "366883091841", "APPROVED", "", "PAYMENT DONE"],
    [4, "26/9/2026, 20:17:32", "Sandhya Gupta", "DB001/DS022", "seller", "'7619967319", "sandhya@educa.com", "User Wallet", 12, 240, "upi", "7619967319@fam", "—", "", "REJECTED", "", "NOT WORKING DS"],
    [5, "26/9/2026, 22:02:00", "VIVEK", "DB001/DS024", "seller", "'6361438937", "vivek@educa.com", "User Wallet", 56, 1120, "gpay", "7267965160-g2d3-3@ybl", '=HYPERLINK("https://drive.google.com/file/d/1-qtU07Pt0PwscZ6lGCDhxmfX3lqwT9wc/view?usp=sharing", "👁️ View / Download QR")', "", "PENDING", "", ""],
    [6, "26/9/2026, 22:10:00", "Anand", "DB001", "distributor", "'630666765", "anand@educa.com", "Direct Seller Wallet", 78, 780, "upi", "90765kjnkjn", '=HYPERLINK("https://drive.google.com/file/d/1TVmN5tWT_puFbTIyUrTsssic4mNPpSK/view?usp=sharing", "👁️ View / Download QR")', "", "PENDING", "", ""],
    [7, "Saturday, 26/9/2026, 22:42:56", "Anand", "DB001", "distributor", "'630666765", "anand@educa.com", "Direct Seller Wallet", 78, 780, "paytm", "asdasdsa", '=HYPERLINK("https://drive.google.com/file/d/1TVmN5tWT_puFbTIyUrTsssic4mNPpSK/view?usp=sharing", "👁️ View / Download QR")', "", "APPROVED", "", "PAYMENT DONE"]
  ];
  
  for (var r = 0; r < allData.length; r++) {
    sheet.appendRow(allData[r]);
  }
  
  var totalRows = allData.length;
  sheet.getRange(2, 1, totalRows, 1).setNumberFormat("0");
  var dataRange = sheet.getRange(2, 1, totalRows, headers.length);
  dataRange.setBorder(true, true, true, true, true, true, "#888888", SpreadsheetApp.BorderStyle.SOLID);
  
  sheet.getRange(2, 1, totalRows, 1).setHorizontalAlignment("center");
  sheet.getRange(2, 5, totalRows, 1).setHorizontalAlignment("center");
  sheet.getRange(2, 9, totalRows, 2).setHorizontalAlignment("right");
  sheet.getRange(2, 13, totalRows, 1).setHorizontalAlignment("center").setFontColor("#0284c7").setFontWeight("bold");
  sheet.getRange(2, 15, totalRows, 1).setHorizontalAlignment("center").setFontWeight("bold");
  
  var statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["PENDING", "APPROVED", "REJECTED"], true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(2, 15, totalRows, 1).setDataValidation(statusRule);
  
  for (var i = 0; i < totalRows; i++) {
    var rowIdx = i + 2;
    var status = allData[i][14];
    var cell = sheet.getRange(rowIdx, 15);
    if (status === "APPROVED") cell.setFontColor("#15803d");
    else if (status === "REJECTED") cell.setFontColor("#b91c1c");
    else cell.setFontColor("#d97706");
  }
  
  for (var c = 1; c <= headers.length; c++) {
    sheet.autoResizeColumn(c);
  }
}`
    navigator.clipboard.writeText(scriptCode).then(() => {
      setCopiedScript(true)
      setTimeout(() => setCopiedScript(false), 2500)
    })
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
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20 text-[9.5px] font-black uppercase tracking-widest font-mono">
              ✦ TREASURY & DISBURSEMENTS
            </span>
          </div>
          <h1 className={`text-xl sm:text-2xl font-black uppercase tracking-tight ${
            isDark ? "text-white" : "text-stone-900"
          }`}>
            Withdrawal Management & Payouts
          </h1>
          <p className={`text-xs font-medium mt-0.5 ${
            isDark ? "text-stone-400" : "text-stone-600"
          }`}>
            Process bank transfers, disburse PPC rupee conversions, and honor milestone reward claims.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowSheetSettings(!showSheetSettings)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 shadow-sm ${
              googleSheetWebhookUrl
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                : isDark ? "bg-stone-800 text-stone-300 border-white/10 hover:bg-stone-700" : "bg-stone-100 text-stone-700 border-stone-300 hover:bg-stone-200"
            }`}
            title="Configure Google Sheet / Excel auto sync webhook"
          >
            <span>📊 {googleSheetWebhookUrl ? "Excel/Sheet Connected" : "Connect Google Sheet"}</span>
          </button>

          {/* View Switcher Tabs */}
          <div className={`flex items-center gap-1.5 p-1 rounded-2xl border ${
            isDark ? "bg-black/40 border-white/10" : "bg-stone-100 border-stone-200"
          }`}>
            <button
              onClick={() => switchView("withdrawal")}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                view === "withdrawal"
                  ? "bg-[#fbbf24] text-black font-black shadow-sm"
                  : isDark ? "text-stone-400 hover:text-white" : "text-stone-600 hover:text-black"
              }`}
            >
              💸 Withdrawals
            </button>
            <button
              onClick={() => switchView("rewards")}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                view === "rewards"
                  ? "bg-purple-600 text-white font-black shadow-sm"
                  : isDark ? "text-stone-400 hover:text-white" : "text-stone-600 hover:text-black"
              }`}
            >
              🎁 Reward Claims
            </button>
          </div>
        </div>
      </div>

      {/* ── GOOGLE SHEET SYNC CONFIG PANEL ── */}
      {showSheetSettings && (
        <div className={`p-5 rounded-3xl border space-y-3 transition-all ${
          isDark ? "bg-[#111713] border-emerald-500/30 text-white" : "bg-emerald-50/50 border-emerald-200 text-stone-900"
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xl">📊</span>
              <h3 className="font-bold text-sm">Google Sheet / Excel Live Sync</h3>
            </div>
            <button
              onClick={() => setShowSheetSettings(false)}
              className="text-stone-400 hover:text-white text-xs font-bold cursor-pointer"
            >
              ✕ Close
            </button>
          </div>
          <p className="text-xs text-stone-400">
            Paste your Google Apps Script Web App URL below. Whenever a user submits a withdrawal request with their QR code, the entire row will be appended directly into your Google Sheet table!
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="url"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={sheetUrlInput}
              onChange={(e) => setSheetUrlInput(e.target.value)}
              className={`flex-1 px-3.5 py-2 rounded-xl text-xs font-mono border outline-none ${
                isDark ? "bg-black/60 border-white/15 text-white placeholder-stone-500" : "bg-white border-stone-300 text-stone-900 placeholder-stone-400"
              }`}
            />
            <button
              type="button"
              disabled={savingSheetUrl}
              onClick={handleSaveSheetUrl}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer shadow-sm transition-all"
            >
              {savingSheetUrl ? "Saving..." : "Save Webhook"}
            </button>
          </div>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between flex-wrap gap-2 text-xs">
            <span className="text-[11px] text-stone-400">
              Need Google Apps Script code for auto border & columns?
            </span>
            <button
              type="button"
              onClick={copyAppsScriptCode}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                copiedScript 
                  ? "bg-emerald-600 text-white border-emerald-500"
                  : isDark ? "bg-white/10 hover:bg-white/20 text-white border-white/10" : "bg-stone-200 hover:bg-stone-300 text-stone-900 border-stone-300"
              }`}
            >
              {copiedScript ? "✅ Apps Script Copied!" : "📋 Copy Google Apps Script Code"}
            </button>
          </div>
        </div>
      )}

      {/* ── STATUS MESSAGE ── */}
      {message.text && (
        <div className={`p-4 rounded-2xl text-xs font-bold border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          message.type === "success"
            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
            : "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30"
        }`}>
          <div className="flex items-center gap-2">
            <span>{message.type === "success" ? "✅" : "❌"}</span>
            <span>{message.text}</span>
          </div>
          {message.reqForWhatsApp && (
            <button
              onClick={() => sendWhatsAppApproval(message.reqForWhatsApp)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-sm w-fit"
            >
              📲 Send on WhatsApp
            </button>
          )}
        </div>
      )}

      {/* ── FILTER BUTTONS ── */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {["pending", "approved", "rejected", "paid", "all"].map((status) => {
          if (view === "withdrawal" && status === "paid") return null
          if (view === "rewards" && status === "approved") return null

          const isSelected = filter === status
          return (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer border ${
                isSelected
                  ? isDark
                    ? "bg-white text-black border-white font-black shadow-sm"
                    : "bg-stone-900 text-white border-stone-900 font-black shadow-sm"
                  : isDark
                    ? "bg-[#111713] text-stone-400 border-white/[0.08] hover:bg-white/10"
                    : "bg-white text-stone-600 border-stone-200 hover:bg-stone-100 shadow-sm"
              }`}
            >
              {status === "all" ? "All Requests" : status}
            </button>
          )
        })}
      </div>

      {/* ── REWARDS VIEW ── */}
      {view === "rewards" && (

        loading ? (
          <CardSkeleton count={3} />
        ) : rewardRequests.length === 0 ? (
          <div className={`p-12 text-center rounded-3xl border ${
            isDark ? "bg-[#111713] border-white/[0.08]" : "bg-white border-stone-200 shadow-sm"
          }`}>
            <span className="text-3xl block mb-2">🎁</span>
            <h3 className={`text-sm font-bold uppercase ${isDark ? "text-white" : "text-stone-900"}`}>No Reward Claims Found</h3>
            <p className={`text-xs mt-1 ${isDark ? "text-stone-400" : "text-stone-500"}`}>There are no {filter || "active"} reward claims.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {rewardRequests.map((rc) => (
              <div
                key={rc._id}
                className={`rounded-3xl border p-5 sm:p-6 space-y-4 transition-all shadow-md ${
                  isDark ? "bg-[#111713] border-purple-500/30 hover:border-purple-500/50" : "bg-white border-purple-200 hover:border-purple-300 shadow-sm"
                }`}
              >
                <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b ${
                  isDark ? "border-white/[0.06]" : "border-stone-100"
                }`}>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-black text-base ${isDark ? "text-white" : "text-stone-900"}`}>
                        {rc.userId?.fullName || rc.userId?.name || "Unknown User"}
                      </span>
                      {rc.userId?.name && rc.userId.name !== rc.userId.fullName && (
                        <span className="font-mono text-xs font-bold text-sky-500">
                          🆔 {rc.userId.name}
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                        isDark ? "bg-white/[0.06] text-stone-300" : "bg-stone-100 text-stone-700 border border-stone-200"
                      }`}>
                        {rc.userId?.role}
                      </span>
                    </div>
                    <div className={`text-xs mt-0.5 ${isDark ? "text-stone-400" : "text-stone-500"}`}>📧 {rc.userId?.email}</div>
                  </div>

                  <span className={`px-3 py-1 rounded-full text-[10px] font-mono font-bold uppercase border self-start sm:self-auto ${
                    rc.status === "pending"
                      ? "bg-blue-600/15 text-amber-600 dark:text-amber-300 border-blue-500/30"
                      : rc.status === "paid"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                        : "bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/30"
                  }`}>
                    {rc.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className={`p-3 rounded-2xl border ${
                    isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
                  }`}>
                    <p className={`text-[10px] font-mono uppercase ${isDark ? "text-stone-400" : "text-stone-500"}`}>Wallet Type</p>
                    <p className={`text-xs font-bold mt-0.5 ${isDark ? "text-white" : "text-stone-900"}`}>{getWalletLabel(rc.walletType)}</p>
                  </div>
                  <div className={`p-3 rounded-2xl border ${
                    isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
                  }`}>
                    <p className={`text-[10px] font-mono uppercase ${isDark ? "text-stone-400" : "text-stone-500"}`}>Rank Achieved</p>
                    <p className="text-xs font-bold text-purple-600 dark:text-purple-300 mt-0.5">🏅 {rc.levelName}</p>
                  </div>
                  <div className={`p-3 rounded-2xl border ${
                    isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
                  }`}>
                    <p className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 uppercase">Milestone Reward</p>
                    <p className="text-xs font-black text-emerald-600 dark:text-emerald-300 mt-0.5">{rc.rewardText}</p>
                  </div>
                </div>

                <div className={`text-[11px] font-mono space-y-1 ${isDark ? "text-stone-500" : "text-stone-400"}`}>
                  <p>PPC Score: {rc.ppcAtClaim} (Threshold: {rc.ppcRequired})</p>
                  <p>Claimed On: {new Date(rc.requestedAt).toLocaleString("en-IN")}</p>
                  {rc.paidAt && <p className="text-emerald-600 dark:text-emerald-400 font-bold">Disbursed: {new Date(rc.paidAt).toLocaleString("en-IN")}</p>}
                  {rc.adminNote && <p className={isDark ? "text-stone-300" : "text-stone-700"}>Admin Note: {rc.adminNote}</p>}
                </div>

                {rc.status === "pending" && (
                  <div className={`flex gap-2 pt-2 border-t ${
                    isDark ? "border-white/[0.06]" : "border-stone-100"
                  }`}>
                    <button
                      onClick={() => openModal("approve", rc, "reward")}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-sm"
                    >
                      ✅ Mark Reward as Paid
                    </button>
                    <button
                      onClick={() => openModal("reject", rc, "reward")}
                      className="py-2.5 px-5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-300 border border-red-500/30 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                    >
                      ❌ Reject Claim
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* ── WITHDRAWAL REQUESTS VIEW ── */}
      {view === "withdrawal" && (
        loading ? (
          <CardSkeleton count={4} />
        ) : requests.length === 0 ? (
          <div className={`p-12 text-center rounded-3xl border ${
            isDark ? "bg-[#111713] border-white/[0.08]" : "bg-white border-stone-200 shadow-sm"
          }`}>
            <span className="text-3xl block mb-2">💸</span>
            <h3 className={`text-sm font-bold uppercase ${isDark ? "text-white" : "text-stone-900"}`}>No Withdrawal Requests</h3>
            <p className={`text-xs mt-1 ${isDark ? "text-stone-400" : "text-stone-500"}`}>There are no {filter || "active"} withdrawal requests in this view.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2 px-1">
              <span className={`text-xs font-mono font-medium ${isDark ? "text-stone-400" : "text-stone-600"}`}>
                Showing <b>{requests.length}</b> {filter} requests
              </span>
              <button
                type="button"
                onClick={copyAllForExcel}
                className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-sm ${
                  copiedAll
                    ? "bg-emerald-600 text-white border-emerald-500"
                    : isDark
                      ? "bg-stone-800 hover:bg-stone-700 text-stone-200 border-white/10"
                      : "bg-white hover:bg-stone-100 text-stone-800 border-stone-300"
                }`}
                title="Copy all requests to clipboard in Excel tab format"
              >
                {copiedAll ? "✅ All Copied for Excel!" : `📊 Copy All (${requests.length}) for Excel`}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4">
            {requests.map((req) => {
              const rupeeVal = req.ppcRateAtRequest > 0 
                ? (req.rupeeValueAtRequest?.toFixed(2) || (req.amount * req.ppcRateAtRequest * (req.percentageAtRequest / 100)).toFixed(2))
                : (ppcRate > 0 ? (req.amount * ppcRate * 0.25).toFixed(2) : "—")

              return (
                <div
                  key={req._id}
                  className={`rounded-3xl border p-5 sm:p-6 space-y-4 transition-all shadow-md ${
                    isDark ? "bg-[#111713] border-white/[0.08] hover:border-white/20" : "bg-white border-stone-200 hover:border-stone-300 shadow-sm"
                  }`}
                >
                  {/* User Profile Header */}
                  <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b ${
                    isDark ? "border-white/[0.06]" : "border-stone-100"
                  }`}>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-black text-base ${isDark ? "text-white" : "text-stone-900"}`}>
                          {req.userId?.fullName || req.userId?.name || "Unknown User"}
                        </span>
                        {req.userId?.name && req.userId.name !== req.userId.fullName && (
                          <span className="font-mono text-xs font-bold text-sky-500">
                            🆔 {req.userId.name}
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                          isDark ? "bg-white/[0.06] text-stone-300" : "bg-stone-100 text-stone-700 border border-stone-200"
                        }`}>
                          {req.userRole}
                        </span>
                      </div>
                      <div className={`text-xs mt-0.5 ${isDark ? "text-stone-400" : "text-stone-500"}`}>
                        📧 {req.userId?.email} · 📞 {req.userId?.phone || "N/A"}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                      <button
                        type="button"
                        onClick={() => copyForExcel(req)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer shadow-sm ${
                          copiedId === req._id
                            ? "bg-emerald-600 text-white border-emerald-500"
                            : isDark
                              ? "bg-stone-800 hover:bg-stone-700 text-stone-200 border-white/10"
                              : "bg-stone-100 hover:bg-stone-200 text-stone-800 border-stone-300"
                        }`}
                        title="Copy this request details to clipboard for Excel"
                      >
                        {copiedId === req._id ? "✅ Copied!" : "📋 Copy for Excel"}
                      </button>

                      <span className={`px-3 py-1 rounded-full text-[10px] font-mono font-bold uppercase border ${
                        req.status === "pending"
                          ? "bg-blue-600/15 text-amber-600 dark:text-amber-300 border-blue-500/30"
                          : req.status === "approved"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                            : "bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/30"
                      }`}>
                        {req.status}
                      </span>
                    </div>
                  </div>

                  {/* Financial Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className={`p-3 rounded-2xl border ${
                      isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
                    }`}>
                      <p className={`text-[10px] font-mono uppercase ${isDark ? "text-stone-400" : "text-stone-500"}`}>Withdrawal Amount</p>
                      <p className={`text-base font-black mt-0.5 ${isDark ? "text-white" : "text-stone-900"}`}>
                        {req.amount} <span className="text-xs text-amber-600 dark:text-[#fbbf24]">PPC</span>
                      </p>
                      <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                        ≈ ₹{rupeeVal}
                      </p>
                    </div>

                    <div className={`p-3 rounded-2xl border ${
                      isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
                    }`}>
                      <p className={`text-[10px] font-mono uppercase ${isDark ? "text-stone-400" : "text-stone-500"}`}>Origin Wallet</p>
                      <p className={`text-xs font-bold mt-0.5 ${isDark ? "text-white" : "text-stone-900"}`}>{getWalletLabel(req.walletType)}</p>
                    </div>

                    <div className={`p-3 rounded-2xl border ${
                      isDark ? "bg-black/40 border-white/[0.06]" : "bg-stone-50 border-stone-200"
                    }`}>
                      <p className={`text-[10px] font-mono uppercase ${isDark ? "text-stone-400" : "text-stone-500"}`}>Balance at Request</p>
                      <p className={`text-xs font-bold mt-0.5 ${isDark ? "text-white" : "text-stone-900"}`}>
                        {req.balanceAtRequest} <span className="text-[10px] text-amber-600 dark:text-[#fbbf24]">PPC</span>
                      </p>
                    </div>
                  </div>

                  {/* Locked PPC Banner */}
                  {req.ppcRateAtRequest > 0 && (
                    <div className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                      isDark ? "bg-amber-950/30 border-blue-500/30 text-amber-300" : "bg-amber-50 border-amber-200 text-amber-800"
                    }`}>
                      <div>
                        <span className="font-bold">🔒 Locked Exchange Rate:</span> 1 PPC = ₹{req.ppcRateAtRequest} @ {req.percentageAtRequest}% share
                      </div>
                      <div className={`font-black px-2 py-0.5 rounded border ${
                        isDark ? "text-white bg-black/40 border-blue-500/30" : "text-stone-900 bg-white border-amber-300"
                      }`}>
                        Payout: ₹{rupeeVal}
                      </div>
                    </div>
                  )}

                  {/* Payment Details */}
                  {(req.paymentMethod || req.paymentDetails || req.qrCodeUrl) && (
                    <div className={`p-3 rounded-xl border text-xs ${
                      isDark ? "bg-black/40 border-sky-500/20 text-sky-200" : "bg-sky-50 border-sky-200 text-sky-900"
                    }`}>
                      {req.paymentMethod && <p><strong>Payment Mode:</strong> {req.paymentMethod}</p>}
                      {req.paymentDetails && <p className={`mt-0.5 ${isDark ? "text-stone-300" : "text-stone-700"}`}><strong>Account Details:</strong> {req.paymentDetails}</p>}
                      {req.qrCodeUrl && (
                        <div className="pt-1.5">
                          <button
                            type="button"
                            onClick={() => setViewProofModal({ show: true, url: req.qrCodeUrl, req })}
                            className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 border border-sky-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer w-fit"
                            title="View user's submitted payment QR code"
                          >
                            📷 View User QR Photo
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {req.adminNote && (
                    <div className={`p-3 rounded-xl border text-xs ${
                      isDark ? "bg-black/40 border-white/[0.06] text-stone-300" : "bg-stone-50 border-stone-200 text-stone-700"
                    }`}>
                      <strong className={isDark ? "text-white" : "text-stone-900"}>Admin Note:</strong> {req.adminNote}
                    </div>
                  )}

                  {(req.utrNumber || req.transactionId) && (
                    <div className={`p-3 rounded-xl border text-xs font-mono flex items-center justify-between flex-wrap gap-2 ${
                      isDark ? "bg-emerald-950/30 border-emerald-500/30 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-800"
                    }`}>
                      <div>
                        <strong>Payment UTR / Ref:</strong> {req.utrNumber || req.transactionId}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {req.paymentProof && (
                          <button
                            type="button"
                            onClick={() => setViewProofModal({ show: true, url: req.paymentProof, req })}
                            className="px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] uppercase tracking-wider flex items-center gap-1 cursor-pointer shadow-sm"
                            title="View payment receipt screenshot"
                          >
                            🖼️ View Slip / Proof
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => sendWhatsAppApproval(req)}
                          className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                          title="Send WhatsApp confirmation without saving number"
                        >
                          📲 WhatsApp Slip
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Payment Slip row for approved requests */}
                  {req.status === "approved" && (
                    <div className={`p-2.5 rounded-xl border flex items-center justify-between flex-wrap gap-2 text-xs ${
                      isDark ? "bg-black/30 border-white/[0.06]" : "bg-stone-50 border-stone-200"
                    }`}>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[11px] uppercase tracking-wider text-stone-400">Payment Slip:</span>
                        {req.paymentProof ? (
                          <span className="text-emerald-500 font-mono text-[11px] truncate max-w-[200px] sm:max-w-xs">
                            ✓ Attached
                          </span>
                        ) : (
                          <span className="text-stone-400 italic text-[11px]">Not attached</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {req.paymentProof && (
                          <button
                            type="button"
                            onClick={() => setViewProofModal({ show: true, url: req.paymentProof, req })}
                            className="px-2.5 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 text-purple-400 border border-purple-500/30 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                          >
                            🖼️ View Proof
                          </button>
                        )}
                        {editingProofId === req._id ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <input
                              type="text"
                              placeholder="Paste Google Drive / Image URL"
                              value={editProofUrl}
                              onChange={(e) => setEditProofUrl(e.target.value)}
                              className={`px-2 py-1 rounded-lg text-xs font-mono border outline-none ${
                                isDark ? "bg-black text-white border-white/20" : "bg-white text-stone-900 border-stone-300"
                              }`}
                            />
                            <label className={`px-2 py-1 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                              isDark ? "bg-stone-800 text-stone-200 border-white/10" : "bg-stone-200 text-stone-800 border-stone-300"
                            }`}>
                              📎 Local
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  if (e.target.files?.[0]) {
                                    const file = e.target.files[0]
                                    const token = localStorage.getItem("token")
                                    const formData = new FormData()
                                    formData.append("proof", file)
                                    const res = await fetch(`${import.meta.env.VITE_API_URL}/api/withdrawal/admin/upload-proof`, {
                                      method: "POST",
                                      headers: { Authorization: `Bearer ${token}` },
                                      body: formData
                                    })
                                    const data = await res.json()
                                    if (res.ok && data.url) setEditProofUrl(data.url)
                                  }
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => handleUpdateProof(req._id, editProofUrl)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => { setEditingProofId(null); setEditProofUrl("") }}
                              className="px-2 py-1 rounded-lg text-stone-400 hover:text-white text-xs cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => { setEditingProofId(req._id); setEditProofUrl(req.paymentProof || "") }}
                            className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] cursor-pointer transition-all ${
                              isDark ? "bg-white/5 hover:bg-white/10 text-stone-300 border-white/10" : "bg-white hover:bg-stone-100 text-stone-700 border-stone-300"
                            }`}
                          >
                            {req.paymentProof ? "✏️ Edit Slip" : "+ Attach Slip"}
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className={`text-[10.5px] font-mono space-y-0.5 ${isDark ? "text-stone-500" : "text-stone-400"}`}>
                    <p>Requested: {new Date(req.createdAt).toLocaleString("en-IN")}</p>
                    {req.approvedAt && <p className="text-emerald-600 dark:text-emerald-400">Approved: {new Date(req.approvedAt).toLocaleString("en-IN")}</p>}
                    {req.rejectedAt && <p className="text-red-600 dark:text-red-400">Rejected: {new Date(req.rejectedAt).toLocaleString("en-IN")}</p>}
                  </div>

                  {/* Actions */}
                  {req.status === "pending" && (
                    <div className={`space-y-2 pt-2 border-t ${
                      isDark ? "border-white/[0.06]" : "border-stone-100"
                    }`}>
                      {/* User's QR Code Preview Banner */}
                      {req.qrCodeUrl && (
                        <div className="p-3 rounded-2xl border flex items-center justify-between flex-wrap gap-2 bg-sky-500/10 border-sky-500/30">
                          <div className="flex items-center gap-2">
                            <span className="text-xl">📷</span>
                            <div>
                              <p className="font-bold text-xs text-sky-400">User's UPI QR Code Attached</p>
                              <p className="text-[11px] text-stone-400">Scan to pay ₹{rupeeVal} before entering UTR</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setViewProofModal({ show: true, url: req.qrCodeUrl, req })}
                            className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <span>👁️ Scan / View QR</span>
                          </button>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          type="text"
                          placeholder="Enter Payment UTR / Ref No. (e.g. 423456789012)"
                          value={cardUtr[req._id] || ""}
                          onChange={(e) => setCardUtr({ ...cardUtr, [req._id]: e.target.value })}
                          className={`flex-1 px-3.5 py-2 rounded-xl text-xs font-mono border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                            isDark ? "bg-black/60 border-white/10 text-white placeholder-stone-500" : "bg-white border-stone-300 text-stone-900 placeholder-stone-400"
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => copyForExcel(req)}
                          className={`px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-sm ${
                            copiedId === req._id
                              ? "bg-emerald-600 text-white border-emerald-500"
                              : isDark
                                ? "bg-stone-800 hover:bg-stone-700 text-stone-200 border-white/10"
                                : "bg-stone-100 hover:bg-stone-200 text-stone-800 border-stone-300"
                          }`}
                          title="Copy details with UTR to paste in Excel"
                        >
                          {copiedId === req._id ? "✅ Copied!" : "📋 Copy for Excel"}
                        </button>
                        <button
                          type="button"
                          onClick={() => sendWhatsAppApproval(req, cardUtr[req._id])}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold whitespace-nowrap flex items-center justify-center gap-1 cursor-pointer"
                          title="Preview or Send WhatsApp message"
                        >
                          📲 WhatsApp
                        </button>
                      </div>

                      {/* Payment Proof / Screenshot Row */}
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Attach Screenshot: Google Drive Link OR Image URL"
                            value={cardProof[req._id] || ""}
                            onChange={(e) => setCardProof({ ...cardProof, [req._id]: e.target.value })}
                            className={`flex-1 px-3.5 py-2 rounded-xl text-xs font-mono border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                              isDark ? "bg-black/60 border-white/10 text-white placeholder-stone-500" : "bg-white border-stone-300 text-stone-900 placeholder-stone-400"
                            }`}
                          />
                          <label className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap flex items-center gap-1.5 transition-all shadow-sm ${
                            uploadingProof[req._id]
                              ? "opacity-50 cursor-wait"
                              : isDark ? "bg-stone-800 hover:bg-stone-700 text-stone-200 border-white/10" : "bg-stone-100 hover:bg-stone-200 text-stone-800 border-stone-300"
                          }`}>
                            <span>{uploadingProof[req._id] ? "⏳ Uploading..." : "📎 Local File"}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={uploadingProof[req._id]}
                              onChange={(e) => {
                                if (e.target.files?.[0]) handleFileUpload(e.target.files[0], req._id)
                              }}
                            />
                          </label>
                        </div>
                        {cardProof[req._id] && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewProofModal({ show: true, url: cardProof[req._id], req })}
                              className="px-3 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-400 border border-purple-500/30 text-xs font-bold flex items-center gap-1 cursor-pointer"
                              title="Preview attached proof"
                            >
                              👁️ Preview
                            </button>
                            <button
                              type="button"
                              onClick={() => setCardProof(prev => ({ ...prev, [req._id]: "" }))}
                              className="px-2.5 py-2 rounded-xl text-xs text-red-400 hover:bg-red-500/10 cursor-pointer"
                              title="Remove attachment"
                            >
                              ✕
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleDirectCardApprove(req)}
                          className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
                        >
                          ✅ Approve & Record Transfer
                        </button>
                        <button
                          onClick={() => openModal("reject", req)}
                          className="py-2.5 px-5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-300 border border-red-500/30 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                        >
                          ❌ Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
            </div>
          </div>
        )
      )}

      {/* ── MODAL ── */}
      {modalData.show && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className={`border rounded-3xl p-5 sm:p-6 w-full max-w-md max-h-[90vh] overflow-y-auto my-auto shadow-2xl space-y-4 ${
            isDark ? "bg-[#121814] border-white/[0.12] text-white" : "bg-white border-stone-200 text-stone-900"
          }`}>
            <h2 className={`text-base font-black uppercase flex items-center gap-2 ${isDark ? "text-white" : "text-stone-900"}`}>
              {modalData.context === "reward"
                ? (modalData.action === "approve" ? "✅ Disburse Level Reward" : "❌ Reject Reward Claim")
                : (modalData.action === "approve" ? "✅ Confirm Withdrawal Transfer" : "❌ Reject Withdrawal")}
            </h2>

            <div className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
              isDark ? "bg-black/40 border-white/[0.06] text-stone-300" : "bg-stone-50 border-stone-200 text-stone-700"
            }`}>
              <p>
                <span className={isDark ? "text-stone-500" : "text-stone-400"}>Recipient:</span>{" "}
                <strong className={isDark ? "text-white" : "text-stone-900"}>
                  {modalData.request?.userId?.fullName || modalData.request?.userId?.name}
                </strong>
                {modalData.request?.userId?.name && modalData.request?.userId?.name !== modalData.request?.userId?.fullName && (
                  <span className="ml-2 font-mono text-xs text-sky-400 font-bold">
                    🆔 {modalData.request.userId.name}
                  </span>
                )}
              </p>
              {modalData.context === "reward" ? (
                <>
                  <p><span className={isDark ? "text-stone-500" : "text-stone-400"}>Rank:</span> {modalData.request?.levelName}</p>
                  <p className="text-purple-600 dark:text-purple-300 font-bold">Reward: {modalData.request?.rewardText}</p>
                </>
              ) : (
                <>
                  <p className={`font-bold text-sm ${isDark ? "text-white" : "text-stone-900"}`}>
                    Amount: {modalData.request?.amount} <span className="text-amber-600 dark:text-[#fbbf24]">PPC</span>
                  </p>
                  {modalData.request?.ppcRateAtRequest > 0 && (
                    <p className="text-emerald-600 dark:text-emerald-400 font-bold">
                      Payout Value: ₹{modalData.request.rupeeValueAtRequest?.toFixed(2)}
                    </p>
                  )}
                </>
              )}
            </div>

            {/* QR Code Scan Banner in Modal */}
            {modalData.request?.qrCodeUrl && (
              <div className="p-3 rounded-2xl border flex items-center justify-between flex-wrap gap-2 bg-sky-500/10 border-sky-500/30">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📷</span>
                  <div>
                    <p className="font-bold text-xs text-sky-400">User Payment QR Attached</p>
                    <p className="text-[10.5px] text-stone-400">Scan to disburse payment before entering UTR</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewProofModal({ show: true, url: modalData.request.qrCodeUrl, req: modalData.request })}
                  className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer shadow-sm"
                >
                  👁️ View / Scan QR
                </button>
              </div>
            )}

            {modalData.context === "withdrawal" && modalData.action === "approve" && (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className={`block text-[10.5px] font-mono font-bold uppercase tracking-wider ${
                      isDark ? "text-stone-300" : "text-stone-700"
                    }`}>
                      Bank Reference / UTR Number <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => sendWhatsAppApproval(modalData.request, modalData.transactionId)}
                      className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      📲 WhatsApp Preview
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={modalData.transactionId}
                    onChange={(e) => setModalData({ ...modalData, transactionId: e.target.value })}
                    className={`w-full p-2.5 text-xs border rounded-xl focus:outline-none ${
                      isDark ? "bg-black/40 text-white border-white/10 focus:border-[#fbbf24]" : "bg-stone-50 text-stone-900 border-stone-300 focus:border-blue-500"
                    }`}
                    placeholder="e.g. UTR123456789 / IMPS Ref (Mandatory)"
                  />
                </div>

                {/* Payment Proof / Receipt Attachment in Modal */}
                <div className="p-3 rounded-2xl border bg-black/20 border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className={`block text-[10.5px] font-mono font-bold uppercase tracking-wider ${
                      isDark ? "text-stone-300" : "text-stone-700"
                    }`}>
                      Payment Proof / Slip Screenshot
                    </label>
                    <label className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer flex items-center gap-1.5 shadow-sm transition-all">
                      <span>📷 Select From Device</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          if (e.target.files?.[0]) {
                            const file = e.target.files[0]
                            const token = localStorage.getItem("token")
                            const formData = new FormData()
                            formData.append("proof", file)
                            try {
                              const res = await fetch(`${import.meta.env.VITE_API_URL}/api/withdrawal/admin/upload-proof`, {
                                method: "POST",
                                headers: { Authorization: `Bearer ${token}` },
                                body: formData
                              })
                              const data = await res.json()
                              if (res.ok && data.url) {
                                setModalData(prev => ({ ...prev, paymentProof: data.url }))
                              } else {
                                alert(data.message || "Failed to upload file")
                              }
                            } catch {
                              alert("Upload failed")
                            }
                          }
                        }}
                      />
                    </label>
                  </div>

                  <input
                    type="text"
                    value={modalData.paymentProof || ""}
                    onChange={(e) => setModalData({ ...modalData, paymentProof: e.target.value })}
                    className={`w-full p-2.5 text-xs border rounded-xl focus:outline-none ${
                      isDark ? "bg-black/40 text-white border-white/10 focus:border-[#fbbf24]" : "bg-stone-50 text-stone-900 border-stone-300 focus:border-blue-500"
                    }`}
                    placeholder="Or paste Google Drive link here"
                  />

                  {modalData.paymentProof && (
                    <div className="p-2 rounded-xl border flex items-center gap-3 bg-emerald-500/10 border-emerald-500/20">
                      <img 
                        src={modalData.paymentProof.startsWith("http") || modalData.paymentProof.startsWith("data:") 
                          ? modalData.paymentProof 
                          : `${import.meta.env.VITE_API_URL || ""}${modalData.paymentProof}`} 
                        alt="Slip Preview" 
                        className="w-14 h-14 object-cover rounded-lg border border-emerald-500/30 shadow-sm bg-white"
                        onError={(e) => { e.target.style.display = 'none' }}
                      />
                      <div className="flex-1 min-w-0 text-xs">
                        <p className="font-bold text-emerald-400">✓ Screenshot Attached</p>
                        <p className="text-[11px] text-stone-400 truncate font-mono">{modalData.paymentProof}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setModalData(prev => ({ ...prev, paymentProof: "" }))}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-red-500/20 text-red-400 hover:bg-red-500/30 cursor-pointer"
                      >
                        ✕ Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <label className={`block text-[10.5px] font-mono font-bold uppercase tracking-wider mb-1.5 ${
                isDark ? "text-stone-300" : "text-stone-700"
              }`}>
                {modalData.action === "approve" ? "Administrative Note (Optional)" : "Reason for Rejection"}
              </label>
              <textarea
                value={modalData.note}
                onChange={(e) => setModalData({ ...modalData, note: e.target.value })}
                rows="3"
                className={`w-full p-2.5 text-xs border rounded-xl focus:outline-none ${
                  isDark ? "bg-black/40 text-white border-white/10 focus:border-[#fbbf24]" : "bg-stone-50 text-stone-900 border-stone-300 focus:border-blue-500"
                }`}
                placeholder={modalData.action === "approve" ? "Add transaction note..." : "State why this request is rejected..."}
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={closeModal}
                className={`flex-1 py-2.5 rounded-xl font-bold text-xs uppercase cursor-pointer ${
                  isDark ? "bg-white/[0.08] hover:bg-white/15 text-stone-300" : "bg-stone-100 hover:bg-stone-200 text-stone-700"
                }`}
              >
                Cancel
              </button>
              
              <button
                onClick={() => {
                  if (modalData.context === "reward") {
                    modalData.action === "approve" ? handlePayReward() : handleRejectReward()
                  } else {
                    modalData.action === "approve" ? handleApprove() : handleReject()
                  }
                }}
                disabled={loading}
                className={`flex-1 py-2.5 rounded-xl font-bold text-xs uppercase cursor-pointer shadow-sm transition-all ${
                  modalData.action === "approve"
                    ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                    : "bg-red-600 hover:bg-red-500 text-white"
                }`}
              >
                {loading ? "Processing..." : "Confirm Action"}
              </button>
            </div>
          </div>
        </div>
      )}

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
