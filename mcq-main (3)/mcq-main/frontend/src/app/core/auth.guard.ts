import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService, UserRole } from './auth.service';

export const loginPageGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return true;
  }

  const role = authService.getRole();
  if (!role) {
    authService.logout();
    return router.createUrlTree(['/auth']);
  }

  return router.createUrlTree([authService.getRedirectPathForRole(role)]);
};

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree(['/auth']);
};

export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return router.createUrlTree(['/auth']);
  }

  const allowedRoles = (route.data['roles'] as UserRole[] | undefined) ?? [];
  const role = authService.getRole();

  if (role && allowedRoles.includes(role)) {
    return true;
  }

  if (role) {
    return router.createUrlTree([authService.getRedirectPathForRole(role)]);
  }

  authService.logout();
  return router.createUrlTree(['/auth']);
};

export const rootRedirectGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return router.createUrlTree(['/auth']);
  }

  const role = authService.getRole();
  if (!role) {
    authService.logout();
    return router.createUrlTree(['/auth']);
  }

  return router.createUrlTree([authService.getRedirectPathForRole(role)]);
};
