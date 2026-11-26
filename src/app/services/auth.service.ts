
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map, timeout } from 'rxjs/operators';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AuthService {

  isLoggedIn = false;

  authentication: any = {
    username: '',
    userRoleCode: '',
    token: '',
    session: null,
    controlPanelSettings: {},
    user: {
      id: null,
      name: '',
      mobileNo: null,
      imageUrl: '',
    },
    allowedAppModules: [],
    allowedAppActivities: [],
    organization: {},
  };

  constructor(private http: HttpClient) {
    this.loadSavedLogin();
  }

  // Login API

login(username: string, password: string): Observable<any> {

  const apiUrl = environment.apiBasePath + 'v1/authenticate';

  console.log('Login API URL:', apiUrl);
  console.log('Login request started');

  return this.http.post<any>(apiUrl, {
    username,
    password
  }).pipe(

    timeout(60000),

    map((response: any) => {
      console.log('API SUCCESS:', response);

      const authData = response?.data;
      const token = authData?.token;
      const user = authData?.user;

      if (!token || !user) {
        throw new Error('Invalid login response from server.');
      }

      this.isLoggedIn = true;

      this.authentication = {
        username: user.name || '',
        userRoleCode: user.userRoleCode || '',
        token,
        session: authData.session || null,
        user: {
          id: user.id,
          name: user.name,
          mobileNo: user.mobileNo,
          imageUrl: user.imageUrl,
          userRoleCode: user.userRoleCode
        },
        organization: authData.organization || {},
        allowedAppModules: authData.allowedAppModules || [],
        allowedAppActivities: authData.allowedAppActivities || [],
        controlPanelSettings: authData.controlPanelSettings || {}
      };

      localStorage.setItem('erpLoginData', JSON.stringify({
        id: user.id,
        username: user.name,
        user: this.authentication.user,
        token,
        userRoleCode: user.userRoleCode,
        organization: this.authentication.organization,
        allowedAppActivities: this.authentication.allowedAppActivities,
        allowedAppModules: this.authentication.allowedAppModules,
        controlPanelSettings: this.authentication.controlPanelSettings,
        session: this.authentication.session
      }));

      return response;
    }),

catchError((error) => {
  console.error('API ERROR DETAILS:', JSON.stringify({
    name: error?.name,
    message: error?.message,
    status: error?.status,
    statusText: error?.statusText,
    url: error?.url,
    error: error?.error
  }));

  this.isLoggedIn = false;
  return throwError(() => error);
})

  );
}

  // Load previously saved login
  loadSavedLogin(): void {

    try {

      const savedData = localStorage.getItem('erpLoginData');

      if (!savedData) {
        return;
      }

      const authData = JSON.parse(savedData);

      if (authData?.token && authData?.user) {
        this.updateAuthToken(authData);
        this.isLoggedIn = true;
      }

    } catch (error) {

      localStorage.removeItem('erpLoginData');
      this.isLoggedIn = false;
    }
  }

  // Restore authentication data
  updateAuthToken(response: any): void {

    const user = response.user || {};

    this.authentication = {
      username: user.name || '',
      userRoleCode: user.userRoleCode || response.userRoleCode || '',
      token: response.token || '',
      session: response.session || null,

      user: {
        id: user.id ?? null,
        name: user.name || '',
        mobileNo: user.mobileNo ?? null,
        imageUrl: user.imageUrl || '',
        userRoleCode: user.userRoleCode || response.userRoleCode || '',
      },

      organization: response.organization || {},
      allowedAppModules: response.allowedAppModules || [],
      allowedAppActivities: response.allowedAppActivities || [],
      controlPanelSettings: response.controlPanelSettings || {},
    };
  }

  // Check user role
  isUser(roles: string[]): boolean {
    return roles.includes(this.authentication.userRoleCode);
  }

  // Check module permission
  isModuleAllowed(moduleName: string): boolean {
    return (this.authentication.allowedAppModules || [])
      .includes(moduleName);
  }

  // Check activity permission
  findActivityPermission(
    module: string | string[],
    resource: string,
    activity: string
  ): boolean {

    if (this.authentication.userRoleCode === 'ADMIN') {
      return true;
    }

    if (Array.isArray(module)) {
      return module.some((moduleName) =>
        this.findActivityPermission(moduleName, resource, activity)
      );
    }

    if (!this.isModuleAllowed(module)) {
      return false;
    }

    return (this.authentication.allowedAppActivities || [])
      .includes(`${module}.${resource}.${activity}`);
  }

  // Logout
  logout(): void {

    this.isLoggedIn = false;

    this.authentication = {
      username: '',
      userRoleCode: '',
      token: '',
      session: null,
      controlPanelSettings: {},
      user: {
        id: null,
        name: '',
        mobileNo: null,
        imageUrl: '',
      },
      allowedAppModules: [],
      allowedAppActivities: [],
      organization: {},
    };

    localStorage.removeItem('erpLoginData');
  }
}
