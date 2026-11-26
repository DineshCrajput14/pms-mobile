import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
  IonContent,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
  IonSpinner
} from '@ionic/angular';

import { AlertController } from '@ionic/angular';

import { Subscription, interval } from 'rxjs';
import { finalize } from 'rxjs/operators';

import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';
import { StandardReportsService } from '../services/standard-reports.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonSpinner
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit, OnDestroy {

  private readonly POLL_INTERVAL_MS = 120000; // 2 minutes
  private readonly CHANNEL_ID = 'rent-receipts';
  private readonly MAX_RECENT = 50;

  private pollingSubscription?: Subscription;

  // Pehle se dekhe hue receipt IDs
  private seenReceiptIds = new Set<string>();

  // Pehli successful API response sirf baseline hoga
  private isFirstLoad = true;

  // Ek time par ek hi API request
  private isCheckingReceipts = false;

  // Alert already open ho to naya alert na khule
  private isAlertOpen = false;

  // Alert open hone ke time aaye receipts yahan jama honge
  private pendingReceipts: any[] = [];

  // ===== Receipt UI state =====
  latestReceipt: any = null;
  recentReceipts: any[] = [];
  lastChecked: Date | null = null;
  loadError = false;

  // Kaunsi receipts ki details khuli hain
  private expandedIds = new Set<string>();

  // ===== Reports list (card dabane par full page khulta hai) =====
  reports = [
    {
      code: 'outstanding',
      icon: '⚠️',
      title: 'Outstanding Report',
      desc: 'View tenant outstanding dues and balances.'
    },
    {
      code: 'occupancy-report',
      icon: '🏢',
      title: 'Occupancy Report',
      desc: 'View occupied, vacant and maintenance units.'
    },
    {
      code: 'monthly-rent-register',
      icon: '🧾',
      title: 'Rent Register',
      desc: 'View rent collection and receipt details.'
    }
  ];

  // ===== Outstanding report (dashboard ke andar, ▼ / ▲) =====
  outstandingTitle = 'Outstanding Report';
  outstandingOpen = false;
  outstandingLoaded = false;
  outstandingLoading = false;
  outstandingError = '';
  outstandingData: any[] = [];

  constructor(
    public authService: AuthService,
    private router: Router,
    private notificationService: NotificationService,
    private reportsService: StandardReportsService,
    private alertController: AlertController,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    console.log('Receipt monitoring initialized.');

    await this.setupNotifications();

    // Pehli baar turant check (baseline + current receipt)
    this.checkReceipts();

    // Har 2 minute me check
    this.pollingSubscription = interval(this.POLL_INTERVAL_MS).subscribe(() => {
      console.log('Checking new rent receipts...');
      this.checkReceipts();
    });
  }

  ngOnDestroy(): void {
    this.pollingSubscription?.unsubscribe();
  }

  // Screen refresh (API callbacks ke baad)
  private refresh(): void {
    try {
      this.cdr.detectChanges();
    } catch {
      // view destroy ho chuka ho to ignore
    }
  }

  get userName(): string {
    return this.authService.authentication?.user?.name || 'User';
  }

  get userRole(): string {
    return this.authService.authentication?.userRoleCode || 'STAFF';
  }

  logout(): void {
    this.pollingSubscription?.unsubscribe();
    this.authService.logout();
    this.router.navigate(['/home']);
  }

  // ===== Notification permission aur channel =====
  private async setupNotifications(): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        await LocalNotifications.requestPermissions();
      }

      await LocalNotifications.createChannel({
        id: this.CHANNEL_ID,
        name: 'Rent Receipts',
        description: 'New rent receipt alerts',
        importance: 5,
        visibility: 1,
        vibration: true
      });
    } catch (e) {
      console.error('Notification setup failed:', e);
    }
  }

  // ===== Naye rent receipts check karo =====
  checkReceipts(): void {

    if (this.isCheckingReceipts) {
      return;
    }

    this.isCheckingReceipts = true;

    this.notificationService.getRentReceipts()
      .pipe(finalize(() => (this.isCheckingReceipts = false)))
      .subscribe({

        next: (response: any) => {

          const receipts: any[] = response?.rentReceipts;

          if (!Array.isArray(receipts)) {
            console.warn('rentReceipts array nahi mila. Response:', response);
            this.loadError = true;
            this.refresh();
            return;
          }

          this.loadError = false;
          this.lastChecked = new Date();

          const sorted = [...receipts].sort((a, b) => Number(b.id) - Number(a.id));
          this.latestReceipt = sorted[0] || null;

          if (this.isFirstLoad) {
            receipts.forEach(r => this.seenReceiptIds.add(String(r.id)));
            this.isFirstLoad = false;
            console.log('Receipt monitoring started. Baseline:', receipts.length);
            this.refresh();
            return;
          }

          const newReceipts = sorted.filter(r => !this.seenReceiptIds.has(String(r.id)));

          if (newReceipts.length > 0) {
            console.log('New receipts found:', newReceipts);

            newReceipts.forEach(r => this.seenReceiptIds.add(String(r.id)));

            this.recentReceipts = [...newReceipts, ...this.recentReceipts].slice(0, this.MAX_RECENT);

            this.showReceiptNotification(newReceipts);
          }

          this.refresh();
        },

        error: (error) => {
          this.loadError = true;
          console.error('Receipt checking failed:', error);
          this.refresh();
        }
      });
  }

  // ===== Notification: status bar (mobile) + popup (queue ke saath) =====
  async showReceiptNotification(receipts: any[]): Promise<void> {

    if (Capacitor.isNativePlatform()) {
      try {
        const baseId = Date.now() % 2000000000;

        await LocalNotifications.schedule({
          notifications: receipts.map((r, i) => ({
            id: baseId + i,
            title: 'New Rent Receipt Generated!',
            body: `Receipt No: ${this.getReceiptNo(r)} | ${this.getName(r)} | ${this.formatAmount(r)}`,
            channelId: this.CHANNEL_ID
          }))
        });
      } catch (e) {
        console.error('Local notification failed:', e);
      }
    }

    await this.showReceiptPopup(receipts);
  }

  private async showReceiptPopup(receipts: any[]): Promise<void> {

    if (this.isAlertOpen) {
      this.pendingReceipts = [...receipts, ...this.pendingReceipts];
      return;
    }

    this.isAlertOpen = true;

    const lines = receipts.map(r =>
      `Receipt No: ${this.getReceiptNo(r)} | Amount: ${this.formatAmount(r)}`
    );

    const alert = await this.alertController.create({
      header: 'New Rent Receipt Generated!',
      message: lines.join('\n'),
      cssClass: 'receipt-alert',
      buttons: [{ text: 'OK', role: 'confirm' }]
    });

    await alert.present();
    await alert.onDidDismiss();

    this.isAlertOpen = false;

    if (this.pendingReceipts.length > 0) {
      const queued = this.pendingReceipts;
      this.pendingReceipts = [];
      this.showReceiptPopup(queued);
    }
  }

  // ===== Expand / collapse (▼ / ▲) =====
  toggle(r: any): void {
    const key = String(r.id);
    if (this.expandedIds.has(key)) {
      this.expandedIds.delete(key);
    } else {
      this.expandedIds.add(key);
    }
  }

  isExpanded(r: any): boolean {
    return this.expandedIds.has(String(r.id));
  }

  trackById(_: number, r: any): string {
    return String(r.id);
  }

  // ===== Outstanding report: ▼ dabane par load, ▲ dabane par band =====
  toggleOutstanding(): void {
    this.outstandingOpen = !this.outstandingOpen;

    // Pehli baar kholne par hi API call
    if (this.outstandingOpen && !this.outstandingLoaded) {
      this.loadOutstanding();
    }
  }

  loadOutstanding(): void {
    this.outstandingLoading = true;
    this.outstandingError = '';
    this.refresh();

    this.reportsService.getReportData('outstanding').subscribe({
      next: (response: any) => {
        console.log('Outstanding Response:', response);

        this.outstandingData = response?.report || [];
        this.outstandingLoaded = true;
        this.outstandingLoading = false;
        this.refresh();
      },
      error: (error) => {
        console.error('Outstanding Error:', error);

        this.outstandingLoading = false;
        this.outstandingError = error?.error?.message || 'Unable to load report.';
        this.refresh();
      }
    });
  }

  getTotal(field: string): number {
    return this.outstandingData.reduce(
      (total, item) => total + (Number(item?.[field]) || 0),
      0
    );
  }

  // ===== Display helpers =====
  getReceiptNo(r: any): string {
    return String(r?.receiptNo ?? r?.id ?? '-');
  }

  getName(r: any): string {
    return r?.tenantName || r?.payerName || r?.studentName || r?.name || r?.customerName || '-';
  }

  formatAmount(r: any): string {
    const raw = r?.receivedAmount ?? r?.amount;
    if (raw === null || raw === undefined || raw === '') {
      return 'N/A';
    }
    const n = Number(raw);
    return isNaN(n) ? String(raw) : '₹ ' + n.toLocaleString('en-IN');
  }

  detailEntries(r: any): { label: string; value: string }[] {
    return Object.entries(r || {})
      .filter(([, v]) => v !== null && v !== undefined && v !== '' && typeof v !== 'object')
      .map(([k, v]) => ({ label: this.prettify(k), value: String(v) }));
  }

  private prettify(key: string): string {
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/[_-]/g, ' ')
      .replace(/^./, c => c.toUpperCase())
      .trim();
  }

  // ===== Test functions =====
  async testAlert(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Test',
      message: 'Receipt No: TEST-1 | Amount: 100',
      buttons: ['OK']
    });
    await alert.present();
  }

  async testNotification(): Promise<void> {
    await this.showReceiptNotification([
      { id: 'TEST', receiptNo: 'TEST-1', receivedAmount: 100 }
    ]);
  }

  testLatestReceipt(): void {
    this.notificationService.getRentReceipts().subscribe({
      next: (response: any) => {
        const receipts: any[] = response?.rentReceipts;

        if (!Array.isArray(receipts) || receipts.length === 0) {
          console.warn('rentReceipts nahi mila. Response:', response);
          return;
        }

        const latest = [...receipts].sort((a, b) => Number(b.id) - Number(a.id))[0];
        console.log('Latest receipt from API:', latest);
        this.showReceiptNotification([latest]);
      },
      error: (e) => console.error('API failed:', e)
    });
  }

  testReceiptAPI(): void {
    this.checkReceipts();
  }

  // Full report page kholo (route param: reportCode)
  openReport(reportCode: string): void {
    this.router.navigate(['/reports', reportCode]);
  }
}