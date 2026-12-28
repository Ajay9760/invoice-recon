import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Summary } from './summary';

describe('Summary', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Summary],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should create and load the summary', () => {
    const fixture = TestBed.createComponent(Summary);
    fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/summary'))
      .flush({ invoices: 0, payments: 0, exceptions: 0, by_severity: {}, by_rule: [] });
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });
});