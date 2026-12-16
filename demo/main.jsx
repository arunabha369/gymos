import '@fontsource-variable/inter'
import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Share2, Eye } from 'lucide-react'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { ToastProvider } from '@/context/ToastContext'
import { ThemeProvider } from '@/context/ThemeContext'
import { ErrorBoundary } from '@/components/layout/ErrorBoundary'
import { useToast } from '@/hooks/useToast'
import '@/index.css'
import { studio } from './contact.js'
import './style.css'

function DemoBar() {
  const [showLink, setShowLink] = useState(false)
  const { toast } = useToast()
  const url = new URL('/demo', location.origin).href
  async function share() {
    try {
      if (navigator.share) return await navigator.share({ title: studio.name + ' · GymOS owner demo', url })
      await navigator.clipboard.writeText(url)
      toast.success('Demo link copied', 'Anyone with the link can explore the sample gym.')
    } catch (error) {
      if (error.name !== 'AbortError') setShowLink(true)
    }
  }
  return (
    <div className="demo-bar print-hidden">
      <span><Eye size={15} aria-hidden /><strong>{studio.name} ·</strong>Read-only demo</span>
      <button onClick={share} aria-label="Share demo link"><Share2 size={15} aria-hidden /> Share</button>
      {showLink && <input readOnly value={url} aria-label="Demo link" onFocus={e => e.target.select()} autoFocus />}
    </div>
  )
}

function Demo() {
  const { toast } = useToast()
  React.useEffect(() => {
    const notify = () => toast.info('Read-only demo', 'Explore the sample gym. Changes and messages are disabled.')
    const guard = event => {
      const control = event.target.closest?.('a,button,input')
      if (event.type === 'click' && !control?.matches('a[href^="tel:"],a[href^="mailto:"],a[href^="https:"],input[type=file],button[type=submit],[data-demo-blocked]')) return
      event.preventDefault()
      event.stopPropagation()
      notify()
    }
    document.addEventListener('submit', guard, true)
    document.addEventListener('click', guard, true)
    window.addEventListener('demo-read-only', notify)
    return () => {
      document.removeEventListener('submit', guard, true)
      document.removeEventListener('click', guard, true)
      window.removeEventListener('demo-read-only', notify)
    }
  }, [toast])
  return <AdminLayout banner={<DemoBar />} />
}

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <BrowserRouter basename="/demo">
      <ThemeProvider storageKey="gymos_demo_theme">
        <ToastProvider><Demo /></ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  </ErrorBoundary>
)
