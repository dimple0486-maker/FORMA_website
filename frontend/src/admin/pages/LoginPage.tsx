import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { images } from '../../content/site'
import { imageUrl } from '../../lib/image'
import { useLogin, useMe } from '../api'
import { Btn, Field, Input } from '../ui'

export default function LoginPage() {
  const me = useMe()
  const login = useLogin()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const next = params.get('next')
  const target = next && next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin'

  if (me.data) return <Navigate to={target} replace />

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    login.mutate({ email, password }, { onSuccess: () => navigate(target, { replace: true }) })
  }

  return (
    <div className="grid min-h-screen bg-ivory lg:grid-cols-2">
      <title>Sign in · FORMA Dashboard</title>
      <meta name="robots" content="noindex, nofollow" />
      <div className="relative hidden overflow-hidden bg-charcoal lg:block">
        <img src={imageUrl(images.philosophyArch, 1440)} alt="" className="h-full w-full object-cover opacity-70" />
        <p className="absolute bottom-10 left-10 font-display text-5xl font-light italic text-ivory">Studio dashboard</p>
      </div>
      <main className="flex items-center justify-center px-6 py-16">
        <form onSubmit={onSubmit} className="w-full max-w-sm" noValidate>
          <p className="font-display text-3xl tracking-[0.24em]">FORMA</p>
          <h1 className="mt-10 font-display text-4xl font-light">Sign in</h1>
          <p className="mt-2 text-sm text-ink-muted">For FORMA studio staff only.</p>
          <div className="mt-10 flex flex-col gap-5">
            <Field label="Email" htmlFor="login-email">
              <Input id="login-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Password" htmlFor="login-password">
              <Input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            {login.isError && (
              <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">
                {(login.error as Error).message}
              </p>
            )}
            <Btn type="submit" loading={login.isPending} className="mt-2 py-3.5">
              Sign in
            </Btn>
          </div>
        </form>
      </main>
    </div>
  )
}
