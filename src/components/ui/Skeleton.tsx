import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Palette, Radii } from '@/constants/theme';

export type SkeletonCardVariant = 'batch' | 'transfer' | 'lab' | 'product';

/**
 * Shimmering skeleton primitive using a GPU-driven horizontal gradient sweep.
 * Adapts automatically to measured container width on native and web.
 */
export function SkeletonBox({
  width = '100%',
  height = 16,
  borderRadius = Radii.sm,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [measuredWidth, setMeasuredWidth] = useState(
    typeof width === 'number' ? width : 220,
  );
  const sweep = useSharedValue(0);

  useEffect(() => {
    sweep.value = 0;
    sweep.value = withRepeat(
      withTiming(1, {
        duration: 1250,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      false,
    );
  }, [sweep]);

  const highlightWidth = Math.max(76, Math.round(measuredWidth * 0.52));

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(
          sweep.value,
          [0, 1],
          [-highlightWidth, measuredWidth + highlightWidth * 0.35],
        ),
      },
    ],
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0 && Math.abs(nextWidth - measuredWidth) > 2) {
      setMeasuredWidth(nextWidth);
    }
  };

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.box,
        { width, height, borderRadius },
        style,
      ]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.shimmerTrack,
          { width: highlightWidth },
          shimmerStyle,
        ]}>
        <LinearGradient
          colors={[
            'rgba(255, 255, 255, 0)',
            'rgba(255, 255, 255, 0.72)',
            'rgba(255, 255, 255, 0)',
          ]}
          end={{ x: 1, y: 0.5 }}
          start={{ x: 0, y: 0.5 }}
          style={styles.shimmerGradient}
        />
      </Animated.View>
    </View>
  );
}

