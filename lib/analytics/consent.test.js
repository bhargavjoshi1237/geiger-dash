import test from 'node:test'
import assert from 'node:assert/strict'
import {
  chooseAnalyticsConsent, getAnalyticsConsent, onAnalyticsConsentChange, registerConsentSaver, setAnalyticsConsent,
} from './consent.js'

test('nothing is allowed until c15t has answered', () => {
  assert.equal(getAnalyticsConsent(), null)
})

test('changes are announced once each', () => {
  const seen = []
  const stop = onAnalyticsConsentChange(() => seen.push(getAnalyticsConsent()))
  setAnalyticsConsent('granted')
  setAnalyticsConsent('granted')
  setAnalyticsConsent('denied')
  stop()
  setAnalyticsConsent('granted')
  assert.deepEqual(seen, ['granted', 'denied'])
})

test('a choice goes to c15t only while it is on the page', () => {
  const saved = []
  const release = registerConsentSaver((allowed) => saved.push(allowed))
  chooseAnalyticsConsent(true)
  release()
  chooseAnalyticsConsent(false)
  assert.deepEqual(saved, [true])
})
