import React from 'react'
import { cn } from '@/lib/utils'

export function PageHeader({ title, description, actions, children, className }) {
  const actionContent = actions || children
  return (
    <div className={cn('page-heading flex flex-col sm:flex-row flex-wrap sm:items-center justify-between gap-4 pb-4 border-b border-border/40 mb-6', className)}>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">{title}</h1>
        {description && <p className="text-xs sm:text-sm text-muted-foreground mt-1">{description}</p>}
      </div>
      {actionContent && <div className="flex flex-wrap items-center gap-2 max-w-full">{actionContent}</div>}
    </div>
  )
}
