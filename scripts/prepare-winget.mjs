/**
 * Вычисляет SHA256 собранного установщика release/dotReader-Setup-<version>.exe
 * и автоматически вписывает его в winget-манифест EvgLans.dotReader.installer.yaml.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
const version = pkg.version;
const exeName = `dotReader-Setup-${version}.exe`;
const exePath = path.resolve('release', exeName);

if (!fs.existsSync(exePath)) {
  console.error(`Установщик не найден: ${exePath}\nСначала выполните: npm.cmd run build:win`);
  process.exit(1);
}

const hash = crypto
  .createHash('sha256')
  .update(fs.readFileSync(exePath))
  .digest('hex')
  .toUpperCase();

const manifestDir = path.resolve('winget', 'manifests', 'e', 'EvgLans', 'dotReader', version);
const installerYamlPath = path.join(manifestDir, 'EvgLans.dotReader.installer.yaml');

if (!fs.existsSync(installerYamlPath)) {
  console.error(`Манифест не найден: ${installerYamlPath}`);
  process.exit(1);
}

let yaml = fs.readFileSync(installerYamlPath, 'utf8');
yaml = yaml.replace(/InstallerSha256:\s*\S+/, `InstallerSha256: ${hash}`);
fs.writeFileSync(installerYamlPath, yaml, 'utf8');

console.log(`Updated ${installerYamlPath}`);
console.log(`SHA256: ${hash}`);
