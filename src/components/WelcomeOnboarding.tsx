import { Camera } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Beaker,
  Camera as CameraIcon,
  Check,
  Factory,
  FlaskConical,
  Image as ImageIcon,
  Leaf,
  MapPin,
  QrCode,
  ShieldCheck,
  Sprout,
  Truck,
} from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { markWelcomeSeen } from '@/api';
import { Button, ScreenLayout } from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';

export type OnboardingRole = 'FARMER' | 'COLLECTOR' | 'LAB' | 'FACTORY';

type PermissionKey = 'camera' | 'media' | 'location';
type PermissionMap = Record<PermissionKey, boolean>;

const TOTAL_STEPS = 4;

const ROLE_OPTIONS: {
  role: OnboardingRole;
  title: string;
  tag: string;
  description: string;
  icon: typeof Sprout;
}[] = [
  {
    role: 'FARMER',
    title: 'Farmer',
    tag: 'Farmer Portal',
    description:
      'Register batches with harvest origin, GPS coordinates, GACP attestation, and field evidence, then submit for lab testing or transfer.',
    icon: Sprout,
  },
  {
    role: 'COLLECTOR',
    title: 'Collector',
    tag: 'Collector Portal',
    description:
      'Review incoming transfers from farmers, inspect batch details, and initiate full-batch transfers to factories.',
    icon: Truck,
  },
  {
    role: 'LAB',
    title: 'Laboratory',
    tag: 'Quality Testing Lab',
    description:
      'Process assigned test requests, record lab test parameters, upload certificates, and approve or reject batches.',
    icon: Beaker,
  },
  {
    role: 'FACTORY',
    title: 'Factory',
    tag: 'Factory Portal',
    description:
      'Receive incoming batches, run manufacturing batches with input stock, create finished products, and share product QR codes.',
    icon: Factory,
  },
];

const ROLE_SHORT_LABEL: Record<OnboardingRole, string> = {
  FARMER: 'Farmer',
  COLLECTOR: 'Collector',
  LAB: 'Laboratory',
  FACTORY: 'Factory',
};

