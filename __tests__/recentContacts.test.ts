/**
 * @format
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearRecentContacts,
  loadRecentContacts,
  recordRecentContact,
  RECENT_CONTACTS_KEY,
  RECENT_CONTACTS_LIMIT,
} from '../src/lib/recentContacts';

beforeEach(async () => {
  await clearRecentContacts();
  (AsyncStorage.setItem as jest.Mock).mockClear();
  (AsyncStorage.getItem as jest.Mock).mockClear();
});

test('recordRecentContact upserts and sorts by lastViewedAt', async () => {
  await recordRecentContact({providerId: 1, name: 'Ada'});
  await recordRecentContact({providerId: 2, name: 'Bola'});
  await recordRecentContact({providerId: 1, name: 'Ada Fixes'});

  const rows = await loadRecentContacts();
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatchObject({providerId: 1, name: 'Ada Fixes'});
  expect(rows[1]).toMatchObject({providerId: 2, name: 'Bola'});
  expect(AsyncStorage.setItem).toHaveBeenCalledWith(
    RECENT_CONTACTS_KEY,
    expect.any(String),
  );
});

test('recordRecentContact caps at 20 entries', async () => {
  for (let i = 0; i < RECENT_CONTACTS_LIMIT + 5; i += 1) {
    await recordRecentContact({providerId: i + 1, name: `P${i + 1}`});
  }
  const rows = await loadRecentContacts();
  expect(rows).toHaveLength(RECENT_CONTACTS_LIMIT);
  expect(rows[0].providerId).toBe(RECENT_CONTACTS_LIMIT + 5);
});
