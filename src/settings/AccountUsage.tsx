import { useEffect, useState } from 'react'
import { ChevronDown, RefreshCw } from 'lucide-react'
import { api, RequestError } from '../services/api'
import type { Language } from '../guide/language'
import type { Translate } from './catalog'
import { Group } from './controls'
import { validUsage, type Usage } from './usage'

type Props = { owner: string; lang: Language; t: Translate; enabled: boolean }
export function AccountUsage({ owner, lang, t, enabled }: Props) {
  const [data, setData] = useState<Usage>()
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable' | 'error'>('loading')
  const [revision, retry] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const { signal } = controller
    setState('loading')
    api
      .accountUsage(owner, signal)
      .then((result) => {
        if (signal.aborted) return
        if (!validUsage(result)) throw Error('Invalid usage response')
        setData(result)
        setState('ready')
      })
      .catch((err) => {
        if (signal.aborted) return
        if (err instanceof RequestError && [401, 403, 404].includes(err.status)) setData(undefined)
        setState(err instanceof RequestError && err.status === 404 ? 'unavailable' : 'error')
      })
    return () => controller.abort()
  }, [owner, revision, enabled])

  if (!enabled || state === 'unavailable')
    return (
      <p className="set-note">
        {t(
          'Ringkasan permintaan belum tersedia di layanan ini.',
          'This service does not provide account request totals yet.',
        )}
      </p>
    )
  const locale = lang === 'id' ? 'id-ID' : 'en-US'
  const format = new Intl.NumberFormat(locale).format
  const when = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Asia/Jakarta',
  })
  const columns = [
    ['requests', t('Permintaan', 'Requests')],
    ['tokens', t('Token dilaporkan', 'Reported tokens')],
    ['estimatedTokens', t('Estimasi token', 'Estimated tokens')],
    ['unreported', t('Permintaan tanpa data token', 'Requests with no token count')],
    ['failed', t('Gagal', 'Failed')],
    ['stopped', t('Dihentikan', 'Stopped')],
  ] as const
  const channels = { web: 'Web', cli: 'CLI', vscode: 'VS Code', agent: t('Agen', 'Agent') }
  const levels = {
    low: t('Rendah', 'Low'),
    medium: t('Sedang', 'Medium'),
    high: t('Tinggi', 'High'),
    other: t('Lainnya', 'Other'),
  }
  const label = t('Pemakaian akun', 'Account usage')
  const refresh = t('Perbarui pemakaian', 'Refresh usage')
  return (
    <>
      <div className="set-usage" aria-busy={state === 'loading'}>
        <div className="set-usage-head">
          <h2>{label}</h2>
          <button
            type="button"
            className="set-icon"
            onClick={() => retry((n) => n + 1)}
            disabled={state === 'loading'}
            title={refresh}
            aria-label={refresh}
          >
            <RefreshCw size={16} />
          </button>
        </div>
        {state === 'loading' && !data && (
          <p className="set-note" role="status">
            {t('Memuat pemakaian…', 'Loading usage…')}
          </p>
        )}
        {state === 'error' && (
          <p role="alert" className="set-error">
            {t('Pemakaian belum bisa diperbarui.', 'Could not refresh usage.')}{' '}
            <button className="set-action" onClick={() => retry((n) => n + 1)}>
              {t('Coba lagi', 'Retry')}
            </button>
          </p>
        )}
        {data && (
          <>
            <table className="set-counts" aria-label={label}>
              <thead>
                <tr>
                  <th scope="col">{t('Aktivitas', 'Activity')}</th>
                  <th scope="col">{t('Hari ini', 'Today')}</th>
                  <th scope="col">{t('30 hari', '30 days')}</th>
                </tr>
              </thead>
              <tbody>
                {columns.map(([key, title]) =>
                  key === 'estimatedTokens' && !data.today[key] && !data.month[key] ? null : (
                    <tr key={key}>
                      <th scope="row">{title}</th>
                      <td>{format(data.today[key] ?? 0)}</td>
                      <td>{format(data.month[key] ?? 0)}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
            <p className="set-note">
              {t(
                'Perhitungan mengikuti WIB. Periode 30 hari mencakup hari ini.',
                'Periods use Jakarta time (UTC+7). The last 30 days include today.',
              )}
              {!!(data.today.estimatedTokens || data.month.estimatedTokens) &&
                t(
                  ' Estimasi terpisah dari token yang dilaporkan.',
                  ' Estimates are separate from reported tokens.',
                )}
            </p>
          </>
        )}
      </div>
      {data?.limits && (
        <Group title={t('Batas permintaan agen', 'Agent request limits')}>
          {(['hour', 'day'] as const).map((key) => {
            const { used, limit, resetAt } = data.limits![key]
            const period = key === 'hour' ? t('Per jam', 'Hourly') : t('Per hari', 'Daily')
            return (
              <div key={key} className="set-space set-usage-limit">
                <div>
                  <span>{period}</span>
                  <span>
                    {format(used)} / {format(limit)}
                  </span>
                </div>
                <progress aria-label={period} value={Math.min(used, limit)} max={limit} />
                {resetAt !== null && (
                  <p>
                    {t('Batas diatur ulang pada ', 'Resets ')}
                    <time dateTime={new Date(resetAt).toISOString()}>{when.format(resetAt)} WIB</time>
                  </p>
                )}
              </div>
            )
          })}
        </Group>
      )}
      {!!data?.breakdown.length && (
        <Group title={t('Rincian 30 hari', '30-day breakdown')}>
          {data.breakdown.map((row) => (
            <details className="set-breakdown" key={row.channel + '-' + row.effort}>
              <summary>
                <span>
                  {channels[row.channel]} · {levels[row.effort]}
                </span>
                <span>
                  {format(row.requests)} {t('permintaan', row.requests === 1 ? 'request' : 'requests')}
                </span>
                <ChevronDown size={16} />
              </summary>
              <dl>
                {columns.slice(1).map(([key, title]) =>
                  key === 'estimatedTokens' && !row[key] ? null : (
                    <div key={key}>
                      <dt>{title}</dt>
                      <dd>{format(row[key] ?? 0)}</dd>
                    </div>
                  ),
                )}
              </dl>
            </details>
          ))}
        </Group>
      )}
    </>
  )
}
