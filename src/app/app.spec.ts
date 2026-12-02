import {TestBed} from '@angular/core/testing';
import {provideStore} from '@ngrx/store';
import {App} from './app';
import {authReducer} from './store/auth/auth.reducer';
import {loadingReducer} from './store/loading/loading.reducer';
import {notificationReducer} from './store/notification/notification.reducer';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideStore({
          auth: authReducer,
          loading: loadingReducer,
          notification: notificationReducer,
        }),
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });
});
