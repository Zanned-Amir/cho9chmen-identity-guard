import { createHash } from 'node:crypto';

/** In-memory index of active device tokens (sha256 → company), read on every guard check. */
let devices = new Map<string, { device_id: number; organization_id: number; user_id: number }>();

export const hashDeviceToken = (token: string) =>
  createHash('sha256').update(token.trim().toUpperCase()).digest('hex');

export function setGuardDeviceTokens(
  rows: { token_hash: string; id: number; organization_id: number; user_id: number }[]
) {
  devices = new Map(
    rows.map((r) => [
      r.token_hash,
      { device_id: r.id, organization_id: r.organization_id, user_id: r.user_id },
    ])
  );
}

export function findGuardDevice(token: string) {
  return devices.get(hashDeviceToken(token)) ?? null;
}

let deviceSeenListener: ((deviceId: number) => void) | null = null;

/** The member-code service records "last active" (no URL) through this hook. */
export function onGuardDeviceSeen(listener: (deviceId: number) => void) {
  deviceSeenListener = listener;
}

export function reportGuardDeviceSeen(deviceId: number) {
  deviceSeenListener?.(deviceId);
}
