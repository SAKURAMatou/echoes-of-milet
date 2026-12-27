import test from 'node:test'
import assert from 'node:assert/strict'

import { petAssetKinds, shouldFetchPetAction } from '../../src/composables/pet/petAssetPolicy.ts'
import { PET_PRIORITY } from '../../src/composables/pet/petSchedulingCore.ts'

test('a moving pet downloads sheets only; still pictures serve drag and reduced motion', () => {
  assert.deepEqual(petAssetKinds('happy', true), ['sheet'])
  assert.deepEqual(petAssetKinds('drag', true), ['sheet', 'static'])
  assert.deepEqual(petAssetKinds('happy', false), ['static'])
})

test('data saver fetches only idle and what the visitor triggers directly', () => {
  assert.equal(shouldFetchPetAction('idle', PET_PRIORITY.idle, true), true)
  assert.equal(shouldFetchPetAction('happy', PET_PRIORITY.user, true), true)
  assert.equal(shouldFetchPetAction('drag', PET_PRIORITY.drag, true), true)
  assert.equal(shouldFetchPetAction('curious', PET_PRIORITY.page, true), false)
  assert.equal(shouldFetchPetAction('play', PET_PRIORITY.random, true), false)
  assert.equal(shouldFetchPetAction('play', PET_PRIORITY.random, false), true)
})
