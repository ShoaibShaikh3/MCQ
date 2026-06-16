import { Routes } from '@angular/router';

import { AdminDashboardComponent } from './admin/admin-dashboard.component';
import { ManageStudentsComponent } from './admin/manage-students.component';
import { ManageTeachersComponent } from './admin/manage-teachers.component';
import { LoginComponent } from './auth/login.component';
import { StudentRegisterComponent } from './auth/student-register.component';
import { authGuard, loginPageGuard, roleGuard } from './core/auth.guard';
import { SidebarLayoutComponent } from './layout/sidebar-layout.component';
import { AssignedQuizComponent } from './student/assigned-quiz.component';
import { ResultDetailsComponent } from './student/result-details.component';
import { StudentDashboardComponent } from './student/student-dashboard.component';
import { TakeQuizComponent } from './student/take-quiz.component';
import { ViewResultsComponent } from './student/view-results.component';
import { QuizAttemptDetailsComponent } from './teacher/quiz-attempt-details.component';
import { ManageQuizComponent } from './teacher/manage-quiz.component';
import { ManageReportsComponent } from './teacher/manage-reports.component';
import { ReportStudentQuizzesComponent } from './teacher/report-student-quizzes.component';
import { QuizStatusComponent } from './teacher/quiz-status.component';
import { TeacherDashboardComponent } from './teacher/teacher-dashboard.component';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'auth',
  },
  {
    path: 'auth',
    component: LoginComponent,
    canActivate: [loginPageGuard],
  },
  {
    path: 'register',
    component: StudentRegisterComponent,
    canActivate: [loginPageGuard],
  },
  {
    path: '',
    component: SidebarLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'admin',
        component: AdminDashboardComponent,
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
      },
      {
        path: 'admin/manage-teachers',
        component: ManageTeachersComponent,
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
      },
      {
        path: 'admin/manage-students',
        component: ManageStudentsComponent,
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
      },
      {
        path: 'teacher',
        component: TeacherDashboardComponent,
        canActivate: [roleGuard],
        data: { roles: ['teacher'] },
      },
      {
        path: 'teacher/manage-quiz',
        component: ManageQuizComponent,
        canActivate: [roleGuard],
        data: { roles: ['teacher'] },
      },
      {
        path: 'teacher/manage-reports',
        component: ManageReportsComponent,
        canActivate: [roleGuard],
        data: { roles: ['teacher'] },
      },
      {
        path: 'teacher/manage-reports/:studentId/quizzes',
        component: ReportStudentQuizzesComponent,
        canActivate: [roleGuard],
        data: { roles: ['teacher'] },
      },
      {
        path: 'teacher/quizzes/:quizId/status',
        component: QuizStatusComponent,
        canActivate: [roleGuard],
        data: { roles: ['teacher'] },
      },
      {
        path: 'teacher/quizzes/:quizId/students/:studentId/attempt-details',
        component: QuizAttemptDetailsComponent,
        canActivate: [roleGuard],
        data: { roles: ['teacher'] },
      },
      {
        path: 'student',
        component: StudentDashboardComponent,
        canActivate: [roleGuard],
        data: { roles: ['student'] },
      },
      {
        path: 'student/assigned-quiz',
        component: AssignedQuizComponent,
        canActivate: [roleGuard],
        data: { roles: ['student'] },
      },
      {
        path: 'student/quiz/:quizId/take',
        component: TakeQuizComponent,
        canActivate: [roleGuard],
        data: { roles: ['student'] },
      },
      {
        path: 'student/results',
        component: ViewResultsComponent,
        canActivate: [roleGuard],
        data: { roles: ['student'] },
      },
      {
        path: 'student/results/:attemptId',
        component: ResultDetailsComponent,
        canActivate: [roleGuard],
        data: { roles: ['student'] },
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
