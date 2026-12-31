// Only show totals that can be attributed to the current account by the service.
// Missing counts are distinct from zero. Older servers may not supply an estimate.
const channels = ['web', 'cli', 'vscode', 'agent'] as const
const efforts = ['low', 'medium', 'high', 'other'] as const
type Totals = {
  requests: number
  tokens: number
  estimatedTokens?: number
  unreported: number
  failed: number
  stopped: number
}
type Breakdown = Totals & {
  channel: (typeof channels)[number]
  effort: (typeof efforts)[number]
}
type Limit = { used: number; limit: number; resetAt: number | null }
export type Usage = {
  today: Totals
  month: Totals
  breakdown: Breakdown[]
  limits?: { hour: Limit; day: Limit }
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}
function validTotals(value: unknown): value is Totals {
  return (
    object(value) &&
    count(value.requests) &&
    count(value.tokens) &&
    (value.estimatedTokens === undefined || count(value.estimatedTokens)) &&
    count(value.unreported) &&
    count(value.failed) &&
    count(value.stopped)
  )
}
function validLimit(value: unknown): value is Limit {
  return (
    object(value) &&
    count(value.used) &&
    count(value.limit) &&
    value.limit > 0 &&
    (value.resetAt === null || (count(value.resetAt) && value.resetAt <= 8640000000000000))
  )
}
export function validUsage(value: unknown): value is Usage {
  return (
    object(value) &&
    validTotals(value.today) &&
    validTotals(value.month) &&
    Array.isArray(value.breakdown) &&
    value.breakdown.length <= 16 &&
    value.breakdown.every(
      (row) =>
        object(row) &&
        channels.some((x) => x === row.channel) &&
        efforts.some((x) => x === row.effort) &&
        validTotals(row),
    ) &&
    (value.limits === undefined ||
      (object(value.limits) && validLimit(value.limits.hour) && validLimit(value.limits.day)))
  )
}
