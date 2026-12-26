import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core"
import { CURRENCIES, type Item, type Sender, type Signature } from "@/domain/types"

const at = (name: string) => timestamp(name, { withTimezone: true })

export const settings = pgTable(
  "settings",
  {
    id: integer().primaryKey().default(1),
    name: text().notNull(),
    pan: text().notNull(),
    address: text().notNull(),
    mobile: text().notNull(),
    email: text().notNull(),
    bank: text().notNull(),
    branch: text().notNull(),
    accountNo: text("account_no").notNull(),
    ifsc: text().notNull(),
    accountType: text("account_type").notNull(),
    swift: text().notNull(),
    signature: jsonb().$type<Signature>(),
    website: text().notNull(),
    instagram: text().notNull(),
    youtube: text().notNull(),
    prefix: text().notNull(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [check("settings_one_row", sql`${t.id} = 1`)],
)

export const currency = pgEnum("currency", CURRENCIES)

export const invoices = pgTable(
  "invoices",
  {
    id: uuid().primaryKey(),
    prefix: text().notNull(),
    fyStart: integer("fy_start").notNull(),
    seq: integer().notNull(),
    date: date({ mode: "string" }).notNull(),
    currency: currency().notNull(),
    clientName: text("client_name").notNull(),
    clientAddress: text("client_address").notNull(),
    clientGstin: text("client_gstin").notNull(),
    clientPan: text("client_pan").notNull(),
    items: jsonb().$type<Item[]>().notNull(),
    sender: jsonb().$type<Sender>().notNull(),
    senderUpdatedAt: at("sender_updated_at"),
    version: integer().notNull().default(1),
    lastDownloadedAt: at("last_downloaded_at"),
    createdAt: at("created_at").notNull().defaultNow(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [unique("invoices_number").on(t.prefix, t.fyStart, t.seq), check("invoices_seq_positive", sql`${t.seq} > 0`)],
)

/* Better Auth's tables. */

export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text(),
  createdAt: at("created_at").notNull().defaultNow(),
  updatedAt: at("updated_at").notNull().defaultNow(),
})

const userId = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" })

export const session = pgTable(
  "session",
  {
    id: text().primaryKey(),
    expiresAt: at("expires_at").notNull(),
    token: text().notNull().unique(),
    createdAt: at("created_at").notNull().defaultNow(),
    updatedAt: at("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: userId(),
  },
  (t) => [index("session_user_id").on(t.userId)],
)

export const account = pgTable(
  "account",
  {
    id: text().primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: userId(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: at("access_token_expires_at"),
    refreshTokenExpiresAt: at("refresh_token_expires_at"),
    scope: text(),
    password: text(),
    createdAt: at("created_at").notNull().defaultNow(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_id").on(t.userId)],
)

export const verification = pgTable(
  "verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: at("expires_at").notNull(),
    createdAt: at("created_at").notNull().defaultNow(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier").on(t.identifier)],
)
