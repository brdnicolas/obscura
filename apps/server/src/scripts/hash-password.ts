/**
 * pnpm hash-password — prints OWNER_PASSWORD_HASH for a password typed without echo.
 * The output is base64-encoded so it can be pasted in .env or docker compose without escaping `$`.
 */
import { hash } from '@node-rs/argon2';

async function readHidden(prompt: string): Promise<string> {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) {
    const chunks: Buffer[] = [];
    for await (const chunk of stdin) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString('utf8').trim();
  }
  stdout.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');
  return new Promise((resolve) => {
    let value = '';
    stdin.on('data', (key: string) => {
      if (key === '\u0003') process.exit(130);
      if (key === '\r' || key === '\n') {
        stdin.setRawMode(false);
        stdin.pause();
        stdout.write('\n');
        resolve(value);
      } else if (key === '\u007f') value = value.slice(0, -1);
      else value += key;
    });
  });
}

const password = await readHidden('Owner password: ');
if (password.length < 8) {
  console.error('Use at least 8 characters.');
  process.exit(1);
}
const encoded = Buffer.from(await hash(password)).toString('base64');
console.log(`\nOWNER_PASSWORD_HASH=${encoded}`);
