import React, { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { X } from 'lucide-react'

export function Dialog({ isOpen, onClose, title, description, children, className, maxWidth = 'max-w-lg' }) {
  const panel = useRef(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    if (!isOpen) return
    const element = panel.current
    const previous = document.activeElement
    if (!element.contains(previous)) element.focus({ preventScroll: true })

    const handleKeyDown = (e) => {
      // A receipt can open over a saved-payment confirmation.
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]')
      if (dialogs[dialogs.length - 1] !== element) return
      if (e.key === 'Escape') {
        e.preventDefault()
        close.current()
      } else if (e.key === 'Tab') {
        const items = [...element.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')]
          .filter(node => node.tabIndex >= 0 && !node.disabled && node.getClientRects().length)
        if (!items.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (!items.includes(document.activeElement) || document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault()
          ;(e.shiftKey ? last : first).focus()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-sm transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      {/* Modal Dialog Content */}
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        className={cn(
          'relative z-50 w-full max-h-[93dvh] overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-2xl animate-in zoom-in-95 duration-200 text-card-foreground',
          maxWidth,
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-border/40">
          <div>
            {title && <h2 className="text-lg font-semibold text-foreground">{title}</h2>}
            {description && <p className="text-xs text-muted-foreground mt-1">{description}</p>}
          </div>
          <button
            type="button" aria-label="Close" onClick={onClose}
            className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4">{children}</div>
      </div>
    </div>
  )
}
