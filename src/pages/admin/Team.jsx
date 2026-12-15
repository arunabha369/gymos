import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Dialog } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { USER_ROLES } from '@/lib/constants'
import { formatDate } from '@/lib/utils'
import { fetchTeam, updateTeamMember, addTeamMember } from '@/services/teamService'
import { UserPlus, Check, ShieldCheck, Hourglass, Ban } from 'lucide-react'

const ROLE_HELP = {
  owner: 'Everything, including giving the owner role.',
  admin: 'Everything except giving or removing the owner role.',
  staff: 'Front desk: members, plans, payments, attendance, trainers, enquiries.',
  trainer: 'Members, attendance and appointments. No payments or revenue.'
}

export function Team() {
  const { profile: me, refreshProfile, isDemo } = useAuth()
  const { toast } = useToast()
  const [team, setTeam] = useState([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'staff' })

  const isOwner = me?.role === 'owner'

  const load = useCallback(async () => {
    try {
      setTeam(await fetchTeam())
    } catch (err) {
      toast.error('Could not load the team', err.message)
    } finally {
      setLoading(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { load() }, [load])

  const pending = useMemo(() => team.filter((p) => p.is_active === false), [team])
  const active = useMemo(() => team.filter((p) => p.is_active !== false), [team])

  const change = async (person, changes, successText) => {
    setSavingId(person.id)
    try {
      await updateTeamMember(person.id, changes)
      toast.success(successText, person.full_name || person.email)
      await load()
      if (person.id === me?.id) await refreshProfile()
    } catch (err) {
      toast.error('Change not saved', err.message)
    } finally {
      setSavingId(null)
    }
  }

  const roleOptions = (person) =>
    Object.entries(USER_ROLES).filter(([key]) => isOwner || (key !== 'owner' && person.role !== 'owner'))

  const handleAdd = async (e) => {
    e.preventDefault()
    if (form.password.length < 8) {
      toast.error('Password too short', 'Use at least 8 characters.')
      return
    }
    setAdding(true)
    try {
      const { needsEmailConfirmation } = await addTeamMember(form)
      toast.success('Team member added', needsEmailConfirmation
        ? `${form.email} must confirm their email before the first sign-in.`
        : `${form.email} can sign in now.`)
      setAddOpen(false)
      setForm({ fullName: '', email: '', password: '', role: 'staff' })
      await load()
    } catch (err) {
      toast.error('Could not add this person', err.message)
    } finally {
      setAdding(false)
    }
  }

  const PersonRow = ({ person }) => {
    const isMe = person.id === me?.id
    const locked = !isOwner && person.role === 'owner'
    return (
      <div className="flex flex-col gap-3 border-b border-border/40 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
            {(person.full_name || person.email || '?').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="[overflow-wrap:anywhere] text-sm font-semibold text-foreground">{person.full_name || person.email}</span>
              {isMe && <Badge variant="muted" className="text-[10px]">You</Badge>}
            </div>
            <div className="[overflow-wrap:anywhere] text-xs text-muted-foreground">{person.email} · joined {formatDate(person.created_at)}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={person.role}
            disabled={locked || savingId === person.id}
            onChange={(e) => change(person, { role: e.target.value }, 'Role updated')}
            className="h-8 w-40 text-xs"
            aria-label={`Role for ${person.full_name || person.email}`}
          >
            {(locked ? [[person.role, USER_ROLES[person.role]]] : roleOptions(person)).map(([key, cfg]) => (
              <option key={key} value={key}>{cfg.label}</option>
            ))}
          </Select>
          {person.is_active === false ? (
            <Button size="sm" className="gap-1.5 text-xs" disabled={savingId === person.id} onClick={() => change(person, { is_active: true }, 'Access approved')}>
              <Check className="h-3.5 w-3.5" /> Approve
            </Button>
          ) : (
            !isMe && !locked && (
              <Button size="sm" variant="outline" className="gap-1.5 text-xs" disabled={savingId === person.id} onClick={() => change(person, { is_active: false }, 'Access removed')}>
                <Ban className="h-3.5 w-3.5" /> Remove access
              </Button>
            )
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Team & Roles" description="Approve new sign-ups, choose what each person can see, and remove access when someone leaves.">
        <Button className="gap-2 text-xs" onClick={() => setAddOpen(true)}>
          <UserPlus className="h-4 w-4" /> Add team member
        </Button>
      </PageHeader>

      {pending.length > 0 && (
        <Card className="border-amber-500/30">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm"><Hourglass className="h-4 w-4 text-amber-400" /> Waiting for approval ({pending.length})</CardTitle>
            <CardDescription className="text-xs">These people signed up but can't see any gym data until you approve them.</CardDescription>
          </CardHeader>
          <CardContent>{pending.map((p) => <PersonRow key={p.id} person={p} />)}</CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm"><ShieldCheck className="h-4 w-4 text-primary" /> Active team ({active.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : (
            active.map((p) => <PersonRow key={p.id} person={p} />)
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">What each role can do</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {Object.entries(USER_ROLES).map(([key, cfg]) => (
            <div key={key} className="rounded-lg border border-border/60 p-3">
              <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${cfg.tagColor}`}>{cfg.label}</span>
              <p className="mt-2 text-xs text-muted-foreground">{ROLE_HELP[key]}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add team member" description={isDemo ? "Account creation is disabled in this demo." : "Creates their login. Share the password with them so they can sign in and change it."}>
        <form onSubmit={handleAdd} className="space-y-3 pt-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Full name</label>
            <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required className="text-xs" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Email</label>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required className="text-xs" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Temporary password</label>
            <Input type="text" disabled={isDemo} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} className="text-xs" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Role</label>
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="text-xs">
              {Object.entries(USER_ROLES).filter(([k]) => isOwner || k !== 'owner').map(([k, cfg]) => <option key={k} value={k}>{cfg.label}</option>)}
            </Select>
            <p className="text-[11px] text-muted-foreground">{ROLE_HELP[form.role]}</p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" isLoading={adding}>Add member</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
