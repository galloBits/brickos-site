export type DeviceLocation = { lat: number; lon: number; accuracy: number };

// Browser only. Asks for the device's location (the browser shows its own
// permission prompt). Rejects with a message that can be shown to the visitor.
export function deviceLocation(): Promise<DeviceLocation> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser can't share your location, which we need to confirm your state."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy }),
      (e) =>
        reject(
          new Error(
            e.code === e.PERMISSION_DENIED
              ? "We need your location to confirm your state. Allow it in your browser's site settings and try again, or choose a plan."
              : "We couldn't get your location. Check that location is turned on for your device and try again.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  });
}
