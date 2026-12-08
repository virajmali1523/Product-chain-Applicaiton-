import { Image } from 'expo-image';
import { useImperativeHandle, type Ref } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import {
  GestureDetector,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

export const IMAGE_MIN_SCALE = 1;
export const IMAGE_MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.5;
const ZOOM_STEP = 0.5;
const ANIM_DURATION = 200;

export interface ZoomableImageHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
}

export interface ZoomableImageStageProps {
  ref?: Ref<ZoomableImageHandle>;
  uri: string;
  headers?: Record<string, string>;
  onLoadEnd: () => void;
  onError: (errorMessage?: string) => void;
  onScaleChange?: (scale: number) => void;
}

function clampWorklet(value: number, min: number, max: number) {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Interactive zoom/pan image stage supporting pinch-to-zoom, double-tap zoom,
 * one-finger panning when zoomed in, and imperative zoom in/out/reset controls.
 */
export function ZoomableImageStage({
  ref,
  uri,
  headers,
  onLoadEnd,
  onError,
  onScaleChange,
}: ZoomableImageStageProps) {
  const stageWidth = useSharedValue(1);
  const stageHeight = useSharedValue(1);

  const scale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  const pinchStartScale = useSharedValue(1);
  const pinchStartX = useSharedValue(0);
  const pinchStartY = useSharedValue(0);
  const pinchStartFocalX = useSharedValue(0);
  const pinchStartFocalY = useSharedValue(0);

  const panStartX = useSharedValue(0);
  const panStartY = useSharedValue(0);

  const reportScale = (nextScale: number) => {
    onScaleChange?.(Number(nextScale.toFixed(2)));
  };

  const applyButtonScale = (targetScale: number) => {
    const next = clampNumber(
      Number(targetScale.toFixed(2)),
      IMAGE_MIN_SCALE,
      IMAGE_MAX_SCALE,
    );
    const current = Math.max(scale.get(), IMAGE_MIN_SCALE);
    const ratio = next / current;
    const maxX = Math.max(0, (stageWidth.get() * (next - 1)) / 2);
    const maxY = Math.max(0, (stageHeight.get() * (next - 1)) / 2);

    const nextX =
      next <= 1.01 ? 0 : clampNumber(translateX.get() * ratio, -maxX, maxX);
    const nextY =
      next <= 1.01 ? 0 : clampNumber(translateY.get() * ratio, -maxY, maxY);

    scale.set(withTiming(next, { duration: ANIM_DURATION }));
    translateX.set(withTiming(nextX, { duration: ANIM_DURATION }));
    translateY.set(withTiming(nextY, { duration: ANIM_DURATION }));
    reportScale(next);
  };

  useImperativeHandle(ref, () => ({
    zoomIn: () => {
      const current = scale.get();
      const step = current >= 2 ? 1 : ZOOM_STEP;
      applyButtonScale(current + step);
    },
    zoomOut: () => {
      const current = scale.get();
      const step = current > 2.5 ? 1 : ZOOM_STEP;
      applyButtonScale(current - step);
    },
    resetZoom: () => {
      applyButtonScale(IMAGE_MIN_SCALE);
    },
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0) stageWidth.set(width);
    if (height > 0) stageHeight.set(height);
  };

  const pinchGesture = usePinchGesture({
    onActivate: (event) => {
      'worklet';
      pinchStartScale.set(scale.get());
      pinchStartX.set(translateX.get());
      pinchStartY.set(translateY.get());
      pinchStartFocalX.set(event.focalX - stageWidth.get() / 2);
      pinchStartFocalY.set(event.focalY - stageHeight.get() / 2);
    },
    onUpdate: (event) => {
      'worklet';
      const startScale = pinchStartScale.get();
      const nextScale = clampWorklet(
        startScale * event.scale,
        0.85,
        IMAGE_MAX_SCALE + 0.5,
      );
      const scaleFactor = nextScale / Math.max(startScale, 0.01);
      const width = stageWidth.get();
      const height = stageHeight.get();
      const curFocalX = event.focalX - width / 2;
      const curFocalY = event.focalY - height / 2;

      const rawX =
        curFocalX - scaleFactor * (pinchStartFocalX.get() - pinchStartX.get());
      const rawY =
        curFocalY - scaleFactor * (pinchStartFocalY.get() - pinchStartY.get());

      const maxX = Math.max(0, (width * (Math.max(nextScale, 1) - 1)) / 2);
      const maxY = Math.max(0, (height * (Math.max(nextScale, 1) - 1)) / 2);

      scale.set(nextScale);
      translateX.set(clampWorklet(rawX, -maxX, maxX));
      translateY.set(clampWorklet(rawY, -maxY, maxY));

      if (onScaleChange) {
        scheduleOnRN(
          reportScale,
          clampWorklet(nextScale, IMAGE_MIN_SCALE, IMAGE_MAX_SCALE),
        );
      }
    },
    onFinalize: () => {
      'worklet';
      const currentScale = scale.get();
      const currentX = translateX.get();
      const currentY = translateY.get();
      const clampedScale = clampWorklet(
        currentScale,
        IMAGE_MIN_SCALE,
        IMAGE_MAX_SCALE,
      );
      const maxX = Math.max(0, (stageWidth.get() * (clampedScale - 1)) / 2);
      const maxY = Math.max(0, (stageHeight.get() * (clampedScale - 1)) / 2);
      const clampedX =
        clampedScale <= 1.01 ? 0 : clampWorklet(currentX, -maxX, maxX);
      const clampedY =
        clampedScale <= 1.01 ? 0 : clampWorklet(currentY, -maxY, maxY);

      if (clampedScale !== currentScale) {
        scale.set(withTiming(clampedScale, { duration: 180 }));
      }
      if (clampedX !== currentX) {
        translateX.set(withTiming(clampedX, { duration: 180 }));
      }
      if (clampedY !== currentY) {
        translateY.set(withTiming(clampedY, { duration: 180 }));
      }

      if (onScaleChange) {
        scheduleOnRN(reportScale, clampedScale);
      }
    },
  });

  const panGesture = usePanGesture({
    maxPointers: 1,
    minDistance: 6,
    onActivate: () => {
      'worklet';
      panStartX.set(translateX.get());
      panStartY.set(translateY.get());
    },
    onUpdate: (event) => {
      'worklet';
      const currentScale = scale.get();
      if (currentScale <= 1.01) return;
      const maxX = Math.max(0, (stageWidth.get() * (currentScale - 1)) / 2);
      const maxY = Math.max(0, (stageHeight.get() * (currentScale - 1)) / 2);
      translateX.set(
        clampWorklet(panStartX.get() + event.translationX, -maxX, maxX),
      );
      translateY.set(
        clampWorklet(panStartY.get() + event.translationY, -maxY, maxY),
      );
    },
  });

  const doubleTapGesture = useTapGesture({
    numberOfTaps: 2,
    maxDistance: 14,
    onActivate: (event) => {
      'worklet';
      if (scale.get() > 1.05) {
        scale.set(withTiming(IMAGE_MIN_SCALE, { duration: ANIM_DURATION }));
        translateX.set(withTiming(0, { duration: ANIM_DURATION }));
        translateY.set(withTiming(0, { duration: ANIM_DURATION }));
        if (onScaleChange) {
          scheduleOnRN(reportScale, IMAGE_MIN_SCALE);
        }
        return;
      }

      const width = stageWidth.get();
      const height = stageHeight.get();
      const tapOffsetX = event.x - width / 2;
      const tapOffsetY = event.y - height / 2;
      const maxX = Math.max(0, (width * (DOUBLE_TAP_SCALE - 1)) / 2);
      const maxY = Math.max(0, (height * (DOUBLE_TAP_SCALE - 1)) / 2);
      const targetX = clampWorklet(
        -tapOffsetX * (DOUBLE_TAP_SCALE - 1),
        -maxX,
        maxX,
      );
      const targetY = clampWorklet(
        -tapOffsetY * (DOUBLE_TAP_SCALE - 1),
        -maxY,
        maxY,
      );

      scale.set(withTiming(DOUBLE_TAP_SCALE, { duration: ANIM_DURATION }));
      translateX.set(withTiming(targetX, { duration: ANIM_DURATION }));
      translateY.set(withTiming(targetY, { duration: ANIM_DURATION }));
      if (onScaleChange) {
        scheduleOnRN(reportScale, DOUBLE_TAP_SCALE);
      }
    },
  });

  const composedGesture = useSimultaneousGestures(
    doubleTapGesture,
    pinchGesture,
    panGesture,
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.get() },
      { translateY: translateY.get() },
      { scale: scale.get() },
    ],
  }));

  const handleWebDoubleClick = () => {
    if (Platform.OS !== 'web') return;
    if (scale.get() > 1.05) {
      applyButtonScale(IMAGE_MIN_SCALE);
    } else {
      applyButtonScale(DOUBLE_TAP_SCALE);
    }
  };

  return (
    <View onLayout={handleLayout} style={styles.container}>
      <GestureDetector gesture={composedGesture}>
        <Animated.View
          // @ts-expect-error onDoubleClick is supported by react-native-web DOM View
          onDoubleClick={Platform.OS === 'web' ? handleWebDoubleClick : undefined}
          style={[styles.animatedFrame, animatedStyle]}>
          <Image
            contentFit="contain"
            onError={(event) => onError(event.error)}
            onLoadEnd={onLoadEnd}
            source={{ uri, headers }}
            style={styles.image}
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  animatedFrame: {
    width: '100%',
    height: '100%',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
