import type { AsyncResult } from 'ws-cloud-api'

/** Runs the case named in the first argument and prints its result. */
async function runCase(cases: Record<string, () => AsyncResult<unknown>>): Promise<void> {
  const name = process.argv.at(2) ?? ''
  const run = Object.hasOwn(cases, name) ? cases[name] : undefined
  if (run === undefined) {
    console.error(`Choose one of these cases:\n- ${Object.keys(cases).join('\n- ')}`)
    process.exitCode = 1
    return
  }

  const result = await run()
  if (result.isErr()) {
    console.error(result.error)
    process.exitCode = 1
    return
  }
  console.log(JSON.stringify(result.value, undefined, 2))
}

export { runCase }
