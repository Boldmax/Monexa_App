// Usage: node scripts/make-admin.js your@email.com
require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const { pool } = require("../config/db");

const email = process.argv[2];
if (!email) { console.error("Usage: node scripts/make-admin.js your@email.com"); process.exit(1); }

const run = async () => {
  const client = await pool.connect();
  try {
    const { rows } = await client.query(
      "UPDATE users SET role='admin' WHERE email=$1 RETURNING id, full_name, email, role",
      [email]
    );
    if (!rows[0]) { console.error(`❌ No user found with email: ${email}`); process.exit(1); }
    console.log(`✅ ${rows[0].full_name} (${rows[0].email}) is now an admin`);
  } catch (err) {
    console.error("❌ Error:", err.message);
  } finally {
    client.release();
    pool.end();
  }
};

run();
