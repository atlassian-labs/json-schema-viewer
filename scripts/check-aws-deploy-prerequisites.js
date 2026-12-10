const { spawnSync } = require('node:child_process');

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
  ['sts', 'get-caller-identity', '--output', 'json'],
  { encoding: 'utf8' },
);
if (identity.status !== 0) {
  const details = (identity.stderr || identity.error?.message || '').trim();
  const profile = process.env.AWS_PROFILE;
  const source = profile ? `AWS profile "${profile}"` : 'The active AWS credential chain';
  const guidance = profile
    ? ` Run \`aws sso login --profile ${profile}\` and retry.`
    : ' Set AWS_PROFILE to the profile you intend to use, or authenticate the default profile.';
  fail(`${source} is not authenticated${details ? `: ${details}` : ''}.${guidance}`);
}

let caller;
try {
  caller = JSON.parse(identity.stdout);
} catch {
  fail('AWS STS returned an unreadable caller identity.');
}
if (caller.Account !== '110055367801') {
  fail(`The active AWS credentials are authenticated to account ${caller.Account}, expected 110055367801.`);
}

if (/AdministratorAccess/i.test(caller.Arn || '')) {
  fail(`The active AWS identity is ${caller.Arn}; use a dedicated production deployment role instead.`);
}

const source = process.env.AWS_PROFILE ? `profile "${process.env.AWS_PROFILE}"` : 'the default credential chain';
console.log(`AWS CLI v2 ready; ${source} is authenticated to account ${caller.Account} as ${caller.Arn}.`);
