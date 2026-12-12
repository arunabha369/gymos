import React from 'react'
import { cn } from '@/lib/utils'

export function Alert({ className, variant = 'default', children, ...props }) {
  const variants = {
    default: 'bg-card text-foreground border-border',
    destructive: 'border-destructive/50 text-destructive bg-destructive/10',
    warning: 'border-amber-500/50 text-amber-400 bg-amber-500/10',
    success: 'border-emerald-500/50 text-emerald-400 bg-emerald-500/10',
    info: 'border-primary/50 text-primary bg-primary/10'
  }

  return (
    <div
      role="alert"
      className={cn(
        'relative w-full rounded-lg border p-4 text-xs [&>svg~*]:pl-7 [&>svg+div]:translate-y-[-3px] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-foreground',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function AlertTitle({ className, children, ...props }) {
  return (
    <h5 className={cn('mb-1 font-semibold leading-none tracking-tight text-foreground', className)} {...props}>
      {children}
    </h5>
  )
}

export function AlertDescription({ className, children, ...props }) {
  return (
    <div className={cn('text-xs text-muted-foreground [&_p]:leading-relaxed', className)} {...props}>
      {children}
    </div>
  )
}
