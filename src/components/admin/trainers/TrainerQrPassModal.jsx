import React from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { processTrainerQrScan } from '@/services/trainerAttendanceService'
import { useToast } from '@/hooks/useToast'
import { QrCode, Printer, CheckCircle2, ShieldCheck, Download, Sparkles, User } from 'lucide-react'

export function TrainerQrPassModal({ isOpen, onClose, trainer, onSuccess }) {
  const { toast } = useToast()

  if (!trainer) return null

  const qrToken = `gymos-trainer-qr-${trainer.id}`
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(qrToken)}&color=0f172a&bgcolor=ffffff`

  const handleSimulateScan = async () => {
    try {
      const res = await processTrainerQrScan(qrToken, 'QR Scanner')
      toast.success('QR Scan Processed', res.message)
      if (onSuccess) onSuccess(res)
      onClose()
    } catch (err) {
      toast.error('QR Scan Blocked', err.message || 'Could not process QR scan.')
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const handleDownload = async () => {
    try {
      const response = await fetch(qrImageUrl)
      const blob = await response.blob()
      const blobUrl = URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.href = blobUrl
      const safeName = (trainer.name || 'Trainer').replace(/[^a-zA-Z0-9]/g, '_')
      link.download = `${safeName}_QR_Pass.png`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(blobUrl)

      toast.success('QR Pass Downloaded', `Saved QR Pass image for ${trainer.name}.`)
    } catch (err) {
      console.error('[TrainerQrPassModal] Error downloading QR pass:', err)
      toast.error('Download Failed', 'Could not download QR pass image.')
    }
  }

  const initials = trainer.name
    ?.split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'TR'

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Trainer Digital Attendance Pass"
      description="Official secure QR pass for instant check-in and check-out."
      maxWidth="max-w-md"
    >
      <div className="space-y-5 pt-1 text-center">
        
        {/* PRINTABLE QR CARD */}
        <div id="trainer-qr-card" className="p-6 rounded-3xl border-2 border-primary/30 bg-gradient-to-b from-card via-card to-primary/10 shadow-lg space-y-4 relative overflow-hidden">
          {/* BACKGROUND DECORATIVE GLOW */}
          <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-primary/20 blur-2xl pointer-events-none"></div>

          {/* TRAINER PHOTO & HEADER */}
          <div className="flex items-center gap-3 text-left">
            <div className="w-14 h-14 rounded-2xl border-2 border-primary/40 bg-card overflow-hidden shrink-0 shadow-sm">
              {trainer.profile_photo ? (
                <img src={trainer.profile_photo} alt={trainer.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-primary/10 text-primary font-extrabold text-lg flex items-center justify-center">
                  {initials}
                </div>
              )}
            </div>

            <div className="space-y-0.5 min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base text-foreground truncate">{trainer.name}</h3>
                <Badge variant="emerald" className="text-[9px] uppercase font-bold px-2 py-0.5">
                  Verified
                </Badge>
              </div>
              <p className="text-xs text-primary font-semibold truncate">{trainer.specialization || 'Fitness Coach'}</p>
              <p className="text-[10px] font-mono text-muted-foreground">ID: {trainer.id.slice(0, 8).toUpperCase()}</p>
            </div>
          </div>

          {/* HIGH-RES QR CODE IMAGE CONTAINER */}
          <div className="p-4 bg-white rounded-2xl border border-border shadow-inner mx-auto w-56 h-56 flex items-center justify-center">
            <img
              src={qrImageUrl}
              alt={`QR Code Pass for ${trainer.name}`}
              className="w-full h-full object-contain"
            />
          </div>

          {/* PASS FOOTER & TOKEN */}
          <div className="space-y-1 pt-1">
            <span className="text-[10px] uppercase tracking-widest font-extrabold text-muted-foreground flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-primary" /> GymOS Secured Pass Token
            </span>
            <p className="text-[11px] font-mono font-bold text-primary truncate px-4">
              {qrToken}
            </p>
          </div>
        </div>

        {/* ACTION BUTTONS */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/40 flex-wrap">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handlePrint} className="text-xs font-bold gap-1.5 h-8">
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </Button>

            <Button variant="outline" size="sm" onClick={handleDownload} className="text-xs font-bold gap-1.5 h-8">
              <Download className="w-3.5 h-3.5 text-primary" />
              <span>Download Pass</span>
            </Button>
          </div>

          <Button
            size="sm"
            onClick={handleSimulateScan}
            className="text-xs font-bold gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white shadow-xs h-8"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan Pass Now</span>
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
