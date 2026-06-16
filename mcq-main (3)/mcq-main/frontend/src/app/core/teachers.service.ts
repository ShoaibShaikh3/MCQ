import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Teacher {
  id: number;
  username: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  role: 'teacher';
}

export interface CreateTeacherRequest {
  username: string;
  first_name: string;
  last_name: string;
  email: string;
}

@Injectable({
  providedIn: 'root',
})
export class TeachersService {
  private readonly apiBaseUrl = 'http://localhost:8000';

  constructor(private readonly http: HttpClient) {}

  getTeachers(): Observable<Teacher[]> {
    return this.http.get<Teacher[]>(`${this.apiBaseUrl}/teachers`);
  }

  createTeacher(payload: CreateTeacherRequest): Observable<Teacher> {
    return this.http.post<Teacher>(`${this.apiBaseUrl}/admin/teachers`, payload);
  }
}
