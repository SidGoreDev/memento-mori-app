import type { AppState } from '../types'
import { normalizeAppState, toShareableState } from './appState'

export type SharedStatePayload = AppState

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

function toBase64Url(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function fromBase64Url(base64Url: string): string {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
  const pad = base64.length % 4
  return pad ? `${base64}${'='.repeat(4 - pad)}` : base64
}

function parsePayload(raw: unknown): SharedStatePayload | null {
  return normalizeAppState(raw)
}

export function encodeStateToHash(state: AppState): string {
  const payload: SharedStatePayload = toShareableState(normalizeAppState(state) ?? state)
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  return `v3.${toBase64Url(bytesToBase64(bytes))}`
}

export function decodeStateFromHash(hashValue: string): SharedStatePayload | null {
  const trimmed = hashValue.replace(/^#/, '')
  if (!trimmed.startsWith('v3.') && !trimmed.startsWith('v2.')) return null
  const encoded = trimmed.slice(3)

  try {
    const bytes = base64ToBytes(fromBase64Url(encoded))
    const json = new TextDecoder().decode(bytes)
    const payload = JSON.parse(json)
    return parsePayload(payload)
  } catch {
    return null
  }
}
