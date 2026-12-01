import React, {useCallback, useEffect, useState} from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {useAuth} from '../contexts/AuthContext';
import {useTheme} from '../theme/ThemeProvider';
import {
  attachPushListeners,
  checkNotificationPermission,
  enablePushNotifications,
  openNotificationSettings,
  registerFcmTokenIfPermitted,
  setNotificationPermissionPref,
  type PushPayload,
  routeForPushType,
} from '../lib/fcm';
import {
  navigateToIncomingCall,
  navigateToProviderHome,
} from '../navigation/navigationRef';

/**
 * Push permission prompt, foreground banner, and open-from-notification routing.
 */
export function PushBootstrap() {
  const {isAuthenticated, isLoading} = useAuth();
  const {colors, tokens} = useTheme();
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [needsSettingsHint, setNeedsSettingsHint] = useState(false);
  const [banner, setBanner] = useState<{
    title: string;
    body: string;
    payload: PushPayload;
  } | null>(null);

  const handleOpened = useCallback((payload: PushPayload) => {
    const route = routeForPushType(payload.type);
    if (route === 'incoming_call') {
      navigateToIncomingCall();
    } else if (route === 'availability_reminder') {
      navigateToProviderHome();
    } else if (typeof __DEV__ !== 'undefined' && __DEV__ && payload.type) {
      console.log('[push] unhandled notification type', payload.type);
    }
  }, []);

  useEffect(() => {
    if (isLoading || !isAuthenticated) {
      return;
    }

    let cancelled = false;
    (async () => {
      const live = await checkNotificationPermission();
      if (cancelled) {
        return;
      }
      if (live === 'granted') {
        setShowPermissionModal(false);
        setNeedsSettingsHint(false);
        await registerFcmTokenIfPermitted();
        return;
      }
      setShowPermissionModal(true);
    })().catch(() => {});

    const unsubs = attachPushListeners({
      onForeground: (payload, title, body) => {
        setBanner({
          title: title || 'Rodwork',
          body: body || 'Tap to view',
          payload,
        });
      },
      onOpened: handleOpened,
    });

    return () => {
      cancelled = true;
      unsubs.forEach(u => {
        try {
          u();
        } catch {
          // ignore
        }
      });
    };
  }, [handleOpened, isAuthenticated, isLoading]);

  useEffect(() => {
    if (!banner) {
      return;
    }
    const t = setTimeout(() => setBanner(null), 6000);
    return () => clearTimeout(t);
  }, [banner]);

  const onEnable = async () => {
    const result = await enablePushNotifications();
    if (result.success) {
      setNeedsSettingsHint(false);
      setShowPermissionModal(false);
      return;
    }
    if (result.needsSettings) {
      setNeedsSettingsHint(true);
      return;
    }
    setShowPermissionModal(false);
  };

  const onNotNow = async () => {
    setShowPermissionModal(false);
    setNeedsSettingsHint(false);
    await setNotificationPermissionPref('denied');
  };

  return (
    <>
      {banner ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Incoming call — Tap to view"
          testID="push-foreground-banner"
          onPress={() => {
            handleOpened(banner.payload);
            setBanner(null);
          }}
          style={[
            styles.banner,
            {
              backgroundColor: colors.brandDeepBlue,
              borderColor: colors.brandCyan,
            },
          ]}>
          <Text style={{color: colors.textOnBrand, fontWeight: '800'}}>
            {banner.payload.type === 'incoming_call'
              ? 'Incoming call — Tap to view'
              : banner.title}
          </Text>
          <Text style={{color: colors.textOnBrand, marginTop: 2}}>
            {banner.body}
          </Text>
        </Pressable>
      ) : null}

      <Modal
        visible={showPermissionModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          onNotNow().catch(() => {});
        }}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {backgroundColor: colors.surface, borderColor: colors.border},
            ]}
            testID="notification-permission-modal">
            <Text
              style={{
                color: colors.textPrimary,
                fontWeight: '800',
                fontSize: 18,
                marginBottom: 8,
              }}>
              Stay reachable
            </Text>
            <Text style={{color: colors.textSecondary, marginBottom: 16}}>
              Rodwork uses notifications to alert you when customers call. You
              can turn this off anytime.
            </Text>
            {needsSettingsHint ? (
              <>
                <Text
                  style={{color: colors.textPrimary, marginBottom: 12}}
                  testID="notification-settings-hint">
                  Please enable notifications in Settings.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open Settings"
                  testID="open-notification-settings"
                  onPress={() => {
                    openNotificationSettings().catch(() => {});
                  }}
                  style={[
                    styles.primaryBtn,
                    {
                      backgroundColor: colors.brandDeepBlue,
                      minHeight: tokens.touch.minTouch,
                    },
                  ]}>
                  <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
                    Open Settings
                  </Text>
                </Pressable>
              </>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Enable Notifications"
                testID="enable-notifications"
                onPress={() => {
                  onEnable().catch(() => {});
                }}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: colors.brandDeepBlue,
                    minHeight: tokens.touch.minTouch,
                  },
                ]}>
                <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
                  Enable Notifications
                </Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Not Now"
              testID="notifications-not-now"
              onPress={() => {
                onNotNow().catch(() => {});
              }}
              style={{
                marginTop: 12,
                minHeight: tokens.touch.minTouch,
                justifyContent: 'center',
                alignItems: 'center',
              }}>
              <Text style={{color: colors.textSecondary, fontWeight: '600'}}>
                Not Now
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 52,
    left: 16,
    right: 16,
    zIndex: 1000,
    borderWidth: 2,
    borderRadius: 14,
    padding: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
  },
  primaryBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
