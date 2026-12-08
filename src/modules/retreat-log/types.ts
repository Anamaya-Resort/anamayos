/** Who is looking: staff never see the leader's private money; leaders see only their guests' records. */
export type LogViewer = 'staff' | 'superadmin' | 'leader';

export interface LogField {
  field: string;
  before: string | null;
  after: string | null;
}

export interface LogEntry {
  id: number;
  /** Costa Rica date and time, already formatted */
  at: string;
  table: string;
  action: 'insert' | 'update' | 'delete';
  actor: string | null;
  actorKind: 'user' | 'system' | 'database';
  /** Screen or API path the change came from */
  source: string | null;
  guestId: string | null;
  guest: string | null;
  bookingRef: string | null;
  /** The booking was moved from this retreat to another one */
  movedOut: boolean;
  fields: LogField[];
}
