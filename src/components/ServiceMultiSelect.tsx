import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useTaxonomy} from '../hooks/useTaxonomy';
import {useTheme} from '../theme/ThemeProvider';

export const SERVICE_SELECT_MIN = 1;
export const SERVICE_SELECT_MAX = 5;

type Props = {
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  testID?: string;
};

export function ServiceMultiSelect({
  selectedIds,
  onChange,
  testID = 'service-multi-select',
}: Props) {
  const {colors, tokens} = useTheme();
  const {categories, loading} = useTaxonomy();

  const toggle = (id: number) => {
    if (selectedIds.includes(id)) {
      if (selectedIds.length <= SERVICE_SELECT_MIN) {
        return;
      }
      onChange(selectedIds.filter(x => x !== id));
      return;
    }
    if (selectedIds.length >= SERVICE_SELECT_MAX) {
      return;
    }
    onChange([...selectedIds, id]);
  };

  return (
    <View testID={testID}>
      <Text style={{color: colors.textSecondary, marginBottom: 8}}>
        Select 1–5 services you offer.
      </Text>
      <Text
        style={{color: colors.textPrimary, fontWeight: '700', marginBottom: 10}}
        testID={`${testID}-count`}>
        {selectedIds.length} service{selectedIds.length === 1 ? '' : 's'} selected
        {selectedIds.length >= SERVICE_SELECT_MAX ? ' (max)' : ''}
      </Text>
      {loading ? (
        <Text style={{color: colors.textSecondary}}>Loading services…</Text>
      ) : (
        <View style={styles.wrap}>
          {categories.map(cat => {
            const selected = selectedIds.includes(cat.id);
            const blockedAdd =
              !selected && selectedIds.length >= SERVICE_SELECT_MAX;
            const blockedRemove =
              selected && selectedIds.length <= SERVICE_SELECT_MIN;
            const blocked = blockedAdd || blockedRemove;
            return (
              <Pressable
                key={cat.id}
                accessibilityRole="checkbox"
                accessibilityState={{checked: selected, disabled: blocked}}
                accessibilityLabel={cat.name}
                testID={`${testID}-option-${cat.id}`}
                disabled={blocked}
                onPress={() => toggle(cat.id)}
                style={[
                  styles.chip,
                  {
                    borderColor: selected ? colors.brandDeepBlue : colors.border,
                    backgroundColor: selected
                      ? colors.brandDeepBlue
                      : colors.surfaceMuted,
                    minHeight: tokens.touch.minTouch,
                    opacity: blockedAdd ? 0.45 : 1,
                  },
                ]}>
                <Text
                  style={{
                    color: selected ? colors.textOnBrand : colors.textPrimary,
                    fontWeight: '700',
                  }}>
                  {selected ? '✓ ' : ''}
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  chip: {
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'center',
  },
});
