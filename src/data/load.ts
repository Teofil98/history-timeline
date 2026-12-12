/** Loads build output from public/data (served at /data). */
export async function loadJson<T>(path: string): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${path}`);
  if (!res.ok)
    throw new Error(
      `Could not load data/${path} (${res.status}). Run "npm start" to build the content.`,
    );
  return (await res.json()) as T;
}

export interface Manifest {
  builtAt: string;
  contentHash: string;
  counts: Record<string, number>;
}
