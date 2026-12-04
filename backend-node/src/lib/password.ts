import bcrypt from 'bcryptjs'

const ROUNDS = 12

export const hashPassword = (plain: string) => bcrypt.hash(plain, ROUNDS)
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash)

/** Strong-password policy for staff accounts. */
export function passwordProblems(pw: string): string[] {
  const problems: string[] = []
  if (pw.length < 12) problems.push('at least 12 characters')
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw)) problems.push('upper- and lower-case letters')
  if (!/\d/.test(pw)) problems.push('a number')
  return problems
}

/** A constant hash used to equalise timing when an email is not found. */
export const DUMMY_HASH = '$2b$12$f4Mws/PDUghCl5iFZ9SBsO1xhl/GdELzN.o695jWuhjy2WmJw1Oi.'
