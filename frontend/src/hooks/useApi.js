import { useCallback, useEffect, useState } from 'react'
import { apiGet } from '../api/client'

// Charge une route GET de l'API : const { data, error, loading, reload } = useApi('/api/offers')
// path = null -> ne charge rien (utile quand la route dépend d'une condition)
export function useApi(path) {
  const [state, setState] = useState({ key: null, data: null, error: '' })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!path) return
    let alive = true
    apiGet(path).then(
      (data) => alive && setState({ key: path, data, error: '' }),
      (err) => alive && setState({ key: path, data: null, error: err.message }),
    )
    return () => { alive = false }
  }, [path, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  // Modifier les données localement après une action (sans recharger)
  const setData = useCallback((fn) => setState((s) => ({ ...s, data: fn(s.data) })), [])

  const fresh = state.key === path
  return {
    data: fresh ? state.data : null,
    error: fresh ? state.error : '',
    loading: Boolean(path) && !fresh,
    reload,
    setData,
  }
}
