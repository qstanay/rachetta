import { readFile, writeFile } from 'node:fs/promises'

export const DEFAULT_SUMMARY = 'coverage/coverage-summary.json'
export const DEFAULT_BASELINE = 'rachetta.json'
export const METRIC = 'coverage.lines'

export function roundPct(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('line coverage percent is missing')
  }
  return Math.round(value * 100) / 100
}

export function formatPct(pct) {
  return `${pct.toFixed(2)}%`
}

export function compareCoverage(baseline, current) {
  if (current < baseline) return 'drop'
  if (current > baseline) return 'rise'
  return 'same'
}

export function baselineDocument(pct) {
  return {
    version: 1,
    metrics: {
      [METRIC]: pct,
    },
  }
}

export async function readLineCoverage(summaryPath) {
  const json = await readJson(summaryPath, 'coverage summary')
  const pct = json?.total?.lines?.pct
  if (pct === 'Unknown') {
    throw new Error(`line coverage is unknown in ${summaryPath}`)
  }
  try {
    return roundPct(pct)
  } catch {
    throw new Error(`line coverage percent is missing in ${summaryPath}`)
  }
}

export async function readBaseline(baselinePath) {
  const json = await readJson(baselinePath, 'baseline')
  const pct = json?.metrics?.[METRIC]
  try {
    return roundPct(pct)
  } catch {
    throw new Error(`baseline has no numeric ${METRIC} in ${baselinePath}`)
  }
}

export async function writeBaseline(baselinePath, pct) {
  const body = `${JSON.stringify(baselineDocument(pct), null, 2)}\n`
  await writeFile(baselinePath, body)
}

async function readJson(filePath, label) {
  let raw
  try {
    raw = await readFile(filePath, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      throw new Error(`${label} not found: ${filePath}`)
    }
    throw error
  }
  try {
    return JSON.parse(raw)
  } catch {
    throw new Error(`${label} is not valid JSON: ${filePath}`)
  }
}
