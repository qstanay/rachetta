import { access } from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'
import {
  DEFAULT_BASELINE,
  DEFAULT_SUMMARY,
  compareCoverage,
  formatPct,
  readBaseline,
  readLineCoverage,
  writeBaseline,
} from './rachetta.js'

const HELP = `rachetta 0.0.1
Hold a line-coverage baseline and fail when it drops.

Usage
  rachetta init [--summary file] [--baseline file]
  rachetta check [--summary file] [--baseline file]
  rachetta update [--summary file] [--baseline file]

Defaults
  --summary   ${DEFAULT_SUMMARY}
  --baseline  ${DEFAULT_BASELINE}

check never writes the baseline. update raises it and refuses a drop.`

export async function run(argv, cwd = process.cwd(), io = defaultIo()) {
  let parsed
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        summary: { type: 'string' },
        baseline: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
      allowPositionals: true,
    })
  } catch (error) {
    io.error(error.message)
    return 2
  }

  const [command, ...extra] = parsed.positionals
  if (parsed.values.help) {
    io.log(HELP)
    return 0
  }
  if (!command) {
    io.error(HELP)
    return 2
  }
  if (extra.length > 0) {
    io.error(`unexpected argument: ${extra[0]}`)
    return 2
  }
  if (command !== 'init' && command !== 'check' && command !== 'update') {
    io.error(`unknown command: ${command}`)
    return 2
  }

  const summaryPath = path.resolve(cwd, parsed.values.summary ?? DEFAULT_SUMMARY)
  const baselinePath = path.resolve(cwd, parsed.values.baseline ?? DEFAULT_BASELINE)

  try {
    const current = await readLineCoverage(summaryPath)
    if (command === 'init') return await init(baselinePath, current, io)
    const baseline = await readBaseline(baselinePath)
    if (command === 'check') return report(baseline, current, io)
    return update(baselinePath, baseline, current, io)
  } catch (error) {
    io.error(error.message)
    return 2
  }
}

async function init(baselinePath, current, io) {
  try {
    await access(baselinePath)
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error
    await writeBaseline(baselinePath, current)
    io.log(`wrote ${baselinePath}`)
    io.log(`coverage.lines ${formatPct(current)}`)
    return 0
  }
  io.error(`baseline already exists: ${baselinePath}`)
  return 2
}

function report(baseline, current, io) {
  io.log(`coverage.lines ${formatPct(baseline)} -> ${formatPct(current)}`)
  const status = compareCoverage(baseline, current)
  if (status === 'drop') {
    io.error('coverage dropped below the baseline')
    return 1
  }
  if (status === 'rise') {
    io.log('coverage is above the baseline; run `rachetta update` to lock it in')
  }
  return 0
}

async function update(baselinePath, baseline, current, io) {
  io.log(`coverage.lines ${formatPct(baseline)} -> ${formatPct(current)}`)
  const status = compareCoverage(baseline, current)
  if (status === 'drop') {
    io.error('refusing to lower the baseline')
    return 1
  }
  if (status === 'same') {
    io.log('baseline unchanged')
    return 0
  }
  await writeBaseline(baselinePath, current)
  io.log(`updated ${baselinePath}`)
  return 0
}

function defaultIo() {
  return {
    log: (message) => console.log(message),
    error: (message) => console.error(message),
  }
}
