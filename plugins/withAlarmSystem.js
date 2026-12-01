const { withAndroidManifest } = require('@expo/config-plugins');

// Модуль alarm приносит свои service/receiver через manifest library.
// Плагин добавляет разрешения и учит MainActivity показываться поверх
// блокировки и зажигать экран, когда срабатывает будильник.
const PERMISSIONS = [
  'android.permission.USE_FULL_SCREEN_INTENT',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
  'android.permission.WAKE_LOCK',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.VIBRATE',
];

module.exports = function withAlarmSystem(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] ?? [];
    for (const name of PERMISSIONS) {
      const exists = manifest['uses-permission'].some(
        (permission) => permission?.$?.['android:name'] === name
      );
      if (!exists) {
        manifest['uses-permission'].push({ $: { 'android:name': name } });
      }
    }

    const application = manifest.application?.[0];
    const activities = application?.activity ?? [];
    const main = activities.find((activity) =>
      String(activity?.$?.['android:name'] ?? '').endsWith('MainActivity')
    );
    if (main) {
      main.$['android:showWhenLocked'] = 'true';
      main.$['android:turnScreenOn'] = 'true';
      main.$['android:launchMode'] = 'singleTask';
    }

    return config;
  });
};
