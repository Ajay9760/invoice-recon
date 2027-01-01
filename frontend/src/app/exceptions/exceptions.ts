import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Api, ExceptionPage, Suggestion } from '../api';

type SuggestState =
  | { kind: 'loading' }
  | { kind: 'done'; suggestion: Suggestion }
  | { kind: 'error'; message: string };

@Component({
  selector: 'app-exceptions',
  imports: [RouterLink],
  templateUrl: './exceptions.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Exceptions {
  private api = inject(Api);
  readonly pageSize = 25;
  readonly rules = [
    'MISSING_VENDOR', 'DUPLICATE_INVOICE', 'NON_POSITIVE_AMOUNT', 'TAX_MISMATCH',
    'TOTAL_MISMATCH', 'FUTURE_DATED', 'DUE_BEFORE_ISSUE', 'INVALID_CURRENCY',
    'UNPAID_OVERDUE', 'OVERPAID', 'PARTIALLY_PAID_OVERDUE', 'ORPHAN_PAYMENT',
  ];

  rule = signal('');
  page = signal(0);
  result = signal<ExceptionPage | null>(null);
  loadError = signal('');

  // Per-exception suggestion state, kept for the lifetime of this page.
  private states = signal<Record<number, SuggestState | undefined>>({});
  // Polite live-region text announced to screen readers after each attempt.
  announcement = signal('');

  constructor() {
    this.load();
  }

  load() {
    this.loadError.set('');
    this.api.getExceptions(this.rule(), this.pageSize, this.page() * this.pageSize).subscribe({
      next: (r) => this.result.set(r),
      error: (e: HttpErrorResponse) => this.loadError.set(this.describe(e)),
    });
  }

  setRule(value: string) {
    this.rule.set(value);
    this.page.set(0);
    this.load();
  }

  next() { this.page.update((p) => p + 1); this.load(); }
  prev() { this.page.update((p) => p - 1); this.load(); }
  isLast(r: ExceptionPage) { return (this.page() + 1) * this.pageSize >= r.total; }

  // --- AI suggestion (the model only proposes; a human decides on the Review page) ---

  isBusy(id: number): boolean {
    return this.states()[id]?.kind === 'loading';
  }

  suggestionFor(id: number): Suggestion | null {
    const s = this.states()[id];
    return s?.kind === 'done' ? s.suggestion : null;
  }

  errorFor(id: number): string {
    const s = this.states()[id];
    return s?.kind === 'error' ? s.message : '';
  }

  suggest(id: number) {
    const current = this.states()[id];
    // One suggestion per exception per visit: the API does not de-duplicate,
    // so a second click would queue a duplicate for the reviewer.
    if (current?.kind === 'loading' || current?.kind === 'done') return;

    this.setState(id, { kind: 'loading' });
    this.api.createSuggestion(id).subscribe({
      next: (suggestion) => {
        this.setState(id, { kind: 'done', suggestion });
        this.announcement.set(`Suggestion ${suggestion.id} created for exception ${id}. It is waiting for review.`);
      },
      error: (e: HttpErrorResponse) => {
        const message = this.describe(e);
        this.setState(id, { kind: 'error', message });
        this.announcement.set(`Could not get a suggestion for exception ${id}. ${message}`);
      },
    });
  }

  private setState(id: number, state: SuggestState) {
    this.states.update((all) => ({ ...all, [id]: state }));
  }

  private describe(e: HttpErrorResponse): string {
    switch (e.status) {
      case 0: return 'Cannot reach the server.';
      case 404: return 'This exception no longer exists. Reload the page.';
      case 429: return 'Too many requests. Wait a moment and try again.';
      default: return `Request failed (${e.status}).`;
    }
  }
}
