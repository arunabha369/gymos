import React from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Dialog } from '@/components/ui/dialog'

export function QrScannerModal({ isOpen, onClose }) {
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="QR check-in">
      <p className="text-sm">Staff can scan a pass at reception. Camera access and check-ins are disabled in this demo.</p>
    </Dialog>
  )
}
export { QrScannerModal as MemberQrSearchModal, QrScannerModal as TrainerQrScannerModal }

export function TrainerQrPassModal({ isOpen, onClose, trainer }) {
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="Sample trainer pass">
      <div className="flex flex-col items-center gap-4">
        <strong>{trainer?.name}</strong>
        <QRCodeSVG value={'demo-only:' + trainer?.id} marginSize={4} size={200} />
        <p className="text-sm text-muted-foreground">This sample pass cannot record attendance.</p>
      </div>
    </Dialog>
  )
}
