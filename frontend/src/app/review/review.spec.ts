import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Suggestion } from '../api';
import { Review } from './review';

const mockSuggestion = (id: number, action: string): Suggestion => ({
  id,
  exception_id: id * 10,
  action,
  rationale: `Rationale for ${action}`,
  source: 'rule_based',
  model: null,
  status: 'PENDING',
  reviewer_note: null,
  created_at: '2026-12-28T00:00:00Z',
  decided_at: null,
});

describe('Review', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Review],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  // Creates the component and answers its first GET with one pending suggestion.
  function loaded() {
    const fixture = TestBed.createComponent(Review);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url.endsWith('/suggestions'))
      .flush({ items: [mockSuggestion(1, 'ESCALATE_TO_HUMAN')], total: 1, limit: 20, offset: 0 });
    fixture.detectChanges();
    return fixture;
  }

  it('loads and renders rows', () => {
    const fixture = TestBed.createComponent(Review);
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url.endsWith('/suggestions'));
    expect(req.request.method).toBe('GET');
    req.flush({
      items: [
        mockSuggestion(1, 'Match invoice to payment'),
        mockSuggestion(2, 'Request vendor credit note'),
      ],
      total: 2,
      limit: 20,
      offset: 0,
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('shows an error and sends nothing when the reviewer key is blank', () => {
    const fixture = loaded();
    fixture.nativeElement.querySelector('tbody button').click(); // first button = Approve
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('reviewer key');
    // afterEach http.verify() proves no decision request was made
  });

  it('approve sends the key header and body, then reloads', () => {
    const fixture = loaded();
    fixture.componentInstance.setKey('k');
    fixture.nativeElement.querySelector('tbody button').click();

    const req = http.expectOne((r) => r.url.endsWith('/suggestions/1/decision'));
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('X-API-Key')).toBe('k');
    expect(req.request.body).toEqual({ decision: 'approve' });
    req.flush({ ...mockSuggestion(1, 'ESCALATE_TO_HUMAN'), status: 'APPROVED' });

    // success triggers a reload
    http
      .expectOne((r) => r.url.endsWith('/suggestions'))
      .flush({ items: [], total: 0, limit: 20, offset: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Suggestion 1 approved.');
  });

  it('shows "already decided" on a 409 and reloads', () => {
    const fixture = loaded();
    fixture.componentInstance.setKey('k');
    fixture.nativeElement.querySelector('tbody button').click();

    http
      .expectOne((r) => r.url.endsWith('/suggestions/1/decision'))
      .flush({ detail: 'x' }, { status: 409, statusText: 'Conflict' });

    // the 409 path reloads the list
    http
      .expectOne((r) => r.url.endsWith('/suggestions'))
      .flush({ items: [], total: 0, limit: 20, offset: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('already decided');
  });

  it('maps 401 and 503 to clear messages', () => {
    const cases: [number, string][] = [
      [401, 'Wrong reviewer key.'],
      [503, 'Reviewer key is not configured on the server.'],
    ];
    for (const [status, text] of cases) {
      const fixture = loaded();
      fixture.componentInstance.setKey('k');
      fixture.nativeElement.querySelector('tbody button').click();
      http
        .expectOne((r) => r.url.endsWith('/suggestions/1/decision'))
        .flush({ detail: 'x' }, { status, statusText: 'err' });
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(text);
    }
  });

  it('shows an empty-state row when there are no suggestions', () => {
    const fixture = TestBed.createComponent(Review);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url.endsWith('/suggestions'))
      .flush({ items: [], total: 0, limit: 20, offset: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('td.empty').textContent).toContain('No suggestions');
  });
});
