import { getSql } from "@/lib/db";
import { assertNoCredentials } from "@/lib/registration/sensitive";
import {
  isRegistrationStatus,
  type RegistrationStatus,
  type StatusEvent,
} from "@/lib/registration/status";

export type CreateStatusEventInput = {
  status: RegistrationStatus;
  changedBy: string;
  note: string;
};

export interface RegistrationStatusStore {
  create(input: CreateStatusEventInput): Promise<StatusEvent>;
  getCurrent(): Promise<StatusEvent | null>;
  listHistory(options?: { limit?: number }): Promise<StatusEvent[]>;
  getById(id: number): Promise<StatusEvent | null>;
  updateNote(id: number, note: string): Promise<StatusEvent | null>;
  delete(id: number): Promise<boolean>;
}

type SqlRow = Record<string, unknown>;

type SqlDb = {
  query(text: string, params?: unknown[]): Promise<SqlRow[]>;
};

function validateChangedBy(changedBy: string): void {
  const trimmed = changedBy.trim();

  if (trimmed.length < 1 || trimmed.length > 100) {
    throw new Error("changedBy must be 1-100 characters after trimming");
  }
}

function validateNote(note: string): void {
  if (note.length > 500) {
    throw new Error("note must be at most 500 characters");
  }
}

function rowToEvent(row: SqlRow): StatusEvent {
  const status = row.status;

  if (!isRegistrationStatus(status)) {
    throw new Error(`Invalid status value from store: ${String(status)}`);
  }

  return {
    id: Number(row.id),
    status,
    changedBy: String(row.changed_by),
    note: String(row.note),
    changedAt: new Date(row.changed_at as string | number | Date),
  };
}

export function createSqlStore(db: SqlDb): RegistrationStatusStore {
  return {
    async create(input) {
      validateChangedBy(input.changedBy);
      validateNote(input.note);
      assertNoCredentials(input.note);
      assertNoCredentials(input.changedBy);

      const rows = await db.query(
        `insert into sam_registration_status_events (status, changed_by, note)
         values ($1, $2, $3)
         returning id, status, changed_by, note, changed_at`,
        [input.status, input.changedBy, input.note],
      );

      return rowToEvent(rows[0]);
    },

    async getCurrent() {
      const rows = await db.query(
        `select id, status, changed_by, note, changed_at
         from sam_registration_status_events
         order by changed_at desc, id desc
         limit 1`,
      );

      return rows[0] ? rowToEvent(rows[0]) : null;
    },

    async listHistory(options) {
      const limit = options?.limit;

      const rows = limit
        ? await db.query(
            `select id, status, changed_by, note, changed_at
             from sam_registration_status_events
             order by changed_at desc, id desc
             limit $1`,
            [limit],
          )
        : await db.query(
            `select id, status, changed_by, note, changed_at
             from sam_registration_status_events
             order by changed_at desc, id desc`,
          );

      return rows.map(rowToEvent);
    },

    async getById(id) {
      const rows = await db.query(
        `select id, status, changed_by, note, changed_at
         from sam_registration_status_events
         where id = $1`,
        [id],
      );

      return rows[0] ? rowToEvent(rows[0]) : null;
    },

    async updateNote(id, note) {
      validateNote(note);
      assertNoCredentials(note);

      const rows = await db.query(
        `update sam_registration_status_events
         set note = $1
         where id = $2
         returning id, status, changed_by, note, changed_at`,
        [note, id],
      );

      return rows[0] ? rowToEvent(rows[0]) : null;
    },

    async delete(id) {
      const rows = await db.query(
        `delete from sam_registration_status_events
         where id = $1
         returning id`,
        [id],
      );

      return rows.length > 0;
    },
  };
}

export function defaultSqlStore(): RegistrationStatusStore {
  const sql = getSql();

  return createSqlStore({
    query: (text, params) => sql.query(text, params ?? []),
  });
}

export function createMemoryStore(): RegistrationStatusStore {
  const events = new Map<number, StatusEvent>();
  let nextId = 1;

  return {
    async create(input) {
      validateChangedBy(input.changedBy);
      validateNote(input.note);
      assertNoCredentials(input.note);
      assertNoCredentials(input.changedBy);

      const event: StatusEvent = {
        id: nextId++,
        status: input.status,
        changedBy: input.changedBy,
        note: input.note,
        changedAt: new Date(),
      };

      events.set(event.id, event);

      return event;
    },

    async getCurrent() {
      const all = [...events.values()].sort(
        (a, b) => b.changedAt.getTime() - a.changedAt.getTime() || b.id - a.id,
      );

      return all[0] ?? null;
    },

    async listHistory(options) {
      const all = [...events.values()].sort(
        (a, b) => b.changedAt.getTime() - a.changedAt.getTime() || b.id - a.id,
      );

      return options?.limit ? all.slice(0, options.limit) : all;
    },

    async getById(id) {
      return events.get(id) ?? null;
    },

    async updateNote(id, note) {
      validateNote(note);
      assertNoCredentials(note);

      const existing = events.get(id);

      if (!existing) {
        return null;
      }

      const updated: StatusEvent = { ...existing, note };
      events.set(id, updated);

      return updated;
    },

    async delete(id) {
      return events.delete(id);
    },
  };
}
