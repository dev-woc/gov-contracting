// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { changeRegistrationStatus } from "@/lib/registration/service";
import { createMemoryStore } from "@/lib/registration/store";

describe("changeRegistrationStatus", () => {
  it("calls notify once with the labels for a real status change", async () => {
    const store = createMemoryStore();
    await store.create({ status: "not_started", changedBy: "Jordan", note: "" });

    const notify = vi.fn().mockResolvedValue({ posted: true });

    const result = await changeRegistrationStatus(
      { status: "login_gov_pending", changedBy: "Jordan", note: "Started Login.gov" },
      { store, notify },
    );

    expect(result.changed).toBe(true);
    expect(notify).toHaveBeenCalledTimes(1);
    const [message] = notify.mock.calls[0];
    expect(message).toContain("Not Started");
    expect(message).toContain("Login.gov pending");
    expect(message).toContain("Jordan");
    expect(message).toContain("Started Login.gov");
  });

  it("does not call notify when the status is unchanged", async () => {
    const store = createMemoryStore();
    await store.create({ status: "not_started", changedBy: "Jordan", note: "" });

    const notify = vi.fn().mockResolvedValue({ posted: true });

    const result = await changeRegistrationStatus(
      { status: "not_started", changedBy: "Jordan", note: "still waiting" },
      { store, notify },
    );

    expect(result.changed).toBe(false);
    expect(result.discord).toEqual({ posted: false, reason: "unchanged" });
    expect(notify).not.toHaveBeenCalled();

    const history = await store.listHistory();
    expect(history).toHaveLength(2);
  });

  it("keeps the event even when notify fails", async () => {
    const store = createMemoryStore();
    await store.create({ status: "not_started", changedBy: "Jordan", note: "" });

    const notify = vi.fn().mockResolvedValue({ posted: false, reason: "http-500" });

    const result = await changeRegistrationStatus(
      { status: "cage_pending", changedBy: "Jordan", note: "" },
      { store, notify },
    );

    expect(result.discord).toEqual({ posted: false, reason: "http-500" });
    const current = await store.getCurrent();
    expect(current?.status).toBe("cage_pending");
    expect(current?.id).toBe(result.event.id);
  });

  it("throws on an invalid status", async () => {
    const store = createMemoryStore();
    const notify = vi.fn();

    await expect(
      changeRegistrationStatus(
        { status: "bogus_status", changedBy: "Jordan", note: "" },
        { store, notify },
      ),
    ).rejects.toThrow();

    expect(notify).not.toHaveBeenCalled();
  });
});
