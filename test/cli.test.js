import assert from 'node:assert/strict'
import { access, mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { run } from '../src/cli.js'

async function project() {
  const dir = await mkdtemp(path.join(tmpdir(), 'rachetta-'))
  await mkdir(path.join(dir, 'coverage'))
  return dir
}

async function writeSummary(dir, pct) {
  const body = {
    total: {
      lines: { total: 100, covered: pct, skipped: 0, pct },
    },
  }
  await writeFile(
    path.join(dir, 'coverage/coverage-summary.json'),
    JSON.stringify(body),
  )
}

function capture() {
  const logs = []
  const errors = []
  return {
    logs,
    errors,
    io: {
      log: (message) => logs.push(message),
      error: (message) => errors.push(message),
    },
  }
}

test('init writes the line coverage baseline', async () => {
  const dir = await project()
  await writeSummary(dir, 61.4)
  const out = capture()
  const code = await run(['init'], dir, out.io)
  assert.equal(code, 0)
  const baseline = JSON.parse(await readFile(path.join(dir, 'rachetta.json'), 'utf8'))
  assert.deepEqual(baseline, { version: 1, metrics: { 'coverage.lines': 61.4 } })
})

test('init refuses to overwrite an existing baseline', async () => {
  const dir = await project()
  await writeSummary(dir, 61.4)
  assert.equal(await run(['init'], dir, capture().io), 0)
  await writeSummary(dir, 70)
  const out = capture()
  assert.equal(await run(['init'], dir, out.io), 2)
  assert.match(out.errors[0], /already exists/)
})

test('check fails when coverage drops and does not write', async () => {
  const dir = await project()
  await writeSummary(dir, 61.4)
  assert.equal(await run(['init'], dir, capture().io), 0)
  const before = await readFile(path.join(dir, 'rachetta.json'), 'utf8')
  await writeSummary(dir, 59.1)
  const out = capture()
  assert.equal(await run(['check'], dir, out.io), 1)
  assert.equal(out.logs[0], 'coverage.lines 61.40% -> 59.10%')
  assert.equal(await readFile(path.join(dir, 'rachetta.json'), 'utf8'), before)
})

test('check passes when coverage holds or rises without moving the baseline', async () => {
  const dir = await project()
  await writeSummary(dir, 61.4)
  assert.equal(await run(['init'], dir, capture().io), 0)
  const before = await readFile(path.join(dir, 'rachetta.json'), 'utf8')
  assert.equal(await run(['check'], dir, capture().io), 0)
  await writeSummary(dir, 62)
  const out = capture()
  assert.equal(await run(['check'], dir, out.io), 0)
  assert.match(out.logs[1], /rachetta update/)
  assert.equal(await readFile(path.join(dir, 'rachetta.json'), 'utf8'), before)
})

test('update locks a higher value and refuses a drop', async () => {
  const dir = await project()
  await writeSummary(dir, 61.4)
  assert.equal(await run(['init'], dir, capture().io), 0)
  await writeSummary(dir, 62)
  assert.equal(await run(['update'], dir, capture().io), 0)
  const raised = JSON.parse(await readFile(path.join(dir, 'rachetta.json'), 'utf8'))
  assert.equal(raised.metrics['coverage.lines'], 62)
  await writeSummary(dir, 60)
  const out = capture()
  assert.equal(await run(['update'], dir, out.io), 1)
  assert.match(out.errors[0], /refusing to lower/)
  const kept = JSON.parse(await readFile(path.join(dir, 'rachetta.json'), 'utf8'))
  assert.equal(kept.metrics['coverage.lines'], 62)
})

test('missing summary and unknown command are usage errors', async () => {
  const dir = await project()
  assert.equal(await run(['check'], dir, capture().io), 2)
  const unknown = capture()
  assert.equal(await run(['publish'], dir, unknown.io), 2)
  assert.match(unknown.errors[0], /unknown command/)
  await access(path.join(dir, 'coverage'))
})
