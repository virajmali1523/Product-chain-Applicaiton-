import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import {
  ArrowRight,
  Camera,
  Flashlight,
  Leaf,
  Search,
  X,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { DetailHeader } from '@/components/DetailHeader';
import {
  Button,
  Card,
  ErrorState,
  FormField,
  PageHeader,
  ScreenLayout,
} from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { extractVerificationReference } from '@/utils/format';

export default function QrScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraActive, setCameraActive] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [isFocused, setIsFocused] = useState(true);
  const [manualCode, setManualCode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const isWeb = Platform.OS === 'web';
  const webCameraSupported =
    isWeb &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      setScanned(false);
      return () => {
        setIsFocused(false);
        setCameraActive(false);
        setTorchOn(false);
      };
    }, []),
  );

  const startScanner = async () => {
    setErrorMessage('');
    setScanned(false);
    if (isWeb && !webCameraSupported) {
      setErrorMessage(
        'Camera scanning requires HTTPS in a supported browser. Enter your product code above instead.',
      );
      return;
    }
    try {
      if (!permission?.granted) {
        const response = await requestPermission();
        if (!response.granted) {
          setErrorMessage(
            'Camera permission is required to scan product QR labels.',
          );
          return;
        }
      }
      setCameraActive(true);
    } catch {
      setErrorMessage(
        'Unable to access camera on this device. Enter your product code manually.',
      );
    }
  };

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (scanned) return;
    const reference = extractVerificationReference(result.data);
    if (!reference) {
      setErrorMessage('The QR code did not contain a product code.');
      return;
    }
    setScanned(true);
    setCameraActive(false);
    setTorchOn(false);
    router.push({
      pathname: '/verify/[reference]',
      params: { reference },
    });
  };

  const handleManualVerify = () => {
    const reference = extractVerificationReference(manualCode);
    if (!reference) return;
    setErrorMessage('');
    router.push({
      pathname: '/verify/[reference]',
      params: { reference },
    });
  };

  const manualCard = (
    <Card
      subtitle="Enter the product code printed below the QR label or paste a verification URL."
      title="Verify by product code">
      <View style={styles.manualForm}>
        <FormField
          autoCapitalize="none"
          autoCorrect={false}
          label="Product code or verification link"
          onChangeText={setManualCode}
          onSubmitEditing={handleManualVerify}
          placeholder="Paste product code or verification URL"
          returnKeyType="search"
          value={manualCode}
        />
        <Button
          disabled={!manualCode.trim()}
          fullWidth
          iconLeft={<Search color={Palette.white} size={15} />}
          iconRight={<ArrowRight color={Palette.white} size={15} />}
          onPress={handleManualVerify}>
          Verify product
        </Button>
      </View>
    </Card>
  );

  const cameraCard = (
    <Card glass>
      <View style={styles.scannerBox}>
        {cameraActive && isFocused && permission?.granted ? (
          <View style={styles.cameraWrap}>
            <CameraView
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              enableTorch={torchOn}
              facing="back"
              onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
              onMountError={(event) => {
                setCameraActive(false);
                setErrorMessage(
                  event.message || 'Unable to start the camera preview.',
                );
              }}
              style={StyleSheet.absoluteFill}
            />
            <View pointerEvents="none" style={styles.reticleOverlay}>
              <View style={styles.reticleFrame} />
            </View>
          </View>
        ) : (
          <View style={styles.placeholder}>
            <View style={styles.iconCircle}>
              <Camera color={Palette.forest} size={26} />
            </View>
            <Text style={styles.placeholderTitle}>Camera QR scan</Text>
            <Text style={styles.placeholderCopy}>
              {isWeb && !webCameraSupported
                ? 'Camera preview is unavailable in this browser. Use product code lookup above.'
                : 'Allow camera access to scan the QR code printed on the product label.'}
            </Text>
            {!isWeb || webCameraSupported ? (
              <Button
                iconLeft={<Camera color={Palette.white} size={16} />}
                onPress={() => void startScanner()}>
                Start camera
              </Button>
            ) : null}
          </View>
        )}
      </View>

      {cameraActive ? (
        <View style={styles.cameraControls}>
          {!isWeb ? (
            <Button
              iconLeft={<Flashlight color={Palette.ink} size={15} />}
              onPress={() => setTorchOn((prev) => !prev)}
              style={styles.controlBtn}
              variant="secondary">
              {torchOn ? 'Torch on' : 'Torch off'}
            </Button>
          ) : null}
          <Button
            iconLeft={<X color={Palette.ink} size={15} />}
            onPress={() => {
              setCameraActive(false);
              setTorchOn(false);
            }}
            style={styles.controlBtn}
            variant="secondary">
            Stop camera
          </Button>
        </View>
      ) : null}

      {errorMessage ? (
        <View style={styles.errorWrap}>
          <ErrorState message={errorMessage} />
        </View>
      ) : null}
    </Card>
  );

  return (
    <ScreenLayout
      header={
        <DetailHeader
          rightAction={
            <View style={styles.brandChip}>
              <Leaf color={Palette.forest} size={14} />
              <Text style={styles.brandChipText}>Verify</Text>
            </View>
          }
          title="Scan Product QR"
        />
      }
      maxWidth={680}>
      <PageHeader
        description="Verify source batches, manufacturing records, and laboratory test results."
        eyebrow="Consumer verification"
        title="Verify a botanical product"
      />

      {isWeb ? (
        <>
          {manualCard}
          {cameraCard}
        </>
      ) : (
        <>
          {cameraCard}
          {manualCard}
        </>
      )}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  brandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.sageSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  brandChipText: {
    color: Palette.forest,
    fontSize: 12,
    fontWeight: '700',
  },
  scannerBox: {
    height: 290,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#DFE8E2',
    backgroundColor: '#F5F8F5',
    overflow: 'hidden',
  },
  cameraWrap: {
    flex: 1,
  },
  reticleOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticleFrame: {
    width: 204,
    height: 204,
    borderRadius: Radii.lg,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    backgroundColor: 'transparent',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 10,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: Radii.lg,
    backgroundColor: Palette.sageSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderTitle: {
    color: Palette.forest,
    fontSize: 15,
    fontWeight: '700',
  },
  placeholderCopy: {
    color: Palette.muted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
  cameraControls: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  controlBtn: {
    flex: 1,
  },
  errorWrap: {
    marginTop: 12,
  },
  manualForm: {
    gap: 12,
  },
});
