import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ChangeDetectorRef } from '@angular/core';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton,
  IonContent,
  IonSpinner,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
} from '@ionic/angular';

import { StandardReportsService } from '../services/standard-reports.service';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    CommonModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonSpinner,
    IonCard,
     IonCardContent,
  ],
  templateUrl: './reports.page.html',
  styleUrls: ['./reports.page.scss'],
})
export class ReportsPage implements OnInit {
  reportCode = '';
  reportTitle = 'Report';
  reportData: any[] = [];
  months: any[] = [];
  isLoading = false;
  errorMessage = '';

  constructor(
    private route: ActivatedRoute,
    private reportsService: StandardReportsService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      this.reportCode = params.get('reportCode') || '';
      this.setReportTitle();
      this.loadReport();
    });
  }

  setReportTitle(): void {
    const titles: { [key: string]: string } = {
      outstanding: 'Outstanding Report',
      'occupancy-report': 'Occupancy Report',
      'monthly-rent-register': 'Rent Register',
    };

    this.reportTitle = titles[this.reportCode] || 'Report';
  }


getTotal(field: string): number {
  return this.reportData.reduce(
    (total, item) => total + (Number(item[field]) || 0),
    0
  );
}


loadReport(): void {
  this.isLoading = true;
  this.errorMessage = '';
  this.cdr.detectChanges();

  this.reportsService.getReportData(this.reportCode).subscribe({
    next: (response: any) => {
      console.log('Report Response:', response);

      this.reportData = response?.report || [];
      this.months = response?.months || [];

      this.isLoading = false;
      this.cdr.detectChanges();

      console.log('Report Data:', this.reportData);
    },
    error: (error) => {
      console.error('Report Error:', error);

      this.isLoading = false;
      this.errorMessage =
        error?.error?.message || 'Unable to load report.';

      this.cdr.detectChanges();
    }
  });
}
}
