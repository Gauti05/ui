import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgApexchartsModule } from 'ng-apexcharts';
import { KpiCardComponent } from '../../kpi-card.component';
import { Order, DashboardData } from '../../core/dashboard.model';

@Component({
  selector: 'app-dashboard-overview',
  standalone: true,
  imports: [CommonModule, FormsModule, NgApexchartsModule, KpiCardComponent],
  templateUrl: './dashboard-overview.component.html',
  styleUrls: ['./dashboard-overview.component.css']
})
export class DashboardOverviewComponent implements OnChanges {
  @Input() dashboardData: DashboardData | null = null;
  @Input() recentOrders: Order[] = [];
  @Input() mainChartOptions: any;
  @Input() donutChartOptions: any;
  @Input() isLoading: boolean = false;
  
  // --- PAGINATION INPUTS ---
  @Input() currentPage: number = 1;
  @Input() itemsPerPage: number = 5;
  @Input() totalItems: number = 0; 
  @Input() isLastPage: boolean = false; 
  
  // --- FILTER INPUTS ---
  @Input() searchText: string = '';
  @Input() showFilters: boolean = false;
  @Input() filterStatus: string = '';
  @Input() filterMethod: string = '';
  @Input() filterLocation: string = '';
  @Input() selectedChartFilter: string = 'Daily';

  // --- OUTPUTS ---
  @Output() searchChange = new EventEmitter<string>();
  @Output() pageChange = new EventEmitter<number>();
  @Output() itemsPerPageChange = new EventEmitter<number>(); 
  @Output() toggleFilters = new EventEmitter<Event>();
  @Output() addDummyData = new EventEmitter<void>();
  @Output() resetFilters = new EventEmitter<void>();
  @Output() chartFilterChange = new EventEmitter<string>();

  uniqueStatuses = ['Completed', 'Processing', 'Failed'];
  uniqueMethods = ['Card', 'Cash', 'Online'];
  uniqueLocations = ['New York HQ', 'London Store', 'Online'];
  rowOptions = [5, 10, 20, 50];

  // Internal state for the input box
  public tempPage: number = 1;

  ngOnChanges(changes: SimpleChanges) {
    // When parent updates page (e.g. via Next button), update the input box
    if (changes['currentPage']) {
      this.tempPage = this.currentPage;
    }
  }

  trackByOrderId(index: number, order: Order): string { return order.id; }
  trackByKpi(index: number, kpi: any): string { return kpi.label; }

  get totalPages(): number {
      return this.itemsPerPage > 0 ? Math.ceil(this.totalItems / this.itemsPerPage) : 0;
  }

  onChartFilterChange() { this.chartFilterChange.emit(this.selectedChartFilter); }
  onRowsChange() { this.itemsPerPageChange.emit(this.itemsPerPage); }

  // Called when "Go" is clicked
  goToPage() {
    if (this.tempPage >= 1 && this.tempPage <= this.totalPages) {
        // Emit the TARGET page number directly
        this.pageChange.emit(this.tempPage);
    } else {
        // Reset if invalid
        this.tempPage = this.currentPage;
    }
  }
}