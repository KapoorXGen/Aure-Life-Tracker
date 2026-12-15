import API_BASE_URL from "@/lib/api";
import type { StudiesState } from "./types";
import {
  emptyStudiesState,
  isStudiesState,
  mergeStudiesStates,
  parseStudiesState,
  STUDIES_STORAGE_KEY_PREFIX,
} from "./utils";

interface StudiesResponse {
  success?: boolean;
  message?: string;
  studies?: unknown;
}

const stateCache = new Map<string, StudiesState>();
const inFlightLoads = new Map<string, Promise<StudiesState>>();
const saveQueues = new Map<string, Promise<StudiesState>>();
const saveVersions = new Map<string, number>();

const readStudiesResponse = async (
  response: Response,
): Promise<StudiesState> => {
  const result: StudiesResponse = await response.json();
  if (!response.ok || result.success !== true) {
    throw new Error(result.message || "Unable to sync your study plans.");
  }
  if (!isStudiesState(result.studies)) {
    throw new Error("The server returned invalid study plan data.");
  }
  return result.studies;
};

const writeLegacyCopy = (userId: string, studies: StudiesState) => {
  try {
    window.localStorage.setItem(
      `${STUDIES_STORAGE_KEY_PREFIX}:${userId}`,
      JSON.stringify(studies),
    );
  } catch (error) {
    console.error("Updating the local Studies backup failed:", error);
  }
};

const loadStudiesFromServer = async (userId: string) => {
  const response = await fetch(`${API_BASE_URL}/studies`, {
    credentials: "include",
    cache: "no-store",
  });
  const current = await readStudiesResponse(response);

  let legacy = emptyStudiesState();
  let canReadLegacy = true;
  const legacyKey = `${STUDIES_STORAGE_KEY_PREFIX}:${userId}`;
  try {
    const saved = window.localStorage.getItem(legacyKey);
    if (saved !== null) {
      legacy = parseStudiesState(saved);
    }
  } catch (error) {
    canReadLegacy = false;
    console.error("Migrating the local Studies backup failed:", error);
  }

  const merged = mergeStudiesStates(current, legacy);
  if (canReadLegacy) {
    writeLegacyCopy(userId, merged);
  }

  if (JSON.stringify(merged) !== JSON.stringify(current)) {
    return saveStudiesState(userId, merged);
  }

  stateCache.set(userId, merged);
  return merged;
};

export const loadStudiesState = (userId?: string): Promise<StudiesState> => {
  if (!userId) {
    return Promise.resolve(emptyStudiesState());
  }

  const cached = stateCache.get(userId);
  if (cached) {
    return Promise.resolve(cached);
  }

  const inFlight = inFlightLoads.get(userId);
  if (inFlight) {
    return inFlight;
  }

  const pending = (async () => {
    try {
      return await loadStudiesFromServer(userId);
    } finally {
      inFlightLoads.delete(userId);
    }
  })();
  inFlightLoads.set(userId, pending);
  return pending;
};

export const saveStudiesState = (
  userId: string,
  studies: StudiesState,
): Promise<StudiesState> => {
  const version = (saveVersions.get(userId) ?? 0) + 1;
  saveVersions.set(userId, version);
  stateCache.set(userId, studies);

  const save = async () => {
    const response = await fetch(`${API_BASE_URL}/studies`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ studies }),
    });
    const saved = await readStudiesResponse(response);
    if (saveVersions.get(userId) === version) {
      stateCache.set(userId, saved);
      writeLegacyCopy(userId, saved);
    }
    return saved;
  };

  const previous = saveQueues.get(userId);
  const pending = previous ? previous.then(save, save) : save();
  saveQueues.set(userId, pending);

  return pending.finally(() => {
    if (saveQueues.get(userId) === pending) {
      saveQueues.delete(userId);
    }
  });
};
