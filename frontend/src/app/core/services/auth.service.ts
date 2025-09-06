import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';
import { Router } from '@angular/router';

import { environment } from '../../../environments/environment';
import {
  User,
  CustomerProfile,
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  ChangePasswordRequest,
  PasswordResetRequest,
  ResetPasswordRequest,
  AuthState,
  ApiResponse
} from '../../shared/models/user.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly API_URL = environment.apiUrl;
  private readonly TOKEN_KEY = 'coffee_shop_access_token';
  private readonly REFRESH_TOKEN_KEY = 'coffee_shop_refresh_token';
  private readonly USER_KEY = 'coffee_shop_user';
  private readonly CUSTOMER_PROFILE_KEY = 'coffee_shop_customer_profile';

  // Auth state management
  private authStateSubject = new BehaviorSubject<AuthState>({
    isAuthenticated: false,
    user: null,
    customerProfile: null,
    accessToken: null,
    refreshToken: null,
    isLoading: false,
    error: null
  });

  public authState$ = this.authStateSubject.asObservable();

  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    this.initializeAuth();
  }

  // Initialize authentication state from localStorage
  initializeAuth(): void {
    const token = this.getStoredToken();
    const refreshToken = this.getStoredRefreshToken();
    const user = this.getStoredUser();
    const customerProfile = this.getStoredCustomerProfile();

    if (token && user) {
      this.updateAuthState({
        isAuthenticated: true,
        user,
        customerProfile,
        accessToken: token,
        refreshToken,
        isLoading: false,
        error: null
      });
    }
  }

  // Register new user
  register(registerData: RegisterRequest): Observable<AuthResponse> {
    this.setLoading(true);
    
    return this.http.post<AuthResponse>(`${this.API_URL}/auth/register`, registerData)
      .pipe(
        tap(response => {
          if (response.success) {
            this.handleAuthSuccess(response);
          }
        }),
        catchError(error => {
          this.setError(error.error?.message || 'Registration failed');
          return throwError(() => error);
        }),
        tap(() => this.setLoading(false))
      );
  }

  // Login user
  login(loginData: LoginRequest): Observable<AuthResponse> {
    this.setLoading(true);
    
    return this.http.post<AuthResponse>(`${this.API_URL}/auth/login`, loginData)
      .pipe(
        tap(response => {
          if (response.success) {
            this.handleAuthSuccess(response);
          }
        }),
        catchError(error => {
          this.setError(error.error?.message || 'Login failed');
          return throwError(() => error);
        }),
        tap(() => this.setLoading(false))
      );
  }

  // Refresh access token
  refreshToken(): Observable<any> {
    const refreshToken = this.getStoredRefreshToken();
    
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token available'));
    }

    return this.http.post<ApiResponse>(`${this.API_URL}/auth/refresh-token`, {
      refreshToken
    }).pipe(
      tap(response => {
        if (response.success && response.data?.accessToken) {
          this.storeToken(response.data.accessToken);
          this.updateAuthState({
            ...this.authStateSubject.value,
            accessToken: response.data.accessToken
          });
        }
      }),
      catchError(error => {
        this.logout();
        return throwError(() => error);
      })
    );
  }

  // Get current user profile
  getProfile(): Observable<ApiResponse<{ user: User; customerProfile?: CustomerProfile }>> {
    return this.http.get<ApiResponse<{ user: User; customerProfile?: CustomerProfile }>>(`${this.API_URL}/auth/profile`)
      .pipe(
        tap(response => {
          if (response.success && response.data) {
            this.storeUser(response.data.user);
            if (response.data.customerProfile) {
              this.storeCustomerProfile(response.data.customerProfile);
            }
            
            this.updateAuthState({
              ...this.authStateSubject.value,
              user: response.data.user,
              customerProfile: response.data.customerProfile || null
            });
          }
        })
      );
  }

  // Update user profile
  updateProfile(profileData: UpdateProfileRequest): Observable<ApiResponse<{ user: User; customerProfile?: CustomerProfile }>> {
    return this.http.put<ApiResponse<{ user: User; customerProfile?: CustomerProfile }>>(`${this.API_URL}/auth/profile`, profileData)
      .pipe(
        tap(response => {
          if (response.success && response.data) {
            this.storeUser(response.data.user);
            if (response.data.customerProfile) {
              this.storeCustomerProfile(response.data.customerProfile);
            }
            
            this.updateAuthState({
              ...this.authStateSubject.value,
              user: response.data.user,
              customerProfile: response.data.customerProfile || null
            });
          }
        })
      );
  }

  // Change password
  changePassword(passwordData: ChangePasswordRequest): Observable<ApiResponse> {
    return this.http.put<ApiResponse>(`${this.API_URL}/auth/change-password`, passwordData);
  }

  // Request password reset
  requestPasswordReset(resetData: PasswordResetRequest): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.API_URL}/auth/request-password-reset`, resetData);
  }

  // Reset password
  resetPassword(resetData: ResetPasswordRequest): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.API_URL}/auth/reset-password`, resetData);
  }

  // Logout user
  logout(): void {
    this.http.post(`${this.API_URL}/auth/logout`, {}).subscribe();
    
    this.clearStorage();
    this.updateAuthState({
      isAuthenticated: false,
      user: null,
      customerProfile: null,
      accessToken: null,
      refreshToken: null,
      isLoading: false,
      error: null
    });
    
    this.router.navigate(['/landing']);
  }

  // Check if user is authenticated
  isAuthenticated(): boolean {
    return this.authStateSubject.value.isAuthenticated;
  }

  // Get current user
  getCurrentUser(): User | null {
    return this.authStateSubject.value.user;
  }

  // Get current customer profile
  getCurrentCustomerProfile(): CustomerProfile | null {
    return this.authStateSubject.value.customerProfile;
  }

  // Get current access token
  getAccessToken(): string | null {
    return this.authStateSubject.value.accessToken;
  }

  // Check if user has specific role
  hasRole(role: string): boolean {
    const user = this.getCurrentUser();
    return user?.role === role;
  }

  // Check if user is admin
  isAdmin(): boolean {
    return this.hasRole('admin');
  }

  // Check if user is staff
  isStaff(): boolean {
    return this.hasRole('staff') || this.isAdmin();
  }

  // Check if user is customer
  isCustomer(): boolean {
    return this.hasRole('customer');
  }

  // Private helper methods
  private handleAuthSuccess(response: AuthResponse): void {
    const { user, customerProfile, tokens } = response.data;
    
    this.storeToken(tokens.accessToken);
    this.storeRefreshToken(tokens.refreshToken);
    this.storeUser(user);
    
    if (customerProfile) {
      this.storeCustomerProfile(customerProfile);
    }

    this.updateAuthState({
      isAuthenticated: true,
      user,
      customerProfile: customerProfile || null,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      isLoading: false,
      error: null
    });

    // Navigate to dashboard
    this.router.navigate(['/dashboard']);
  }

  private updateAuthState(newState: AuthState): void {
    this.authStateSubject.next(newState);
  }

  private setLoading(loading: boolean): void {
    this.updateAuthState({
      ...this.authStateSubject.value,
      isLoading: loading
    });
  }

  private setError(error: string): void {
    this.updateAuthState({
      ...this.authStateSubject.value,
      error,
      isLoading: false
    });
  }

  // Storage methods
  private storeToken(token: string): void {
    localStorage.setItem(this.TOKEN_KEY, token);
  }

  private storeRefreshToken(token: string): void {
    localStorage.setItem(this.REFRESH_TOKEN_KEY, token);
  }

  private storeUser(user: User): void {
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
  }

  private storeCustomerProfile(profile: CustomerProfile): void {
    localStorage.setItem(this.CUSTOMER_PROFILE_KEY, JSON.stringify(profile));
  }

  private getStoredToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  private getStoredRefreshToken(): string | null {
    return localStorage.getItem(this.REFRESH_TOKEN_KEY);
  }

  private getStoredUser(): User | null {
    const userStr = localStorage.getItem(this.USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
  }

  private getStoredCustomerProfile(): CustomerProfile | null {
    const profileStr = localStorage.getItem(this.CUSTOMER_PROFILE_KEY);
    return profileStr ? JSON.parse(profileStr) : null;
  }

  private clearStorage(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.REFRESH_TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    localStorage.removeItem(this.CUSTOMER_PROFILE_KEY);
  }
}
