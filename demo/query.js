// Just the read operations used by the dashboard, over in-memory sample rows.
const field = (row, key) => key === 'members.status' ? row.members?.status : row[key]
const comparable = v => typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? Date.parse(v) : v
const matches = (value, term) => String(value ?? '').toLowerCase().includes(term.replace(/^%|%$/g, '').toLowerCase())

export class SampleQuery {
  constructor(read) {
    this.read = read
    this.filters = []
    this.sorts = []
    this.start = 0
  }

  select(columns, options = {}) { this.head = options.head; return this }
  where(test) { this.filters.push(test); return this }
  eq(k, v) { return this.where(r => field(r, k) === v) }
  neq(k, v) { return this.where(r => field(r, k) !== v) }
  is(k, v) { return this.eq(k, v) }
  lt(k, v) { return this.where(r => comparable(r[k]) < comparable(v)) }
  gt(k, v) { return this.where(r => comparable(r[k]) > comparable(v)) }
  lte(k, v) { return this.where(r => comparable(r[k]) <= comparable(v)) }
  gte(k, v) { return this.where(r => comparable(r[k]) >= comparable(v)) }
  not(k, operator, values) {
    if (operator !== 'in') throw new Error('Unsupported sample filter')
    const list = values.slice(1, -1).split(',')
    return this.where(r => !list.includes(r[k]))
  }
  ilike(key, term) { return this.where(r => matches(r[key], term)) }
  or(expression) {
    const tests = expression.split(',').map(part => part.split('.ilike.')).filter(t => t.length === 2)
    return this.where(row => tests.some(([key, term]) => matches(row[key], term)))
  }
  order(key, { ascending = true } = {}) { this.sorts.push([key, ascending]); return this }
  range(first, last) { this.start = first; this.end = last + 1; return this }
  limit(n) { this.end = n; return this }
  single() { return this.execute(true) }
  maybeSingle() { return this.execute(true) }
  then(resolve, reject) { return this.execute(false).then(resolve, reject) }

  async execute(one) {
    const rows = (await this.read()).filter(row => this.filters.every(test => test(row)))
    if (this.head) return { count: rows.length, data: null, error: null }
    if (this.sorts.length) rows.sort((a, b) => {
      for (const [key, asc] of this.sorts) {
        if (a[key] === b[key]) continue
        if (a[key] == null) return 1
        if (b[key] == null) return -1
        return (a[key] < b[key] ? -1 : 1) * (asc ? 1 : -1)
      }
      return 0
    })
    const selected = rows.slice(this.start, this.end)
    return { count: rows.length, data: one ? (selected[0] ?? null) : selected, error: null }
  }
}