/** 4-screen swipeable intro onboarding aligned with MoolTrace workflows and terminology. */
export function WelcomeOnboarding() {
  const { width: windowWidth } = useWindowDimensions();
  const [pageWidth, setPageWidth] = useState(() => Math.min(windowWidth, 560));
  const [step, setStep] = useState(0);
  const [activeStage, setActiveStage] = useState(0);
  const [selectedRole, setSelectedRole] = useState<OnboardingRole>('FARMER');
  const [permissions, setPermissions] = useState<PermissionMap>({
    camera: Platform.OS === 'web',
    media: Platform.OS === 'web',
    location: Platform.OS === 'web',
  });
  const [requestingKey, setRequestingKey] = useState<PermissionKey | 'all' | null>(
    null,
  );

  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    void Promise.all([
      Camera.getCameraPermissionsAsync(),
      ImagePicker.getMediaLibraryPermissionsAsync(),
      Location.getForegroundPermissionsAsync(),
    ])
      .then(([cam, media, loc]) => {
        if (!active) return;
        setPermissions({
          camera: cam.status === 'granted',
          media: media.status === 'granted',
          location: loc.status === 'granted',
        });
      })
      .catch(() => {
        // Keep default state if a native module is unavailable.
      });
    return () => {
      active = false;
    };
  }, []);

  const goToStep = (nextStep: number, animated = true) => {
    const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, nextStep));
    setStep(clamped);
    if (pageWidth > 0) {
      pagerRef.current?.scrollTo({
        x: clamped * pageWidth,
        animated,
      });
    }
  };

  const handlePagerLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.abs(nextWidth - pageWidth) > 1) {
      setPageWidth(nextWidth);
      requestAnimationFrame(() => {
        pagerRef.current?.scrollTo({
          x: step * nextWidth,
          animated: false,
        });
      });
    }
  };

  const handlePagerScrollEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    if (pageWidth <= 0) return;
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
    const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, nextIndex));
    if (clamped !== step) {
      setStep(clamped);
    }
  };

  const requestSinglePermission = async (key: PermissionKey) => {
    if (Platform.OS === 'web') return;
    setRequestingKey(key);
    try {
      if (key === 'camera') {
        const res = await Camera.requestCameraPermissionsAsync();
        setPermissions((prev) => ({ ...prev, camera: res.status === 'granted' }));
      } else if (key === 'media') {
        const res = await ImagePicker.requestMediaLibraryPermissionsAsync();
        setPermissions((prev) => ({ ...prev, media: res.status === 'granted' }));
      } else {
        const res = await Location.requestForegroundPermissionsAsync();
        setPermissions((prev) => ({
          ...prev,
          location: res.status === 'granted',
        }));
      }
    } finally {
      setRequestingKey(null);
    }
  };

  const requestAllMissing = async () => {
    if (Platform.OS === 'web') return;
    setRequestingKey('all');
    try {
      if (!permissions.camera) {
        const res = await Camera.requestCameraPermissionsAsync();
        setPermissions((prev) => ({ ...prev, camera: res.status === 'granted' }));
      }
      if (!permissions.media) {
        const res = await ImagePicker.requestMediaLibraryPermissionsAsync();
        setPermissions((prev) => ({ ...prev, media: res.status === 'granted' }));
      }
      if (!permissions.location) {
        const res = await Location.requestForegroundPermissionsAsync();
        setPermissions((prev) => ({
          ...prev,
          location: res.status === 'granted',
        }));
      }
    } finally {
      setRequestingKey(null);
    }
  };

  const finishTo = async (
    route:
      | '/(auth)/login'
      | '/scan'
      | { pathname: '/(auth)/register'; params: { role: OnboardingRole } },
  ) => {
    await markWelcomeSeen();
    router.replace(route as never);
  };

  const handleBack = () => {
    if (step > 0) {
      goToStep(step - 1);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    }
  };

  const allGranted =
    permissions.camera && permissions.media && permissions.location;

  const header = (
    <View style={styles.headerRow}>
      {step === 0 ? (
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.livePillText}>MoolTrace</Text>
        </View>
      ) : (
        <Pressable
          accessibilityLabel="Previous onboarding step"
          onPress={handleBack}
          style={({ pressed }) => [styles.backPill, pressed && styles.pressed]}>
          <ArrowLeft color={Palette.forest} size={16} />
          <Text style={styles.backPillText}>Back</Text>
        </Pressable>
      )}

      {step < 2 ? (
        <Pressable
          accessibilityLabel="Skip onboarding"
          onPress={() => void finishTo('/(auth)/login')}
          style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}>
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      ) : (
        <View style={styles.stepPill}>
          <View style={styles.stepPillDot} />
          <Text style={styles.stepPillText}>
            Step {step + 1} of {TOTAL_STEPS}
          </Text>
        </View>
      )}
    </View>
  );

  const footer = (
    <View style={styles.footerStack}>
      <View style={styles.dotsRow}>
        {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
          const isActive = idx === step;
          const isCompleted = idx < step;
          return (
            <Pressable
              accessibilityLabel={`Go to step ${idx + 1}`}
              hitSlop={8}
              key={idx}
              onPress={() => goToStep(idx)}
              style={[
                styles.dot,
                isActive && styles.dotActive,
                isCompleted && styles.dotCompleted,
              ]}
            />
          );
        })}
      </View>

      {step === 0 ? (
        <>
          <Button
            fullWidth
            iconRight={<ArrowRight color={Palette.white} size={16} />}
            onPress={() => goToStep(1)}>
            Get Started
          </Button>
          <View style={styles.footerSecondaryRow}>
            <Text style={styles.footerMuted}>Already registered? </Text>
            <Pressable onPress={() => void finishTo('/(auth)/login')}>
              <Text style={styles.footerLink}>Sign in</Text>
            </Pressable>
          </View>
        </>
      ) : step === 1 ? (
        <>
          <Button
            fullWidth
            iconRight={<ArrowRight color={Palette.white} size={16} />}
            onPress={() => goToStep(2)}>
            Continue to roles
          </Button>
          <View style={styles.trustFootnote}>
            <BadgeCheck color={Palette.sage} size={14} />
            <Text style={styles.trustFootnoteText}>
              Rooted in trust. Traced at every step.
            </Text>
          </View>
        </>
      ) : step === 2 ? (
        <>
          <Button
            fullWidth
            iconRight={<ArrowRight color={Palette.white} size={16} />}
            onPress={() => goToStep(3)}>
            Continue as {ROLE_SHORT_LABEL[selectedRole]}
          </Button>
          <View style={styles.footerSecondaryRow}>
            <Text style={styles.footerMuted}>Already registered? </Text>
            <Pressable onPress={() => void finishTo('/(auth)/login')}>
              <Text style={styles.footerLink}>Sign in</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          {!allGranted && Platform.OS !== 'web' ? (
            <Button
              fullWidth
              loading={requestingKey === 'all'}
              onPress={() => void requestAllMissing()}
              variant="secondary">
              {requestingKey === 'all'
                ? 'Requesting permissions…'
                : 'Enable all permissions'}
            </Button>
          ) : null}
          <Button
            fullWidth
            iconRight={<ArrowRight color={Palette.white} size={16} />}
            onPress={() =>
              void finishTo({
                pathname: '/(auth)/register',
                params: { role: selectedRole },
              })
            }>
            Create {ROLE_SHORT_LABEL[selectedRole]} account
          </Button>
          <View style={styles.footerSplitLinks}>
            <Pressable onPress={() => void finishTo('/(auth)/login')}>
              <Text style={styles.footerLink}>Sign in</Text>
            </Pressable>
            <Text style={styles.footerDivider}>·</Text>
            <Pressable onPress={() => void finishTo('/scan')}>
              <Text style={styles.footerLink}>Scan Product QR</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );

  return (
    <ScreenLayout
      footer={footer}
      header={header}
      maxWidth={560}
      scroll={false}>
      <View onLayout={handlePagerLayout} style={styles.pagerWrap}>
        <ScrollView
          bounces={false}
          decelerationRate="fast"
          horizontal
          nestedScrollEnabled
          onMomentumScrollEnd={handlePagerScrollEnd}
          onScrollEndDrag={handlePagerScrollEnd}
          pagingEnabled
          ref={pagerRef}
          scrollEventThrottle={16}
          showsHorizontalScrollIndicator={false}
          style={styles.pager}>
          <View style={[styles.pagePane, { width: pageWidth }]}>
            <ScrollView
              contentContainerStyle={styles.pageContent}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}>
              <StepOneWelcome />
            </ScrollView>
          </View>

          <View style={[styles.pagePane, { width: pageWidth }]}>
            <ScrollView
              contentContainerStyle={styles.pageContent}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}>
              <StepTwoWalkthrough
                activeStage={activeStage}
                onSelectStage={setActiveStage}
              />
            </ScrollView>
          </View>

          <View style={[styles.pagePane, { width: pageWidth }]}>
            <ScrollView
              contentContainerStyle={styles.pageContent}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}>
              <StepThreeRoles
                onSelectRole={setSelectedRole}
                selectedRole={selectedRole}
              />
            </ScrollView>
          </View>

          <View style={[styles.pagePane, { width: pageWidth }]}>
            <ScrollView
              contentContainerStyle={styles.pageContent}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}>
              <StepFourPermissions
                onRequest={requestSinglePermission}
                permissions={permissions}
                requestingKey={requestingKey}
              />
            </ScrollView>
          </View>
        </ScrollView>
      </View>
    </ScreenLayout>
  );
}

