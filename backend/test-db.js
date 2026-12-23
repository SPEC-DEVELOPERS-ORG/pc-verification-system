import pool from "./src/config/database.js";

async function testConnection() {
    try {
        const connection = await pool.getConnection();

        console.log("Database connected successfully!");

        const [rows] = await connection.query(
            "SELECT DATABASE() AS database_name"
        );

        console.log("Database:", rows[0].database_name);

        connection.release();
    } catch (error) {
        console.error("Database connection failed:", error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

testConnection();