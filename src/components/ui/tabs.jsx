import React from 'react'
import { cn } from '@/lib/utils'

export function Tabs({ tabs, activeTab, onChange, className }) {
  return (
    <div className={cn('inline-flex flex-wrap max-w-full items-center gap-1 rounded-xl bg-muted/60 p-1 border border-border/40', className)}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id
        return (
          <button
            key={tab.id}
            aria-pressed={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex items-center justify-center gap-1 flex-auto min-h-11 lg:min-h-9 px-2 sm:px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors',
              isActive
                ? 'bg-card text-foreground shadow-sm border border-border/50'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-accent/50'
            )}
          >
            {tab.icon && <tab.icon className="w-3.5 h-3.5" />}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className={cn(
                'ml-1 px-1.5 py-0.2 rounded-full text-[10px]',
                isActive ? 'bg-primary/20 text-primary' : 'bg-background text-muted-foreground'
              )}>
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
