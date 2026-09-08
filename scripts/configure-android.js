import fs from 'fs';
import path from 'path';

const manifestPath = path.resolve('android/app/src/main/AndroidManifest.xml');

if (fs.existsSync(manifestPath)) {
  let content = fs.readFileSync(manifestPath, 'utf8');

  const permissions = [
    '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
    '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
    '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" />',
    '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
    '<uses-permission android:name="android.permission.MANAGE_EXTERNAL_STORAGE" />',
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    '<uses-feature android:name="android.hardware.microphone" android:required="false" />',
  ];

  let added = false;
  permissions.forEach((perm) => {
    const permName = perm.match(/android:name="([^"]+)"/)?.[1];
    if (permName && !content.includes(permName)) {
      content = content.replace('</manifest>', `    ${perm}\n</manifest>`);
      added = true;
    }
  });

  // Enable android:requestLegacyExternalStorage on application tag if not present
  if (!content.includes('android:requestLegacyExternalStorage')) {
    content = content.replace('<application', '<application android:requestLegacyExternalStorage="true"');
    added = true;
  }

  if (added) {
    fs.writeFileSync(manifestPath, content, 'utf8');
    console.log('Successfully configured Android permissions and storage flags.');
  } else {
    console.log('Android permissions already configured.');
  }
} else {
  console.log('AndroidManifest.xml not found yet, skipping configuration.');
}
