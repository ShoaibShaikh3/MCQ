import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface Student {
  id: number;
  username: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  role: 'student';
}

@Injectable({
  providedIn: 'root',
})
export class StudentsService {
  private readonly apiBaseUrl = 'http://localhost:8000';

  constructor(private readonly http: HttpClient) {}

  getStudents(): Observable<Student[]> {
    return this.http.get<Student[]>(`${this.apiBaseUrl}/admin/students`);
  }

  deleteStudent(studentId: number): Observable<void> {
    return this.http
      .delete<{ message: string }>(`${this.apiBaseUrl}/admin/students/${studentId}`)
      .pipe(map(() => void 0));
  }
}
