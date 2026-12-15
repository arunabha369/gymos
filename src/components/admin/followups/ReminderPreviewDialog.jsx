import React, { useEffect, useRef, useState } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { reminderPreview, logContact, setCommunicationPreference, CONTACT_OUTCOMES } from '@/services/followUpService'
import { newRequestKey, financeErrorMessage, financeErrorCode } from '@/lib/finance'
import { formatCurrency, formatDate } from '@/lib/utils'
import { businessDate, addDays } from '@/lib/businessDate'
import { MessageCircle, AlertCircle, ShieldCheck, RefreshCw } from 'lucide-react'

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'bn', label: 'Bengali' },
  { value: 'hi', label: 'Hindi' }
]

/**
 * Shows the reminder text the database built for one instalment (kind 'dues') or one
 * ending membership (kind 'renewal'). Nothing is sent from here: "Open WhatsApp" opens a
 * chat with the text filled in, and staff press send themselves on their own phone.
 */
export function ReminderPreviewDialog({ isOpen, onClose, kind, subjectId, title, onLogged }) {
  const { isDemo } = useAuth()
  const { toast } = useToast()
  const [language, setLanguage] = useState(null)
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const [outcome, setOutcome] = useState('contacted_manually')
  const [channel, setChannel] = useState('call')
  const [notes, setNotes] = useState('')
  const [promiseDate, setPromiseDate] = useState(addDays(businessDate(), 3))
  const [snoozeDays, setSnoozeDays] = useState('1')
  const [consentSource, setConsentSource] = useState('')
  const [payerVerified, setPayerVerified] = useState(false)

  // One key per dialog opening, so a double tap or a retry never logs twice
  const openKey = useRef(newRequestKey('chat'))
  const outcomeKey = useRef(newRequestKey('contact'))

  const request = useRef(0)
  const load = async (lang = language) => {
    if (!subjectId) return
    const id = ++request.current
    setLoading(true)
    setError(null)
    try {
      const p = await reminderPreview(kind, subjectId, lang)
      if (request.current !== id) return
      setPreview(p)
      if (!lang) setLanguage(p.language)
    } catch (err) {
      if (request.current !== id) return
      setPreview(null)
      setError(financeErrorMessage(err))
    } finally {
      if (request.current === id) setLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      openKey.current = newRequestKey('chat')
      outcomeKey.current = newRequestKey('contact')
      setLanguage(null)
      setPreview(null)
      setPayerVerified(false)
      setOutcome('contacted_manually')
      setChannel('call')
      setPromiseDate(addDays(businessDate(), 3))
      setSnoozeDays('1')
      setNotes('')
      setConsentSource('')
      load(null)
    }
    return () => { request.current++ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, kind, subjectId])

  const handleOpenChat = async () => {
    if (!preview?.wa_url) return
    // Open the window first (browsers block pop-ups opened after an await), then log it
    const win = window.open(preview.wa_url, '_blank', 'noopener,noreferrer')
    setSaving(true)
    try {
      await logContact({
        requestKey: openKey.current,
        kind,
        subjectId,
        outcome: 'chat_opened',
        channel: 'whatsapp',
        balanceRevision: preview.balance_revision,
        language: preview.language,
        templateKey: preview.template_key
      })
      toast.success('Chat opened', 'Logged as "chat opened". Nothing is marked as delivered.')
      onLogged?.()
      onClose()
    } catch (err) {
      if (win) win.close()
      toast.error('Not logged', financeErrorMessage(err))
      if (financeErrorCode(err) === 'STALE_DRAFT') load()
    } finally {
      setSaving(false)
    }
  }

  const handleSaveOutcome = async () => {
    setSaving(true)
    try {
      await logContact({
        requestKey: outcomeKey.current,
        kind,
        subjectId,
        outcome,
        channel,
        notes: notes.trim() || null,
        promiseDate: outcome === 'promised' ? promiseDate : null,
        snoozeUntil: outcome === 'snoozed'
          ? new Date(`${addDays(businessDate(), Number(snoozeDays))}T10:00:00+05:30`).toISOString()
          : null
      })
      toast.success('Saved', 'The follow-up was updated.')
      onLogged?.()
      onClose()
    } catch (err) {
      toast.error('Could not save', financeErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleSaveConsent = async () => {
    if (!preview?.member_id) return
    setSaving(true)
    try {
      await setCommunicationPreference({
        memberId: preview.member_id,
        purpose: kind,
        language: language || 'en',
        channel: 'whatsapp',
        payerVerified,
        optInSource: consentSource.trim()
      })
      toast.success('Consent recorded', 'Saved with the date and who recorded it.')
      await load()
    } catch (err) {
      toast.error('Could not save consent', financeErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const blocks = preview?.blocks || []
  const needsConsent = blocks.some((b) => b.code === 'NO_CONSENT' || b.code === 'NUMBER_CHANGED')

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={title || (kind === 'dues' ? 'Dues reminder' : 'Renewal reminder')}
      description={isDemo ? "Try a sample message in three languages. Sending is disabled in this demo." : "Review the draft, then send it yourself in WhatsApp."}
      maxWidth="max-w-xl"
    >
      {loading && !preview && <p role="status" className="text-xs text-muted-foreground">Preparing the message…</p>}
      {error && (
        <div className="space-y-3">
          <p role="alert" className="flex items-center gap-2 rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300">
            <AlertCircle className="size-4 shrink-0" /> {error}
          </p>
          <Button variant="outline" onClick={() => load()}>Try again</Button>
        </div>
      )}

      {preview && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-4 text-[13px] leading-5">
            <div className="min-w-0">
              <dt className="text-muted-foreground">To</dt>
              <dd className="font-semibold">{preview.recipient?.name}</dd>
              <dd className="text-xs text-muted-foreground tabular-nums">{preview.recipient?.destination_masked || 'No valid number'}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-muted-foreground">{kind === 'dues' ? 'Still owed' : 'Membership ends'}</dt>
              <dd className="font-semibold">{kind === 'dues' ? formatCurrency(preview.remaining) : formatDate(preview.end_date)}</dd>
              <dd className="text-xs text-muted-foreground">
                {kind === 'dues' ? (preview.due_date ? 'Due ' + formatDate(preview.due_date) : 'No due date') : preview.plan_name}
              </dd>
            </div>
          </dl>

          <div className="space-y-2">
            <label htmlFor="reminder-language" className="block text-sm font-medium">Message language</label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-stretch gap-2">
              <Select
                id="reminder-language"
                disabled={saving}
                value={language || 'en'}
                onChange={(e) => { setLanguage(e.target.value); load(e.target.value) }}
                className="h-11"
              >
                {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </Select>
              <Button variant="outline" className="min-h-11 gap-2 px-3 whitespace-nowrap" disabled={loading || saving} onClick={() => load()}>
                <RefreshCw aria-hidden className={loading ? 'size-4 animate-spin' : 'size-4'} /> Refresh
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/30 p-3 sm:p-4 space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Message preview{preview.language !== 'en' && ' · Draft wording'}</p>
            <p aria-live="polite" aria-busy={loading} lang={preview.language} className="whitespace-pre-wrap text-sm leading-relaxed">
              {loading ? 'Preparing the message…' : preview.text}
            </p>
            {!preview.discloses_balance && kind === 'dues' && (
              <p className="flex items-start gap-2 border-t border-border pt-2 text-xs leading-5 text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" /> The amount stays hidden until you confirm the payer.
              </p>
            )}
          </div>

          {!isDemo && blocks.length > 0 && (
            <div className="space-y-1">
              {blocks.map((b) => (
                <p key={b.code} className="text-[13px] leading-5 text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertCircle className="mt-1 w-3.5 h-3.5 shrink-0" /> {b.message}
                </p>
              ))}
              {preview.next_allowed_at && (
                <p className="text-xs text-muted-foreground">Next available {new Date(preview.next_allowed_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
              )}
            </div>
          )}

          {!isDemo && needsConsent && (
            <div className="space-y-2 p-3 rounded-lg border border-border bg-card">
              <label htmlFor="consent-source" className="block text-sm font-semibold">
                How did the member agree to WhatsApp reminders?
              </label>
              <Input
                id="consent-source"
                placeholder="e.g. At the front desk"
                value={consentSource}
                onChange={(e) => setConsentSource(e.target.value)}
              />
              <label className="flex items-start gap-2.5 py-1 text-[13px] leading-5 text-muted-foreground">
                <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={payerVerified} onChange={(e) => setPayerVerified(e.target.checked)} />
                This number belongs to the person who pays.
              </label>
              <Button size="sm" variant="outline" disabled={loading || saving || !consentSource.trim()} onClick={handleSaveConsent}>
                Save consent
              </Button>
            </div>
          )}

          <Button className="w-full gap-2" disabled={isDemo || !preview.can_open || saving || loading} onClick={handleOpenChat}>
            <MessageCircle className="w-4 h-4" /> Open WhatsApp
          </Button>

          <div className="space-y-2 pt-3 border-t border-border/40">
            <p className="text-xs font-semibold text-foreground">Or log what happened</p>
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-2">
              <Select aria-label="Follow-up outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} className="text-xs">
                {CONTACT_OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
              <Select aria-label="Contact method" value={channel} onChange={(e) => setChannel(e.target.value)} className="text-xs">
                <option value="call">Phone call</option>
                <option value="in_person">At the desk</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="sms">SMS</option>
                <option value="other">Other</option>
              </Select>
            </div>
            {outcome === 'promised' && (
              <Input aria-label="Promised payment date" type="date" min={businessDate()} value={promiseDate} onChange={(e) => setPromiseDate(e.target.value)} className="text-xs" />
            )}
            {outcome === 'snoozed' && (
              <Select aria-label="Snooze duration" value={snoozeDays} onChange={(e) => setSnoozeDays(e.target.value)} className="text-xs">
                <option value="1">Until tomorrow 10 AM</option>
                <option value="3">For 3 days</option>
                <option value="7">For a week</option>
              </Select>
            )}
            <Input aria-label="Note (optional)" placeholder="Note (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} className="text-xs" />
            <Button size="sm" variant="outline" className="w-full" disabled={isDemo || saving || loading} onClick={handleSaveOutcome}>Save follow-up</Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
