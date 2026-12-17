import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  input,
  viewChild,
} from '@angular/core';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  DoughnutController,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';

export type AbcinChartType = 'bar' | 'line' | 'doughnut';

export interface ChartPoint {
  label: string;
  count: number;
}

/*
 * Registered once, explicitly, rather than importing Chart.js's auto bundle:
 * the auto import pulls in every controller, scale and plugin it ships with,
 * and this app draws bars, lines and doughnuts.
 */
Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Filler,
  Legend,
  Tooltip,
);

/** ABCIN green, then a spread for categorical series. */
const PALETTE = ['#137d40', '#2f9e5b', '#5cb97d', '#86d3a0', '#1d4ed8', '#6366f1', '#b45309', '#be123c'];

/**
 * The app's one chart. Everything that used to be a hand-rolled stack of
 * CSS-height divs renders through here.
 *
 * Keeps the accessibility contract those divs already had, which a bare
 * <canvas> would lose: the canvas is aria-hidden and the figure carries a
 * role="img" label summarising the series, with a visually hidden table
 * underneath so the actual numbers are reachable by a screen reader and by
 * anyone who can't distinguish the colours.
 */
@Component({
  selector: 'app-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="chart" role="img" [attr.aria-label]="summary()">
      <div class="chart__canvas" [style.height.px]="height()">
        <canvas #canvas aria-hidden="true"></canvas>
      </div>

      @if (!points().length) {
        <p class="chart__empty">{{ emptyText() }}</p>
      }

      <table class="sr-only">
        <caption>
          {{ caption() }}
        </caption>
        <thead>
          <tr>
            <th scope="col">{{ categoryLabel() }}</th>
            <th scope="col">{{ valueLabel() }}</th>
          </tr>
        </thead>
        <tbody>
          @for (point of points(); track point.label) {
            <tr>
              <th scope="row">{{ point.label }}</th>
              <td>{{ point.count }}</td>
            </tr>
          }
        </tbody>
      </table>
    </figure>
  `,
  styles: [
    `
      .chart {
        margin: 0;
      }
      .chart__canvas {
        position: relative;
        width: 100%;
      }
      .chart__empty {
        margin: 0;
        padding: 1.5rem 0;
        color: #6b7280;
        font-size: 0.86rem;
        text-align: center;
      }
      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }
    `,
  ],
})
export class ChartComponent implements OnDestroy {
  readonly points = input.required<ChartPoint[]>();
  readonly type = input<AbcinChartType>('bar');
  readonly height = input(260);
  /** What one value means — "players", "₦" and so on. Used in the aria label. */
  readonly valueLabel = input('Count');
  /** What the axis is — "State", "Month". Used in the aria label. */
  readonly categoryLabel = input('Category');
  readonly caption = input('Chart data');
  readonly emptyText = input('Nothing to chart yet.');
  readonly horizontal = input(false);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart: Chart | null = null;

  protected readonly summary = computed(() => {
    const points = this.points();
    if (!points.length) return this.emptyText();

    const total = points.reduce((sum, point) => sum + point.count, 0);
    const top = [...points].sort((a, b) => b.count - a.count).slice(0, 3);

    return (
      `${this.caption()}. ${total} ${this.valueLabel().toLowerCase()} across ` +
      `${points.length} ${points.length === 1 ? 'group' : 'groups'}. ` +
      `Largest: ${top.map((point) => `${point.label} ${point.count}`).join(', ')}.`
    );
  });

  constructor() {
    // Destroy-and-recreate rather than mutating chart.data: the type and axis
    // can change too, and Chart.js has no clean way to swap a controller.
    effect(() => {
      const points = this.points();
      const type = this.type();
      const horizontal = this.horizontal();
      const canvas = this.canvas().nativeElement;

      this.chart?.destroy();
      this.chart = points.length ? new Chart(canvas, this.config(points, type, horizontal)) : null;
    });
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
    this.chart = null;
  }

  private config(points: ChartPoint[], type: AbcinChartType, horizontal: boolean): ChartConfiguration {
    const categorical = type === 'doughnut';

    return {
      type,
      data: {
        labels: points.map((point) => point.label),
        datasets: [
          {
            label: this.valueLabel(),
            data: points.map((point) => point.count),
            backgroundColor: categorical
              ? points.map((_, index) => PALETTE[index % PALETTE.length])
              : type === 'line'
                ? 'rgba(19, 125, 64, 0.14)'
                : PALETTE[0],
            borderColor: PALETTE[0],
            borderWidth: type === 'line' ? 2 : 0,
            borderRadius: type === 'bar' ? 6 : 0,
            fill: type === 'line',
            tension: 0.3,
            pointRadius: type === 'line' ? 3 : 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: horizontal ? 'y' : 'x',
        animation: {duration: 220},
        plugins: {
          // The figure's own aria-label and the table below already say what
          // this is; a canvas legend would just repeat the single series.
          legend: {display: categorical, position: 'right', labels: {boxWidth: 12, font: {size: 11}}},
          tooltip: {intersect: false, mode: 'index'},
        },
        scales: categorical
          ? {}
          : {
              x: {grid: {display: horizontal}, ticks: {autoSkip: true, maxRotation: 0, font: {size: 11}}},
              y: {beginAtZero: true, grid: {color: '#eef2f5'}, ticks: {precision: 0, font: {size: 11}}},
            },
      },
    };
  }
}
