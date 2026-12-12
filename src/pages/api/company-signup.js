import crypto from "crypto";
import bcrypt from "bcryptjs";
import pool from "../../lib/db_mysql";

const plans = new Set(["Beginner", "Professional", "Enterprise", "Enterprise Plus"]);

const MASTER_PREFIX = "cruisestack_";

const excludedTemplateTables = ["cruisestack_logs", "cruisestack_migrations"];
const duplicateCheckExcludedSlugs = ["gmc", "getmycruise"];

function createSlug(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

function tableSafePrefix(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 100);
}

function normalizeDomain(value) {
  if (!value) return null;

  return value
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
}

function generateWhitelabelToken() {
  return crypto.randomBytes(32).toString("hex");
}

function createWhitelabelSessionExpiry() {
  return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
}

async function ensureWhitelabelSessionsTable(connection, tableName) {
  await connection.query(
    `
    CREATE TABLE IF NOT EXISTS \`${tableName}\` (
      id bigint(20) NOT NULL AUTO_INCREMENT,
      token varchar(128) NOT NULL,
      agent_id bigint(20) NOT NULL,
      expires_at datetime NOT NULL,
      created_at datetime DEFAULT current_timestamp(),
      PRIMARY KEY (id),
      UNIQUE KEY token (token),
      KEY token_2 (token),
      KEY agent_id (agent_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `,
  );
}

async function ensureActivityLogsTable(connection, tableName) {
  await connection.query(
    `
    CREATE TABLE IF NOT EXISTS \`${tableName}\` (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      package_url VARCHAR(255) NULL,
      activity_type VARCHAR(100) NOT NULL,
      activity_name VARCHAR(150) NOT NULL,
      source_page VARCHAR(150) NULL,
      api_endpoint VARCHAR(255) NULL,
      http_method VARCHAR(20) NULL,
      agent_id VARCHAR(100) NULL,
      agent_name VARCHAR(255) NULL,
      agent_email VARCHAR(255) NULL,
      user_id VARCHAR(100) NULL,
      user_name VARCHAR(255) NULL,
      user_email VARCHAR(255) NULL,
      user_role VARCHAR(100) NULL,
      customer_id VARCHAR(100) NULL,
      customer_email VARCHAR(255) NULL,
      tracking_token VARCHAR(255) NULL,
      action_by VARCHAR(255) NULL,
      request_payload JSON NULL,
      response_payload JSON NULL,
      metadata JSON NULL,
      status_code INT NULL,
      is_success TINYINT(1) NULL,
      error_message TEXT NULL,
      duration_ms INT NULL,
      ip_address VARCHAR(100) NULL,
      user_agent TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      INDEX idx_activity_package_url (package_url),
      INDEX idx_activity_type (activity_type),
      INDEX idx_activity_name (activity_name),
      INDEX idx_activity_agent_id (agent_id),
      INDEX idx_activity_customer_id (customer_id),
      INDEX idx_activity_tracking_token (tracking_token),
      INDEX idx_activity_created_at (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `,
  );
}

