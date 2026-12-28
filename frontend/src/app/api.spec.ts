import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Api } from './api';

describe('Api', () => {
  let api: Api;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(Api);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const page = { items: [], total: 0, limit: 20, offset: 0 };
  const suggestion = {
    id: 1, exception_id: 5, action: 'ESCALATE_TO_HUMAN', rationale: 'r',
    source: 'rule_based', model: null, status: 'PENDING',
    reviewer_note: null, created_at: '2026-01-01T00:00:00', decided_at: null,
  };

  it('getSuggestions sends status, limit and offset', () => {
    api.getSuggestions('PENDING', 20, 40).subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/suggestions'));
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('status')).toBe('PENDING');
    expect(req.request.params.get('limit')).toBe('20');
    expect(req.request.params.get('offset')).toBe('40');
    req.flush(page);
  });

  it('getSuggestions omits status when empty', () => {
    api.getSuggestions('', 20, 0).subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/suggestions'));
    expect(req.request.params.has('status')).toBe(false);
    req.flush(page);
  });

  it('decide posts the decision with the X-API-Key header', () => {
    api.decide(1, 'approve', 'ok', 'secret').subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/suggestions/1/decision'));
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('X-API-Key')).toBe('secret');
    expect(req.request.body).toEqual({ decision: 'approve', note: 'ok' });
    req.flush({ ...suggestion, status: 'APPROVED' });
  });

  it('decide omits note when blank', () => {
    api.decide(1, 'reject', '', 'secret').subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/suggestions/1/decision'));
    expect(req.request.body).toEqual({ decision: 'reject' });
    req.flush({ ...suggestion, status: 'REJECTED' });
  });

  it('decide surfaces a 401 to the caller', () => {
    let status = 0;
    api.decide(1, 'approve', '', 'wrong').subscribe({
      error: (e: { status: number }) => (status = e.status),
    });
    http.expectOne((r) => r.url.endsWith('/suggestions/1/decision'))
      .flush({ detail: 'bad key' }, { status: 401, statusText: 'Unauthorized' });
    expect(status).toBe(401);
  });

  it('createSuggestion posts to the exception', () => {
    api.createSuggestion(5).subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/exceptions/5/suggestion'));
    expect(req.request.method).toBe('POST');
    req.flush(suggestion);
  });
});
