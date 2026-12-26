import { useMatch } from '../context/MatchContext.jsx';
import CommentaryList from '../components/CommentaryList.jsx';
import { Card } from '../components/ui.jsx';

export default function Commentary() {
  const { status } = useMatch();
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-3 font-score text-4xl font-bold">Ball by ball</h1>
      {status !== 'live' && <p className="mb-3 text-six">Reconnecting. Missed balls will appear when you are back.</p>}
      <Card><CommentaryList /></Card>
    </div>
  );
}
