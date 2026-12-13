import React, { useEffect, useRef, useState } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import { reminderPreview, logContact, setCommunicationPreference, CONTACT_OUTCOMES } from '@/services/followUpService'
import { newRequestKey, financeErrorMessage, financeErrorCode } from '@/lib/finance'
import { formatCurrency, formatDate } from '@/lib/utils'
import { businessDate, addDays } from '@/lib/businessDate'
import { MessageCircle, AlertCircle, ShieldCheck, RefreshCw } from 'lucide-react'

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'bn', label: 'Bengali (draft wording)' },
  { value: 'hi', label: 'Hindi (draft wording)' }
]

/**
 * Shows the reminder text the database built for one instalment (kind 'dues') or one
 * ending membership (kind 'renewal'). Nothing is sent from here: "Open WhatsApp" opens a
 * chat with the text filled in, and staff press send themselves on their own phone.
 */
export function ReminderPreviewDialog({ isOpen, onClose, kind, subjectId, title, onLogged }) {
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

  const load = async (lang = language) => {
    if (!subjectId) return
    setLoading(true)
    setError(null)
    try {
      const p = await reminderPreview(kind, subjectId, lang)
      setPreview(p)
      if (!lang) setLanguage(p.language)
    } catch (err) {
      setPreview(null)
      setError(financeErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      openKey.current = newRequestKey('chat')
      outcomeKey.current = newRequestKey('contact')
      setLanguage(null)
      setNotes('')
      setConsentSource('')
      load(null)
    }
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
      description="Nothing is sent automatically. You open the chat and press send yourself."
      maxWidth="max-w-xl"
    >
      {loading && <p className="text-xs text-muted-foreground">Preparing the message…</p>}
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      {preview && !loading && (
        <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-muted-foreground block">To</span>
              <span className="font-semibold text-foreground">{preview.recipient?.name}</span>
              <span className="text-muted-foreground ml-1 font-mono">{preview.recipient?.destination_masked || 'no valid number'}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">{kind === 'dues' ? 'Still owed' : 'Membership ends'}</span>
              <span className="font-semibold text-foreground">
                {kind === 'dues'
                  ? `${formatCurrency(preview.remaining)} · due ${preview.due_date ? formatDate(preview.due_date) : 'date not set'}`
                  : `${preview.plan_name} · ${formatDate(preview.end_date)}`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={language || 'en'}
              onChange={(e) => { setLanguage(e.target.value); load(e.target.value) }}
              className="text-xs w-56"
            >
              {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </Select>
            <Button size="sm" variant="ghost" className="h-8 text-[11px] gap-1" onClick={() => load()}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
            {!preview.discloses_balance && kind === 'dues' && (
              <Badge variant="muted" className="text-[10px]">Amount hidden until the payer is confirmed</Badge>
            )}
          </div>

          <pre className="whitespace-pre-wrap text-xs p-3 rounded-lg border border-border bg-muted/30 font-sans text-foreground">{preview.text}</pre>

          {blocks.length > 0 && (
            <div className="space-y-1">
              {blocks.map((b) => (
                <p key={b.code} className="text-xs text-amber-400 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {b.message}
                </p>
              ))}
              {preview.next_allowed_at && (
                <p className="text-[11px] text-muted-foreground">Next allowed: {new Date(preview.next_allowed_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
              )}
            </div>
          )}

          {needsConsent && (
            <div className="space-y-2 p-3 rounded-lg border border-border bg-card">
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-primary" /> Record that the member agreed to WhatsApp reminders
              </p>
              <Input
                placeholder='How they agreed, e.g. "Asked at the desk on joining"'
                value={consentSource}
                onChange={(e) => setConsentSource(e.target.value)}
                className="text-xs"
              />
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={payerVerified} onChange={(e) => setPayerVerified(e.target.checked)} />
                This number belongs to the person who pays (otherwise the message will not show the amount)
              </label>
              <Button size="sm" variant="outline" disabled={saving || !consentSource.trim()} onClick={handleSaveConsent}>
                Save consent
              </Button>
            </div>
          )}

          <Button className="w-full gap-2" disabled={!preview.can_open || saving} onClick={handleOpenChat}>
            <MessageCircle className="w-4 h-4" /> Open WhatsApp with this message
          </Button>

          <div className="space-y-2 pt-3 border-t border-border/40">
            <p className="text-xs font-semibold text-foreground">Or log what happened</p>
            <div className="grid grid-cols-2 gap-2">
              <Select value={outcome} onChange={(e) => setOutcome(e.target.value)} className="text-xs">
                {CONTACT_OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
              <Select value={channel} onChange={(e) => setChannel(e.target.value)} className="text-xs">
                <option value="call">Phone call</option>
                <option value="in_person">At the desk</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="sms">SMS</option>
                <option value="other">Other</option>
              </Select>
            </div>
            {outcome === 'promised' && (
              <Input type="date" min={businessDate()} value={promiseDate} onChange={(e) => setPromiseDate(e.target.value)} className="text-xs" />
            )}
            {outcome === 'snoozed' && (
              <Select value={snoozeDays} onChange={(e) => setSnoozeDays(e.target.value)} className="text-xs">
                <option value="1">Until tomorrow 10 AM</option>
                <option value="3">For 3 days</option>
                <option value="7">For a week</option>
              </Select>
            )}
            <Input placeholder="Note (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} className="text-xs" />
            <Button size="sm" variant="outline" disabled={saving} onClick={handleSaveOutcome}>Save</Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
