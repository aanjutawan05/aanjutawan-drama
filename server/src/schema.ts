// Drizzle schema for aanjutawan drama.
//
// The drama catalog itself is NOT stored here — it is fetched live from
// DramaBuzz on every request. This DB only holds the viewer's own state:
// the DramaBuzz key setting, subscription records, favorites, and watch
// history.

import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const subscriptions = sqliteTable("subscriptions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  whatsapp: text("whatsapp").notNull(),
  // How the customer says they paid (QRIS, Bank BCA, Gopay, …), chosen on
  // the subscribe form; null for orders created before payment methods
  // were recorded. Shown on the admin approval page.
  paymentMethod: text("payment_method"),
  priceIdr: integer("price_idr").notNull(),
  status: text("status", { enum: ["pending", "active"] })
    .notNull()
    .default("pending"),
  startsAt: integer("starts_at", { mode: "timestamp_ms" }),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Member login sessions. A member logs in with the WhatsApp number used
// at subscription time (matched against the subscriptions table); the
// server issues an opaque token and the member's playback access follows
// THAT number's subscription status (pending members stay locked until
// the admin approves). The token is the only credential — it is never
// derived from the number itself.
export const memberSessions = sqliteTable("member_sessions", {
  token: text("token").primaryKey(),
  whatsapp: text("whatsapp").notNull(),
  name: text("name").notNull(),
  createdAt: integer("created_at").notNull(), // epoch ms
});

export const favorites = sqliteTable("favorites", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  provider: text("provider").notNull(),
  dramaId: text("drama_id").notNull(),
  title: text("title").notNull(),
  cover: text("cover"),
  rating: real("rating"),
  episodes: integer("episodes"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Server-side catalog cache: the last successful DramaBuzz response for a
// home feed / browse page / search, keyed by provider (+ page / keyword).
// Fresh entries (< 15 min) are served without calling the provider at all;
// older entries are served as "data terakhir" (stale) when the provider is
// slow or times out, so a flaky provider never blanks a page that once
// loaded. Payload is the action's success payload as JSON.
export const catalogCache = sqliteTable("catalog_cache", {
  key: text("key").primaryKey(),
  payload: text("payload").notNull(),
  updatedAt: integer("updated_at").notNull(), // epoch ms of the live fetch
});

export const history = sqliteTable("history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  provider: text("provider").notNull(),
  dramaId: text("drama_id").notNull(),
  title: text("title").notNull(),
  cover: text("cover"),
  episode: integer("episode").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
