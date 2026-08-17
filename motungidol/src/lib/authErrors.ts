/** Supabase Auth 에러 메시지를 한글 안내 문구로 바꾼다. login.tsx / account.tsx 공용. */
export function translateAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return '이메일 또는 비밀번호가 올바르지 않습니다.';
  if (/email not confirmed/i.test(message)) return '이메일 확인이 필요합니다. 받은 메일함을 확인해주세요.';
  if (/user already registered/i.test(message)) return '이미 가입된 이메일입니다. 로그인해주세요.';
  if (/password should be at least/i.test(message)) return '비밀번호는 6자 이상이어야 합니다.';
  if (/new password should be different/i.test(message)) return '새 비밀번호는 기존과 달라야 합니다.';
  return message;
}
