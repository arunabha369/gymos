import React from 'react'
import { cn } from '@/lib/utils'
import { X } from 'lucide-react'

export function Sheet({ isOpen, onClose, children, side = 'left' }) {
  if (!isOpen) return null

  const sideStyles = {
    left: 'left-0 h-full w-72 slide-in-from-left',
    right: 'right-0 h-full w-72 slide-in-from-right',
  }

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-sm transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      <div
        className={cn(
          'relative max-w-full z-50 bg-sidebar border-r border-sidebar-border p-4 shadow-2xl transition ease-in-out animate-in duration-300',
          sideStyles[side]
        )}
      >
        <div className="flex justify-end pb-2">
          <button
            aria-label="Close menu" onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="h-[calc(100%-2.5rem)] overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}
