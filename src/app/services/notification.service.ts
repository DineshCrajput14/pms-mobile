import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class NotificationService {

  // NOTE: 'fee-receipts' school ERP ka naam lag raha hai.
  // PMS ka sahi endpoint ho to yahan badal do (jaise 'v1/rent-receipts')
  private apiUrl = environment.apiBasePath + 'v1/fee-receipts';

  constructor(private http: HttpClient) {}

  getRentReceipts(): Observable<any> {
    return this.http.get<any>(this.apiUrl);
  }
}