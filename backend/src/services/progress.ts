// Terminal progress log for one extraction run.
//
//   [figma] ▶ Extraction started · node 1-3496 · assets on
//   [figma] ✓ [1/8] Figma session ready ............................ 0.3s   (total 0.3s)
//   [figma] ✓ [2/8] Browser launched ............................... 1.2s   (total 1.5s)
//   [figma] … [6/8] Reading nodes  [██████░░░░░░░░░░] 82/213  38% · 52s spent · ~1m 24s left
//   [figma] ✓ [6/8] Read 213 nodes ............................. 2m 15s   (total 2m 33s)
//   [figma] ■ Done in 3m 02s · 8/8 steps
//
// Logs go through console.info, which the MCP server already redirects to stderr.

const PREFIX = "[figma]";
const LINE_WIDTH = 58;

export function fmtDuration(ms: number) {
  const s = ms / 1000;
  if (s < 10) return `${s.toFixed(1)}s`;
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.floor(s / 60);
  const rest = Math.round(s % 60);
  return `${m}m ${String(rest).padStart(2, "0")}s`;
}

function bar(done: number, total: number, width = 16) {
  const filled = total > 0 ? Math.round((done / total) * width) : 0;
  return "█".repeat(filled) + "░".repeat(width - filled);
}

interface Counter {
  label: string;
  total: number;
  done: number;
  started: number;
  lastLog: number;
}

class ExtractionProgress {
  private runStarted = 0;
  private stepStarted = 0;
  private stepNo = 0;
  private totalSteps = 0;
  private counter: Counter | null = null;
  active = false;
  /** Every line of the current/last run, so callers (MCP) can return the log too. */
  lines: string[] = [];

  private emit(line: string) {
    this.lines.push(line);
    console.info(line);
  }

  begin(title: string, totalSteps: number) {
    this.active = true;
    this.runStarted = this.stepStarted = Date.now();
    this.stepNo = 0;
    this.totalSteps = totalSteps;
    this.lines = [];
    this.emit(`${PREFIX} ▶ ${title}`);
  }

  /** Mark the current step complete. Its duration is measured from the previous step. */
  step(label: string) {
    if (!this.active) return;
    const now = Date.now();
    this.stepNo++;
    const tag = `[${this.stepNo}/${this.totalSteps}]`;
    const took = fmtDuration(now - this.stepStarted);
    const dots = ".".repeat(Math.max(2, LINE_WIDTH - tag.length - label.length - took.length));
    this.emit(`${PREFIX} ✓ ${tag} ${label} ${dots} ${took}   (total ${fmtDuration(now - this.runStarted)})`);
    this.stepStarted = now;
  }

  /** Record a step that did not run, so the numbering stays honest. */
  skip(label: string) {
    if (!this.active) return;
    this.stepNo++;
    this.emit(`${PREFIX} – [${this.stepNo}/${this.totalSteps}] ${label} (skipped)`);
    this.stepStarted = Date.now();
  }

  /** Start a counted step (nodes, assets) that reports done/total, time spent and time left. */
  startCounter(label: string, total: number) {
    if (!this.active) return;
    const now = Date.now();
    this.counter = { label, total, done: 0, started: now, lastLog: now };
    this.emit(`${PREFIX} … [${this.stepNo + 1}/${this.totalSteps}] ${label}: ${total} to do`);
  }

  tick(by = 1) {
    const c = this.counter;
    if (!this.active || !c) return;
    c.done += by;
    const now = Date.now();
    // Log every 10 items, every 10 s, and on the last one.
    if (c.done % 10 !== 0 && now - c.lastLog < 10_000 && c.done < c.total) return;
    c.lastLog = now;
    const spent = now - c.started;
    const total = Math.max(c.total, c.done);
    const left = c.done > 0 ? (spent / c.done) * (total - c.done) : 0;
    const pct = Math.round((c.done / total) * 100);
    this.emit(
      `${PREFIX} … [${this.stepNo + 1}/${this.totalSteps}] ${c.label}  [${bar(c.done, total)}] ${c.done}/${total}  ${pct}%` +
        ` · ${fmtDuration(spent)} spent · ~${fmtDuration(left)} left`
    );
  }

  endCounter(label: string) {
    this.counter = null;
    this.step(label);
  }

  note(message: string) {
    if (this.active) this.emit(`${PREFIX}   ${message}`);
  }

  finish(ok: boolean, detail = "") {
    if (!this.active) return;
    const took = fmtDuration(Date.now() - this.runStarted);
    this.emit(
      ok
        ? `${PREFIX} ■ Done in ${took} · ${this.stepNo}/${this.totalSteps} steps${detail ? ` · ${detail}` : ""}`
        : `${PREFIX} ✗ Failed after ${took} at step ${this.stepNo + 1}/${this.totalSteps}${detail ? ` · ${detail}` : ""}`
    );
    this.active = false;
    this.counter = null;
  }
}

// One extraction runs at a time per process (each opens its own browser), so a
// module-level tracker is enough.
export const progress = new ExtractionProgress();
