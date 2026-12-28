import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Exceptions } from './exceptions';

describe('Exceptions', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Exceptions],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should create and load the first page', () => {
    const fixture = TestBed.createComponent(Exceptions);
    fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/exceptions'))
      .flush({ total: 0, limit: 25, offset: 0, items: [] });
    expect(fixture.componentInstance).toBeTruthy();
  });
});