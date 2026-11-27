const fs = require('fs');
const path = require('path');
const https = require('https');

const backupDir = path.join(__dirname, '..', 'backups');
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

const now = new Date();
const timestamp = now.getFullYear().toString() +
  String(now.getMonth() + 1).padStart(2, '0') +
  String(now.getDate()).padStart(2, '0') + '_' +
  String(now.getHours()).padStart(2, '0') +
  String(now.getMinutes()).padStart(2, '0') +
  String(now.getSeconds()).padStart(2, '0');

console.log(`[Backup Engine] Starting auto-backup at ${timestamp}...`);

// 1. Electron AppData 폴더 스냅샷 백업
const appDataPlanty = path.join(process.env.APPDATA || '', 'planty');
const appDataTarget = path.join(backupDir, `appdata_planty_${timestamp}`);

if (fs.existsSync(appDataPlanty)) {
  try {
    fs.cpSync(appDataPlanty, appDataTarget, { recursive: true, filter: (src) => !src.includes('Cookies') && !src.includes('Cache') });
    console.log(`[Backup Engine] Electron AppData LevelDB backed up to ${appDataTarget}`);
  } catch (err) {
    console.warn(`[Backup Engine] Partial AppData copy (active files skipped): ${err.message}`);
  }
}

// 2. Firestore Cloud 데이터 직접 덤프 백업
const firestoreUrl = 'https://firestore.googleapis.com/v1/projects/planty-garden/databases/(default)/documents/planty_gardens/planty-family-garden?key=AIzaSyACS3jrmsh2_LYoobKXdPDoOuYE92wYzzI';

https.get(firestoreUrl, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      const backupFile = path.join(backupDir, `cloud_backup_${timestamp}.json`);
      fs.writeFileSync(backupFile, JSON.stringify(json, null, 2), 'utf-8');
      
      const careLogsField = json.fields?.careLogs?.mapValue?.fields || {};
      const dates = Object.keys(careLogsField);
      const plantsValues = json.fields?.plants?.arrayValue?.values || [];
      
      console.log(`[Backup Engine] Cloud backup completed successfully!`);
      console.log(`- Backup file: ${backupFile}`);
      console.log(`- Plants count: ${plantsValues.length}`);
      console.log(`- Care log dates: ${dates.length} days (${dates[0]} ~ ${dates[dates.length - 1]})`);
    } catch (e) {
      console.error(`[Backup Engine] Cloud dump parsing failed: ${e.message}`);
    }
  });
}).on('error', (err) => {
  console.error(`[Backup Engine] Cloud network request failed: ${err.message}`);
});
