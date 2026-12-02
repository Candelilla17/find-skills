import { useEffect, useState } from 'react';
import { LiveProvider } from './lib/live';
import { parseRoute } from './lib/route';
import Landing from './views/Landing';
import StudentApp from './student/StudentApp';
import AdminApp from './admin/AdminApp';
import Unirse from './views/Unirse';

function useHashRoute(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => {
      setHash(window.location.hash);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

export default function App() {
  const route = parseRoute(useHashRoute());

  let page;
  if (route.root === 'unirse') {
    page = <Unirse />;
  } else if (route.root === 'admin') {
    page = <AdminApp section={route.section} />;
  } else if (route.root === 'clase') {
    page = <StudentApp section={route.section} moduleId={route.moduleId} simId={route.simId} />;
  } else {
    page = <Landing />;
  }

  return <LiveProvider>{page}</LiveProvider>;
}
