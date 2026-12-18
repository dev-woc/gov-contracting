// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createMemoryStore, createSqlStore } from "@/lib/registration/store";

describe("createMemoryStore", () => {
  it("creates and returns a status event", async () => {
    const store = createMemoryStore();

    const event = await store.create({
      status: "not_started",
      changedBy: "Jordan",
      note: "Initial state",
    });

    expect(event.id).toBeTypeOf("number");
    expect(event.status).toBe("not_started");
    expect(event.changedBy).toBe("Jordan");
    expect(event.note).toBe("Initial state");
    expect(event.changedAt).toBeInstanceOf(Date);
  });

  it("getCurrent returns the newest event", async () => {
    const store = createMemoryStore();

    await store.create({ status: "not_started", changedBy: "Jordan", note: "" });
    const second = await store.create({
      status: "login_gov_pending",
      changedBy: "Jordan",
      note: "",
    });

    const current = await store.getCurrent();
    expect(current?.id).toBe(second.id);
    expect(current?.status).toBe("login_gov_pending");
  });

  it("getCurrent returns null when empty", async () => {
    const store = createMemoryStore();
    expect(await store.getCurrent()).toBeNull();
  });

  it("listHistory returns events newest first", async () => {
    const store = createMemoryStore();

    const first = await store.create({ status: "not_started", changedBy: "Jordan", note: "" });
    const second = await store.create({
      status: "login_gov_pending",
      changedBy: "Jordan",
      note: "",
    });
    const third = await store.create({
      status: "cage_pending",
      changedBy: "Jordan",
      note: "",
    });

    const history = await store.listHistory();
    expect(history.map((e) => e.id)).toEqual([third.id, second.id, first.id]);
  });

  it("listHistory respects limit", async () => {
    const store = createMemoryStore();

    await store.create({ status: "not_started", changedBy: "Jordan", note: "" });
    await store.create({ status: "login_gov_pending", changedBy: "Jordan", note: "" });

    const history = await store.listHistory({ limit: 1 });
    expect(history).toHaveLength(1);
  });

  it("getById finds an event by id", async () => {
    const store = createMemoryStore();
    const created = await store.create({ status: "not_started", changedBy: "Jordan", note: "" });

    const found = await store.getById(created.id);
    expect(found?.id).toBe(created.id);
  });

  it("getById returns null for a missing id", async () => {
    const store = createMemoryStore();
    expect(await store.getById(999)).toBeNull();
  });

  it("updateNote corrects only the note text", async () => {
    const store = createMemoryStore();
    const created = await store.create({
      status: "not_started",
      changedBy: "Jordan",
      note: "typo note",
    });

    const updated = await store.updateNote(created.id, "corrected note");
    expect(updated?.note).toBe("corrected note");
    expect(updated?.status).toBe("not_started");
    expect(updated?.changedBy).toBe("Jordan");
  });

  it("delete removes an event and returns true, false when missing", async () => {
    const store = createMemoryStore();
    const created = await store.create({ status: "not_started", changedBy: "Jordan", note: "" });

    expect(await store.delete(created.id)).toBe(true);
    expect(await store.getById(created.id)).toBeNull();
    expect(await store.delete(created.id)).toBe(false);
  });
});

describe("createSqlStore", () => {
  function row(overrides: Partial<Record<string, unknown>> = {}) {
    return {
      id: 1,
      status: "not_started",
      changed_by: "Jordan",
      note: "",
      changed_at: "2026-12-17T00:00:00Z",
      ...overrides,
    };
  }

  it("create sends a parameterised insert with no values pasted into the text", async () => {
    const query = vi.fn().mockResolvedValue([row()]);
    const store = createSqlStore({ query });

    await store.create({ status: "not_started", changedBy: "Jordan", note: "test note" });

    expect(query).toHaveBeenCalledTimes(1);
    const [text, params] = query.mock.calls[0];
    expect(text).toContain("$1");
    expect(text).toContain("$2");
    expect(text).toContain("$3");
    expect(text).not.toContain("Jordan");
    expect(text).not.toContain("test note");
    expect(params).toEqual(["not_started", "Jordan", "test note"]);
  });

  it("getCurrent queries ordered by changed_at desc with a limit", async () => {
    const query = vi.fn().mockResolvedValue([row()]);
    const store = createSqlStore({ query });

    const current = await store.getCurrent();

    expect(current?.status).toBe("not_started");
    const [text] = query.mock.calls[0];
    expect(text).toMatch(/order by changed_at desc/i);
    expect(text).toMatch(/limit 1/i);
  });

  it("getById uses a parameterised where clause", async () => {
    const query = vi.fn().mockResolvedValue([row({ id: 42 })]);
    const store = createSqlStore({ query });

    const found = await store.getById(42);

    expect(found?.id).toBe(42);
    const [text, params] = query.mock.calls[0];
    expect(text).toContain("$1");
    expect(params).toEqual([42]);
  });

  it("updateNote sends the note as a parameter, not interpolated", async () => {
    const query = vi.fn().mockResolvedValue([row({ note: "fixed" })]);
    const store = createSqlStore({ query });

    const updated = await store.updateNote(1, "fixed");

    expect(updated?.note).toBe("fixed");
    const [text, params] = query.mock.calls[0];
    expect(text).not.toContain("fixed");
    expect(params).toEqual(["fixed", 1]);
  });

  it("delete returns true when a row is deleted and false otherwise", async () => {
    const query = vi.fn().mockResolvedValue([{ id: 1 }]);
    const store = createSqlStore({ query });
    expect(await store.delete(1)).toBe(true);

    query.mockResolvedValueOnce([]);
    expect(await store.delete(2)).toBe(false);
  });
});
