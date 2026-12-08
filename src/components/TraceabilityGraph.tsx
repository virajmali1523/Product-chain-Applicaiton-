import {
  Beaker,
  ChevronRight,
  Factory,
  PackageCheck,
  Sprout,
  Truck,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { BatchHistoryEvent } from '@/api/farmer';
import type { LabMeasurement } from '@/api/types';
import {
  Card,
  KeyValueRow,
  ModalSafeView,
  StatusBadge,
} from '@/components/ui';
import { formatStatusLabel } from '@/constants/status';
import { Palette, Radii } from '@/constants/theme';
import { formatDate, formatQuantity } from '@/utils/format';

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString();
}

interface StagePresentation {
  title: string;
  subtitle: string;
  timestamp: string;
  iconBg: string;
  iconColor: string;
  kindLabel: string;
  icon: typeof Sprout;
}

function presentStage(event: BatchHistoryEvent, index: number): StagePresentation {
  const kind = String(event.event_type || '').toUpperCase();

  if (kind === 'BATCH_REGISTERED') {
    const loc = [event.village, event.district, event.state]
      .filter(Boolean)
      .join(', ');
    return {
      title: 'Harvest Registered',
      subtitle:
        [event.farmer_name, loc].filter(Boolean).join(' · ') ||
        String(event.herb_name || `Stage ${index + 1}`),
      timestamp: formatDate(event.collection_date || event.occurred_at || ''),
      iconBg: Palette.greenBg,
      iconColor: Palette.forest,
      kindLabel: 'Origin',
      icon: Sprout,
    };
  }

  if (kind === 'TRANSFER') {
    const route =
      event.from_party_name || event.to_party_name
        ? `${event.from_party_name || 'Sender'} → ${event.to_party_name || 'Recipient'}`
        : String(event.transfer_location || 'Custody handover');
    return {
      title: 'Custody Transfer',
      subtitle: route,
      timestamp: formatDate(event.transfer_date || event.occurred_at || ''),
      iconBg: Palette.amberBg,
      iconColor: Palette.amber,
      kindLabel: 'Custody',
      icon: Truck,
    };
  }

  if (kind === 'LAB_TEST') {
    return {
      title: 'Laboratory Quality Test',
      subtitle:
        [event.lab_name, event.test_type].filter(Boolean).join(' · ') ||
        'Laboratory analysis',
      timestamp: formatDate(event.test_date || event.occurred_at || ''),
      iconBg: Palette.blueBg,
      iconColor: Palette.blue,
      kindLabel: 'Quality QA',
      icon: Beaker,
    };
  }

  if (kind === 'MANUFACTURING') {
    return {
      title: 'Manufacturing Run',
      subtitle:
        [event.factory_name, event.product_name]
          .filter(Boolean)
          .join(' · ') || 'Factory processing',
      timestamp: formatDate(event.manufacturing_date || event.occurred_at || ''),
      iconBg: '#EFE9FB',
      iconColor: '#6D28D9',
      kindLabel: 'Processing',
      icon: Factory,
    };
  }

  if (kind === 'PRODUCT') {
    return {
      title: 'Finished Product',
      subtitle:
        [event.product_name, event.batch_number ? `Batch ${event.batch_number}` : '']
          .filter(Boolean)
          .join(' · ') || 'Packaged unit',
      timestamp: formatDate(event.manufacture_date || event.occurred_at || ''),
      iconBg: Palette.greenBg,
      iconColor: Palette.forest,
      kindLabel: 'Product',
      icon: PackageCheck,
    };
  }

  return {
    title: formatStatusLabel(kind || 'Supply Event'),
    subtitle: String(
      event.from_party_name ||
        event.lab_name ||
        event.factory_name ||
        event.remarks ||
        'Recorded event',
    ),
    timestamp: formatDate(event.occurred_at || event.created_at || ''),
    iconBg: Palette.surfaceMuted,
    iconColor: Palette.forest,
    kindLabel: 'Event',
    icon: Sprout,
  };
}

/**
 * Interactive visual supply-chain traceability graph.
 * Tapping any node opens the stage inspector popup with complete metadata & lab measurements.
 */
