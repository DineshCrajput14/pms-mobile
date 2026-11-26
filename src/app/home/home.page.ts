
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular';
import { AuthService } from '../services/auth.service';
import { finalize } from 'rxjs/operators';
import { Router } from '@angular/router';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent
  ],
})
export class HomePage {

  login = {
    username: '',
    password: ''
  };

  showPassword = false;
  isLoading = false;
  reasonMessage = '';
  isLoginSuccess = false;

 constructor(
  private authService: AuthService,
  private router: Router
) {}

  onClickShowPassword() {
    this.showPassword = !this.showPassword;
  }

onLoginClick() {

  this.reasonMessage = '';
  this.isLoginSuccess = false;

  if (!this.login.username.trim()) {
    this.reasonMessage = 'Please enter email or username.';
    return;
  }

  if (!this.login.password) {
    this.reasonMessage = 'Please enter your password.';
    return;
  }

  this.isLoading = true;

  this.authService.login(
    this.login.username.trim(),
    this.login.password
  ).pipe(
    finalize(() => {
      this.isLoading = false;
    })
  ).subscribe({

    next: (response) => {
      console.log('Login Response:', response);

      const user = response?.data?.user;
      const token = response?.data?.token;

      if (response?.success && user && token) {

        const role = user.userRoleCode?.trim().toUpperCase();

        console.log('Logged-in User:', user.name);
        console.log('Logged-in Role:', role);

        if (role === 'TENANT') {
          this.router.navigate(['/tenant-dashboard']);
        }
        else if (role === 'ADMIN' || role === 'STAFF') {
          this.router.navigate(['/dashboard']);
        }
        else {
          this.isLoginSuccess = false;
          this.reasonMessage = 'User role is not authorized: ' + role;
        }

      } else {
        this.reasonMessage = 'Invalid login response from server.';
      }
    },

    error: (error) => {
      this.isLoginSuccess = false;
      this.reasonMessage =
        error?.message || 'Login failed. Please try again.';

      console.error('Login Error:', error);
    }

  });
}

}
