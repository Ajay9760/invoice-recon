import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Api, Suggestion, SuggestionPage, SuggestionStatus } from '../api';

@Component({
  selector: 'app-review',
  imports: [],
  templateUrl: './review.html',
  styleUrl: './review.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Review {
  private api = inject(Api);

  readonly limit = 20;
  readonly statuses: (SuggestionStatus | '')[] = ['PENDING', 'APPROVED', 'REJECTED', ''];

  status = signal<SuggestionStatus | ''>('PENDING');
  offset = signal(0);
  result = signal<SuggestionPage | null>(null);
  reviewerKey = signal(''); // memory only, never localStorage
  notes = signal<Record<number, string | undefined>>({});
  message = signal('');
  error = signal('');
  loading = signal(false);

  constructor() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.api.getSuggestions(this.status(), this.limit, this.offset()).subscribe({
      next: (page) => {
        this.result.set(page);
        this.loading.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(this.describe(e));
        this.loading.set(false);
      },
    });
  }

  setStatus(value: string) {
    this.status.set(value as SuggestionStatus | '');
    this.offset.set(0);
    this.load();
  }

  setKey(value: string) {
    this.reviewerKey.set(value);
  }

  setNote(id: number, value: string) {
    this.notes.update((n) => ({ ...n, [id]: value }));
  }

  canPrev() {
    return this.offset() > 0;
  }

  canNext() {
    const r = this.result();
    return !!r && this.offset() + this.limit < r.total;
  }

  prev() {
    this.offset.update((o) => Math.max(0, o - this.limit));
    this.load();
  }

  next() {
    this.offset.update((o) => o + this.limit);
    this.load();
  }

  decide(s: Suggestion, decision: 'approve' | 'reject') {
    this.message.set('');
    this.error.set('');
    const key = this.reviewerKey().trim();
    if (!key) {
      this.error.set('Enter the reviewer key first.');
      return;
    }
    const note = (this.notes()[s.id] ?? '').trim();
    this.api.decide(s.id, decision, note, key).subscribe({
      next: () => {
        this.message.set(`Suggestion ${s.id} ${decision === 'approve' ? 'approved' : 'rejected'}.`);
        this.load();
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(this.describe(e));
        if (e.status === 409) this.load();
      },
    });
  }

  private describe(e: HttpErrorResponse): string {
    switch (e.status) {
      case 0: return 'Cannot reach the server.';
      case 401: return 'Wrong reviewer key.';
      case 409: return 'This suggestion was already decided.';
      case 503: return 'Reviewer key is not configured on the server.';
      default: return `Request failed (${e.status}).`;
    }
  }
}
