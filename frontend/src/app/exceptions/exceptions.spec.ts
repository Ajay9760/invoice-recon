import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Exceptions } from './exceptions';

const item = (id: number) => ({
  id,
  rule_code: 'MISSING_VENDOR',
  severity: 'HIGH',
  invoice_id: 85,
  payment_id: null,
  detail: "Vendor code 'V9999' not in vendor master",
  run_at: '2026-12-30T00:00:00',
});

const suggestion = {
  id: 3,
  exception_id: 7,
  action: 'ADD_VENDOR_TO_MASTER',
  rationale: 'r',
  source: 'rule_based',
  model: null,
  status: 'PENDING',
  reviewer_note: null,
  created_at: '2026-12-30T00:00:00',
  decided_at: null,
};

describe('Exceptions', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Exceptions],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  // Creates the page and answers its first GET with one exception (id 7).
  function loaded() {
    const fixture = TestBed.createComponent(Exceptions);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url.endsWith('/exceptions'))
      .flush({ total: 1, limit: 25, offset: 0, items: [item(7)] });
    fixture.detectChanges();
    return fixture;
  }

  const button = (fixture: ReturnType<typeof loaded>): HTMLButtonElement =>
    fixture.nativeElement.querySelector('tbody button');

  it('should create and load the first page', () => {
    const fixture = TestBed.createComponent(Exceptions);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url.endsWith('/exceptions'))
      .flush({ total: 0, limit: 25, offset: 0, items: [] });
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('gives each row a labelled "Get suggestion" button', () => {
    const fixture = loaded();
    expect(button(fixture).getAttribute('aria-label')).toBe('Get suggestion for exception 7');
  });

  it('creates a suggestion, shows it, and does not allow a duplicate', () => {
    const fixture = loaded();
    button(fixture).click();

    const req = http.expectOne((r) => r.url.endsWith('/exceptions/7/suggestion'));
    expect(req.request.method).toBe('POST');
    // Disabled while the request is in flight.
    fixture.detectChanges();
    expect(button(fixture).disabled).toBe(true);
    req.flush(suggestion);
    fixture.detectChanges();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('ADD_VENDOR_TO_MASTER');
    expect(text).toContain('awaiting review');
    // The button is gone, so a second click cannot queue a duplicate.
    expect(button(fixture)).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/review"]')).toBeTruthy();
    fixture.componentInstance.suggest(7); // direct call is also a no-op
  });

  it('shows a readable error on 404 and lets the user retry', () => {
    const fixture = loaded();
    button(fixture).click();
    http
      .expectOne((r) => r.url.endsWith('/exceptions/7/suggestion'))
      .flush({ detail: 'nope' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('no longer exists');
    // Retry is possible after an error.
    expect(button(fixture).disabled).toBe(false);
    button(fixture).click();
    http
      .expectOne((r) => r.url.endsWith('/exceptions/7/suggestion'))
      .flush(suggestion);
  });

  it('shows an error when the list cannot be loaded', () => {
    const fixture = TestBed.createComponent(Exceptions);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url.endsWith('/exceptions'))
      .flush({}, { status: 0, statusText: 'Unknown Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Cannot reach the server');
  });
});
