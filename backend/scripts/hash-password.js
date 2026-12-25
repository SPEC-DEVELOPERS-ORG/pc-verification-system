import bcrypt from "bcrypt";

const password = process.argv[2];

if (!password) {
    console.error('Usage: npm run hash-password -- "<password>"');
    process.exit(1);
}

if (password.length < 8) {
    console.error("Password must be at least 8 characters long.");
    process.exit(1);
}

if (Buffer.byteLength(password, "utf8") > 72) {
    console.error("Password must not exceed 72 bytes.");
    process.exit(1);
}

const hash = await bcrypt.hash(password, 12);
console.log(hash);
