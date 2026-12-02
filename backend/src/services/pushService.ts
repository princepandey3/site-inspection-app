export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

/**
 * Dispatches an Expo push notification to an engineer's registered device token
 * when a new RFI is assigned or submitted. Safe no-op if token is absent or invalid.
 */
export async function sendExpoPushNotification(
  pushToken: string | undefined,
  payload: PushPayload
): Promise<{ sent: boolean; reason?: string }> {
  if (
    !pushToken ||
    (!pushToken.startsWith('ExponentPushToken[') && !pushToken.startsWith('ExpoPushToken['))
  ) {
    return { sent: false, reason: 'no_valid_expo_token' };
  }

  try {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: pushToken,
        sound: 'default',
        title: payload.title,
        body: payload.body,
        data: payload.data ?? {},
      }),
    });

    if (!res.ok) {
      return { sent: false, reason: `http_${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    console.warn('Expo push dispatch failed (non-fatal):', (err as Error).message);
    return { sent: false, reason: 'network_error' };
  }
}
