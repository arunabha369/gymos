import React, { useState } from 'react'
import { cn } from '@/lib/utils'

export function Tooltip({ text, children, position = 'top' }) {
  const [show, setShow] = useState(false)

  const positions = {
    top: '-top-8 left-1/2 -translate-x-1/2',
    bottom: '-bottom-8 left-1/2 -translate-x-1/2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2'
  }

  return (
    <div className="relative inline-block" onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      {show && text && (
        <div
          className={cn(
            'absolute z-50 whitespace-nowrap rounded bg-popover border border-border px-2 py-1 text-[11px] font-medium text-popover-foreground shadow-lg animate-in fade-in',
            positions[position]
          )}
        >
          {text}
        </div>
      )}
    </div>
  )
}
