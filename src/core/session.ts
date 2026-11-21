import type { FileEdit } from './edits';
import { planMigration, type Candidate, type CarriedBlock, type Decision, type MigrationContext, type MigrationPlan } from './migrate';

/** Walks candidates one at a time, planning each decision against the snapshot taken at the start. */
export class ReviewSession {
  private i = 0;
  private plans: MigrationPlan[] = [];

  constructor(private candidates: Candidate[], private contents: ReadonlyMap<string, string>, private ctx: MigrationContext) {}

  get current(): Candidate | undefined {
    return this.candidates[this.i];
  }

  get position(): { index: number; total: number } {
    return { index: this.i, total: this.candidates.length };
  }

  /** Plans the decision for the current candidate and moves on, even if planning throws. */
  decide(d: Decision): void {
    const cand = this.current;
    if (!cand) throw new Error('No task left to decide');
    this.i++;
    const content = this.contents.get(cand.path);
    if (content === undefined) throw new Error(`No snapshot of ${cand.path}`);
    this.plans.push(planMigration(content, cand, d, this.ctx));
  }

  /** The decided tasks only, in decision order. `groups` holds each decision's edits (destination first). */
  commitPlan(): { carried: CarriedBlock[]; edits: FileEdit[]; groups: FileEdit[][] } {
    const groups = this.plans.map(p => p.edits).filter(g => g.length > 0);
    return {
      carried: this.plans.flatMap(p => (p.carried ? [p.carried] : [])),
      edits: groups.flat(),
      groups,
    };
  }
}
