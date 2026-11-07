import { useEffect, useState } from 'react';
export function useRemote(load) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(load).then((data) => {
      if (active) setState({ load, revision, data, error: null });
    }).catch((error) => { if (active) setState({ load, revision, data: null, error }); });
    return () => { active = false; };
  }, [load, revision]);
  const current = state?.load === load && state?.revision === revision;
  return { data: current ? state.data : null, error: current ? state.error : null, loading: !current, refresh: () => setRevision((n) => n + 1) };
}
