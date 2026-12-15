import React, { useState, useEffect, useRef } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import { Html5Qrcode } from 'html5-qrcode'
import {
  findMemberByQrToken,
  recordCheckIn
} from '@/services/attendanceService'
import { getMemberPhotoSignedUrl } from '@/services/storageService'
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Zap,
  RefreshCw,
  Search,
  UserCheck
} from 'lucide-react'

export function QrScannerModal({
  isOpen,
  onClose,
  onSuccess,
  onOpenFastCheckIn
}) {
  const { toast } = useToast()

  const [cameraError, setCameraError] = useState(null)
  const [scannerStarted, setScannerStarted] = useState(false)
  const [processing, setProcessing] = useState(false)

  const [scanResult, setScanResult] = useState(null)
  const [memberPhotoUrl, setMemberPhotoUrl] = useState(null)
  const [scanErrorMsg, setScanErrorMsg] = useState(null)

  const html5QrCodeRef = useRef(null)
  const lastScannedTokenRef = useRef(null)
  const lastScannedTimeRef = useRef(0)

  // Reset state when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      stopScanner()
      setCameraError(null)
      setScanResult(null)
      setScanErrorMsg(null)
      setMemberPhotoUrl(null)
      setProcessing(false)
      lastScannedTokenRef.current = null
      lastScannedTimeRef.current = 0
    } else {
      // Delay start slightly to allow DOM element to render
      const timer = setTimeout(() => {
        startScanner()
      }, 300)
      return () => clearTimeout(timer)
    }
  }, [isOpen])

  const stopScanner = async () => {
    if (html5QrCodeRef.current) {
      try {
        if (html5QrCodeRef.current.isScanning) {
          await html5QrCodeRef.current.stop()
        }
        await html5QrCodeRef.current.clear()
      } catch (err) {
        console.warn('[QrScannerModal] Error stopping scanner:', err)
      } finally {
        html5QrCodeRef.current = null
        setScannerStarted(false)
      }
    }
  }

  const startScanner = async () => {
    setCameraError(null)
    setScanErrorMsg(null)

    const element = document.getElementById('qr-camera-viewport')
    if (!element) return

    try {
      if (html5QrCodeRef.current) {
        await stopScanner()
      }

      const scanner = new Html5Qrcode('qr-camera-viewport')
      html5QrCodeRef.current = scanner

      const config = {
        fps: 10,
        qrbox: { width: 240, height: 240 },
        aspectRatio: 1.0
      }

      await scanner.start(
        { facingMode: 'environment' },
        config,
        onQrScanSuccess,
        onQrScanFailure
      )

      setScannerStarted(true)
    } catch (err) {
      console.error('[QrScannerModal] Camera start error:', err)
      let msg = 'Could not access device camera.'
      if (err?.name === 'NotAllowedError' || err?.message?.includes('Permission')) {
        msg = 'Camera permission denied. Please allow camera access in browser settings.'
      } else if (err?.name === 'NotFoundError' || err?.message?.includes('found')) {
        msg = 'No camera device found on this machine.'
      }
      setCameraError(msg)
      setScannerStarted(false)
    }
  }

  // Scanner failure callback (ignored for noise frames)
  const onQrScanFailure = (error) => {
    // Normal frame scanning scan failures are ignored
  }

  // Scanner success callback with duplicate frame debouncing & processing lock
  const onQrScanSuccess = async (decodedText) => {
    if (!decodedText) return

    const now = Date.now()
    // Duplicate scan prevention: Ignore same token scanned within 3 seconds
    if (
      lastScannedTokenRef.current === decodedText &&
      now - lastScannedTimeRef.current < 3000
    ) {
      return
    }

    lastScannedTokenRef.current = decodedText
    lastScannedTimeRef.current = now

    if (processing) return
    setProcessing(true)
    setScanErrorMsg(null)

    try {
      // 1. Look up member by QR token
      const lookup = await findMemberByQrToken(decodedText)

      if (!lookup.success) {
        setScanErrorMsg(lookup.message)
        toast.error('Invalid QR Code', lookup.message)
        // Resume scanning after 2.5s delay
        setTimeout(() => {
          setProcessing(false)
          setScanErrorMsg(null)
        }, 2500)
        return
      }

      const member = lookup.member

      // Fetch signed photo URL if photo path exists
      if (member.photo_path) {
        try {
          const url = await getMemberPhotoSignedUrl(member.photo_path)
          setMemberPhotoUrl(url)
        } catch (photoErr) {
          setMemberPhotoUrl(null)
        }
      } else {
        setMemberPhotoUrl(null)
      }

      // 2. Run common Phase 1 check-in validation & record creation
      const record = await recordCheckIn(member.id, 'qr')

      const timeStr = new Date(record.check_in_time).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      })

      const successData = {
        member,
        record,
        planName: record.memberships?.membership_plans?.name || 'Subscription Plan',
        time: timeStr
      }

      setScanResult(successData)
      toast.success('Check-In Successful!', `${member.full_name} checked in via QR.`)

      if (onSuccess) onSuccess()

      // Auto-clear success result after 3 seconds so scanner is ready for next member
      setTimeout(() => {
        setScanResult(null)
        setMemberPhotoUrl(null)
        setProcessing(false)
      }, 3000)

    } catch (err) {
      console.error('[QrScannerModal] QR check-in error:', err)
      const msg = err.message || 'QR Check-in validation failed.'
      setScanErrorMsg(msg)
      toast.error('Check-in Blocked', msg)

      setTimeout(() => {
        setProcessing(false)
        setScanErrorMsg(null)
      }, 2500)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Reception QR Scanner"
      description="Scan member digital pass QR code using device camera for instant check-in."
    >
      <div className="space-y-4 pt-1">

        {/* CAMERA PERMISSION / INITIALIZATION ERROR */}
        {cameraError ? (
          <div className="p-6 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-center space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400 mx-auto">
              <CameraOff className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-rose-300">Camera Access Error</h4>
              <p className="text-xs text-rose-300/90 mt-1 max-w-xs mx-auto">
                {cameraError}
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={startScanner}
                className="text-xs gap-1.5 border-rose-500/40 text-rose-300 hover:bg-rose-500/20"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Camera</span>
              </Button>

              <Button
                size="sm"
                onClick={() => {
                  onClose()
                  if (onOpenFastCheckIn) onOpenFastCheckIn()
                }}
                className="text-xs gap-1.5 shadow-md"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Use Fast Check-In</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="relative rounded-2xl border border-border dark-surface bg-black/90 overflow-hidden min-h-[280px] flex items-center justify-center">
            
            {/* HTML5 QR CAMERA VIEWPORT */}
            <div id="qr-camera-viewport" className="w-full max-w-xs mx-auto overflow-hidden rounded-xl" />

            {!scannerStarted && !cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-card/90 text-center space-y-2 p-4">
                <Camera className="w-8 h-8 text-primary animate-pulse" />
                <p className="text-xs text-muted-foreground font-medium">Requesting camera permission...</p>
              </div>
            )}

            {/* SCANNING OVERLAY OVER VIEWPORT */}
            {scannerStarted && !scanResult && !scanErrorMsg && (
              <div className="absolute bottom-3 left-0 right-0 text-center pointer-events-none">
                <span className="inline-flex items-center gap-1.5 bg-black/75 text-emerald-400 text-[11px] font-mono font-semibold px-3 py-1 rounded-full border border-emerald-500/40 shadow-lg">
                  <Zap className="w-3 h-3 fill-current animate-bounce text-emerald-400" />
                  <span>Scanner Active • Ready for Next Member</span>
                </span>
              </div>
            )}
          </div>
        )}

        {/* SCAN ERROR FEEDBACK CARD */}
        {scanErrorMsg && (
          <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2">
            <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold block">QR Check-In Blocked</span>
              <p className="text-[11px] opacity-90">{scanErrorMsg}</p>
            </div>
          </div>
        )}

        {/* SUCCESSFUL QR CHECK-IN RESULT CARD */}
        {scanResult && (
          <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 space-y-3 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-emerald-500/25 pb-2.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold text-emerald-300">✓ Check-In Successful</span>
              </div>
              <Badge variant="emerald" className="text-[10px] font-mono">
                Method: QR
              </Badge>
            </div>

            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-emerald-500/20 text-emerald-300 font-bold text-base flex items-center justify-center border border-emerald-500/30 shrink-0 overflow-hidden">
                {memberPhotoUrl ? (
                  <img src={memberPhotoUrl} alt={scanResult.member.full_name} className="h-full w-full object-cover" />
                ) : (
                  <span>{scanResult.member.full_name?.charAt(0) || 'M'}</span>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-bold text-foreground truncate">{scanResult.member.full_name}</h4>
                <p className="text-xs text-muted-foreground font-mono">
                  {scanResult.member.member_code} • {scanResult.planName}
                </p>
              </div>

              <div className="text-right font-mono text-xs text-emerald-300 font-bold">
                {scanResult.time}
              </div>
            </div>
          </div>
        )}

        {/* MODAL FOOTER */}
        <div className="flex items-center justify-between pt-2 border-t border-border/40">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              onClose()
              if (onOpenFastCheckIn) onOpenFastCheckIn()
            }}
            className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Fast Check-In (Search)</span>
          </Button>

          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Close Scanner
          </Button>
        </div>

      </div>
    </Dialog>
  )
}
