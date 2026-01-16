import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgApexchartsModule } from 'ng-apexcharts';
import { KpiMetric } from './core/dashboard.model';

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  imports: [CommonModule, NgApexchartsModule],
  template: `
    <div class="kpi-content">
        <div class="kpi-icon" *ngIf="metric.icon" [ngClass]="metric.color || 'blue'">
            {{ metric.icon }}
        </div>

        <div class="kpi-info">
            <span class="kpi-label">{{ metric.title || metric.label }}</span>
            <div class="kpi-value-row">
                <span class="kpi-value">{{ metric.value }}</span>
                
                <span *ngIf="metric.trendPercentage !== undefined" 
                      class="badge" 
                      [ngClass]="metric.isPositive ? 'positive' : 'negative'">
                    {{ metric.isPositive ? '↑' : '↓' }} {{ metric.trendPercentage }}%
                </span>
            </div>
        </div>

        <div class="kpi-chart" *ngIf="chartOptions && metric.sparklineData">
            <apx-chart
                [series]="chartOptions.series"
                [chart]="chartOptions.chart"
                [stroke]="chartOptions.stroke"
                [tooltip]="chartOptions.tooltip"
                [colors]="chartOptions.colors"
                [fill]="chartOptions.fill">
            </apx-chart>
        </div>
    </div>
  `,
  styles: [`
    .kpi-content { display: flex; align-items: center; gap: 15px; padding: 5px; }
    .kpi-icon { width: 48px; height: 48px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 1.5rem; background: #f1f5f9; }
    .kpi-icon.blue { background: #eff6ff; color: #2563eb; }
    .kpi-icon.indigo { background: #eef2ff; color: #4f46e5; }
    .kpi-icon.green { background: #f0fdf4; color: #16a34a; }
    .kpi-icon.orange { background: #fff7ed; color: #ea580c; }
    
    .kpi-info { display: flex; flex-direction: column; flex: 1; }
    .kpi-label { font-size: 0.85rem; color: #64748b; font-weight: 500; }
    .kpi-value-row { display: flex; align-items: center; gap: 8px; }
    .kpi-value { font-size: 1.25rem; font-weight: 700; color: #0f172a; }
    
    .badge { padding: 2px 6px; border-radius: 4px; font-size: 0.75rem; font-weight: 600; }
    .badge.positive { background: #dcfce7; color: #166534; }
    .badge.negative { background: #fee2e2; color: #991b1b; }
    
    .kpi-chart { width: 80px; height: 40px; }
  `]
})
export class KpiCardComponent implements OnChanges {
  @Input() metric!: KpiMetric;
  
  // 🔥 FIXED: Changed type to 'any' to allow dot notation without index signature errors
  public chartOptions: any;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['metric'] && this.metric && this.metric.sparklineData) {
      this.initChart();
    }
  }

  initChart() {
    this.chartOptions = {
      series: [{ name: "Trend", data: this.metric.sparklineData }],
      chart: { type: "area", height: 40, sparkline: { enabled: true } },
      stroke: { curve: 'smooth', width: 2 },
      fill: { type: "gradient", gradient: { shadeIntensity: 1, opacityFrom: 0.4, opacityTo: 0.1, stops: [0, 100] } },
      colors: this.metric.isPositive ? ['#10b981'] : ['#ef4444'],
      tooltip: { fixed: { enabled: false }, x: { show: false }, y: { title: { formatter: () => '' } }, marker: { show: false } }
    };
  }
}