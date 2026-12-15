import borders from "./state-borders.json";

// Which covered state contains this point, or null. Even-odd ray casting
// across all rings, so islands and holes both work.
export function coveredStateAt(lat: number, lon: number): string | null {
  for (const [state, rings] of Object.entries(borders as unknown as Record<string, number[][][]>)) {
    let inside = false;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }
    if (inside) return state;
  }
  return null;
}