function StepOneWelcome() {
  return (
    <View style={styles.stepStack}>
      <LinearGradient
        colors={['#EAF4ED', '#FFFFFF', '#EDF5EF']}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.heroBanner}>
        <View style={styles.emblemOuter}>
          <View style={styles.emblemCircle}>
            <Svg height={56} viewBox="0 0 64 64" width={56}>
              <Path
                d="M32 8 C32 20 22 28 22 40 C22 46 26 50 32 54 C38 50 42 46 42 40 C42 28 32 20 32 8 Z"
                fill="#52B788"
                fillOpacity={0.22}
                stroke="#9DE0B5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.4}
              />
              <Path
                d="M32 14 V48"
                stroke="#9DE0B5"
                strokeDasharray="3 3"
                strokeLinecap="round"
                strokeWidth={2}
              />
              <Path d="M32 24 L23 19" stroke="#9DE0B5" strokeWidth={2} />
              <Circle cx="21" cy="18" fill="#9DE0B5" r="2.6" />
              <Path d="M32 30 L41 26" stroke="#9DE0B5" strokeWidth={2} />
              <Circle cx="43" cy="25" fill="#9DE0B5" r="2.6" />
              <Path d="M32 39 L24 43" stroke="#9DE0B5" strokeWidth={2} />
              <Circle cx="22" cy="44" fill="#9DE0B5" r="2.6" />
              <Path d="M32 42 L40 46" stroke="#9DE0B5" strokeWidth={2} />
              <Circle cx="42" cy="47" fill="#9DE0B5" r="2.6" />
            </Svg>
          </View>
          <View style={styles.emblemBadge}>
            <Check color={Palette.white} size={13} strokeWidth={3} />
          </View>
        </View>

        <View style={styles.protocolChip}>
          <Leaf color={Palette.forest} size={13} />
          <Text style={styles.protocolChipText}>Botanical Traceability</Text>
        </View>
      </LinearGradient>

      <View style={styles.headlineBlock}>
        <Text style={styles.heroTitle}>
          Rooted in Trust.{' '}
          <Text style={styles.heroTitleAccent}>Traced at Every Step.</Text>
        </Text>
        <Text style={styles.heroDesc}>
          Connect farmers, collectors, quality testing labs, and factories
          across one transparent herb batch and product verification workflow.
        </Text>
      </View>

      <View style={styles.highlightList}>
        <HighlightCard
          badge="Harvest Batch"
          description="Register herb batches with botanical details, GPS coordinates, GACP attestation, and field photos."
          icon={<Sprout color={Palette.forest} size={20} />}
          title="Harvest Registration"
        />
        <HighlightCard
          badge="Lab Results"
          description="Submit samples to approved labs to record lab test parameters, test certificates, and approval decisions."
          icon={<FlaskConical color={Palette.blue} size={20} />}
          iconBg={Palette.blueBg}
          title="Quality Testing Lab"
        />
        <HighlightCard
          badge="Product QR"
          description="Scan any finished product QR code to verify product details, manufacturing run, and source batches."
          icon={<QrCode color={Palette.greenText} size={20} />}
          iconBg={Palette.greenBg}
          title="Product Verification"
        />
      </View>
    </View>
  );
}

