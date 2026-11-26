
import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {

  const loginData = localStorage.getItem('erpLoginData');

  if (!loginData) {
    return next(req);
  }

  try {
    const authentication = JSON.parse(loginData);
    const token = authentication?.data?.token || authentication?.token;

    if (token) {
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    }

  } catch (error) {
    console.error('Unable to read authentication token:', error);
  }

  return next(req);
};
