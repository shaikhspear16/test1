import { pgTable, text, varchar, serial, timestamp, date, jsonb } from "drizzle-orm/pg-core";
import type { CachedSchedule } from "./prayerSchedule";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export * from "./models/auth";

export const prayerScheduleCache = pgTable("prayer_schedule_cache", {
  cacheKey: text("cache_key").primaryKey(),
  schedule: jsonb("schedule").$type<CachedSchedule>(),
  refreshDate: date("refresh_date"),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }),
  retryAfter: timestamp("retry_after", { withTimezone: true }),
});

export const adminAllowlist = pgTable("admin_allowlist", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertAdminAllowlistSchema = createInsertSchema(adminAllowlist)
  .omit({ id: true, createdAt: true })
  .extend({ email: z.string().email().transform((e) => e.toLowerCase()) });

export type InsertAdminAllowlistEntry = z.infer<typeof insertAdminAllowlistSchema>;
export type AdminAllowlistEntry = typeof adminAllowlist.$inferSelect;

export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  title: text("title"),
  description: text("description"),
  imageUrl: text("image_url").notNull(),
  registrationLink: text("registration_link"),
  registrationLinkText: text("registration_link_text").default("Register Now"),
  displayOrder: serial("display_order"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const smsConsents = pgTable("sms_consents", {
  id: serial("id").primaryKey(),
  phoneNumber: varchar("phone_number", { length: 20 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSmsConsentSchema = createInsertSchema(smsConsents).omit({
  id: true,
  createdAt: true,
});

export type InsertSmsConsent = z.infer<typeof insertSmsConsentSchema>;
export type SmsConsent = typeof smsConsents.$inferSelect;

export const newsletterSignups = pgTable("newsletter_signups", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertNewsletterSignupSchema = createInsertSchema(newsletterSignups).omit({
  id: true,
  createdAt: true,
});

export type InsertNewsletterSignup = z.infer<typeof insertNewsletterSignupSchema>;
export type NewsletterSignup = typeof newsletterSignups.$inferSelect;

export const insertEventSchema = createInsertSchema(events).omit({
  id: true,
  displayOrder: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Event = typeof events.$inferSelect;
