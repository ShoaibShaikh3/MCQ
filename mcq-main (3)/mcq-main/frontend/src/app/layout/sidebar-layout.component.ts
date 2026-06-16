import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ChangePasswordDialogComponent } from '../auth/change-password-dialog.component';
import { AuthService } from '../core/auth.service';

interface SidebarItem {
  label: string;
  route?: string;
}

@Component({
  selector: 'app-sidebar-layout',
  standalone: true,
  imports: [
    MatSidenavModule,
    MatToolbarModule,
    MatIconModule,
    MatListModule,
    MatMenuModule,
    MatButtonModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  template: `
    <mat-sidenav-container class="layout-container">
      <mat-sidenav mode="side" opened class="sidebar">
        <div class="brand">Testify</div>
        <div class="menu-title">Navigation</div>

        <mat-nav-list class="nav-list">
          @for (item of sidebarItems; track item.label) {
            @if (item.route) {
              <a
                mat-list-item
                class="nav-item"
                [routerLink]="item.route"
                routerLinkActive="active-link"
                [routerLinkActiveOptions]="{ exact: true }"
              >
                <span class="label">{{ item.label }}</span>
              </a>
            } @else {
              <div mat-list-item class="nav-item static-option">
                <span class="label">{{ item.label }}</span>
              </div>
            }
          }
          <div mat-list-item [matMenuTriggerFor]="userMenu" class="nav-item static-option">
            <span class="label">Settings</span>
          </div>
        </mat-nav-list>
      </mat-sidenav>

      <mat-sidenav-content>
        <mat-toolbar class="topbar" color="primary">
          <span>{{ roleLabel }} Dashboard</span>
          <span class="spacer"></span>
          <button mat-icon-button type="button" [matMenuTriggerFor]="userMenu" aria-label="User menu">
            <mat-icon>account_circle</mat-icon>
          </button>
        </mat-toolbar>
        <mat-menu #userMenu="matMenu" xPosition="before">
          <button mat-menu-item type="button" (click)="openChangePasswordDialog()">
            Change Password
          </button>
          <button mat-menu-item type="button">Update Profile</button>
          <button mat-menu-item type="button" (click)="logout()">Logout</button>
        </mat-menu>
        <div class="content-wrap">
          <router-outlet></router-outlet>
        </div>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [
    `
      .layout-container {
        min-height: 100vh;
        background: transparent;
      }

      .sidebar {
        width: 240px;
        padding: 20px 0 0;
        display: flex;
        flex-direction: column;
        height: 100%;
        gap: 12px;
        background: linear-gradient(
          180deg,
          rgba(255, 255, 255, 0.09) 0%,
          rgba(255, 255, 255, 0.04) 100%
        );
        border-right: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 0;
        backdrop-filter: blur(10px);
        box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.06);
      }

      .brand {
        font-size: 1.05rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        padding: 0 12px;
        color: #e8edff;
      }

      .menu-title {
        margin: 10px 0 6px;
        padding: 0 12px;
        font-size: 0.74rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: rgba(226, 233, 255, 0.62);
      }

      .nav-list {
        padding: 0;
      }

      .sidebar-footer {
        margin-top: auto;
        padding-bottom: 10px;
      }

      .nav-item {
        min-height: 44px;
        margin: 0 !important;
        padding: 0 12px !important;
        display: flex;
        align-items: center;
        border-radius: 0;
        border-left: 3px solid transparent;
        color: rgba(232, 237, 255, 0.9);
        transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
      }

      .nav-item:hover {
        background: rgba(255, 255, 255, 0.06);
      }

      .active-link {
        background: linear-gradient(90deg, rgba(113, 130, 255, 0.32), rgba(113, 130, 255, 0.08));
        border-left-color: #9bb6ff;
        color: #ffffff;
      }

      .label {
        font-size: 0.95rem;
        font-weight: 500;
      }

      .sidebar ::ng-deep .mat-mdc-list-item,
      .sidebar ::ng-deep .mdc-list-item {
        width: 100%;
        border-radius: 0;
      }

      .sidebar ::ng-deep .mdc-list-item__content {
        display: flex;
        align-items: center;
      }

      .static-option {
        text-align: left;
        opacity: 0.86;
        cursor: default;
      }

      .settings-item {
        width: 100%;
      }

      .content-wrap {
        min-height: calc(100vh - 64px);
        padding: 18px;
      }

      .topbar {
        position: sticky;
        top: 0;
        z-index: 5;
        border-bottom: 1px solid rgba(255, 255, 255, 0.12);
        background: linear-gradient(
          90deg,
          rgba(97, 113, 240, 0.38) 0%,
          rgba(57, 71, 168, 0.3) 42%,
          rgba(135, 76, 214, 0.36) 100%
        );
        backdrop-filter: blur(8px);
      }

      .topbar span:first-child {
        font-weight: 600;
        letter-spacing: 0.02em;
      }

      .spacer {
        flex: 1;
      }

      @media (max-width: 900px) {
        .sidebar {
          width: 200px;
        }
      }
    `,
  ],
})
export class SidebarLayoutComponent {
  constructor(
    private readonly authService: AuthService,
    private readonly dialog: MatDialog,
    private readonly router: Router,
  ) {}

  get sidebarItems(): SidebarItem[] {
    const role = this.authService.getRole() ?? 'student';
    const dashboardPath = this.authService.getRedirectPathForRole(role);

    if (role === 'admin') {
      return [
        { label: 'Dashboard', route: dashboardPath },
        { label: 'Manage Teachers', route: '/admin/manage-teachers' },
        { label: 'Manage Students', route: '/admin/manage-students' },
      ];
    }

    if (role === 'teacher') {
      return [
        { label: 'Dashboard', route: dashboardPath },
        { label: 'Manage Quiz', route: '/teacher/manage-quiz' },
        { label: 'Manage Reports', route: '/teacher/manage-reports' },
      ];
    }

    return [
      { label: 'Dashboard', route: dashboardPath },
      { label: 'Assigned Quiz', route: '/student/assigned-quiz' },
      { label: 'View Results', route: '/student/results' },
    ];
  }

  get roleLabel(): string {
    const role = this.authService.getRole();
    if (role === 'admin') {
      return 'Admin';
    }
    if (role === 'teacher') {
      return 'Teacher';
    }
    return 'Student';
  }

  logout(): void {
    this.authService.logout();
    this.router.navigateByUrl('/auth');
  }

  openChangePasswordDialog(): void {
    this.dialog.open(ChangePasswordDialogComponent, {
      width: '460px',
      maxWidth: '92vw',
      disableClose: true,
    });
  }
}