export default async function handler(req, res) {
  let connection;

  try {
    if (req.method !== "POST") {
      res.setHeader("Allow", ["POST"]);
      return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    const {
      companyName,
      domain: rawDomain,
      logo,
      primaryColor,
      secondaryColor,
      supportEmail: rawSupportEmail,
      adminPassword: rawAdminPassword,
      currency: rawCurrency,
      planType: rawPlanType,
    } = req.body;

    const normalizedCompanyName = companyName?.trim();
    const supportEmail = rawSupportEmail?.trim().toLowerCase();
    const adminPassword = rawAdminPassword?.trim();
    const slug = normalizedCompanyName ? createSlug(normalizedCompanyName) : "";
    const tablePrefix = tableSafePrefix(slug);
    const domain = normalizeDomain(rawDomain);
    const planType = plans.has(rawPlanType) ? rawPlanType : "Beginner";
    const currency = rawCurrency?.trim().toUpperCase() || "USD";

    if (!normalizedCompanyName || !slug || !tablePrefix || !supportEmail) {
      return res.status(400).json({
        message: "Company name and support email are required",
      });
    }

    if (!adminPassword || adminPassword.length < 8) {
      return res.status(400).json({
        message: "Admin password must be at least 8 characters",
      });
    }

    const hashedAdminPassword = await bcrypt.hash(adminPassword, 10);

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [existing] = await connection.query(
      `
      SELECT id
      FROM companies
      WHERE (
          slug = ?
          OR support_email = ?
          OR (? IS NOT NULL AND domain = ?)
        )
        AND LOWER(slug) NOT IN (?, ?)
      LIMIT 1
      `,
      [slug, supportEmail, domain, domain, ...duplicateCheckExcludedSlugs],
    );

    if (existing.length > 0) {
      await connection.rollback();

      return res.status(409).json({
        message: "A company with this name, email, or domain already exists",
      });
    }

    const [result] = await connection.query(
      `
      INSERT INTO companies
        (
          company_name,
          slug,
          domain,
          logo,
          primary_color,
          secondary_color,
          support_email,
          currency,
          plan_type,
          status
        )
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `,
      [
        normalizedCompanyName,
        slug,
        domain,
        logo?.trim() || null,
        primaryColor?.trim() || "#003366",
        secondaryColor?.trim() || "#ffffff",
        supportEmail,
        currency,
        planType,
      ],
    );

    const [tables] = await connection.query(
      `SHOW TABLES LIKE '${MASTER_PREFIX}%'`,
    );

    const templateTables = tables
      .map((row) => Object.values(row)[0])
      .filter((table) => !excludedTemplateTables.includes(table));

    if (templateTables.length === 0) {
      throw new Error("No cruisestack master template tables found");
    }

    const createdTables = [];

    for (const templateTable of templateTables) {
      const newTable = templateTable.replace(MASTER_PREFIX, `${tablePrefix}_`);

      const createTableSql = `
        CREATE TABLE IF NOT EXISTS \`${newTable}\`
        LIKE \`${templateTable}\`
      `;

      console.log("Creating company table:");
      console.log(createTableSql);

      await connection.query(createTableSql);
      createdTables.push(newTable);
    }

    const companyId = result.insertId;
    const agentTable = `${tablePrefix}_agent`;
    const whitelabelSessionsTable = `${tablePrefix}_whitelabel_sessions`;
    const activityLogsTable = `${tablePrefix}_activity_logs`;

    await ensureWhitelabelSessionsTable(connection, whitelabelSessionsTable);
    await ensureActivityLogsTable(connection, activityLogsTable);

    if (!createdTables.includes(whitelabelSessionsTable)) {
      createdTables.push(whitelabelSessionsTable);
    }

    if (!createdTables.includes(activityLogsTable)) {
      createdTables.push(activityLogsTable);
    }

    const insertAgentSql = `
        INSERT INTO \`${agentTable}\`
          (
            name,
            email,
            password,
            mobile,
            company_name,
            address,
            primary_contact_name,
            gst_number,
            bank_name,
            bank_account_number,
            bank_account_name,
            ifsc_code,
            branch_name,
            logo,
            status,
            type,
            user_id,
            agency_code,
            company_id
          )
        VALUES
          (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

    const [agentResult] = await connection.query(insertAgentSql, [
      normalizedCompanyName,
      supportEmail,
      hashedAdminPassword,
      null,
      normalizedCompanyName,
      domain,
      `${slug}_test`,
      null,
      null,
      null,
      null,
      null,
      null,
      logo?.trim() || null,
      1,
      "Admin",
      `${slug}_test`,
      slug,
      companyId,
    ]);

    console.log("Default agent inserted into:", agentTable);

    const whitelabelToken = generateWhitelabelToken();

    await connection.query(
      `
        INSERT INTO \`${whitelabelSessionsTable}\`
          (token, agent_id, expires_at)
        VALUES
          (?, ?, ?)
        `,
      [whitelabelToken, agentResult.insertId, createWhitelabelSessionExpiry()],
    );

    console.log(
      "Default whitelabel session inserted into:",
      whitelabelSessionsTable,
    );

    await connection.commit();

    return res.status(201).json({
      company: {
        id: result.insertId,
        companyName: normalizedCompanyName,
        slug,
        tablePrefix,
        domain,
        logo: logo?.trim() || null,
        primaryColor: primaryColor?.trim() || "#003366",
        secondaryColor: secondaryColor?.trim() || "#ffffff",
        supportEmail,
        currency,
        planType,
        status: 1,
      },
      defaultAgent: {
        id: agentResult.insertId,
        email: supportEmail,
        userId: `${slug}_test`,
        agencyCode: slug,
      },
      createdTables,
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Company Signup Error:", error);

    return res.status(500).json({
      message: error.message || "Internal server error",
    });
  } finally {
    if (connection) connection.release();
  }
}