export function TraceabilityGraph({
  events,
  emptyMessage = 'Provenance stages will appear as custody and quality checks advance.',
}: {
  events: BatchHistoryEvent[];
  emptyMessage?: string;
}) {
  const [selected, setSelected] = useState<{
    event: BatchHistoryEvent;
    index: number;
  } | null>(null);

  if (events.length === 0) {
    return <Text style={styles.emptyText}>{emptyMessage}</Text>;
  }

  return (
    <>
      <View style={styles.graph}>
        {events.map((event, index) => {
          const info = presentStage(event, index);
          const Icon = info.icon;
          const isLast = index === events.length - 1;
          const measurementCount = Array.isArray(event.measurements)
            ? event.measurements.length
            : 0;

          return (
            <View
              key={`${event.event_type}-${event.event_id ?? index}`}
              style={styles.stepRow}>
              <View style={styles.railCol}>
                <View
                  style={[styles.nodeIcon, { backgroundColor: info.iconBg }]}>
                  <Icon color={info.iconColor} size={16} />
                </View>
                {!isLast ? <View style={styles.connectorLine} /> : null}
              </View>

              <Pressable
                onPress={() => setSelected({ event, index })}
                style={({ pressed }) => [
                  styles.nodeCard,
                  !isLast && styles.nodeCardSpaced,
                  pressed && styles.nodePressed,
                ]}>
                <View style={styles.nodeHeader}>
                  <View style={styles.nodeMetaRow}>
                    <Text style={styles.stepPill}>Step {index + 1}</Text>
                    <Text style={styles.kindText}>{info.kindLabel}</Text>
                  </View>
                  {event.status ? <StatusBadge value={event.status} /> : null}
                </View>

                <Text style={styles.nodeTitle}>{info.title}</Text>
                <Text numberOfLines={2} style={styles.nodeSubtitle}>
                  {info.subtitle}
                </Text>

                <View style={styles.nodeFooter}>
                  <Text style={styles.nodeTimestamp}>
                    {info.timestamp !== '—'
                      ? info.timestamp
                      : event.occurred_at
                        ? formatDateTime(event.occurred_at)
                        : 'Tap to inspect'}
                  </Text>
                  <View style={styles.inspectCue}>
                    <Text style={styles.inspectText}>
                      {measurementCount > 0
                        ? `${measurementCount} assay${measurementCount === 1 ? '' : 's'}`
                        : 'Details'}
                    </Text>
                    <ChevronRight color={Palette.forest} size={14} />
                  </View>
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>

      {selected ? (
        <StageDetailModal
          event={selected.event}
          index={selected.index}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </>
  );
}

function StageDetailModal({
  event,
  index,
  onClose,
}: {
  event: BatchHistoryEvent;
  index: number;
  onClose: () => void;
}) {
  const info = presentStage(event, index);
  const Icon = info.icon;
  const measurements: LabMeasurement[] = Array.isArray(event.measurements)
    ? event.measurements
    : [];

  const detailEntries = buildStageDetailRows(event);

  return (
    <Modal
      animationType="slide"
      navigationBarTranslucent
      onRequestClose={onClose}
      presentationStyle="pageSheet"
      statusBarTranslucent
      visible>
      <ModalSafeView backgroundColor={Palette.paper}>
        <View style={styles.modalHeader}>
          <View style={styles.modalTitleGroup}>
            <View style={[styles.nodeIcon, { backgroundColor: info.iconBg }]}>
              <Icon color={info.iconColor} size={17} />
            </View>
            <View style={styles.modalCopy}>
              <Text style={styles.modalTitle}>{info.title}</Text>
              <Text style={styles.modalSub}>
                Stage {index + 1} · {info.kindLabel}
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityLabel="Close stage details"
            onPress={onClose}
            style={styles.closeBtn}>
            <X color={Palette.ink} size={20} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.modalBody}>
          <Card
            actions={
              event.status ? <StatusBadge value={event.status} /> : undefined
            }
            subtitle={info.subtitle}
            title="Stage metadata">
            {detailEntries.map((row, idx) => (
              <KeyValueRow
                isLast={idx === detailEntries.length - 1}
                key={`${row.label}-${idx}`}
                label={row.label}
                value={row.value}
              />
            ))}
          </Card>

          {measurements.length > 0 ? (
            <Card
              subtitle="Recorded laboratory parameters for this test"
              title="Assay measurements">
              <View style={styles.measurementStack}>
                {measurements.map((m, idx) => (
                  <View
                    key={`${m.analyte}-${idx}`}
                    style={styles.measurementCard}>
                    <View style={styles.measurementHead}>
                      <Text style={styles.measurementName}>{m.analyte}</Text>
                      <StatusBadge value={m.verdict} />
                    </View>
                    <Text style={styles.measurementMeta}>
                      Result: {m.result_value}
                      {m.unit ? ` ${m.unit}` : ''}
                      {m.threshold ? ` · Limit: ${m.threshold}` : ''}
                      {m.method ? ` · Method: ${m.method}` : ''}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          ) : null}
        </ScrollView>
      </ModalSafeView>
    </Modal>
  );
}

function buildStageDetailRows(
  event: BatchHistoryEvent,
): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const push = (label: string, val: unknown) => {
    if (val === undefined || val === null || val === '') return;
    rows.push({ label, value: String(val) });
  };

  push('Event ID', event.event_id || event.test_id || event.record_id || event.product_id);
  if (event.occurred_at) {
    push('Recorded at', formatDateTime(event.occurred_at));
  }

  switch (String(event.event_type || '').toUpperCase()) {
    case 'BATCH_REGISTERED':
      push('Farmer', event.farmer_name);
      push('Batch ID', event.batch_identifier);
      push('Herb', event.herb_name);
      push('Botanical name', event.botanical_name);
      if (event.quantity) {
        push('Quantity', `${formatQuantity(event.quantity)} ${event.unit ?? ''}`.trim());
      }
      push(
        'Location',
        [event.village, event.district, event.state].filter(Boolean).join(', '),
      );
      if (event.collection_date) {
        push('Collection date', formatDate(event.collection_date));
      }
      push('Collection time', event.collection_time);
      push('Cultivation method', event.cultivation_method);
      push('Harvest notes', event.harvest_notes);
      break;
    case 'TRANSFER':
      push(
        'From',
        [event.from_party_name, event.from_role ? `(${formatStatusLabel(event.from_role)})` : '']
          .filter(Boolean)
          .join(' '),
      );
      push(
        'To',
        [event.to_party_name, event.to_role ? `(${formatStatusLabel(event.to_role)})` : '']
          .filter(Boolean)
          .join(' '),
      );
      push('Location', event.transfer_location);
      if (event.transfer_date) {
        push('Transfer date', formatDate(event.transfer_date));
      }
      if (event.quantity) {
        push('Quantity', `${formatQuantity(event.quantity)} ${event.unit ?? ''}`.trim());
      }
      push('Remarks', event.remarks);
      break;
    case 'LAB_TEST':
      push('Laboratory', event.lab_name);
      push('Test type', event.test_type);
      if (event.test_date) {
        push('Test date', formatDate(event.test_date));
      }
      push('Result', event.test_result);
      push('Summary', event.result_summary);
      push('Remarks', event.remarks);
      break;
    case 'MANUFACTURING':
      push('Factory', event.factory_name);
      push('Product name', event.product_name);
      push('Process type', event.process_type);
      push('Facility line', event.facility_line);
      push('SOP', event.standard_operating_procedure);
      push('Solvent method', event.solvent_method);
      if (event.output_quantity) {
        push(
          'Output',
          `${formatQuantity(event.output_quantity)} ${event.unit ?? ''}`.trim(),
        );
      }
      if (event.manufacturing_date) {
        push('Process date', formatDate(event.manufacturing_date));
      }
      push('Notes', event.notes);
      break;
    case 'PRODUCT':
      push('Product name', event.product_name);
      push('Batch number', event.batch_number);
      if (event.total_quantity) {
        push(
          'Total quantity',
          `${formatQuantity(event.total_quantity)} ${event.unit ?? ''}`.trim(),
        );
      }
      if (event.manufacture_date) {
        push('Manufacture date', formatDate(event.manufacture_date));
      }
      if (event.expiry_date) {
        push('Expiry date', formatDate(event.expiry_date));
      }
      push('QR reference', event.qr_reference);
      push('Verification URL', event.verification_url);
      break;
    default:
      push('Remarks', event.remarks);
      break;
  }

  if (rows.length === 0) {
    rows.push({
      label: 'Event type',
      value: formatStatusLabel(String(event.event_type || 'Event')),
    });
  }

  return rows;
}

const styles = StyleSheet.create({
  emptyText: {
    color: Palette.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  graph: {
    gap: 0,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  railCol: {
    width: 34,
    alignItems: 'center',
  },
  nodeIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(22, 49, 39, 0.08)',
  },
  connectorLine: {
    flex: 1,
    width: 2,
    minHeight: 16,
    backgroundColor: Palette.border,
    marginVertical: 4,
  },
  nodeCard: {
    flex: 1,
    minWidth: 0,
    padding: 13,
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 5,
  },
  nodeCardSpaced: {
    marginBottom: 10,
  },
  nodePressed: {
    backgroundColor: '#EDF4EE',
    borderColor: Palette.sage,
  },
  nodeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nodeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepPill: {
    color: Palette.forest,
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: Palette.greenBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  kindText: {
    color: Palette.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  nodeTitle: {
    color: Palette.forest,
    fontSize: 14,
    fontWeight: '700',
  },
  nodeSubtitle: {
    color: Palette.ink,
    fontSize: 12,
    lineHeight: 18,
  },
  nodeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  nodeTimestamp: {
    color: Palette.muted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  inspectCue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  inspectText: {
    color: Palette.forest,
    fontSize: 11,
    fontWeight: '700',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderLight,
    backgroundColor: Palette.white,
  },
  modalTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalCopy: {
    flex: 1,
    gap: 2,
  },
  modalTitle: {
    color: Palette.forest,
    fontSize: 17,
    fontWeight: '700',
  },
  modalSub: {
    color: Palette.muted,
    fontSize: 12,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surfaceMuted,
  },
  modalBody: {
    padding: 18,
    gap: 16,
  },
  measurementStack: {
    gap: 10,
  },
  measurementCard: {
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.borderLight,
    backgroundColor: Palette.surfaceMuted,
    gap: 4,
  },
  measurementHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  measurementName: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  measurementMeta: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
  },
});
