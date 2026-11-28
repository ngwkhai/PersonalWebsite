/**
 * Prints the environment variables the admin needs, from a password you type.
 *
 *   pnpm admin:hash
 *
 * The password is read without echo and never written anywhere; only its
 * scrypt hash is printed. Paste the output into .env.local and into the
 * project's environment variables on Vercel.
 */
import { randomBytes } from 'node:crypto';
import { hashPassword } from '../lib/admin/password';

function ask(question: string, hidden: boolean): Promise<string> {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(question);
    if (!hidden || !stdin.isTTY) {
      stdin.resume();
      stdin.setEncoding('utf8');
      stdin.once('data', (data) => {
        stdin.pause();
        resolve(String(data).replace(/\r?\n$/, ''));
      });
      return;
    }
    let value = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (char: string) => {
      if (char === '\u0003') process.exit(130); // Ctrl-C
      if (char === '\r' || char === '\n') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off('data', onData);
        stdout.write('\n');
        resolve(value);
        return;
      }
      if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
      else value += char;
    };
    stdin.on('data', onData);
  });
}

async function main() {
  const username = (await ask('Tên đăng nhập: ', false)).trim();
  if (!username) throw new Error('Tên đăng nhập không được để trống.');

  const password = await ask('Mật khẩu (ít nhất 12 ký tự): ', true);
  if (password.length < 12) throw new Error('Mật khẩu quá ngắn — cần ít nhất 12 ký tự.');
  const again = await ask('Nhập lại mật khẩu: ', true);
  if (again !== password) throw new Error('Hai lần nhập không khớp.');

  const hash = await hashPassword(password);
  const secret = () => randomBytes(32).toString('base64url');

  console.log(`
# Dán vào .env.local và Vercel → Settings → Environment Variables.
# Đổi mật khẩu = chạy lại lệnh này và thay ADMIN_PASSWORD_HASH; mọi phiên cũ bị đăng xuất.
ADMIN_USERNAME="${username}"
ADMIN_PASSWORD_HASH="${hash}"

# Chỉ tạo một lần. Đổi SESSION_SECRET cũng đăng xuất mọi phiên;
# đổi IP_HASH_SECRET làm mã khách cũ không còn khớp với mã mới.
SESSION_SECRET="${secret()}"
IP_HASH_SECRET="${secret()}"
CRON_SECRET="${secret()}"`);
}

main().catch((error: Error) => {
  console.error(`\n${error.message}`);
  process.exit(1);
});
