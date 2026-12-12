import React from 'react'
import { cn } from '@/lib/utils'
import { Inbox } from 'lucide-react'

export function EmptyState({
  icon: Icon = Inbox,
  title = 'No data available',
  description = 'There are no items to display at this time.',
  action,
  className
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center p-8 text-center border border-dashed border-border/60 rounded-xl bg-card/40', className)}>
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary mb-3">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="text-xs text-muted-foreground mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
