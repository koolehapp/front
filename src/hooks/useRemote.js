import { useEffect, useState } from 'react';
export function useRemote(load) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(load).then((data) => {
      if (active) setState({ load, revision, data, error: null });
    }).catch((error) => { if (active) setState((previous) => ({ load, revision, data: previous?.load === load ? previous.data : null, error })); });
    return () => { active = false; };
  }, [load, revision]);
  const current = state?.load === load && state?.revision === revision;
  const hasPreviousData = state?.load === load;
  return {
    data: current || hasPreviousData ? state.data : null,
    error: current ? state.error : null,
    loading: !current && !hasPreviousData,
    refresh: () => setRevision((n) => n + 1),
  };
}
