// No 'obsidian' import, so it can be unit-tested.

/**
 * Remembers the daily filename format the notes are named in while the setting is being edited, so a rename is
 * offered from that format once editing is over, never from a half-typed one.
 */
export class FormatChangeTracker {
  private from: string | null = null;

  /** Call with the saved value just before a new one replaces it. Only the first call per edit counts. */
  edit(previous: string): void {
    if (this.from === null) this.from = previous;
  }

  /** Call when editing is over. Returns the change to offer, or null if the format ended where it started. */
  settle(current: string): { from: string; to: string } | null {
    const from = this.from;
    this.from = null;
    return from === null || from === current ? null : { from, to: current };
  }
}
