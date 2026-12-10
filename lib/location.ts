import * as Location from 'expo-location';

export const ALLOWED_RADIUS_METERS = 50;

export type Coords = {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
};

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export type LocationStatus = {
  ok: boolean;
  reason?: 'permission_denied' | 'services_disabled' | 'unavailable';
  message?: string;
  coords?: Coords;
};

export async function getVerifiedCurrentLocation(): Promise<LocationStatus> {
  try {
    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled) {
      return {
        ok: false,
        reason: 'services_disabled',
        message: 'Location (GPS) is turned off. Please turn on your device location to scan.',
      };
    }

    let perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted) {
      perm = await Location.requestForegroundPermissionsAsync();
    }
    if (!perm.granted) {
      return {
        ok: false,
        reason: 'permission_denied',
        message: 'Location permission is required. Enable location access to check in.',
      };
    }

    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    return {
      ok: true,
      coords: {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      },
    };
  } catch (e: any) {
    return {
      ok: false,
      reason: 'unavailable',
      message: e?.message ?? 'Unable to read your current GPS location. Make sure GPS is enabled.',
    };
  }
}