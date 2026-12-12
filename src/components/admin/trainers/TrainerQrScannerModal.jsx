import React, { useState, useEffect, useRef } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { processTrainerQrScan } from '@/services/trainerAttendanceService'
import { Html5Qrcode } from 'html5-qrcode'
import {
  QrCode,
  CheckCircle2,
  AlertTriangle,
  LogIn,
  LogOut,
  Camera,
  UserCheck,
  Clock,
  Sparkles,
  RefreshCw,
  Video,
  VideoOff,
  Keyboard
} from 'lucide-react'

export function TrainerQrScannerModal({ isOpen, onClose, trainers = [], onSuccess }) {
  const [activeTab, setActiveTab] = useState('camera') // 'camera' | 'simulation'
  const [cameraError, setCameraError] = useState(null)
  const [scannerStarted, setScannerStarted] = useState(false)
  const [processing, setProcessing] = useState(false)

  const [manualToken, setManualToken] = useState('')
  const [selectedTrainerId, setSelectedTrainerId] = useState('')
  const [result, setResult] = useState(null)
  const [errorMsg, setErrorMsg] = useState(null)

  const html5QrCodeRef = useRef(null)
  const lastScannedTokenRef = useRef(null)
  const lastScannedTimeRef = useRef(0)

  // Reset state when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      stopScanner()
      setManualToken('')
      setSelectedTrainerId('')
      setResult(null)
      setErrorMsg(null)
      setCameraError(null)
      setProcessing(false)
      lastScannedTokenRef.current = null
      lastScannedTimeRef.current = 0
    } else {
      if (activeTab === 'camera') {
        const timer = setTimeout(() => {
          startScanner()
        }, 300)
        return () => clearTimeout(timer)
      }
    }
  }, [isOpen, activeTab])

  const stopScanner = async () => {
    if (html5QrCodeRef.current) {
      try {
        if (html5QrCodeRef.current.isScanning) {
          await html5QrCodeRef.current.stop()
        }
        await html5QrCodeRef.current.clear()
      } catch (err) {
        console.warn('[TrainerQrScannerModal] Error stopping scanner:', err)
      } finally {
        html5QrCodeRef.current = null
        setScannerStarted(false)
      }
    }
  }

  const startScanner = async () => {
    setCameraError(null)
    setErrorMsg(null)

    const element = document.getElementById('trainer-qr-camera-viewport')
    if (!element) return

    try {
      if (html5QrCodeRef.current) {
        await stopScanner()
      }

      const scanner = new Html5Qrcode('trainer-qr-camera-viewport')
      html5QrCodeRef.current = scanner

      const config = {
        fps: 10,
        qrbox: { width: 200, height: 200 },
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
      console.error('[TrainerQrScannerModal] Camera start error:', err)
      let msg = 'Could not access camera device.'
      if (err?.name === 'NotAllowedError' || err?.message?.includes('Permission')) {
        msg = 'Camera permission denied. Please allow camera access in browser settings.'
      } else if (err?.name === 'NotFoundError' || err?.message?.includes('found')) {
        msg = 'No camera hardware found on this system.'
      }
      setCameraError(msg)
      setScannerStarted(false)
    }
  }

  const onQrScanSuccess = async (decodedText) => {
    if (!decodedText || processing) return

    // Debounce duplicate scans within 4 seconds
    const now = Date.now()
    if (
      lastScannedTokenRef.current === decodedText &&
      now - lastScannedTimeRef.current < 4000
    ) {
      return
    }

    lastScannedTokenRef.current = decodedText
    lastScannedTimeRef.current = now

    handleScanPayload(decodedText)
  }

  const onQrScanFailure = (error) => {
    // Ignore frame failure noise during normal scanning
  }

  const handleScanPayload = async (payload) => {
    if (!payload || processing) return
    try {
      setProcessing(true)
      setErrorMsg(null)
      setResult(null)

      const scanResult = await processTrainerQrScan(payload, 'QR Camera')
      setResult(scanResult)
      if (onSuccess) onSuccess(scanResult)
    } catch (err) {
      console.error('[TrainerQrScannerModal] QR scan error:', err)
      setErrorMsg(err.message || 'Trainer QR validation failed.')
    } finally {
      setProcessing(false)
    }
  }

  const handleManualSubmit = (e) => {
    e.preventDefault()
    const tokenToSubmit = manualToken || selectedTrainerId
    if (tokenToSubmit) {
      handleScanPayload(tokenToSubmit)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Trainer Camera QR Scanner"
      description="Scan trainer digital QR pass using device camera for instant check-in/out."
      maxWidth="max-w-lg"
    >
      {/* INJECTED CAMERA VIEWPORT STYLES */}
      <style>{`
        #trainer-qr-camera-viewport video {
          object-fit: cover !important;
          width: 100% !important;
          height: 100% !important;
          border-radius: 1rem !important;
        }
      `}</style>

      <div className="space-y-4 pt-1 max-h-[75vh] overflow-y-auto pr-1">
        
        {/* SCANNER MODE TABS */}
        <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-xl border border-border/40">
          <Button
            type="button"
            variant={activeTab === 'camera' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('camera')}
            className="flex-1 text-xs font-bold gap-1.5 h-8"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Device Camera</span>
          </Button>

          <Button
            type="button"
            variant={activeTab === 'simulation' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => {
              stopScanner()
              setActiveTab('simulation')
            }}
            className="flex-1 text-xs font-bold gap-1.5 h-8"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>Manual / Test Token</span>
          </Button>
        </div>

        {/* 1. CAMERA LIVE SCANNER VIEWPORT */}
        {activeTab === 'camera' && (
          <div className="space-y-2.5">
            <div className="relative rounded-2xl border-2 border-primary/40 bg-black overflow-hidden shadow-md flex items-center justify-center h-60 sm:h-64 w-full max-w-sm mx-auto">
              {/* HTML5 QR CAMERA VIEWPORT */}
              <div id="trainer-qr-camera-viewport" className="w-full h-full" />

              {!scannerStarted && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-card/90 text-center p-6 space-y-3">
                  <Camera className="w-10 h-10 text-primary animate-bounce" />
                  <p className="text-xs font-bold text-foreground">Initializing Camera Stream...</p>
                  <Button size="sm" onClick={startScanner} className="text-xs font-bold h-8 gap-1">
                    <Video className="w-3.5 h-3.5" /> Start Camera Now
                  </Button>
                </div>
              )}

              {cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-card/95 text-center p-6 space-y-2.5">
                  <VideoOff className="w-10 h-10 text-rose-400" />
                  <span className="text-xs font-extrabold text-rose-300 uppercase tracking-wider">Camera Unavailable</span>
                  <p className="text-xs text-muted-foreground max-w-xs">{cameraError}</p>
                  <Button variant="outline" size="sm" onClick={startScanner} className="text-xs font-bold h-8 gap-1">
                    <RefreshCw className="w-3.5 h-3.5" /> Retry Camera Access
                  </Button>
                </div>
              )}

              {processing && (
                <div className="absolute inset-0 bg-background/80 backdrop-blur-xs flex flex-col items-center justify-center gap-2">
                  <RefreshCw className="w-8 h-8 text-primary animate-spin" />
                  <span className="text-xs font-extrabold text-foreground">Verifying Trainer QR...</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1">
              <span>Point device camera at Trainer Digital QR Pass</span>
              {scannerStarted && (
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span> Live Camera
                </span>
              )}
            </div>
          </div>
        )}

        {/* 2. MANUAL SIMULATION / TOKEN INPUT TAB */}
        {activeTab === 'simulation' && (
          <div className="p-5 rounded-2xl border border-primary/30 bg-card/80 text-center space-y-4 shadow-sm">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 border-2 border-primary/40 flex items-center justify-center text-primary shadow-inner">
              <QrCode className="w-7 h-7" />
            </div>

            <form onSubmit={handleManualSubmit} className="space-y-3 text-left">
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold text-muted-foreground block">
                  Select Active Trainer to Test Scan
                </label>
                <select
                  value={selectedTrainerId}
                  onChange={(e) => {
                    setSelectedTrainerId(e.target.value)
                    if (e.target.value) handleScanPayload(e.target.value)
                  }}
                  className="w-full text-xs h-9 rounded-lg border border-border bg-background px-3 text-foreground font-semibold"
                >
                  <option value="">-- Choose Trainer --</option>
                  {trainers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.specialization || 'Fitness Coach'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  placeholder="Or paste QR token string (e.g. gymos-trainer-qr-...)"
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  className="text-xs h-9 flex-1"
                />
                <Button type="submit" disabled={processing || (!manualToken && !selectedTrainerId)} size="sm" className="h-9 text-xs font-bold gap-1">
                  {processing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <QrCode className="w-3.5 h-3.5" />}
                  <span>Verify</span>
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* ERROR FEEDBACK NOTICE */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 flex items-start gap-3 text-xs shadow-xs">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-extrabold block text-rose-200 uppercase tracking-wider text-[11px]">Scan Blocked</span>
              <p className="leading-relaxed">{errorMsg}</p>
            </div>
          </div>
        )}

        {/* SUCCESSFUL QR SCAN RESULT CARD */}
        {result && (
          <div
            className={`p-3.5 rounded-2xl border flex flex-col gap-2.5 shadow-md ${
              result.action === 'CHECK_IN'
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200'
                : result.action === 'CHECK_OUT'
                ? 'border-sky-500/50 bg-sky-500/10 text-sky-200'
                : 'border-amber-500/50 bg-amber-500/10 text-amber-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-card border border-border overflow-hidden shrink-0">
                  {result.trainer?.profile_photo ? (
                    <img src={result.trainer.profile_photo} alt={result.trainer.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-extrabold text-base text-primary">
                      {result.trainer?.name?.charAt(0)}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="font-extrabold text-xs text-foreground">{result.trainer?.name}</h4>
                  <p className="text-[11px] text-muted-foreground">{result.trainer?.specialization || 'Fitness Coach'}</p>
                </div>
              </div>

              <Badge
                variant={result.action === 'CHECK_IN' ? 'emerald' : result.action === 'CHECK_OUT' ? 'sky' : 'amber'}
                className="text-[9px] uppercase font-extrabold px-2 py-0.5"
              >
                {result.action === 'CHECK_IN' ? 'Check-In Recorded' : result.action === 'CHECK_OUT' ? 'Check-Out Recorded' : 'Shift Completed'}
              </Badge>
            </div>

            <div className="p-2.5 rounded-xl bg-card/70 border border-border/40 text-xs space-y-1 text-foreground">
              <p className="font-medium text-xs leading-relaxed">{result.message}</p>
              <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t border-border/40">
                <span>Recorded Method: <strong className="text-primary uppercase font-extrabold">{result.attendanceRecord?.attendance_method || 'QR'}</strong></span>
                <span>Verified in Supabase</span>
              </div>
            </div>
          </div>
        )}

        {/* FOOTER ACTIONS */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs h-8">
            Close Scanner
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
