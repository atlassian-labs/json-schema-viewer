const { spawnSync } = require('node:child_process');
const profile = process.env.AWS_PROFILE || 'AdministratorAccess-110055367801';

function fail(message) {
  console.error(`AWS deployment preflight failed: ${message}`);
  process.exit(1);
}

const version = spawnSync('aws', ['--version'], { encoding: 'utf8' });
if (version.error?.code === 'ENOENT') {
  fail('AWS CLI was not found on PATH. Enter `nix-shell -p awscli2` and retry.');
}
if (version.status !== 0) {
  fail(`AWS CLI could not run: ${(version.stderr || version.error?.message || '').trim()}`);
}
if (!/^aws-cli\/2\./.test(`${version.stdout}${version.stderr}`)) {
  fail('AWS CLI v2 is required.');
}

const identity = spawnSync(
  'aws',
  ['sts', 'get-caller-identity', '--profile', profile, '--output', 'json'],
  { encoding: 'utf8' },
);
if (identity.status !== 0) {
  const details = (identity.stderr || identity.error?.message || '').trim();
  fail(
    `AWS profile "${profile}" is not authenticated${details ? `: ${details}` : ''}. ` +
      `Run \`aws sso login --profile ${profile}\` and retry.`,
  );
}

let caller;
try {
  caller = JSON.parse(identity.stdout);
} catch {
  fail('AWS STS returned an unreadable caller identity.');
}
if (caller.Account !== '110055367801') {
  fail(`AWS profile "${profile}" is authenticated to account ${caller.Account}, expected 110055367801.`);
}

console.log(`AWS CLI v2 ready; profile "${profile}" is authenticated to account ${caller.Account} as ${caller.Arn}.`);
