import { useCallback, useEffect, useState } from 'react'

const EMPTY = { key: null, data: null, error: null }

/**
 * Load data and load it again whenever `params` changes or reload() is called.
 * `load` must be a function from api.js: load(params, signal).
 */
export function useApi(load, params) {
  const key = JSON.stringify(params)
  const [result, setResult] = useState(EMPTY)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    // Leaving this effect cancels its request, so an old answer is never shown.
    const controller = new AbortController()
    load(JSON.parse(key), controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, data, error: null })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ key, data: null, error: error.message })
      })
    return () => controller.abort()
  }, [load, key, version])

  // Keeps the current data on screen while the new data loads.
  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const retry = useCallback(() => {
    setResult(EMPTY)
    reload()
  }, [reload])

  const current = result.key === key ? result : EMPTY
  return { ...current, loading: current.key === null, reload, retry }
}
