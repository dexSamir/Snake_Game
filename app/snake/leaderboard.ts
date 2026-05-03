import AsyncStorage from "@react-native-async-storage/async-storage";

export type LeaderboardEntry = {
  score: number;
  combo: number;
  duration: number;
  date: string;
};

export const LEADERBOARD_KEY = "@snake-game/leaderboard-v1";

export async function loadLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const rawValue = await AsyncStorage.getItem(LEADERBOARD_KEY);

    if (!rawValue) {
      return [];
    }

    const parsedValue: unknown = JSON.parse(rawValue);

    if (!Array.isArray(parsedValue)) {
      return [];
    }

    return parsedValue.filter((entry): entry is LeaderboardEntry => {
      if (!entry || typeof entry !== "object") {
        return false;
      }

      const maybeEntry = entry as Partial<LeaderboardEntry>;
      return (
        typeof maybeEntry.combo === "number" &&
        typeof maybeEntry.date === "string" &&
        typeof maybeEntry.duration === "number" &&
        typeof maybeEntry.score === "number"
      );
    });
  } catch {
    return [];
  }
}

export async function saveRun(entry: LeaderboardEntry): Promise<void> {
  try {
    const existingEntries = await loadLeaderboard();
    const nextEntries = [...existingEntries, entry]
      .sort((first, second) => second.score - first.score)
      .slice(0, 10);

    await AsyncStorage.setItem(LEADERBOARD_KEY, JSON.stringify(nextEntries));
  } catch {
    // Saving the leaderboard should never crash the game.
  }
}
