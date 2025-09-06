import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { LoadingService } from './core/services/loading.service';
import { AuthService } from './core/services/auth.service';
import { NotificationService } from './core/services/notification.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    MatProgressSpinnerModule
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  title = 'Coffee Shop Management';

  constructor(
    public loadingService: LoadingService,
    private authService: AuthService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    // Initialize app
    this.initializeApp();
  }

  private initializeApp(): void {
    // Check if user is already authenticated
    this.authService.initializeAuth();
    
    // Show welcome notification if needed
    if (this.authService.isAuthenticated()) {
      const user = this.authService.getCurrentUser();
      if (user) {
        this.notificationService.showSuccess(
          `ยินดีต้อนรับ, ${user.firstName || user.username}!`
        );
      }
    }
  }
}
