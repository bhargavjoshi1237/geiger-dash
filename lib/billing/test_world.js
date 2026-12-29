// Stand-ins for the database, Stripe and Next that the billing tests run the real code against.
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { DEFAULT_PRICING, createPricing } from '../pricing/plans.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const stub = (source) => ({ url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true })

const STUBS = {
  '@/utils/supabase/admin': 'export const createAdminClient = () => globalThis.__db',
  '@/utils/supabase/server': 'export const createClient = async () => globalThis.__member',
  '@/lib/pricing/queries': 'export const getLivePricing = async () => globalThis.__pricing; export const getPricingForVersion = async () => globalThis.__pricing',
  '@/lib/stripe/server': 'export const isStripeConfigured = () => Boolean(globalThis.__stripe); export const getStripe = () => globalThis.__stripe ?? null',
  'next/headers': "export const headers = async () => new Headers({ origin: 'https://geiger.test' })",
}

registerHooks({
  resolve(specifier, context, next) {
    if (STUBS[specifier]) return stub(STUBS[specifier])
    if (specifier === 'next/server') return next('next/server.js', context)
    if (specifier.startsWith('@/')) {
      const file = specifier.slice(2)
      return next(pathToFileURL(path.join(ROOT, path.extname(file) ? file : `${file}.js`)).href, context)
    }
    return next(specifier, context)
  },
})

// A small stand-in for the Supabase client. `fail` names "table.operation" calls, or functions, that return an error.
export function fakeDb(tables, fail = new Set()) {
  const db = {
    tables,
    fail,
    from(table) {
      const filters = []
      let op = 'select'
      let values
      let one = false
      let conflict = 'user_id'
      const run = () => {
        if (fail.has(`${table}.${op}`)) return { data: null, error: { message: `${table}.${op} failed` } }
        const rows = (tables[table] ??= [])
        const matches = () => rows.filter((row) => filters.every(([column, value]) => (row[column] ?? null) === value))
        const add = () => (rows.push({ id: `${table}-${rows.length + 1}`, ...values }), rows.at(-1))
        let result
        if (op === 'insert') result = [add()]
        else if (op === 'upsert') {
          const existing = rows.find((row) => row[conflict] === values[conflict])
          if (existing) Object.assign(existing, values)
          result = [existing ?? add()]
        } else {
          result = matches()
          if (op === 'update') result.forEach((row) => Object.assign(row, structuredClone(values)))
        }
        return { data: one ? structuredClone(result[0] ?? null) : structuredClone(result), error: null }
      }
      const query = {
        select: () => query,
        order: () => query,
        eq: (column, value) => (filters.push([column, value]), query),
        is: (column, value) => query.eq(column, value),
        insert: (next) => ((op = 'insert'), (values = next), query),
        update: (next) => ((op = 'update'), (values = next), query),
        upsert: (next, options) => ((op = 'upsert'), (values = next), (conflict = options?.onConflict ?? conflict), query),
        single: () => ((one = true), query),
        maybeSingle: () => ((one = true), query),
        then: (resolve, reject) => Promise.resolve().then(run).then(resolve, reject),
      }
      return query
    },
    // Stands in for ai_add_topup, which keeps one pack per payment reference, and ai_return_topup, which sets how much of it is taken back.
    rpc: async (name, args) => {
      if (fail.has(name)) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${name}` } }
      const packs = (tables.packs ??= [])
      const pack = packs.find((item) => item.p_payment_ref === args.p_payment_ref)
      if (name === 'ai_return_topup') {
        if (pack) pack.returned = args.p_share
        return { data: pack ? pack.p_credits * args.p_share : null, error: null }
      }
      if (!pack) packs.push({ ...args })
      return { data: true, error: null }
    },
  }
  globalThis.__db = db
  return db
}

// A signed-in member of org-1, its database, live pricing "v1", and a Stripe that remembers its sessions.
export function fakeShop({ metadata = {}, balance = { data: null, error: null }, user = { id: 'u-1', email: 'sam@example.com' }, fail } = {}) {
  const db = fakeDb({ organizations: [{ id: 'org-1', name: 'Nadir', deleted_at: null, metadata }] }, fail)
  const sessions = []
  globalThis.__pricing = createPricing(DEFAULT_PRICING, 'v1')
  globalThis.__member = { auth: { getUser: async () => ({ data: { user } }) }, from: db.from, rpc: async () => balance }
  globalThis.__stripe = {
    checkout: {
      sessions: {
        create: async (input) => {
          const session = { id: `cs_${sessions.length + 1}`, url: `https://checkout.stripe.test/${sessions.length + 1}`, input }
          sessions.push(session)
          return session
        },
        expire: async (id) => sessions.splice(sessions.findIndex((session) => session.id === id), 1),
      },
    },
    webhooks: { constructEvent: (body) => JSON.parse(body) },
  }
  return { db, sessions }
}

export const silence = (t) => t.mock.method(console, 'error', () => {})
