import { mockRepository } from '@/mocks/repository'
import { cloudRepository } from './api/cloud-repository'
// The local implementation is isolated to tests. Production never falls back to localStorage.
export const repository = import.meta.env.MODE === 'test' ? mockRepository : cloudRepository
export const CLOUD_ENABLED = import.meta.env.MODE !== 'test'
