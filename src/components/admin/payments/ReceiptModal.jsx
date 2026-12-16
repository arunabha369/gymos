import React, { useRef, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Printer, Download, Dumbbell } from 'lucide-react'
import { fetchGymSettings, getCurrentStaffName } from '@/services/settingsService'
import { getGymAssetPublicUrl, getMemberPhotoSignedUrl } from '@/services/storageService'

export function ReceiptModal({ isOpen, onClose, payment = null }) {
  const { isDemo } = useAuth()
  const receiptRef = useRef(null)
  const [downloadFailed, setDownloadFailed] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [liveGymSettings, setLiveGymSettings] = useState(null)
  const [signedLogoUrl, setSignedLogoUrl] = useState(null)
  const [logoLoadError, setLogoLoadError] = useState(false)
  const [liveStaffName, setLiveStaffName] = useState('Staff')

  React.useEffect(() => {
    async function loadGymInfo() {
      if (!isOpen) return
      setLogoLoadError(false)
      try {
        const [settings, staff] = await Promise.all([
          fetchGymSettings(),
          getCurrentStaffName()
        ])
        if (settings) {
          setLiveGymSettings(settings)
          const targetPath = settings.logo_path || settings.branding_config?.logoUrl
          if (targetPath) {
            if (targetPath.startsWith('http://') || targetPath.startsWith('https://')) {
              setSignedLogoUrl(targetPath)
            } else {
              const publicUrl = getGymAssetPublicUrl(targetPath)
              const signedUrl = await getMemberPhotoSignedUrl(targetPath)
              setSignedLogoUrl(publicUrl || signedUrl)
            }
          }
        }
        if (staff) setLiveStaffName(staff)
      } catch (err) {
        console.warn('[ReceiptModal] Error loading gym settings:', err)
      }
    }
    loadGymInfo()
  }, [isOpen])

  if (!isOpen || !payment) return null

  // 1. Extract Snapshot Data (Immutability guarantee)
  const snap = payment.receipt_snapshot && Object.keys(payment.receipt_snapshot).length > 0
    ? payment.receipt_snapshot
    : null

  // Fallback values if snapshot is not present (for legacy records)
  const receiptNumber = snap?.receipt_number || payment.receipt_number || `GYM-RCP-${payment.id?.substring(0, 8).toUpperCase()}`
  const paidDate = snap?.payment_date || payment.paid_at || new Date().toISOString()
  
  const gymName = snap?.gym_info?.name || liveGymSettings?.name || 'Gym Organization'
  const gymPhone = snap?.gym_info?.phone || liveGymSettings?.phone || '—'
  const gymEmail = snap?.gym_info?.email || liveGymSettings?.email || '—'
  const gymAddress = snap?.gym_info?.address || liveGymSettings?.address || '—'
  const gymLogoUrl = snap?.gym_info?.logo_url || signedLogoUrl || liveGymSettings?.branding_config?.logoUrl || null

  const memberName = snap?.member_info?.full_name || payment.members?.full_name || payment.member?.full_name || 'Valued Member'
  const memberCode = snap?.member_info?.member_code || payment.members?.member_code || payment.member?.member_code || 'GYM-MEMBER'
  const memberPhone = snap?.member_info?.phone || payment.members?.phone || payment.member?.phone || '—'

  const planName = snap?.membership_info?.plan_name || payment.memberships?.membership_plans?.name || payment.membership_plans?.name || 'Subscription Tier'
  const startDate = snap?.membership_info?.start_date || payment.memberships?.start_date || paidDate
  const endDate = snap?.membership_info?.end_date || payment.memberships?.end_date || paidDate

  // Financial Breakdown
  const finalContractPrice = snap?.payment_breakdown?.final_contract_price ?? Number(payment.memberships?.price_paid || payment.amount || 0)
  const planActualPrice = snap?.payment_breakdown?.plan_actual_price ?? Number(payment.memberships?.membership_plans?.price || finalContractPrice)
  const discountAmount = snap?.payment_breakdown?.discount_amount ?? Math.max(0, planActualPrice - finalContractPrice)
  const amountPaidNow = snap?.payment_breakdown?.amount_paid_now ?? Number(payment.amount || 0)
  const previouslyPaid = snap?.payment_breakdown?.previously_paid ?? 0
  const totalPaidAfter = snap?.payment_breakdown?.total_paid_after ?? (previouslyPaid + amountPaidNow)
  const remainingDue = snap?.payment_breakdown?.remaining_due ?? Math.max(0, finalContractPrice - totalPaidAfter)

  const paymentMethod = (snap?.payment_breakdown?.payment_method || payment.payment_method || 'cash').toUpperCase()
  const transactionRef = snap?.payment_breakdown?.transaction_ref || payment.transaction_ref || '—'
  const status = snap?.payment_breakdown?.status || payment.status
  const isPaidInFull = snap?.payment_breakdown?.remaining_due !== undefined
    ? snap.payment_breakdown.remaining_due === 0
    : (remainingDue === 0 && finalContractPrice > 0 && status === 'completed')
  const recordedBy = snap?.recorded_by || payment.recorded_by || liveStaffName || 'Staff'

  // PDF Download Handler (uses temporary fixed top-left container & exact horizontal centering)
  const handleDownloadPDF = async () => {
    if (!receiptRef.current) return
    setDownloadFailed(false)
    setDownloading(true)
    let tempContainer = null
    try {
      const originalElement = receiptRef.current

      // 1. Create temporary fixed container at top-left (0,0) with optimal 750px width so no data is cut off
      tempContainer = document.createElement('div')
      tempContainer.style.position = 'fixed'
      tempContainer.style.top = '0'
      tempContainer.style.left = '0'
      tempContainer.style.width = '750px'
      tempContainer.style.zIndex = '-1'
      tempContainer.style.background = '#fff'
      tempContainer.className = 'pdf-paper'
      tempContainer.style.padding = '20px'
      tempContainer.style.margin = '0'
      tempContainer.style.pointerEvents = 'none'

      // 2. Clone original receipt element and style with exact width
      const clone = originalElement.cloneNode(true)
      clone.style.width = '710px'
      clone.style.maxWidth = '710px'
      clone.style.margin = '0 auto'
      // Use the same print layout when exporting from a narrow phone.
      clone.style.padding = '24px'
      clone.style.fontFamily = 'Arial, sans-serif'
      clone.style.boxSizing = 'border-box'

      tempContainer.appendChild(clone)
      document.body.appendChild(tempContainer)

      // Measure exact clone dimensions including container padding
      await document.fonts.ready
      const captureWidth = tempContainer.offsetWidth || 750
      const captureHeight = tempContainer.offsetHeight || tempContainer.scrollHeight

      // 3. Capture canvas from top-left origin (0,0) with exact clone dimensions
      // Loaded only when a receipt is downloaded, to keep the app quick to open
      const { default: html2canvas } = await import('html2canvas')
      const canvas = await html2canvas(tempContainer, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        width: captureWidth,
        height: captureHeight,
        scrollX: 0,
        scrollY: 0,
        x: 0,
        y: 0,
        windowWidth: captureWidth
      })

      // 4. Remove temporary container immediately after capture
      if (tempContainer && tempContainer.parentNode) {
        tempContainer.parentNode.removeChild(tempContainer)
        tempContainer = null
      }

      // 5. Calculate PDF page dimensions (centered on standard A4 width 210mm)
      const pdfPageWidth = 210 // mm (standard A4 width)
      const pdfUsableWidth = 190 // mm (190mm content width with 10mm side margins)

      // Uniform proportional scale factor for width and height (preserves 100% aspect ratio)
      const scaleFactor = pdfUsableWidth / canvas.width
      const pdfUsableHeight = canvas.height * scaleFactor // mm
      const pdfPageHeight = Math.max(297, pdfUsableHeight + 20) // Standard A4 (297mm) or auto height

      // Exact horizontal centering offsets (10mm left margin & 10mm right margin)
      const xOffset = (pdfPageWidth - pdfUsableWidth) / 2 // (210 - 190) / 2 = 10mm
      const yOffset = 10 // mm top margin

      const { jsPDF } = await import('jspdf')
      const pdf = new jsPDF({
        compress: true,
        orientation: 'portrait',
        unit: 'mm',
        format: [pdfPageWidth, pdfPageHeight]
      })

      const imgData = canvas.toDataURL('image/png', 1.0)
      pdf.addImage(imgData, 'PNG', xOffset, yOffset, pdfUsableWidth, pdfUsableHeight, undefined, 'FAST')
      pdf.save(`${receiptNumber}.pdf`)
    } catch (err) {
      setDownloadFailed(true)
      console.error('[ReceiptModal] PDF generation error:', err)
    } finally {
      if (tempContainer && tempContainer.parentNode) {
        tempContainer.parentNode.removeChild(tempContainer)
      }
      setDownloading(false)
    }
  }

  // Print Handler (prints exact receipt on single A4 page with clean print-friendly styles)
  const handlePrint = () => {
    const element = receiptRef.current
    if (!element) return

    const win = window.open('', '', 'width=850,height=1100')
    if (!win) {
      window.alert('Please allow pop-ups to print, or use Download PDF.')
      return
    }
    const styleTags = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map(node => node.outerHTML)
      .join('\n')

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Receipt ${receiptNumber}</title>
          ${styleTags}
          <style>
            @page {
              size: A4 portrait;
              margin: 10mm;
            }
            html, body {
              width: 100% !important;
              height: auto !important;
              background: #ffffff !important;
              color: #0f172a !important;
              margin: 0 !important;
              padding: 0 !important;
              font-family: system-ui, -apple-system, sans-serif !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .print-box {
              width: 100% !important;
              max-width: none !important;
              height: auto !important;
              overflow: visible !important;
              margin: 0 !important;
              padding: 16px !important;
              background: #ffffff !important;
              border: 1px solid #cbd5e1 !important;
              border-radius: 12px !important;
              box-shadow: none !important;
              color: #0f172a !important;
              break-inside: avoid !important;
              page-break-inside: avoid !important;
            }
            .print-box * {
              color: #0f172a !important;
              border-color: #cbd5e1 !important;
            }
            .print-box img {
              max-height: 42px !important;
              height: 42px !important;
              width: auto !important;
              max-width: 140px !important;
              object-fit: contain !important;
            }
            .print-box .bg-slate-950\\/60,
            .print-box .bg-slate-950\\/40,
            .print-box .bg-slate-900 {
              background-color: #f8fafc !important;
              border: 1px solid #e2e8f0 !important;
            }
            .print-box .bg-teal-500\\/10 {
              background-color: #f0fdf4 !important;
              border: 1px solid #bbf7d0 !important;
            }
            .print-box .text-teal-400,
            .print-box .text-teal-300 {
              color: #0d9488 !important;
            }
            .print-box .text-amber-400 {
              color: #d97706 !important;
            }
            .print-box .text-slate-400,
            .print-box .text-slate-500 {
              color: #64748b !important;
            }
            .print-box,
            .print-box > div {
              break-inside: avoid !important;
              page-break-inside: avoid !important;
            }
          </style>
        </head>
        <body>
          <div class="print-box">
            ${element.innerHTML}
          </div>
          <script>
            setTimeout(() => {
              window.focus();
              window.print();
              window.close();
            }, 350);
          </script>
        </body>
      </html>
    `)
    win.document.close()
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Payment receipt"
      description={receiptNumber}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4 pt-1">
        {downloadFailed && <p role="alert" className="text-sm">PDF download failed. Try again or use Print.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-border bg-card/60">
          <Badge variant={isPaidInFull ? 'emerald' : 'amber'} className="text-xs px-3 py-1 uppercase font-bold">
            {isPaidInFull ? 'PAID IN FULL' : 'PARTIALLY PAID'}
          </Badge>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={handlePrint} className="gap-1.5 text-xs h-8">
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </Button>
            <Button size="sm" onClick={handleDownloadPDF} isLoading={downloading} className="gap-1.5 text-xs h-8">
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </Button>
          </div>
        </div>

        {/* ── IMMUTABLE RECEIPT CONTENT CONTAINER ───────────────────────── */}
        <div
          ref={receiptRef}
          id="receipt-printable-container"
          className="p-3 sm:p-6 [overflow-wrap:anywhere] rounded-2xl border border-border dark-surface bg-slate-900 text-slate-100 space-y-5 shadow-xl text-xs"
        >
          {/* Gym Header */}
          <div className="flex flex-col sm:flex-row gap-3 items-start justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              {!logoLoadError && gymLogoUrl ? (
                <img
                  src={gymLogoUrl}
                  alt={gymName}
                  className="h-10 w-auto max-w-[140px] object-contain rounded"
                  onError={() => setLogoLoadError(true)}
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/20 text-teal-400 font-extrabold text-base border border-teal-500/30 shrink-0">
                  <Dumbbell className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <h3 className="text-base font-extrabold text-white tracking-wide">{gymName}</h3>
                <p className="text-[11px] text-slate-400">{[gymPhone, gymEmail].filter(v => v !== '—').join(' • ')}</p>
                {gymAddress !== '—' && <p className="text-[11px] text-slate-400">{gymAddress}</p>}
              </div>
            </div>

            <div className="sm:text-right">
              <span className="text-[10px] font-bold uppercase tracking-widest text-teal-400 block">{isDemo ? 'Sample receipt · Demo only' : 'Payment Receipt'}</span>
              <span className="text-xs font-mono font-extrabold text-white block mt-0.5">{receiptNumber}</span>
              <span className="text-[10px] text-slate-400 block">{formatDate(paidDate)}</span>
            </div>
          </div>

          {/* Member & Membership Section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 rounded-xl border border-slate-800 bg-slate-950/60">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Billed To (Member)</span>
              <span className="font-bold text-white text-xs block">{memberName}</span>
              <span className="text-[11px] text-slate-400 font-mono block">{memberCode}</span>
              <span className="text-[11px] text-slate-400 block">Ph: {memberPhone}</span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Membership Details</span>
              <span className="font-bold text-teal-300 text-xs block">{planName}</span>
              <span className="text-[11px] text-slate-400 block">
                Validity: {formatDate(startDate)} → {formatDate(endDate)}
              </span>
            </div>
          </div>

          {/* Financial Breakdown Ledger */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Financial Breakdown</span>
            <div className="space-y-1.5 border border-slate-800 rounded-xl p-3 bg-slate-950/40">
              <div className="flex justify-between text-slate-300">
                <span>Plan Standard Price</span>
                <span className="font-semibold">{formatCurrency(planActualPrice)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-teal-400">
                  <span>Discount Applied</span>
                  <span className="font-semibold">- {formatCurrency(discountAmount)}</span>
                </div>
              )}

              <div className="flex justify-between text-slate-200 font-semibold border-t border-slate-800/80 pt-1.5">
                <span>Final Contract Price</span>
                <span>{formatCurrency(finalContractPrice)}</span>
              </div>

              {previouslyPaid > 0 && (
                <div className="flex justify-between text-slate-400 pt-1">
                  <span>Previously Paid</span>
                  <span>{formatCurrency(previouslyPaid)}</span>
                </div>
              )}

              <div className="receipt-paid flex justify-between text-teal-300 font-bold bg-teal-500/10 p-2 rounded-lg border border-teal-500/20 my-1">
                <span>Amount Paid Now</span>
                <span className="text-sm">{formatCurrency(amountPaidNow)}</span>
              </div>

              <div className="flex justify-between text-slate-300">
                <span>Total Paid To Date</span>
                <span className="font-bold">{formatCurrency(totalPaidAfter)}</span>
              </div>

              <div className="flex justify-between text-white font-extrabold border-t border-slate-800 pt-2 text-xs">
                <span>Remaining Balance Due</span>
                <span className={remainingDue > 0 ? 'text-amber-400' : 'text-teal-400'}>
                  {formatCurrency(remainingDue)}
                </span>
              </div>
            </div>
          </div>

          {/* Transaction Metadata Footer */}
          <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60 flex flex-wrap gap-2 items-center justify-between text-[11px] text-slate-400">
            <div>
              <span>Payment Method: <strong className="text-white">{paymentMethod}</strong></span>
              {transactionRef !== '—' && <span className="ml-3">Ref: <strong className="text-slate-300 font-mono">{transactionRef}</strong></span>}
            </div>
            <div>
              <span>Recorded By: <strong className="text-white">{recordedBy}</strong></span>
            </div>
          </div>

          {/* Receipt Footer */}
          <div className="border-t border-slate-800 pt-3 text-center text-[10px] text-slate-500 space-y-0.5">
            <p className="font-semibold text-slate-400">{isDemo ? 'Sample data only. No payment was taken.' : `Thank you for choosing ${gymName}!`}</p>
            <p>This is an official computer-generated receipt.</p>
          </div>
        </div>

        {/* Modal Close Button */}
        <div className="flex justify-end pt-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
