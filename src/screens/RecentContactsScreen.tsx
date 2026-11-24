import React, {useCallback, useEffect, useState} from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import {useTheme} from '../theme/ThemeProvider';
import {
  loadRecentContacts,
  type RecentContact,
} from '../lib/recentContacts';
import type {RootTabParamList} from '../navigation/types';

type Props = Partial<BottomTabScreenProps<RootTabParamList, 'RecentContacts'>>;

function formatViewedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function RecentContactsScreen({navigation}: Props = {}) {
  const {colors, tokens} = useTheme();
  const [rows, setRows] = useState<RecentContact[]>([]);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(() => {
    loadRecentContacts().then(list => {
      setRows(list);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    refresh();
    const unsub = navigation?.addListener?.('focus', refresh);
    return () => {
      unsub?.();
    };
  }, [navigation, refresh]);

  return (
    <SafeAreaView
      style={[styles.root, {backgroundColor: colors.surfaceMuted}]}
      edges={['top', 'left', 'right']}
      testID="screen-Recent Contacts">
      <Text
        style={[
          styles.title,
          {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
        ]}>
        Recent Contacts
      </Text>
      <Text style={[styles.subtitle, {color: colors.textSecondary}]}>
        Recently viewed providers
      </Text>

      {loaded && rows.length === 0 ? (
        <View style={styles.empty} testID="recent-empty">
          <Text style={{color: colors.textPrimary, textAlign: 'center'}}>
            You haven&apos;t viewed any providers yet. Search to find an
            artisan.
          </Text>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={item => String(item.providerId)}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{height: 10}} />}
          renderItem={({item}) => (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  minHeight: tokens.touch.minTouch,
                  ...tokens.shadow.soft,
                },
              ]}
              testID={`recent-${item.providerId}`}>
              <Text
                style={{
                  color: colors.textPrimary,
                  fontWeight: '700',
                  fontSize: tokens.typography.sizeMd,
                }}
                numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={{color: colors.textSecondary, fontSize: 13}}>
                Viewed {formatViewedAt(item.lastViewedAt)}
              </Text>
            </View>
          )}
          ListEmptyComponent={
            !loaded ? (
              <Text style={{color: colors.textSecondary, padding: 16}}>
                Loading…
              </Text>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  title: {
    fontWeight: '700',
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  subtitle: {
    paddingHorizontal: 24,
    marginBottom: 12,
    fontSize: 14,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 4,
  },
  empty: {
    flex: 1,
    paddingHorizontal: 32,
    justifyContent: 'center',
  },
});
