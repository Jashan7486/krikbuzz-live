import { useHashRoute } from './hooks/useHashRoute.js';
import Layout from './components/Layout.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Live from './pages/Live.jsx';
import Scorecard from './pages/Scorecard.jsx';
import Commentary from './pages/Commentary.jsx';
import Predict from './pages/Predict.jsx';
import Chat from './pages/Chat.jsx';
import Ask from './pages/Ask.jsx';
import Admin from './pages/Admin.jsx';

export default function App() {
  const route = useHashRoute();
  const pages = {
    live: <Live />,
    scorecard: <Scorecard />,
    commentary: <Commentary />,
    predict: <Predict tab="predict" />,
    leaderboard: <Predict tab="leaderboard" />,
    chat: <Chat />,
    ask: <Ask />,
    admin: <Admin />,
    login: <AuthPage key="login" mode="login" />,
    signup: <AuthPage key="signup" mode="signup" />,
  };
  return <Layout route={route}>{pages[route] ?? pages.live}</Layout>;
}
