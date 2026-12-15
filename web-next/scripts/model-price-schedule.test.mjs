import assert from 'node:assert/strict'
import test from 'node:test'

import {
  applyAllModelPriceEvidence,
  applyModelPriceEvidence,
  buildModelPriceDraftSchema,
  defaultModelPriceDraft,
  expressionModelPriceDraft,
  freeModelPriceDraft,
  modelPriceCandidateNeedsReview,
  modelPriceDraftIsComplete,
  perCallModelPriceDraft,
  toModelPriceWriteItem,
} from '../src/features/model-management/model-price-form-model.ts'
import { newModelPeakRule } from '../src/features/model-management/model-price-peak-model.ts'

const messages = {
  decimal: 'decimal', free: 'free', positiveRequestPrice: 'request price', perCallValues: 'token prices', expression: 'expression', expressionTooLong: 'expression length', expressionValues: 'expression values',
  ratio: 'ratio', peakWindow: 'window', weekdays: 'weekdays', timezone: 'timezone', rules: 'rules', overlap: 'overlap',
}

function write(draft) {
  return toModelPriceWriteItem('scheduled-model', { draft, expectedVersion: 1, contextWindow: null })
}

test('未提供的缓存价格按零提交，保留已有价格及精确小数', () => {
  const candidate = {
    has_tiered_pricing: false, source_deprecated: false, source_deprecation_date: null,
    costs: {
      input: '1.234567890123456789', output: '5', cache_read: null, cache_write: null,
      cache_creation_5m: null, cache_creation_1h: null,
    },
  }
  const initial = { ...defaultModelPriceDraft(), cacheRead: '0.25' }
  const adopted = applyAllModelPriceEvidence(initial, candidate)
  assert.equal(modelPriceCandidateNeedsReview(candidate), false)
  assert.equal(modelPriceCandidateNeedsReview({ ...candidate, costs: { ...candidate.costs, cache_write: '4' } }), true)
  assert.equal(adopted.cacheCreation1h, '0')
  assert.equal(adopted.cacheRead, '0.25')
  assert.equal(applyModelPriceEvidence(initial, candidate, 'cacheRead'), initial)
  const blank = { ...adopted, cacheCreation5m: '  ', cacheCreation1h: '' }
  assert.equal(modelPriceDraftIsComplete(blank), true)
  assert.deepEqual(buildModelPriceDraftSchema(messages).parse(blank), adopted)
  assert.deepEqual(write(blank).prices, {
    input: candidate.costs.input, output: '5', cache_read: '0.25', cache_creation_5m: '0', cache_creation_1h: '0',
  })
  for (const invalid of [{ input: '' }, { output: '' }, { cacheCreation1h: '-1' }, { cacheRead: '1e-3' }]) {
    assert.equal(modelPriceDraftIsComplete({ ...blank, ...invalid }), false)
  }
})

test('按次价需要明确的正金额，提交时与 Token 价格分开', () => {
  const schema = buildModelPriceDraftSchema(messages)
  for (const price of ['', '0', '0.00', '-1']) {
    assert.equal(schema.safeParse(perCallModelPriceDraft(price)).success, false)
  }
  const draft = perCallModelPriceDraft('0.025')
  assert.equal(schema.safeParse(draft).success, true)
  assert.equal(schema.safeParse({ ...draft, input: '1' }).success, false)
  const { billing_mode, request_price, prices } = write(draft)
  assert.equal(billing_mode, 'per_call')
  assert.equal(request_price, '0.025')
  assert.ok(Object.values(prices).every((price) => price === '0'))
  assert.equal(defaultModelPriceDraft({ billing_mode, request_price, prices }).requestPrice, '0.025')
})

test('模型规则精确往返时区、跨午夜、零倍率，模型范围固定为所属模型', () => {
  const peakRules = [{ ...newModelPeakRule(), weekdays: [1, 3], start: '23:00', end: '02:00', ratio: '0', utcOffset: '480' }]
  const draft = freeModelPriceDraft(peakRules)
  assert.equal(buildModelPriceDraftSchema(messages).safeParse(draft).success, true)
  const windows = write(draft).peak_windows
  assert.deepEqual(windows, [{
    weekdays: [1, 3], start_second: 82800, end_second: 7200, ratio_micros: 0, models: [], utc_offset_minutes: 480,
  }])
  const restored = defaultModelPriceDraft({ billing_mode: 'free', prices: write(draft).prices, peak_windows: windows })
  assert.deepEqual(restored.peakRules, [{ ...peakRules[0], start: '23:00:00', end: '02:00:00' }])
})

test('模型不配置和清空规则均显式提交空计划以继承分组', () => {
  assert.deepEqual(defaultModelPriceDraft().peakRules, [])
  assert.deepEqual(defaultModelPriceDraft({ prices: write(freeModelPriceDraft()).prices, peak_windows: null }).peakRules, [])
  assert.deepEqual(write(freeModelPriceDraft()).peak_windows, [])
  const rules = [{ ...newModelPeakRule(), ratio: '1', start: '00:00', end: '24:00' }]
  assert.equal(write(freeModelPriceDraft(rules)).peak_windows[0].ratio_micros, 1_000_000)
  assert.deepEqual(expressionModelPriceDraft('v1:tier("base", p)', rules).peakRules, rules)
})

test('模型规则拒绝无效倍率、时间、星期、时区以及周界重叠', () => {
  const schema = buildModelPriceDraftSchema(messages)
  for (const override of [
    { ratio: '-1' }, { ratio: '1.0000001' }, { weekdays: [] }, { weekdays: [1, 1] }, { weekdays: [8] },
    { start: '24:00' }, { end: '08:00' }, { utcOffset: '841' }, { utcOffset: '1.5' },
  ]) {
    assert.equal(schema.safeParse(freeModelPriceDraft([{ ...newModelPeakRule(), ...override }])).success, false, JSON.stringify(override))
  }
  const sunday = { ...newModelPeakRule(), weekdays: [7], start: '23:00', end: '01:00', utcOffset: '0' }
  const monday = { ...newModelPeakRule(), weekdays: [1], start: '08:00', end: '10:00', utcOffset: '480' }
  assert.equal(schema.safeParse(freeModelPriceDraft([sunday, monday])).success, false)
  assert.equal(schema.safeParse(freeModelPriceDraft([sunday, { ...monday, start: '09:00' }])).success, true)
  assert.equal(schema.safeParse(freeModelPriceDraft(Array.from({ length: 33 }, newModelPeakRule))).success, false)
})
