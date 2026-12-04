import { useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useChangePassword, useUserMutations, useUsers, type Me, type Role } from '../api'
import { fmtDate, ROLE_LABEL } from '../labels'
import { Btn, Field, fieldErrors, Input, Loading, PageTitle, Panel, Select, useToast } from '../ui'

export default function SettingsPage() {
  const me = useOutletContext<Me>()
  return (
    <>
      <PageTitle title="Settings" subtitle={`Signed in as ${me.email} · ${ROLE_LABEL[me.role]}`} />
      <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <ChangePassword />
        {me.role !== 'editor' && <Team me={me} />}
      </div>
    </>
  )
}

function ChangePassword() {
  const change = useChangePassword()
  const toast = useToast()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (next !== confirm) return setErrors({ confirm: 'Passwords do not match.' })
    setErrors({})
    change.mutate(
      { currentPassword: current, newPassword: next },
      {
        onSuccess: () => {
          toast('Password changed. Other sessions have been signed out.')
          setCurrent('')
          setNext('')
          setConfirm('')
        },
        onError: (err) => setErrors(fieldErrors(err)),
      },
    )
  }

  return (
    <Panel title="Change password">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label="Current password" error={errors.currentPassword} htmlFor="pw-cur">
          <Input id="pw-cur" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field label="New password" error={errors.newPassword} hint="At least 12 characters with upper- and lower-case letters and a number." htmlFor="pw-new">
          <Input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        <Field label="Confirm new password" error={errors.confirm} htmlFor="pw-confirm">
          <Input id="pw-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        <Btn type="submit" loading={change.isPending} disabled={!current || !next}>
          Change password
        </Btn>
      </form>
    </Panel>
  )
}

function Team({ me }: { me: Me }) {
  const users = useUsers(true)
  const m = useUserMutations()
  const toast = useToast()
  const isOwner = me.role === 'owner'
  const [form, setForm] = useState({ name: '', email: '', role: 'editor' as Role, password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = (e: FormEvent) => {
    e.preventDefault()
    m.create.mutate(form, {
      onSuccess: () => {
        toast(`${form.name} added. Share their temporary password securely.`)
        setForm({ name: '', email: '', role: 'editor', password: '' })
        setErrors({})
      },
      onError: (err) => {
        setErrors(fieldErrors(err))
        toast((err as Error).message, 'error')
      },
    })
  }

  return (
    <Panel title="Studio team">
      {users.isLoading ? (
        <Loading />
      ) : (
        <ul className="divide-y divide-stone text-sm">
          {users.data?.map((u) => (
            <li key={u.id} className={`flex flex-wrap items-center gap-3 py-3 ${u.isActive ? '' : 'opacity-50'}`}>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{u.name}{u.id === me.id && ' (you)'}</span>
                <span className="text-xs text-ink-muted">{u.email} · last sign-in {u.lastLoginAt ? fmtDate(u.lastLoginAt) : 'never'}</span>
              </span>
              {isOwner && u.id !== me.id ? (
                <>
                  <Select aria-label={`Role for ${u.name}`} className="!w-auto" value={u.role} onChange={(e) => m.update.mutate({ id: u.id, role: e.target.value as Role }, { onSuccess: () => toast('Role updated.'), onError: (err) => toast((err as Error).message, 'error') })}>
                    {(['owner', 'admin', 'editor'] as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </Select>
                  <Btn variant="ghost" onClick={() => m.update.mutate({ id: u.id, isActive: !u.isActive }, { onSuccess: () => toast(u.isActive ? 'Account deactivated.' : 'Account reactivated.'), onError: (err) => toast((err as Error).message, 'error') })}>
                    {u.isActive ? 'Deactivate' : 'Reactivate'}
                  </Btn>
                </>
              ) : (
                <span className="text-xs uppercase tracking-[0.1em] text-ink-muted">{ROLE_LABEL[u.role]}</span>
              )}
            </li>
          ))}
        </ul>
      )}

      {isOwner && (
        <form onSubmit={submit} className="mt-6 grid gap-4 border-t border-stone pt-6 md:grid-cols-2" noValidate>
          <p className="type-label md:col-span-2">Add a team member</p>
          <Field label="Name" error={errors.name} htmlFor="u-name"><Input id="u-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Email" error={errors.email} htmlFor="u-email"><Input id="u-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Role" htmlFor="u-role">
            <Select id="u-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              <option value="editor">Editor — portfolio & content</option>
              <option value="admin">Administrator — + enquiries & analytics</option>
              <option value="owner">Owner — full access</option>
            </Select>
          </Field>
          <Field label="Temporary password" error={errors.password} hint="12+ chars, mixed case, a number." htmlFor="u-pw"><Input id="u-pw" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
          <div className="md:col-span-2"><Btn type="submit" loading={m.create.isPending}>Add team member</Btn></div>
        </form>
      )}
    </Panel>
  )
}
