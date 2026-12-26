import { useAuth } from '../context/AuthContext.jsx';
import { ConnectionBadge } from './ScoreHeader.jsx';

const LINKS = [
  ['live', 'Live'], ['scorecard', 'Score'], ['commentary', 'Balls'],
  ['predict', 'Predict'], ['chat', 'Chat'], ['ask', 'Ask'],
];

function Links({ route, className, itemClass }) {
  const active = route === 'leaderboard' ? 'predict' : route;
  return (
    <ul className={className}>
      {LINKS.map(([path, label]) => (
        <li key={path}>
          <a
            href={`#/${path}`}
            aria-current={active === path ? 'page' : undefined}
            className={`${itemClass} ${active === path ? 'text-live' : 'text-muted hover:text-white'}`}
          >
            {label}
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function Layout({ route, children }) {
  const { user, token, logout } = useAuth();
  return (
    <>
      <button type="button" onClick={() => document.getElementById('main').focus()} className="sr-only focus:not-sr-only focus:block focus:p-3">
        Skip to content
      </button>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2">
          <a href="#/live" className="font-score text-2xl font-bold">Krikbuzz Live</a>
          <nav aria-label="Main" className="hidden md:block">
            <Links route={route} className="flex gap-1" itemClass="block px-3 py-3 font-semibold" />
          </nav>
          <div className="flex items-center gap-3">
            {route !== 'live' && <span className="text-sm"><ConnectionBadge /></span>}
            {user?.role === 'admin' && <a href="#/admin" className="py-2 font-semibold">Admin</a>}
            {token ? (
              <button type="button" onClick={logout} className="min-h-11 cursor-pointer text-muted">Sign out</button>
            ) : <a href="#/login" className="py-2 font-semibold text-live">Sign in</a>}
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-4 pt-4 pb-24 outline-none md:pb-8">
        {children}
      </main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 border-t border-line bg-pitch md:hidden">
        <Links route={route} className="grid grid-cols-6" itemClass="grid min-h-14 place-items-center text-sm font-semibold" />
      </nav>
    </>
  );
}
