import assert from 'node:assert/strict'
import test from 'node:test'

Object.defineProperty(globalThis, 'window', { value: { location: { origin: 'http://localhost:5173' } } })

const { LAYER_GROUPS, OVERLAYS, legendColor } = await import('../src/config.ts')

const color = (id) => legendColor(OVERLAYS.find((o) => o.id === id))

test('only the Tehnovõrk group shows legend swatches', () => {
  assert.deepEqual(
    LAYER_GROUPS.filter((g) => g.legend).map((g) => g.id),
    ['tehnovork'],
  )
})

test('legend swatch uses the fill color, else the topmost line color', () => {
  assert.equal(color('seadustusala'), '#e77148')
  assert.equal(color('mastid'), '#de258f')
  assert.equal(color('5g'), '#11ff44')
  assert.equal(color('teostus-maa-alune'), '#7500ff')
  assert.equal(color('teostus-ohk'), '#1b6b80')
  assert.equal(color('elasa'), undefined)
})
