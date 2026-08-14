const KEY = "lt_offline_encounters";

export type OfflineEncounter = {
  id: string;
  createdAt: string;
  payload: Record<string, unknown>;
  preview: unknown;
};

export function loadQueue(): OfflineEncounter[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]") as OfflineEncounter[];
  } catch {
    return [];
  }
}

export function enqueueEncounter(payload: Record<string, unknown>, preview: unknown) {
  const item: OfflineEncounter = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    payload,
    preview,
  };
  const next = [...loadQueue(), item];
  localStorage.setItem(KEY, JSON.stringify(next));
  return item;
}

export function saveQueue(items: OfflineEncounter[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
}
