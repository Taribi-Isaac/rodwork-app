import {
  parsePushData,
  routeForPushType,
} from '../src/lib/fcm';

describe('push notification routing', () => {
  test('routeForPushType maps incoming_call and availability_reminder', () => {
    expect(routeForPushType('incoming_call')).toBe('incoming_call');
    expect(routeForPushType('availability_reminder')).toBe(
      'availability_reminder',
    );
    expect(routeForPushType('other')).toBeNull();
    expect(routeForPushType(undefined)).toBeNull();
  });

  test('parsePushData keeps ids and type without inventing PII fields', () => {
    const payload = parsePushData({
      type: 'incoming_call',
      provider_id: '12',
      customer_id: '34',
      phone: '+2348012345678',
      lat: '4.81',
    });

    expect(payload).toEqual({
      type: 'incoming_call',
      provider_id: '12',
      customer_id: '34',
    });
    expect(Object.keys(payload)).not.toContain('phone');
    expect(Object.keys(payload)).not.toContain('lat');
  });

  test('incoming_call routes to Recent Contacts path and reminder to provider home', () => {
    const navigateToIncomingCall = jest.fn();
    const navigateToProviderHome = jest.fn();

    const route = (type: string | undefined) => {
      const mapped = routeForPushType(type);
      if (mapped === 'incoming_call') {
        navigateToIncomingCall();
      } else if (mapped === 'availability_reminder') {
        navigateToProviderHome();
      }
    };

    route('incoming_call');
    route('availability_reminder');
    route('unknown');

    expect(navigateToIncomingCall).toHaveBeenCalledTimes(1);
    expect(navigateToProviderHome).toHaveBeenCalledTimes(1);
  });
});
