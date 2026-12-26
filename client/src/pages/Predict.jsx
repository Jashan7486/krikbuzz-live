import PredictionPanel from '../components/PredictionPanel.jsx';
import Leaderboard from './Leaderboard.jsx';

export default function Predict({ tab }) {
  const tabs = [['predict', 'Predictions'], ['leaderboard', 'Leaderboard']];
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="sr-only">{tab === 'predict' ? 'Predictions' : 'Leaderboard'}</h1>
      <nav aria-label="Predictions" className="grid grid-cols-2 gap-1 rounded-xl bg-card p-1">
        {tabs.map(([path, label]) => (
          <a key={path} href={`#/${path}`} aria-current={tab === path ? 'page' : undefined}
            className={`grid min-h-10 place-items-center rounded-lg font-semibold ${tab === path ? 'bg-line text-white' : 'text-muted'}`}>
            {label}
          </a>
        ))}
      </nav>
      {tab === 'predict' ? <PredictionPanel showHistory /> : <Leaderboard />}
    </div>
  );
}
