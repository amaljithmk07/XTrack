import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useExpenses } from '../context/ExpenseContext';
import { ReleaseManifest } from '../utils/updateChecker';

interface UpdateBannerProps {
  release: ReleaseManifest;
  onDismiss: () => void;
}

/**
 * Dismissible Black & Gold Liquid Glass banner displayed when a newer release exists.
 */
export const UpdateBanner: React.FC<UpdateBannerProps> = ({ release, onDismiss }) => {
  const { theme } = useExpenses();
  const isWeb = Platform.OS === 'web';

  const handleAction = () => {
    if (isWeb && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    void Linking.openURL(release.apkUrl);
  };

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: theme.heroBg,
          borderColor: theme.borderGold,
        },
      ]}
    >
      <View style={[styles.topRim, { backgroundColor: theme.glassTopHighlight }]} />

      <View style={[styles.iconWrap, { backgroundColor: theme.primarySoft, borderColor: theme.glassActiveBorder }]}>
        <MaterialCommunityIcons
          name={isWeb ? 'creation' : 'cellphone-arrow-down'}
          size={18}
          color={theme.primaryBright}
        />
      </View>

      <View style={styles.textWrap}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Update Available
          </Text>
          <View style={[styles.versionPill, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.versionText, { color: theme.primaryBright }]}>
              v{release.version}
            </Text>
          </View>
        </View>
        <Text style={[styles.changelog, { color: theme.textSecondary }]} numberOfLines={2}>
          {release.changelog}
        </Text>
      </View>

      <Pressable
        accessibilityLabel={isWeb ? 'Refresh for new update' : 'Download APK update'}
        onPress={handleAction}
        style={({ pressed }) => [
          styles.actionBtn,
          { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <MaterialCommunityIcons
          name={isWeb ? 'refresh' : 'download'}
          size={14}
          color={theme.primaryTextOnGold}
        />
        <Text style={[styles.actionText, { color: theme.primaryTextOnGold }]}>
          {isWeb ? 'Refresh' : 'Download'}
        </Text>
      </Pressable>

      <Pressable
        accessibilityLabel="Dismiss update notice"
        onPress={onDismiss}
        hitSlop={8}
        style={styles.closeBtn}
      >
        <MaterialCommunityIcons name="close" size={16} color={theme.textMuted} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    marginHorizontal: 14,
    marginTop: 10,
    marginBottom: 2,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  topRim: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  versionPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 8,
  },
  versionText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  changelog: {
    fontSize: 11,
    lineHeight: 14,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 14,
    borderCurve: 'continuous',
  },
  actionText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 2,
  },
});
