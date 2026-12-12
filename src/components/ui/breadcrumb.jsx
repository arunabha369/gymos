import React from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Breadcrumb({ children, className, ...props }) {
  return (
    <nav aria-label="breadcrumb" className={cn('flex items-center text-xs text-muted-foreground', className)} {...props}>
      <ol className="flex items-center gap-1.5 flex-wrap">{children}</ol>
    </nav>
  )
}

export function BreadcrumbItem({ children, className, ...props }) {
  return <li className={cn('inline-flex items-center gap-1.5', className)} {...props}>{children}</li>
}

export function BreadcrumbLink({ href, children, className, ...props }) {
  return (
    <a href={href} className={cn('hover:text-foreground transition-colors font-medium', className)} {...props}>
      {children}
    </a>
  )
}

export function BreadcrumbPage({ children, className, ...props }) {
  return <span className={cn('font-semibold text-foreground', className)} {...props}>{children}</span>
}

export function BreadcrumbSeparator({ children, className, ...props }) {
  return (
    <span className={cn('text-muted-foreground/60', className)} {...props}>
      {children || <ChevronRight className="w-3.5 h-3.5" />}
    </span>
  )
}
