import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  assertScheduleEditable,
  parseScheduleFor,
  validateScheduleContent,
} from "../lib/admin/customer-message-schedules.ts";

describe("customer message schedule helpers", () => {
  it("requires schedule time at least one minute ahead", () => {
    const now = Date.parse("2026-12-02T12:00:00.000Z");
    assert.throws(() => parseScheduleFor("2026-12-02T12:00:30.000Z", now), /1 minute/i);
    const ok = parseScheduleFor("2026-12-02T12:05:00.000Z", now);
    assert.equal(ok.toISOString(), "2026-12-02T12:05:00.000Z");
  });

  it("blocks edit/delete once due or no longer scheduled", () => {
    const now = Date.parse("2026-12-02T12:00:00.000Z");
    assert.throws(
      () =>
        assertScheduleEditable(
          { status: "scheduled", scheduled_for: "2026-12-02T11:59:00.000Z" },
          now
        ),
      /due or overdue/i
    );
    assert.throws(
      () =>
        assertScheduleEditable(
          { status: "sent", scheduled_for: "2026-12-02T13:00:00.000Z" },
          now
        ),
      /upcoming scheduled/i
    );
    assert.doesNotThrow(() =>
      assertScheduleEditable(
        { status: "scheduled", scheduled_for: "2026-12-02T13:00:00.000Z" },
        now
      )
    );
  });

  it("requires subject for email channels", () => {
    assert.throws(
      () =>
        validateScheduleContent({
          channel: "email",
          subject: "  ",
          message: "Hello",
          recipients: [{ id: "1", email: "a@b.com", phone: null, full_name: null }],
        }),
      /Subject is required/i
    );
    const ok = validateScheduleContent({
      channel: "sms",
      subject: "",
      message: "Hello",
      recipients: [{ id: "1", email: null, phone: "+233200000000", full_name: null }],
    });
    assert.equal(ok.message, "Hello");
  });
});

describe("customer message schedule integration contracts", () => {
  it("adds migration, cron route, and admin schedule APIs", () => {
    const migration = readFileSync(
      join(process.cwd(), "supabase/migrations/20261202080000_customer_message_schedules.sql"),
      "utf8"
    );
    const cron = readFileSync(
      join(process.cwd(), "app/api/cron/dispatch-customer-messages/route.ts"),
      "utf8"
    );
    const listRoute = readFileSync(
      join(process.cwd(), "app/api/admin/customers/message/schedules/route.ts"),
      "utf8"
    );
    const itemRoute = readFileSync(
      join(process.cwd(), "app/api/admin/customers/message/schedules/[id]/route.ts"),
      "utf8"
    );
    const vercel = readFileSync(join(process.cwd(), "vercel.json"), "utf8");
    const ui = readFileSync(
      join(process.cwd(), "components/admin/admin-customers-table.tsx"),
      "utf8"
    );

    assert.match(migration, /create table if not exists public\.customer_message_schedules/);
    assert.match(migration, /status in \('scheduled', 'sending', 'sent', 'failed', 'cancelled'\)/);
    assert.doesNotMatch(migration, /alter table public\.(orders|payments|customers)\b/);
    assert.match(cron, /dispatchDueCustomerMessageSchedules/);
    assert.match(listRoute, /createCustomerMessageSchedule/);
    assert.match(itemRoute, /updateCustomerMessageSchedule/);
    assert.match(itemRoute, /deleteCustomerMessageSchedule/);
    assert.match(vercel, /dispatch-customer-messages/);
    assert.match(ui, /Schedule for later/);
    assert.match(ui, /Update schedule/);
    assert.match(ui, /Scheduled messages/);
  });
});
