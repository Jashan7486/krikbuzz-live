import { useId } from 'react';

export const Card = ({ title, action, children, className = '' }) => (
  <section className={`rounded-2xl bg-card p-4 ${className}`}>
    {title && (
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
    )}
    {children}
  </section>
);

export const Loading = ({ label = 'Loading' }) => (
  <p role="status" className="py-8 text-center text-muted">{label}…</p>
);

export const Empty = ({ children }) => <p className="py-6 text-center text-muted">{children}</p>;

export const ErrorState = ({ message, onRetry }) => (
  <div role="alert" className="rounded-2xl border border-out/50 p-4 text-center">
    <p className="text-out">{message}</p>
    {onRetry && <Button onClick={onRetry} variant="quiet" className="mt-3">Try again</Button>}
  </div>
);

export function Button({ variant = 'primary', className = '', ...props }) {
  const styles = variant === 'primary' ? 'bg-live text-pitch' : 'border border-line text-white';
  return (
    <button
      type="button"
      className={`min-h-11 cursor-pointer rounded-xl px-4 font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...props}
    />
  );
}

export const inputStyle = 'min-h-11 w-full rounded-xl border border-line bg-pitch px-3 text-white';

export function Field({ label, hint, ...props }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">{label}</label>
      <input id={id} className={inputStyle} aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export const SignInPrompt = ({ action }) => (
  <Card className="text-center">
    <p className="mb-3 text-muted">Sign in to {action}.</p>
    <a href="#/login" className="inline-flex min-h-11 items-center rounded-xl bg-live px-5 font-semibold text-pitch">Sign in</a>
  </Card>
);
