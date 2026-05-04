type StorageLike = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

let hasWarnedAboutStorage = false;

function getStorage(): StorageLike | null {
  try {
    const storageModule = require("@react-native-async-storage/async-storage");
    const storage = (storageModule?.default ?? storageModule) as
      | StorageLike
      | null
      | undefined;

    if (
      !storage ||
      typeof storage.getItem !== "function" ||
      typeof storage.setItem !== "function" ||
      typeof storage.removeItem !== "function"
    ) {
      return null;
    }

    return storage;
  } catch (error) {
    if (__DEV__ && !hasWarnedAboutStorage) {
      hasWarnedAboutStorage = true;
      console.warn(
        "AsyncStorage is unavailable. The game will continue without saved scores.",
        error,
      );
    }

    return null;
  }
}

export async function getStoredItem(key: string): Promise<string | null> {
  const storage = getStorage();

  if (!storage) {
    return null;
  }

  try {
    return await storage.getItem(key);
  } catch {
    return null;
  }
}

export async function setStoredItem(
  key: string,
  value: string,
): Promise<void> {
  const storage = getStorage();

  if (!storage) {
    return;
  }

  try {
    await storage.setItem(key, value);
  } catch {}
}

export async function removeStoredItem(key: string): Promise<void> {
  const storage = getStorage();

  if (!storage) {
    return;
  }

  try {
    await storage.removeItem(key);
  } catch {}
}