/** Section card wrapper matching `Card` proportions (`title`, `subtitle`, optional right action). */
function SkeletonSectionCard({
  hasAction = false,
  titleWidth = '48%',
  subtitleWidth = '68%',
  children,
}: {
  hasAction?: boolean;
  titleWidth?: `${number}%`;
  subtitleWidth?: `${number}%`;
  children: ReactNode;
}) {
  return (
    <View style={styles.sectionCard}>
      <View style={styles.rowBetween}>
        <View style={styles.col}>
          <SkeletonBox height={17} width={titleWidth} />
          <SkeletonBox height={12} width={subtitleWidth} />
        </View>
        {hasAction ? (
          <SkeletonBox borderRadius={Radii.full} height={24} width={68} />
        ) : null}
      </View>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

/** Skeleton rows matching `KeyValueRow` (`label` left + `value` right with divider). */
export function SkeletonKeyValueRows({ rows = 4 }: { rows?: number }) {
  return (
    <View>
      {Array.from({ length: rows }).map((_, idx) => (
        <View
          key={idx}
          style={[styles.kvRow, idx === rows - 1 && styles.kvRowLast]}>
          <SkeletonBox height={13} width={idx % 2 === 0 ? '36%' : '44%'} />
          <SkeletonBox height={13} width={idx % 3 === 0 ? '42%' : '32%'} />
        </View>
      ))}
    </View>
  );
}

/** Skeleton stack matching `FormField` inputs inside forms & modal pickers. */
export function SkeletonFormFields({
  fields = 3,
  hasHalfRow = false,
  hasSubmitButton = true,
}: {
  fields?: number;
  hasHalfRow?: boolean;
  hasSubmitButton?: boolean;
}) {
  return (
    <View style={styles.formStack}>
      {Array.from({ length: fields }).map((_, idx) => (
        <View key={idx} style={styles.fieldGroup}>
          <SkeletonBox height={12} width={idx % 2 === 0 ? '38%' : '46%'} />
          <SkeletonBox borderRadius={Radii.md} height={46} width="100%" />
        </View>
      ))}
      {hasHalfRow ? (
        <View style={styles.rowFields}>
          <View style={styles.halfField}>
            <SkeletonBox height={12} width="54%" />
            <SkeletonBox borderRadius={Radii.md} height={46} width="100%" />
          </View>
          <View style={styles.halfField}>
            <SkeletonBox height={12} width="46%" />
            <SkeletonBox borderRadius={Radii.md} height={46} width="100%" />
          </View>
        </View>
      ) : null}
      {hasSubmitButton ? (
        <SkeletonBox borderRadius={Radii.md} height={48} width="100%" />
      ) : null}
    </View>
  );
}

/** 2x2 KPI tile grid skeleton matching `StatGrid` + `StatCard` proportions. */
function SkeletonStatGrid() {
  return (
    <View style={styles.statGrid}>
      {[
        [0, 1],
        [2, 3],
      ].map((pair, rowIdx) => (
        <View key={rowIdx} style={styles.statRow}>
          {pair.map((item) => (
            <View key={item} style={styles.statCard}>
              <View style={styles.rowBetween}>
                <SkeletonBox height={12} width="60%" />
                <SkeletonBox borderRadius={8} height={28} width={28} />
              </View>
              <SkeletonBox height={22} width="36%" />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** SearchBar skeleton matching `SearchBar` input + Search button proportions. */
function SkeletonSearchBar() {
  return (
    <View style={styles.searchRow}>
      <SkeletonBox
        borderRadius={Radii.md}
        height={44}
        style={styles.searchInput}
        width="100%"
      />
      <SkeletonBox borderRadius={Radii.md} height={44} width={86} />
    </View>
  );
}

/** Shimmer card matching `BatchCard`, `TransferCard`, `LabTestCard`, or `ProductCard`. */
export function SkeletonCard({
  variant = 'batch',
}: {
  variant?: SkeletonCardVariant;
}) {
  if (variant === 'product') {
    return (
      <View style={styles.innerCard}>
        <View style={styles.rowBetween}>
          <View style={styles.col}>
            <SkeletonBox height={16} width="62%" />
            <SkeletonBox height={12} width="48%" />
          </View>
          <SkeletonBox borderRadius={Radii.full} height={24} width={66} />
        </View>
        <View style={[styles.rowBetween, styles.dividerTop]}>
          <SkeletonBox height={13} width="22%" />
          <SkeletonBox height={13} width="28%" />
          <SkeletonBox borderRadius={Radii.full} height={22} width={68} />
        </View>
        <SkeletonBox borderRadius={Radii.md} height={42} width="100%" />
      </View>
    );
  }

  if (variant === 'transfer') {
    return (
      <View style={styles.innerCard}>
        <View style={styles.rowBetween}>
          <View style={styles.col}>
            <SkeletonBox height={16} width="54%" />
            <SkeletonBox height={12} width="38%" />
          </View>
          <SkeletonBox borderRadius={Radii.full} height={24} width={78} />
        </View>
        <SkeletonBox height={12} width="76%" />
        <View style={[styles.rowBetween, styles.dividerTop]}>
          <SkeletonBox height={14} width="30%" />
          <SkeletonBox borderRadius={Radii.md} height={36} width={108} />
        </View>
      </View>
    );
  }

  if (variant === 'lab') {
    return (
      <View style={styles.innerCard}>
        <View style={styles.rowBetween}>
          <View style={styles.col}>
            <SkeletonBox height={16} width="52%" />
            <SkeletonBox height={12} width="44%" />
          </View>
          <SkeletonBox borderRadius={Radii.full} height={24} width={88} />
        </View>
        <SkeletonBox height={12} width="64%" />
        <View style={[styles.rowBetween, styles.dividerTop]}>
          <SkeletonBox height={12} width="34%" />
          <SkeletonBox height={12} width="22%" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.innerCard}>
      <View style={styles.rowBetween}>
        <View style={styles.col}>
          <SkeletonBox height={16} width="58%" />
          <SkeletonBox height={12} width="42%" />
        </View>
        <SkeletonBox borderRadius={Radii.full} height={24} width={76} />
      </View>
      <SkeletonBox height={12} width="72%" />
      <View style={[styles.rowBetween, styles.dividerTop]}>
        <SkeletonBox height={14} width="28%" />
        <SkeletonBox height={12} width="24%" />
      </View>
    </View>
  );
}

/** Skeleton layout for role dashboards (hero banner + donut analytics + 2x2 KPI grid + section cards). */
export function DashboardSkeleton({
  sectionCount = 1,
  cardVariant = 'batch',
  secondaryVariant,
}: {
  sectionCount?: 1 | 2;
  cardVariant?: SkeletonCardVariant;
  secondaryVariant?: SkeletonCardVariant;
}) {
  const secondVariant = secondaryVariant ?? cardVariant;

  return (
    <View style={styles.stack}>
      <View style={styles.heroSkeletonCard}>
        <View style={styles.rowBetween}>
          <SkeletonBox borderRadius={Radii.full} height={24} width={132} />
          <SkeletonBox borderRadius={Radii.md} height={32} width={32} />
        </View>
        <SkeletonBox height={22} width="76%" />
        <SkeletonBox height={13} width="92%" />
        <View style={styles.statRow}>
          <SkeletonBox borderRadius={Radii.md} height={54} style={styles.col} width="30%" />
          <SkeletonBox borderRadius={Radii.md} height={54} style={styles.col} width="30%" />
          <SkeletonBox borderRadius={Radii.md} height={54} style={styles.col} width="30%" />
        </View>
      </View>

      <SkeletonSectionCard titleWidth="48%" subtitleWidth="66%">
        <View style={styles.heroThumbRow}>
          <SkeletonBox borderRadius={68} height={136} width={136} />
          <View style={styles.col}>
            <SkeletonBox borderRadius={Radii.md} height={38} width="100%" />
            <SkeletonBox borderRadius={Radii.md} height={38} width="100%" />
            <SkeletonBox borderRadius={Radii.md} height={38} width="100%" />
          </View>
        </View>
      </SkeletonSectionCard>

      <SkeletonStatGrid />
      <SkeletonSectionCard hasAction>
        <SkeletonCard variant={cardVariant} />
        <SkeletonCard variant={cardVariant} />
      </SkeletonSectionCard>
      {sectionCount === 2 ? (
        <SkeletonSectionCard hasAction>
          <SkeletonCard variant={secondVariant} />
          <SkeletonCard variant={secondVariant} />
        </SkeletonSectionCard>
      ) : null}
    </View>
  );
}

/** Skeleton layout for Factory Products & QR Catalog screen (KPIs + search + product cards). */
export function ProductsCatalogSkeleton() {
  return (
    <View style={styles.stack}>
      <SkeletonStatGrid />
      <SkeletonSearchBar />
      <SkeletonSectionCard titleWidth="44%" subtitleWidth="60%">
        <SkeletonCard variant="product" />
        <SkeletonCard variant="product" />
      </SkeletonSectionCard>
    </View>
  );
}

/** Skeleton layout for form-first tab workspaces (`factory-transfers`, `manufacturing`). */
export function FormWorkspaceSkeleton({
  recentVariant = 'transfer',
}: {
  recentVariant?: SkeletonCardVariant;
}) {
  return (
    <View style={styles.stack}>
      <SkeletonSectionCard titleWidth="56%" subtitleWidth="76%">
        <SkeletonFormFields fields={2} hasHalfRow hasSubmitButton />
      </SkeletonSectionCard>
      <SkeletonSectionCard titleWidth="42%" subtitleWidth="58%">
        <SkeletonCard variant={recentVariant} />
        <SkeletonCard variant={recentVariant} />
      </SkeletonSectionCard>
    </View>
  );
}

/** Skeleton layout for list screens (`wrappedInCard` matches top-level queue screens). */
export function ListSkeleton({
  count = 3,
  variant = 'batch',
  wrappedInCard = false,
}: {
  count?: number;
  variant?: SkeletonCardVariant;
  wrappedInCard?: boolean;
}) {
  const items = (
    <View style={styles.listGap}>
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonCard key={idx} variant={variant} />
      ))}
    </View>
  );

  if (wrappedInCard) {
    return (
      <SkeletonSectionCard titleWidth="46%" subtitleWidth="36%">
        {items}
      </SkeletonSectionCard>
    );
  }

  return items;
}

/** Generic fallback detail skeleton (summary card + list card). */
export function DetailSkeleton() {
  return (
    <View style={styles.stack}>
      <SkeletonSectionCard titleWidth="46%" subtitleWidth="70%">
        <SkeletonKeyValueRows rows={4} />
      </SkeletonSectionCard>
      <SkeletonCard />
    </View>
  );
}

/** Skeleton layout tailored for `BatchDetailView` (hero, provenance, evidence, timeline). */
export function BatchDetailSkeleton() {
  return (
    <View style={styles.stack}>
      <View style={styles.sectionCard}>
        <View style={styles.rowBetween}>
          <View style={styles.col}>
            <SkeletonBox height={22} width="64%" />
            <SkeletonBox height={13} width="48%" />
          </View>
          <SkeletonBox borderRadius={Radii.full} height={26} width={88} />
        </View>
        <View style={styles.chipRow}>
          <SkeletonBox borderRadius={Radii.full} height={26} width={92} />
          <SkeletonBox borderRadius={Radii.full} height={26} width={116} />
        </View>
      </View>

      <SkeletonSectionCard titleWidth="48%" subtitleWidth="64%">
        <SkeletonKeyValueRows rows={5} />
      </SkeletonSectionCard>

      <SkeletonSectionCard hasAction titleWidth="38%" subtitleWidth="62%">
        <InlineEvidenceSkeleton />
      </SkeletonSectionCard>

      <SkeletonSectionCard titleWidth="44%" subtitleWidth="56%">
        {[0, 1, 2].map((step) => (
          <View key={step} style={styles.timelineRow}>
            <SkeletonBox borderRadius={Radii.full} height={14} width={14} />
            <View style={styles.col}>
              <SkeletonBox height={14} width={step === 1 ? '52%' : '62%'} />
              <SkeletonBox height={12} width="78%" />
            </View>
          </View>
        ))}
      </SkeletonSectionCard>
    </View>
  );
}

/** Skeleton layout tailored for Factory `products/[productId]` details + QR block. */
export function ProductDetailSkeleton() {
  return (
    <View style={styles.stack}>
      <View style={styles.sectionCard}>
        <View style={styles.heroThumbRow}>
          <SkeletonBox borderRadius={Radii.md} height={74} width={74} />
          <View style={styles.col}>
            <SkeletonBox borderRadius={Radii.full} height={24} width={76} />
            <SkeletonBox height={18} width="76%" />
            <SkeletonBox height={13} width="54%" />
          </View>
        </View>
      </View>

      <SkeletonSectionCard titleWidth="50%" subtitleWidth="62%">
        <SkeletonKeyValueRows rows={5} />
      </SkeletonSectionCard>

      <SkeletonSectionCard titleWidth="44%" subtitleWidth="66%">
        <View style={styles.qrPreviewSkeleton}>
          <SkeletonBox borderRadius={Radii.md} height={164} width={164} />
          <SkeletonBox height={13} width="64%" />
        </View>
        <SkeletonBox borderRadius={Radii.md} height={44} width="100%" />
      </SkeletonSectionCard>
    </View>
  );
}

/** Skeleton layout tailored for Factory `manufacturing/[manufacturingId]`. */
export function ManufacturingDetailSkeleton() {
  return (
    <View style={styles.stack}>
      <SkeletonSectionCard titleWidth="38%" subtitleWidth="68%">
        <SkeletonKeyValueRows rows={6} />
      </SkeletonSectionCard>

      <SkeletonSectionCard titleWidth="44%" subtitleWidth="58%">
        <SkeletonCard variant="batch" />
        <SkeletonCard variant="batch" />
      </SkeletonSectionCard>

      <SkeletonSectionCard titleWidth="46%" subtitleWidth="54%">
        <SkeletonKeyValueRows rows={3} />
      </SkeletonSectionCard>
    </View>
  );
}

/** Skeleton layout tailored for Collector `incoming/[eventId]`. */
export function TransferDetailSkeleton() {
  return (
    <View style={styles.stack}>
      <SkeletonSectionCard hasAction titleWidth="48%" subtitleWidth="66%">
        <SkeletonKeyValueRows rows={5} />
      </SkeletonSectionCard>

      <SkeletonSectionCard titleWidth="42%" subtitleWidth="62%">
        <SkeletonBox height={14} width="100%" />
        <SkeletonBox height={14} width="84%" />
      </SkeletonSectionCard>
    </View>
  );
}

/** Skeleton layout tailored for Lab `tests/[testId]`. */
export function LabTestDetailSkeleton() {
  return (
    <View style={styles.stack}>
      <View style={styles.sectionCard}>
        <View style={styles.rowBetween}>
          <View style={styles.col}>
            <SkeletonBox height={20} width="58%" />
            <SkeletonBox height={13} width="44%" />
          </View>
          <SkeletonBox borderRadius={Radii.full} height={24} width={88} />
        </View>
        <SkeletonKeyValueRows rows={3} />
      </View>

      <SkeletonSectionCard titleWidth="44%" subtitleWidth="62%">
        <SkeletonKeyValueRows rows={5} />
      </SkeletonSectionCard>

      <SkeletonSectionCard titleWidth="48%" subtitleWidth="68%">
        <SkeletonFormFields fields={2} hasHalfRow hasSubmitButton />
      </SkeletonSectionCard>
    </View>
  );
}

/** Skeleton layout tailored for public `verify/[reference]` product verification. */
export function VerificationSkeleton() {
  return (
    <View style={styles.stack}>
      <View style={styles.sectionCard}>
        <View style={styles.heroThumbRow}>
          <SkeletonBox borderRadius={Radii.md} height={78} width={78} />
          <View style={styles.col}>
            <SkeletonBox borderRadius={Radii.full} height={24} width={84} />
            <SkeletonBox height={18} width="78%" />
            <SkeletonBox height={13} width="58%" />
            <SkeletonBox height={12} width="68%" />
          </View>
        </View>
      </View>

      <SkeletonSectionCard titleWidth="46%" subtitleWidth="64%">
        <SkeletonKeyValueRows rows={3} />
      </SkeletonSectionCard>

      <SkeletonSectionCard titleWidth="56%" subtitleWidth="46%">
        <SkeletonKeyValueRows rows={4} />
      </SkeletonSectionCard>
    </View>
  );
}

/** Skeleton layout tailored for `ProfileView` (avatar header + profile form fields). */
export function ProfileSkeleton() {
  return (
    <View style={styles.stack}>
      <View style={styles.sectionCard}>
        <View style={styles.profileSummaryRow}>
          <SkeletonBox borderRadius={26} height={52} width={52} />
          <View style={styles.col}>
            <SkeletonBox height={16} width="64%" />
            <SkeletonBox height={12} width="78%" />
            <SkeletonBox height={12} width="52%" />
          </View>
          <SkeletonBox borderRadius={Radii.full} height={24} width={78} />
        </View>
      </View>

      <SkeletonSectionCard titleWidth="44%" subtitleWidth="72%">
        <SkeletonFormFields fields={4} hasSubmitButton />
      </SkeletonSectionCard>
    </View>
  );
}

/** Skeleton layout tailored for `onboarding.tsx` initial setup load. */
export function OnboardingFormSkeleton() {
  return (
    <View style={styles.stack}>
      <View style={styles.heroSkeletonCard}>
        <View style={styles.heroThumbRow}>
          <SkeletonBox borderRadius={Radii.md} height={40} width={40} />
          <View style={styles.col}>
            <SkeletonBox height={16} width="42%" />
            <SkeletonBox height={12} width="56%" />
          </View>
        </View>
        <SkeletonBox height={18} width="82%" />
        <View style={styles.chipRow}>
          <SkeletonBox borderRadius={Radii.full} height={24} width={76} />
          <SkeletonBox borderRadius={Radii.full} height={24} width={64} />
          <SkeletonBox borderRadius={Radii.full} height={24} width={96} />
        </View>
      </View>

      <SkeletonSectionCard titleWidth="60%" subtitleWidth="82%">
        <SkeletonFormFields fields={4} hasSubmitButton />
      </SkeletonSectionCard>
    </View>
  );
}

/** Skeleton layout tailored for `pending.tsx` inside `AuthShell`. */
export function PendingStatusSkeleton() {
  return (
    <View style={styles.stack}>
      <View style={styles.sectionCard}>
        <View style={styles.rowBetween}>
          <View style={styles.statusIconRow}>
            <SkeletonBox borderRadius={Radii.sm} height={20} width={20} />
            <SkeletonBox height={15} width={128} />
          </View>
          <SkeletonBox borderRadius={Radii.full} height={24} width={84} />
        </View>
      </View>
      <SkeletonBox borderRadius={Radii.md} height={64} width="100%" />
      <SkeletonBox borderRadius={Radii.md} height={42} width="100%" />
    </View>
  );
}

/** Borderless nested skeleton rows rendered inside an already-loaded `Card`. */
export function InlineCardSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <View style={styles.inlinePad}>
      <SkeletonKeyValueRows rows={rows} />
    </View>
  );
}

/** Nested evidence list skeleton rendered inside `BatchDetailView` Field evidence card. */
export function InlineEvidenceSkeleton() {
  return (
    <View style={styles.listGap}>
      {[0, 1].map((item) => (
        <View key={item} style={styles.evidenceRow}>
          <SkeletonBox borderRadius={Radii.sm} height={34} width={34} />
          <View style={styles.col}>
            <SkeletonBox height={14} width={item === 0 ? '56%' : '48%'} />
            <SkeletonBox height={11} width="32%" />
          </View>
          <SkeletonBox borderRadius={Radii.sm} height={18} width={18} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: '#E3EAE5',
    overflow: 'hidden',
  },
  shimmerTrack: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  shimmerGradient: {
    flex: 1,
  },
  stack: {
    gap: 16,
  },
  listGap: {
    gap: 12,
  },
  statGrid: {
    gap: 10,
  },
  statRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 86,
    backgroundColor: Palette.paper,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
  },
  sectionCard: {
    backgroundColor: Palette.paper,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 16,
    gap: 14,
  },
  sectionBody: {
    gap: 12,
  },
  innerCard: {
    backgroundColor: Palette.paper,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 14,
    gap: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  col: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  dividerTop: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Palette.borderLight,
  },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderLight,
  },
  kvRowLast: {
    borderBottomWidth: 0,
  },
  formStack: {
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  rowFields: {
    flexDirection: 'row',
    gap: 12,
  },
  halfField: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 4,
  },
  heroThumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  qrPreviewSkeleton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  profileSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroSkeletonCard: {
    backgroundColor: Palette.paper,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 20,
    gap: 14,
  },
  statusIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlinePad: {
    paddingVertical: 2,
  },
  evidenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.borderLight,
  },
});
