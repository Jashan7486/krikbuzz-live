import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Button, Card, Field } from '../components/ui.jsx';

export default function AuthPage({ mode }) {
  const { authenticate } = useAuth();
  const signup = mode === 'signup';
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await authenticate(mode, Object.fromEntries(new FormData(event.currentTarget)));
      window.location.hash = '#/live';
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm py-6">
      <h1 className="mb-4 font-score text-4xl font-bold">{signup ? 'Create your account' : 'Sign in'}</h1>
      <Card>
        <form onSubmit={submit} className="space-y-3">
          {signup && <Field label="Name" name="name" autoComplete="name" required minLength={2} maxLength={50} />}
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Field
            label="Password" name="password" type="password" required
            autoComplete={signup ? 'new-password' : 'current-password'}
            minLength={signup ? 8 : undefined}
            hint={signup ? 'At least 8 characters' : undefined}
          />
          {error && <p role="alert" className="text-out">{error}</p>}
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
          </Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-muted">
        {signup ? 'Already have an account? ' : 'New here? '}
        <a className="font-semibold text-live underline" href={signup ? '#/login' : '#/signup'}>
          {signup ? 'Sign in' : 'Create an account'}
        </a>
      </p>
    </div>
  );
}
