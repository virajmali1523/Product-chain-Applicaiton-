import * as Location from 'expo-location';

export interface ResolvedLocation {
  latitude: string;
  longitude: string;
  address: string;
  village: string;
  district: string;
  state: string;
}

function formatLocationDetails(
  coords: { latitude: number; longitude: number },
  geo?: Location.LocationGeocodedAddress,
): ResolvedLocation {
  const latitude = coords.latitude.toFixed(6);
  const longitude = coords.longitude.toFixed(6);

  if (!geo) {
    return {
      latitude,
      longitude,
      address: `${latitude}, ${longitude}`,
      village: '',
      district: '',
      state: '',
    };
  }

  const village = geo.city || geo.subregion || geo.district || '';
  const district = geo.subregion || geo.city || geo.region || '';
  const state = geo.region || '';
  const address =
    [geo.street, village, state].filter(Boolean).join(', ') ||
    `${latitude}, ${longitude}`;

  return {
    latitude,
    longitude,
    address,
    village,
    district,
    state,
  };
}

/**
 * Silently reads the device location when foreground permission is already granted.
 * Does not trigger a permission prompt so background auto-fill stays non-intrusive.
 */
export async function getGrantedDeviceLocation(): Promise<ResolvedLocation | null> {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (perm.status !== 'granted') {
      return null;
    }
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    try {
      const [geo] = await Location.reverseGeocodeAsync(pos.coords);
      return formatLocationDetails(pos.coords, geo);
    } catch {
      return formatLocationDetails(pos.coords);
    }
  } catch {
    return null;
  }
}
