import { createRequire } from 'node:module'
import { defineConfig } from 'vitest/config'

// Tests must share the functions' firebase-admin; the root tree also has an older copy via firebase-functions, whose Timestamp the functions reject.
const fromFunctions = createRequire(new URL('./functions/package.json', import.meta.url))

export default defineConfig({
  resolve: { alias: { 'firebase-admin/firestore': fromFunctions.resolve('firebase-admin/firestore') } },
  test: {
    environment: 'node', include: ['firebase-tests/**/*.test.ts'], fileParallelism: false, testTimeout: 60000, hookTimeout: 60000,
    env: { GCLOUD_PROJECT: 'demo-dronebrief', FIREBASE_CONFIG: JSON.stringify({ projectId: 'demo-dronebrief', storageBucket: 'demo-dronebrief.appspot.com' }) },
  },
})
