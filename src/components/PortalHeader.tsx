import { router } from 'expo-router';
import { Leaf, QrCode } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { getInitials } from '@/utils/format';

/** Standardized non-scrolling portal header with QR scan shortcut and Profile avatar. */
export function PortalHeader({ portalTitle }: { portalTitle: string }) {
  const { user, refreshProfile } = useAuth();

  useFocusRefetch(() => {
    void refreshProfile();
  }, Boolean(user && user.role !== 'ADMIN'));

  return (
    <View style={styles.row}>
      <View style={styles.left}>
        <View style={styles.brandMark}>
          <Leaf color={Palette.white} size={18} />
        </View>
        <View style={styles.copy}>
          <Text style={styles.portalTitle}>{portalTitle}</Text>
          <Text style={styles.subText} numberOfLines={1}>
            {user?.name ?? 'Verified workspace'}
          </Text>
        </View>
      </View>

      <View style={styles.right}>
        <Pressable
          accessibilityLabel="Scan product QR code"
          onPress={() => router.push('/scan')}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
          <QrCode color={Palette.forest} size={18} />
        </Pressable>
        <Pressable
          accessibilityLabel={
            user?.profile_edit
              ? 'Account profile (edit pending admin review)'
              : 'Account profile'
          }
          onPress={() => router.push('/profile')}
          style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}>
          <Text style={styles.avatarText}>{getInitials(user?.name)}</Text>
          {user?.profile_edit ? <View style={styles.pendingDot} /> : null}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  left: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    width: 38,
    height: 38,
    flexShrink: 0,
    borderRadius: Radii.md,
    backgroundColor: Palette.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  portalTitle: {
    color: Palette.forest,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subText: {
    color: Palette.muted,
    fontSize: 12,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: Palette.sageBorder,
    backgroundColor: Palette.sageSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Palette.forest,
    fontSize: 12,
    fontWeight: '700',
  },
  pendingDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.amber,
    borderWidth: 1.5,
    borderColor: Palette.paper,
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },
});
