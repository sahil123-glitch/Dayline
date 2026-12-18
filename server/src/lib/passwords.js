import bcrypt from 'bcryptjs';

const ROUNDS = 12;

// Compared against when an email is unknown, so that login takes the same time
// whether or not the account exists.
const placeholderHash = bcrypt.hashSync('no-such-account', ROUNDS);

export const hashPassword = (password) => bcrypt.hash(password, ROUNDS);

export const verifyPassword = (password, hash) => bcrypt.compare(password, hash ?? placeholderHash);
