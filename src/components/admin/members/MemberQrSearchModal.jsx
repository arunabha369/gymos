import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Html5Qrcode } from 'html5-qrcode'
import { findMemberByQrToken } from '@/services/attendanceService'
import { supabase } from '@/lib/supabase'
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  UserCheck,
  ArrowRight
} from 'lucide-react'

export function MemberQrSearchModal({ isOpen, onClose }) {
  const navigate = useNavigate()

  const [cameraError, setCameraError] = useState(null)
  const [scannerStarted, setScannerStarted] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [foundMember, setFoundMember] = useState(null)
  const [errorMsg, setErrorMsg] = useState(null)

  const html5QrCodeRef = useRef(null)
  const lastScannedTokenRef = useRef(null)

  useEffect(() => {
    if (!isOpen) {
      stopScanner()
      setCameraError(null)
      setFoundMember(null)
      setErrorMsg(null)
      setProcessing(false)
      lastScannedTokenRef.current = null
    } else {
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
        console.warn('[MemberQrSearchModal] Error stopping scanner:', err)
      } finally {
        html5QrCodeRef.current = null
        setScannerStarted(false)
      }
    }
  }

  const startScanner = async () => {
    setCameraError(null)
    setErrorMsg(null)

    const element = document.getElementById('member-qr-viewport')
    if (!element) return

    try {
      if (html5QrCodeRef.current) {
        await stopScanner()
      }

      const scanner = new Html5Qrcode('member-qr-viewport')
      html5QrCodeRef.current = scanner

      const config = {
        fps: 10,
        qrbox: { width: 240, height: 240 },
        aspectRatio: 1.0
      }

      await scanner.start(
        { facingMode: 'environment' },
        config,
        (decodedText) => handleQrScanSuccess(decodedText),
        () => {} // silent frame error handler
      )

      setScannerStarted(true)
    } catch (err) {
      console.warn('[MemberQrSearchModal] Camera start error:', err)
      setCameraError('Could not access camera. Please allow camera permissions or enter QR token/member code in search.')
      setScannerStarted(false)
    }
  }

  const handleQrScanSuccess = async (scannedText) => {
    if (processing || !scannedText) return
    if (lastScannedTokenRef.current === scannedText) return

    lastScannedTokenRef.current = scannedText
    setProcessing(true)
    setErrorMsg(null)

    try {
      // 1. Try finding member by QR token
      let lookupRes = await findMemberByQrToken(scannedText)

      // 2. Fallback: query member by member_code or id if qr_token mismatch
      if (!lookupRes.success) {
        let cleanToken = scannedText.trim()
        if (cleanToken.startsWith('gymos://checkin/')) {
          cleanToken = cleanToken.replace('gymos://checkin/', '').trim()
        }

        const { data: memberFallback } = await supabase
          .from('members')
          .select('id, full_name, member_code, phone, status')
          .or(`member_code.eq.${cleanToken},id.eq.${cleanToken}`)
          .maybeSingle()

        if (memberFallback) {
          lookupRes = { success: true, member: memberFallback }
        }
      }

      if (lookupRes.success && lookupRes.member) {
        setFoundMember(lookupRes.member)
        await stopScanner()

        // Auto-navigate to member details after a short 600ms visual confirmation
        setTimeout(() => {
          onClose()
          navigate(`/members/${lookupRes.member.id}`)
        }, 600)
      } else {
        setErrorMsg(lookupRes.message || 'Unrecognized QR Pass: No member found matching this QR code.')
        setProcessing(false)
      }
    } catch (err) {
      console.error('[MemberQrSearchModal] Error during scan lookup:', err)
      setErrorMsg('An unexpected error occurred during QR lookup.')
      setProcessing(false)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Scan Member Digital Pass"
      description="Point camera at the member's Digital Pass QR Code to immediately view their details page."
      maxWidth="max-w-md"
    >
      <div className="space-y-4 pt-1 text-center">
        {/* Viewport Camera Container */}
        <div className="relative w-full aspect-square max-w-[280px] mx-auto rounded-2xl border-2 border-dashed border-primary/40 bg-black/90 overflow-hidden flex items-center justify-center shadow-inner">
          <div id="member-qr-viewport" className="w-full h-full" />

          {/* Target Scan Reticle Overlay */}
          {scannerStarted && !foundMember && !processing && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-48 h-48 border-2 border-primary/80 rounded-xl relative animate-pulse">
                <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-primary" />
                <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-primary" />
                <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-primary" />
                <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-primary" />
              </div>
            </div>
          )}

          {/* Success Overlay Animation */}
          {foundMember && (
            <div className="absolute inset-0 bg-emerald-950/90 flex flex-col items-center justify-center p-4 text-center space-y-2 animate-in fade-in">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/40 animate-bounce">
                <UserCheck className="w-6 h-6" />
              </div>
              <span className="font-extrabold text-white text-sm block">{foundMember.full_name}</span>
              <Badge variant="emerald" className="text-[10px] font-mono">
                {foundMember.member_code}
              </Badge>
              <p className="text-[11px] text-emerald-300">Member found! Opening details page...</p>
            </div>
          )}

          {/* Camera Error Message */}
          {cameraError && !foundMember && (
            <div className="p-4 text-center space-y-2">
              <CameraOff className="w-8 h-8 text-rose-400 mx-auto" />
              <p className="text-xs text-rose-300">{cameraError}</p>
            </div>
          )}
        </div>

        {/* Scan Status Feedback Message */}
        {errorMsg && (
          <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs flex items-center gap-2 text-left">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Modal Controls */}
        <div className="flex items-center justify-between pt-2 border-t border-border/40">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={startScanner}
            disabled={processing}
            className="text-xs gap-1.5 h-8"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Restart Scanner</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-xs h-8"
          >
            Cancel
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
