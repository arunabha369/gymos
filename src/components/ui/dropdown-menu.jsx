import React, { useState, useRef, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

export function DropdownMenu({ trigger, children, align = 'right' }) {
  const [isOpen, setIsOpen] = useState(false)
  const anchor = useRef(null)
  const menu = useRef(null)

  useLayoutEffect(() => {
    if (!isOpen) return
    const button = anchor.current
    const panel = menu.current
    // Card and table wrappers clip absolute children. Place the menu in the shell,
    // anchored to the trigger and inside the usable viewport, including bottom nav.
    const position = () => {
      const rect = button.getBoundingClientRect()
      const bottom = window.innerHeight - (document.querySelector('.phone-nav')?.offsetHeight || 0) - 8
      if (rect.bottom < 0 || rect.top > bottom) return setIsOpen(false)
      const x = align === 'right' ? rect.right - panel.offsetWidth : rect.left
      const above = rect.top - 14
      const below = bottom - rect.bottom - 6
      const flip = below < panel.scrollHeight && above > below
      panel.style.maxHeight = Math.max(0, flip ? above : below) + 'px'
      panel.style.left = Math.max(8, Math.min(x, window.innerWidth - panel.offsetWidth - 8)) + 'px'
      panel.style.top = (flip ? rect.top - panel.offsetHeight - 6 : rect.bottom + 6) + 'px'
    }
    const dismiss = e => {
      if (!button.contains(e.target) && !panel.contains(e.target)) setIsOpen(false)
    }
    const escape = e => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        button.querySelector('button')?.focus()
      }
    }
    position()
    panel.querySelector('button:not(:disabled)')?.focus({ preventScroll: true })
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [isOpen, align])

  return (
    <div ref={anchor} className="inline-block text-left">
      <div onClick={() => setIsOpen(!isOpen)}>
        {React.cloneElement(trigger, { 'aria-label': 'More options', 'aria-expanded': isOpen })}
      </div>
      {isOpen && createPortal(
        <div ref={menu} className="fixed z-50 w-60 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl"
          onClick={() => setIsOpen(false)}>
          {children}
        </div>,
        anchor.current.closest('.gym-shell') || document.body
      )}
    </div>
  )
}

export function DropdownMenuItem({ children, onClick, className, destructive }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex w-full min-h-10 items-center rounded-lg px-3 py-2 text-xs font-medium transition-colors hover:bg-accent text-left',
        destructive ? 'text-destructive hover:bg-destructive/10' : 'text-foreground',
        className
      )}
    >
      {children}
    </button>
  )
}
