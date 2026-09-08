import fs from 'fs';
import path from 'path';

const manifestPath = path.resolve('android/app/src/main/AndroidManifest.xml');

if (fs.existsSync(manifestPath)) {
  let content = fs.readFileSync(manifestPath, 'utf8');

  // Ensure xmlns:tools is present in <manifest
  if (!content.includes('xmlns:tools=')) {
    content = content.replace('<manifest', '<manifest xmlns:tools="http://schemas.android.com/tools"');
  }

  const permissions = [
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
    '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="32" tools:ignore="ScopedStorage" />',
    '<uses-permission android:name="android.permission.MANAGE_EXTERNAL_STORAGE" tools:ignore="ScopedStorage" />',
    '<uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />',
    '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
    '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
    '<uses-feature android:name="android.hardware.microphone" android:required="false" />',
  ];

  let added = false;
  permissions.forEach((perm) => {
    const permName = perm.match(/android:name="([^"]+)"/)?.[1];
    if (permName && !content.includes(`android:name="${permName}"`)) {
      content = content.replace('</manifest>', `    ${perm}\n</manifest>`);
      added = true;
    }
  });

  // Enable android:requestLegacyExternalStorage and android:preserveLegacyExternalStorage on application tag
  if (!content.includes('android:requestLegacyExternalStorage')) {
    content = content.replace(
      '<application',
      '<application android:requestLegacyExternalStorage="true" android:preserveLegacyExternalStorage="true"'
    );
    added = true;
  }

  fs.writeFileSync(manifestPath, content, 'utf8');
  console.log('Successfully updated AndroidManifest.xml with storage & audio permissions.');
} else {
  console.log('AndroidManifest.xml not found yet, will configure after npx cap add android.');
}
