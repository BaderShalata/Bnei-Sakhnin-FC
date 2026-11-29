import 'dart:io';

import '../../../core/api/api_client.dart';
import 'notification_preferences.dart';

class SettingsRepository {
  const SettingsRepository(this._api);

  final ApiClient _api;

  Future<NotificationPreferences> preferences() async {
    final data = await _api.get<Map<String, dynamic>>(
      '/me/notification-preferences',
    );
    return NotificationPreferences.fromJson(data);
  }

  Future<NotificationPreferences> update(Map<String, dynamic> patch) async {
    final data = await _api.patch<Map<String, dynamic>>(
      '/me/notification-preferences',
      body: patch,
    );
    return NotificationPreferences.fromJson(data);
  }

  /// Registers this installation.
  ///
  /// The FCM token is omitted for now — Firebase Messaging is not wired into the app yet,
  /// and sending a placeholder would create a device row that looks reachable and is not.
  /// Registering without one still records the installation, its platform and its
  /// timezone, which is what scheduling against quiet hours needs.
  Future<void> registerDevice({
    required String deviceIdentifier,
    String? fcmToken,
  }) async {
    await _api.post<dynamic>(
      '/me/devices',
      body: {
        'deviceIdentifier': deviceIdentifier,
        'platform': Platform.isIOS
            ? 'ios'
            : Platform.isAndroid
            ? 'android'
            : 'web',
        if (fcmToken != null) 'fcmToken': fcmToken,
        'timezone': DateTime.now().timeZoneName,
      },
    );
  }

  Future<void> detachDevice(String deviceIdentifier) async {
    await _api.post<dynamic>(
      '/me/devices/detach',
      body: {'deviceIdentifier': deviceIdentifier},
    );
  }
}
