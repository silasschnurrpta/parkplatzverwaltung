export interface SpotOwnership {
  status: 'free' | 'occupied';
  holderName?: string;
  isOwnReservation?: boolean;
}

export interface CurrentUser {
  isAdmin: boolean;
}

export function canCancel(spot: SpotOwnership, user: CurrentUser | null): boolean {
  if (spot.status !== 'occupied') return false;
  if (!user) return false;
  return !!spot.isOwnReservation || user.isAdmin;
}

export function holderLabel(spot: SpotOwnership): string {
  return spot.isOwnReservation ? 'Belegt von dir' : `Belegt von ${spot.holderName}`;
}
