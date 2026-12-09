import type {
  HerbBatch,
  LabTest,
  ManufacturingRecord,
  TransferEvent,
} from '@/api/types';

export interface HerbVolumeSlice {
  herbName: string;
  totalQuantity: number;
  unit: string;
  batchCount: number;
}

export interface ActivityColumnPoint {
  key: string;
  label: string;
  value: number;
  secondaryValue?: number;
  caption?: string;
}

/** Parses numeric strings returned by Django DecimalFields safely. */
export function parseNumeric(value: string | number | null | undefined): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (!value) return 0;
  const parsed = Number(String(value).replace(/,/g, '').trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Formats quantities concisely for KPI pills and chart labels. */
export function formatCompactMetric(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (Math.abs(value) >= 10_000) {
    return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  if (Number.isInteger(value)) {
    return String(value);
  }
  return value.toFixed(1).replace(/\.0$/, '');
}

/** Sums batch quantities grouped by primary unit. */
export function summarizeBatchVolume(
  batches: HerbBatch[],
  mode: 'quantity' | 'available_quantity' = 'quantity',
): { total: number; unit: string } {
  if (batches.length === 0) return { total: 0, unit: 'kg' };
  const unitCounts = new Map<string, number>();
  for (const b of batches) {
    const u = (b.unit || 'kg').trim();
    unitCounts.set(u, (unitCounts.get(u) ?? 0) + 1);
  }
  let primaryUnit = 'kg';
  let topCount = -1;
  unitCounts.forEach((count, unit) => {
    if (count > topCount) {
      topCount = count;
      primaryUnit = unit;
    }
  });

  let total = 0;
  for (const b of batches) {
    if ((b.unit || 'kg').trim() === primaryUnit) {
      total += parseNumeric(
        mode === 'available_quantity' ? b.available_quantity : b.quantity,
      );
    }
  }
  return { total, unit: primaryUnit };
}

/** Aggregates herb volumes (top N) sorted descending by quantity. */
export function groupHerbsByVolume(
  batches: HerbBatch[],
  mode: 'quantity' | 'available_quantity' = 'quantity',
  limit = 4,
): HerbVolumeSlice[] {
  const map = new Map<string, HerbVolumeSlice>();
  for (const b of batches) {
    const herbName = (b.herb_name || 'Unspecified herb').trim();
    const unit = (b.unit || 'kg').trim();
    const key = `${herbName.toLowerCase()}__${unit.toLowerCase()}`;
    const qty = parseNumeric(
      mode === 'available_quantity' ? b.available_quantity : b.quantity,
    );
    const existing = map.get(key);
    if (existing) {
      existing.totalQuantity += qty;
      existing.batchCount += 1;
    } else {
      map.set(key, {
        herbName,
        totalQuantity: qty,
        unit,
        batchCount: 1,
      });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.totalQuantity - a.totalQuantity)
    .slice(0, limit);
}

/** Aggregates dated items into up to 6 chronological buckets for column graphs. */
export function buildDateActivitySeries(
  items: { date: string | null | undefined; weight?: number }[],
  maxBuckets = 6,
): ActivityColumnPoint[] {
  const buckets = new Map<string, { sortKey: number; label: string; count: number }>();

  for (const item of items) {
    if (!item.date) continue;
    const parsed = new Date(item.date);
    if (Number.isNaN(parsed.getTime())) continue;
    const dayKey = parsed.toISOString().slice(0, 10);
    const label = parsed.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
    });
    const entry = buckets.get(dayKey);
    const inc = item.weight ?? 1;
    if (entry) {
      entry.count += inc;
    } else {
      buckets.set(dayKey, { sortKey: parsed.getTime(), label, count: inc });
    }
  }

  return Array.from(buckets.entries())
    .sort(([, a], [, b]) => a.sortKey - b.sortKey)
    .slice(-maxBuckets)
    .map(([key, item]) => ({
      key,
      label: item.label,
      value: item.count,
      caption: `${item.count} ${item.count === 1 ? 'record' : 'records'}`,
    }));
}

/** Computes Collector transfer volume by date or partner summary. */
export function summarizeCollectorActivity(
  events: TransferEvent[],
  maxBuckets = 6,
): ActivityColumnPoint[] {
  return buildDateActivitySeries(
    events.map((ev) => ({ date: ev.transfer_date || ev.created_at })),
    maxBuckets,
  );
}

/** Summarizes lab tests by test_type for bar breakdown. */
export function groupLabTestsByType(
  tests: LabTest[],
  limit = 4,
): { testType: string; total: number; approved: number; pending: number }[] {
  const map = new Map<
    string,
    { testType: string; total: number; approved: number; pending: number }
  >();
  for (const t of tests) {
    const testType = (t.test_type || 'General Assay').trim();
    const key = testType.toLowerCase();
    const row = map.get(key) ?? {
      testType,
      total: 0,
      approved: 0,
      pending: 0,
    };
    row.total += 1;
    const st = (t.status || '').toUpperCase();
    if (st === 'APPROVED') row.approved += 1;
    if (st === 'PENDING' || st === 'UNDER_TESTING') row.pending += 1;
    map.set(key, row);
  }
  return Array.from(map.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

/** Builds input vs output comparison bars for recent Factory manufacturing runs. */
export function buildManufacturingYieldSeries(
  records: ManufacturingRecord[],
  limit = 5,
): ActivityColumnPoint[] {
  return records.slice(0, limit).map((rec) => {
    const input = parseNumeric(rec.input_quantity);
    const output = parseNumeric(rec.output_quantity);
    const yieldPct = input > 0 ? Math.round((output / input) * 100) : 0;
    const rawName = (rec.product_name || rec.manufacturing_id || 'Run').trim();
    const shortName =
      rawName.length > 10 ? `${rawName.slice(0, 9)}…` : rawName;
    return {
      key: rec.manufacturing_id,
      label: shortName,
      value: output,
      secondaryValue: input,
      caption: `${rawName}: ${formatCompactMetric(output)}/${formatCompactMetric(input)} ${rec.unit} (${yieldPct}% yield)`,
    };
  });
}