function HighlightCard({
  icon,
  iconBg = Palette.sageSoft,
  title,
  badge,
  description,
}: {
  icon: ReactNode;
  iconBg?: string;
  title: string;
  badge: string;
  description: string;
}) {
  return (
    <View style={styles.highlightCard}>
      <View style={[styles.highlightIcon, { backgroundColor: iconBg }]}>
        {icon}
      </View>
      <View style={styles.highlightCopy}>
        <View style={styles.highlightTitleRow}>
          <Text style={styles.highlightTitle}>{title}</Text>
          <View style={styles.microTag}>
            <Text style={styles.microTagText}>{badge}</Text>
          </View>
        </View>
        <Text style={styles.highlightDesc}>{description}</Text>
      </View>
    </View>
  );
}

function StepTwoWalkthrough({
  activeStage,
  onSelectStage,
}: {
  activeStage: number;
  onSelectStage: (stage: number) => void;
}) {
  return (
    <View style={styles.stepStack}>
      <View style={styles.headlineBlock}>
        <View style={styles.eyebrowPill}>
          <BadgeCheck color={Palette.forest} size={13} />
          <Text style={styles.eyebrowPillText}>Batch Traceability</Text>
        </View>
        <Text style={styles.heroTitle}>
          Four Verified Steps From Farm to Product
        </Text>
        <Text style={styles.heroDesc}>
          See how every herb batch moves cleanly through Farmer, Collector,
          Laboratory, and Factory workspaces.
        </Text>
      </View>

      <View style={styles.pipeline}>
        <Pressable
          onPress={() => onSelectStage(0)}
          style={[styles.stageCard, activeStage === 0 && styles.stageCardActive]}>
          <View style={styles.stageHeader}>
            <View style={styles.stageLeft}>
              <View style={[styles.stageIcon, { backgroundColor: Palette.sageSoft }]}>
                <Sprout color={Palette.forest} size={20} />
              </View>
              <View style={styles.stageCopy}>
                <Text style={styles.stageKicker}>STEP 01 · FARMER PORTAL</Text>
                <Text style={styles.stageTitle}>Register Herb Batch</Text>
              </View>
            </View>
            <View style={styles.stagePill}>
              <Text style={styles.stagePillText}>Registered</Text>
            </View>
          </View>

          <View style={styles.stageDetailBox}>
            <View style={styles.geoStrip}>
              <MapPin color={Palette.forest} size={13} />
              <Text style={styles.geoText}>
                GPS Coordinates · Field Evidence · GACP Attested
              </Text>
            </View>
          </View>

          <Text style={styles.stageDesc}>
            Enter herb name, botanical name, quality grade, harvest quantity,
            location coordinates, and up to 8 field photos.
          </Text>
        </Pressable>

        <StageConnector />

        <Pressable
          onPress={() => onSelectStage(1)}
          style={[styles.stageCard, activeStage === 1 && styles.stageCardActive]}>
          <View style={styles.stageHeader}>
            <View style={styles.stageLeft}>
              <View style={[styles.stageIcon, { backgroundColor: Palette.blueBg }]}>
                <Truck color={Palette.blue} size={20} />
              </View>
              <View style={styles.stageCopy}>
                <Text style={[styles.stageKicker, { color: Palette.blue }]}>
                  STEP 02 · COLLECTOR PORTAL
                </Text>
                <Text style={styles.stageTitle}>Incoming & Factory Transfers</Text>
              </View>
            </View>
            <View style={[styles.stagePill, { backgroundColor: Palette.blueBg }]}>
              <Text style={[styles.stagePillText, { color: Palette.blueText }]}>
                Custody
              </Text>
            </View>
          </View>

          <View style={styles.telemetryGrid}>
            <View style={styles.telemetryChip}>
              <Text style={styles.telemetryLabel}>Incoming Requests</Text>
              <Text style={styles.telemetryValue}>Accept / Reject</Text>
            </View>
            <View style={styles.telemetryChip}>
              <Text style={styles.telemetryLabel}>Transfer Scope</Text>
              <Text style={styles.telemetryValue}>Full batch transfer</Text>
            </View>
          </View>

          <Text style={styles.stageDesc}>
            Collectors accept verified batches from farmers and transfer
            approved stock onward to factories.
          </Text>
        </Pressable>

        <StageConnector />

        <Pressable
          onPress={() => onSelectStage(2)}
          style={[styles.stageCard, activeStage === 2 && styles.stageCardActive]}>
          <View style={styles.stageHeader}>
            <View style={styles.stageLeft}>
              <View style={[styles.stageIcon, { backgroundColor: Palette.greenBg }]}>
                <Beaker color={Palette.greenText} size={20} />
              </View>
              <View style={styles.stageCopy}>
                <Text style={[styles.stageKicker, { color: Palette.greenText }]}>
                  STEP 03 · QUALITY TESTING LAB
                </Text>
                <Text style={styles.stageTitle}>Lab Testing & Certificate</Text>
              </View>
            </View>
            <View style={[styles.stagePill, { backgroundColor: Palette.greenBg }]}>
              <Text style={[styles.stagePillText, { color: Palette.greenText }]}>
                Approved
              </Text>
            </View>
          </View>

          <View style={styles.assayBox}>
            <View style={styles.assayHeader}>
              <Text style={styles.assayLabel}>Lab Test Parameters</Text>
              <Text style={styles.assayMetric}>Results & Certificate</Text>
            </View>
            <Svg height={32} preserveAspectRatio="none" viewBox="0 0 300 40" width="100%">
              <Path
                d="M0 34 L36 34 L66 32 L92 26 L110 6 L128 31 L156 34 L194 34 L214 16 L232 34 L300 34"
                fill="none"
                stroke={Palette.forestMid}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.2}
              />
              <Path
                d="M0 34 L36 34 L66 32 L92 26 L110 6 L128 31 L156 34 L194 34 L214 16 L232 34 L300 34 L300 40 L0 40 Z"
                fill={Palette.sage}
                fillOpacity={0.14}
              />
            </Svg>
          </View>

          <Text style={styles.stageDesc}>
            Labs record test parameters, attach a test certificate, and approve
            or reject submitted batches.
          </Text>
        </Pressable>

        <StageConnector />

        <Pressable
          onPress={() => onSelectStage(3)}
          style={[styles.stageCard, activeStage === 3 && styles.stageCardActive]}>
          <View style={styles.stageHeader}>
            <View style={styles.stageLeft}>
              <View style={[styles.stageIcon, { backgroundColor: Palette.sageSoft }]}>
                <Factory color={Palette.forest} size={20} />
              </View>
              <View style={styles.stageCopy}>
                <Text style={styles.stageKicker}>STEP 04 · FACTORY PORTAL</Text>
                <Text style={styles.stageTitle}>Manufacturing & Product QR</Text>
              </View>
            </View>
            <View style={styles.stagePill}>
              <Text style={styles.stagePillText}>Verified QR</Text>
            </View>
          </View>

          <Text style={styles.stageDesc}>
            Factories receive approved batches, complete manufacturing runs, and
            generate scannable product QR codes.
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function StageConnector() {
  return (
    <View style={styles.connectorWrap}>
      <View style={styles.connectorBadge}>
        <ArrowDown color={Palette.forest} size={13} />
      </View>
    </View>
  );
}

function StepThreeRoles({
  selectedRole,
  onSelectRole,
}: {
  selectedRole: OnboardingRole;
  onSelectRole: (role: OnboardingRole) => void;
}) {
  return (
    <View style={styles.stepStack}>
      <View style={styles.headlineBlock}>
        <View style={styles.inlineEyebrow}>
          <Leaf color={Palette.sage} size={16} />
          <Text style={styles.inlineEyebrowText}>Choose Your Role</Text>
        </View>
        <Text style={styles.heroTitle}>Select Your Portal Role</Text>
        <Text style={styles.heroDesc}>
          Pick the workspace role you want to register with. Your selection
          carries directly into account registration.
        </Text>
      </View>

      <View style={styles.roleList}>
        {ROLE_OPTIONS.map(({ role, title, tag, description, icon: Icon }) => {
          const active = selectedRole === role;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              key={role}
              onPress={() => onSelectRole(role)}
              style={[styles.roleCard, active && styles.roleCardActive]}>
              <View style={styles.roleTop}>
                <View style={styles.roleLeft}>
                  <View
                    style={[
                      styles.roleIconBox,
                      active && styles.roleIconBoxActive,
                    ]}>
                    <Icon
                      color={active ? Palette.white : Palette.forest}
                      size={20}
                    />
                  </View>
                  <View style={styles.roleCopy}>
                    <Text style={styles.roleTitle}>{title}</Text>
                    <View
                      style={[
                        styles.roleTag,
                        active && styles.roleTagActive,
                      ]}>
                      <Text
                        style={[
                          styles.roleTagText,
                          active && styles.roleTagTextActive,
                        ]}>
                        {active ? `${tag} · Selected` : tag}
                      </Text>
                    </View>
                  </View>
                </View>

                <View
                  style={[
                    styles.checkCircle,
                    active && styles.checkCircleActive,
                  ]}>
                  {active ? (
                    <Check color={Palette.white} size={14} strokeWidth={3} />
                  ) : null}
                </View>
              </View>

              <Text style={styles.roleDesc}>{description}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.trustBanner}>
        <View style={styles.trustIconCircle}>
          <ShieldCheck color={Palette.forest} size={18} />
        </View>
        <View style={styles.trustCopy}>
          <Text style={styles.trustTitle}>Verified Account Approval</Text>
          <Text style={styles.trustBody}>
            After signing up and verifying your email OTP, you submit your
            business profile once for administrator review.
          </Text>
        </View>
      </View>
    </View>
  );
}

function StepFourPermissions({
  permissions,
  requestingKey,
  onRequest,
}: {
  permissions: PermissionMap;
  requestingKey: PermissionKey | 'all' | null;
  onRequest: (key: PermissionKey) => Promise<void>;
}) {
  const items: {
    key: PermissionKey;
    title: string;
    subtitle: string;
    description: string;
    icon: ReactNode;
  }[] = [
    {
      key: 'camera',
      title: 'Camera Access',
      subtitle: 'Scan Product QR & Field Photos',
      description:
        'Used to scan product QR codes and capture harvest evidence photos directly from your camera.',
      icon: <CameraIcon color={Palette.forest} size={20} />,
    },
    {
      key: 'media',
      title: 'Photos Access',
      subtitle: 'Batch Evidence & Product Images',
      description:
        'Used to attach saved field evidence photos and finished product images from your gallery.',
      icon: <ImageIcon color={Palette.forest} size={20} />,
    },
    {
      key: 'location',
      title: 'Location Access',
      subtitle: 'Harvest GPS Coordinates',
      description:
        'Used to fill latitude and longitude when registering new herb batches in the Farmer Portal.',
      icon: <MapPin color={Palette.forest} size={20} />,
    },
  ];

  return (
    <View style={styles.stepStack}>
      <View style={styles.headlineBlock}>
        <View style={styles.eyebrowPill}>
          <ShieldCheck color={Palette.forest} size={13} />
          <Text style={styles.eyebrowPillText}>Device Permissions</Text>
        </View>
        <Text style={styles.heroTitle}>Enable Field & Scanner Access</Text>
        <Text style={styles.heroDesc}>
          Allow camera, photos, and location access now—or enable them later
          when you sign in to your portal.
        </Text>
      </View>

      <View style={styles.permList}>
        {items.map((item) => {
          const granted = permissions[item.key];
          const busy = requestingKey === item.key || requestingKey === 'all';
          return (
            <Pressable
              disabled={granted || busy || Platform.OS === 'web'}
              key={item.key}
              onPress={() => void onRequest(item.key)}
              style={styles.permCard}>
              <View style={styles.permTop}>
                <View style={styles.permLeft}>
                  <View style={styles.permIcon}>{item.icon}</View>
                  <View style={styles.permCopy}>
                    <Text style={styles.permTitle}>{item.title}</Text>
                    <Text style={styles.permSub}>{item.subtitle}</Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.permStatusPill,
                    granted ? styles.permGrantedPill : styles.permActionPill,
                  ]}>
                  <View
                    style={[
                      styles.permDot,
                      granted ? styles.permDotGranted : styles.permDotPending,
                    ]}
                  />
                  <Text
                    style={[
                      styles.permStatusText,
                      granted
                        ? styles.permGrantedText
                        : styles.permActionText,
                    ]}>
                    {Platform.OS === 'web'
                      ? 'Browser'
                      : granted
                        ? 'Granted'
                        : busy
                          ? 'Asking…'
                          : 'Enable'}
                  </Text>
                </View>
              </View>

              <Text style={styles.permDesc}>{item.description}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.trustBanner}>
        <View style={[styles.trustIconCircle, { backgroundColor: Palette.sageSoft }]}>
          <BadgeCheck color={Palette.forest} size={18} />
        </View>
        <View style={styles.trustCopy}>
          <Text style={styles.trustTitle}>Business Profile Setup</Text>
          <Text style={styles.trustBody}>
            Once registered and email-verified, complete your business profile
            to unlock your workspace.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pagerWrap: {
    flex: 1,
  },
  pager: {
    flex: 1,
  },
  pagePane: {
    flex: 1,
  },
  pageContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
    backgroundColor: Palette.sageSoft,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Palette.sage,
  },
  livePillText: {
    color: Palette.forest,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.full,
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  backPillText: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '600',
  },
  skipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.md,
  },
  skipText: {
    color: Palette.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  stepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
    backgroundColor: Palette.sageSoft,
  },
  stepPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.sage,
  },
  stepPillText: {
    color: Palette.forest,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  pressed: {
    opacity: 0.72,
  },
  stepStack: {
    gap: 16,
  },
  heroBanner: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.sageBorder,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 12,
  },
  emblemOuter: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemCircle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: Palette.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemBadge: {
    position: 'absolute',
    bottom: 0,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Palette.sage,
    borderWidth: 2,
    borderColor: Palette.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  protocolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: Palette.sageBorder,
  },
  protocolChipText: {
    color: Palette.forest,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  headlineBlock: {
    gap: 6,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
    backgroundColor: Palette.sageSoft,
  },
  eyebrowPillText: {
    color: Palette.forest,
    fontSize: 11,
    fontWeight: '700',
  },
  inlineEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inlineEyebrowText: {
    color: Palette.sage,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  heroTitle: {
    color: Palette.forest,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  heroTitleAccent: {
    color: '#2F7B50',
  },
  heroDesc: {
    color: Palette.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  highlightList: {
    gap: 10,
  },
  highlightCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: Radii.lg,
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  highlightIcon: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  highlightCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  highlightTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  highlightTitle: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  microTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.full,
    backgroundColor: Palette.sageSoft,
  },
  microTagText: {
    color: Palette.forest,
    fontSize: 10,
    fontWeight: '700',
  },
  highlightDesc: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  pipeline: {
    gap: 0,
  },
  stageCard: {
    padding: 14,
    borderRadius: Radii.lg,
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 10,
  },
  stageCardActive: {
    borderColor: Palette.sage,
    backgroundColor: '#FAFDFB',
  },
  stageHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  stageLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stageIcon: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stageCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  stageKicker: {
    color: Palette.forest,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  stageTitle: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  stagePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
    backgroundColor: Palette.sageSoft,
    flexShrink: 0,
  },
  stagePillText: {
    color: Palette.forest,
    fontSize: 11,
    fontWeight: '700',
  },
  stageDetailBox: {
    backgroundColor: Palette.surfaceMuted,
    borderRadius: Radii.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  geoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  geoText: {
    color: Palette.forest,
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  telemetryGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  telemetryChip: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    backgroundColor: Palette.surfaceMuted,
    borderRadius: Radii.md,
    padding: 8,
    gap: 2,
  },
  telemetryLabel: {
    color: Palette.muted,
    fontSize: 10,
    fontWeight: '600',
  },
  telemetryValue: {
    color: Palette.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  assayBox: {
    backgroundColor: Palette.surfaceMuted,
    borderRadius: Radii.md,
    padding: 10,
    gap: 6,
  },
  assayHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  assayLabel: {
    color: Palette.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  assayMetric: {
    color: Palette.forestMid,
    fontSize: 11,
    fontWeight: '700',
  },
  stageDesc: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  connectorWrap: {
    alignItems: 'center',
    marginVertical: -6,
    zIndex: 2,
  },
  connectorBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Palette.sageSoft,
    borderWidth: 1,
    borderColor: Palette.sageBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleList: {
    gap: 10,
  },
  roleCard: {
    padding: 14,
    borderRadius: Radii.lg,
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 8,
  },
  roleCardActive: {
    backgroundColor: Palette.surfaceTint,
    borderColor: Palette.sage,
  },
  roleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  roleLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roleIconBox: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Palette.sageSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  roleIconBoxActive: {
    backgroundColor: Palette.forest,
  },
  roleCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  roleTitle: {
    color: Palette.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  roleTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.full,
    backgroundColor: Palette.neutralBg,
  },
  roleTagActive: {
    backgroundColor: Palette.sageSoft,
  },
  roleTagText: {
    color: Palette.neutralText,
    fontSize: 11,
    fontWeight: '600',
  },
  roleTagTextActive: {
    color: Palette.forest,
    fontWeight: '700',
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkCircleActive: {
    backgroundColor: Palette.forest,
    borderColor: Palette.forest,
  },
  roleDesc: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
    paddingLeft: 50,
  },
  permList: {
    gap: 10,
  },
  permCard: {
    padding: 14,
    borderRadius: Radii.lg,
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 8,
  },
  permTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  permLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  permIcon: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Palette.sageSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  permCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  permTitle: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  permSub: {
    color: Palette.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  permStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
    flexShrink: 0,
  },
  permGrantedPill: {
    backgroundColor: Palette.greenBg,
  },
  permActionPill: {
    backgroundColor: Palette.amberBg,
    borderWidth: 1,
    borderColor: Palette.amberBorder,
  },
  permDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  permDotGranted: {
    backgroundColor: Palette.greenText,
  },
  permDotPending: {
    backgroundColor: Palette.amberText,
  },
  permStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  permGrantedText: {
    color: Palette.greenText,
  },
  permActionText: {
    color: Palette.amberText,
  },
  permDesc: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  trustBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: Radii.lg,
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  trustIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: Palette.sageBorder,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  trustCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  trustTitle: {
    color: Palette.forest,
    fontSize: 12,
    fontWeight: '700',
  },
  trustBody: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  footerStack: {
    gap: 10,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 2,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.border,
  },
  dotCompleted: {
    backgroundColor: Palette.sage,
  },
  dotActive: {
    width: 24,
    backgroundColor: Palette.forest,
  },
  footerSecondaryRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerMuted: {
    color: Palette.muted,
    fontSize: 13,
  },
  footerLink: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
  },
  trustFootnote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  trustFootnoteText: {
    color: Palette.muted,
    fontSize: 11,
  },
  footerSplitLinks: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  footerDivider: {
    color: Palette.mutedLight,
    fontSize: 14,
  },
});
