import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { test } from 'vitest'

import { listRemoteHermesProfiles } from './remote-lifecycle'
import { REMOTE_PROFILE_INVENTORY_PY } from './remote-profile-inventory'

test('SSH inventory lists live identities and excludes log-only shells, files and tombstones', async () => {
  const home = mkdtempSync(path.join(os.tmpdir(), 'hermes-ssh-inventory-'))
  const profiles = path.join(home, 'profiles')
  const python = process.env.HERMES_PYTHON

  assert.ok(python, 'HERMES_PYTHON must name the installed interpreter')

  try {
    for (const name of ['sage', 'state-only', 'familypoints', 'deleted', '.deleted']) {
      mkdirSync(path.join(profiles, name), { recursive: true })
    }

    writeFileSync(path.join(profiles, 'sage', 'config.yaml'), 'model: {}\n')
    writeFileSync(path.join(profiles, 'state-only', 'state.db'), '')
    mkdirSync(path.join(profiles, 'familypoints', 'logs'))
    writeFileSync(path.join(profiles, 'familypoints', 'logs', 'errors.log'), 'Profile does not exist\n')
    writeFileSync(path.join(profiles, 'deleted', 'config.yaml'), '{}\n')
    writeFileSync(path.join(profiles, '.deleted', 'deleted'), '')
    writeFileSync(path.join(profiles, 'not-a-profile'), '')

    const ssh = {
      async exec(command: string, options?: { stdinData: string }) {
        if (command.includes('ls -1')) { return readdirSync(profiles).join('\n') }

        if (!options?.stdinData) { return '/home/test/hermes' }

        assert.ok(command.startsWith('python3 - '))

        return execFileSync(python, ['-', profiles], { input: options.stdinData, encoding: 'utf8' })
      }
    }

    assert.deepEqual(await listRemoteHermesProfiles(ssh), ['default', 'sage', 'state-only'])
    assert.equal(execFileSync(python, ['-', path.join(home, 'missing')], {
      input: REMOTE_PROFILE_INVENTORY_PY, encoding: 'utf8'
    }), '')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})
