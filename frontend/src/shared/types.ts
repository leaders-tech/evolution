/*
This file keeps the small shared TypeScript types for users, saved worlds, API results, and websocket messages.
Edit this file when backend JSON shapes or websocket message shapes change.
Copy a type pattern here when you add another shared API or websocket type.
*/

export type User = {
  id: number;
  username: string;
  is_admin: boolean;
  created_at: string;
  updated_at: string;
};

/** One saved world in the list (without the big snapshot). */
export type SavedRunSummary = {
  id: number;
  name: string;
  tick: number;
  population: number;
  colony_count: number;
  size_bytes: number;
  created_at: string;
};

/** One saved world with everything needed to load it. `snapshot` is base64 text of the binary data. */
export type SavedRunFull = SavedRunSummary & {
  state: import("../sim/snapshot").SavedState;
  snapshot: string;
};

export type ApiOk<T> = {
  ok: true;
  data: T;
};

export type ApiFail = {
  ok: false;
  error: {
    code: string;
    message: string;
  };
};

export type ApiResponse<T> = ApiOk<T> | ApiFail;

export type WsMessage = { type: "ws.ready"; user_id: number; connections: number } | { type: "pong" };
