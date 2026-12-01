# M26c — Push notification UAT checklist

Manual verification for incoming-call push on Android (TECNO / physical device).

## Prerequisites

- Backend running: `php artisan serve --host=0.0.0.0 --port=8000`
- Queue worker running (push is queued): `php artisan queue:work`
- Firebase env set on backend (`FIREBASE_PROJECT_ID`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_CLIENT_EMAIL`)
- Provider and customer test accounts ready

## Steps

1. Install the app on TECNO:
   ```bash
   cd app && npm run android:device
   ```
2. Log in as **provider** (complete OTP).
3. Accept the notification permission prompt
   (“Rodwork uses notifications to alert you when customers call…”).
4. Verify FCM token was sent to backend:
   - `tail -f backend/storage/logs/laravel.log`
   - Look for `POST /api/user/fcm-token` with **200**
   - Optional: `backend/scripts/check-fcm-logs.sh`
5. Close the app completely (swipe away from recents).
6. On a second device/emulator (or curl as customer):
   - Log in as **customer**
   - Search for the provider
   - Tap **Call Now**
7. Expected within **5 seconds** on the provider’s phone:
   - Cyan-colored notification accent (`#03FEFE` / `rodwork_cyan`)
   - Title: `Incoming call`
   - Body: `A customer is calling you now.`
   - No customer name, phone, or exact location in the body
8. Tap the notification.
9. Expected: app opens to **Recent Contacts** (not Discover).

## Pass / fail notes

| Check | Pass? | Notes |
|-------|-------|-------|
| Permission prompt after login | | |
| `/api/user/fcm-token` 200 | | |
| Push arrives while app killed | | |
| Copy matches (no PII) | | |
| Tap → Recent Contacts | | |
