import React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Select = React.forwardRef(({ className, children, wrapValue = false, ...props }, ref) => {
  const styles = cn(
    'flex min-w-0 max-w-full h-9 w-full rounded-lg border border-input bg-card px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
    className
  )
  // Keep the native picker, keyboard interaction and validation. Its closed
  // value cannot wrap, so mirror long options for these controlled fields.
  if (wrapValue) {
    const options = React.Children.toArray(children)
    const selected = options.find(option => String(option.props?.value) === String(props.value))
    return (
      <span className={cn(styles, 'relative h-auto min-h-11 items-center gap-2 py-2 focus-within:ring-2 focus-within:ring-ring', props.disabled && 'opacity-60')}>
        <span aria-hidden="true" className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">
          {(selected || options[0])?.props?.children}
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
        <select className="wrapped-value absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed" ref={ref} {...props}>
          {children}
        </select>
      </span>
    )
  }
  return <select className={styles} ref={ref} {...props}>{children}</select>
})
Select.displayName = 'Select'
