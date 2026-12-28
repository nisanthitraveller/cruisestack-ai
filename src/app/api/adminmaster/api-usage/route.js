import { NextResponse } from "next/server";
import pool from "@/lib/db_mysql";
import {
  getAdminMasterFromSession,
  hasAdminMasterPermission,
} from "@/lib/adminMasterAuth";

export const dynamic = "force-dynamic";

function errorResponse(message, status = 400) {
  return NextResponse.json({ message }, { status });
}

function validDate(value) {
  const normalized = String(value || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : null;
}

function numberValue(value) {
  return Number(value || 0);
}

function normalizeCompany(row) {
  return {
    id: Number(row.id),
    companyName: row.company_name,
    slug: row.slug,
    status: Number(row.status) === 1 ? "Active" : "Inactive",
    totalCalls: numberValue(row.total_calls),
    apiCount: numberValue(row.api_count),
    lastCalledAt: row.last_called_at || null,
  };
}

function normalizeApi(row) {
  return {
    apiPath: row.api_path,
    httpMethod: row.http_method,
    callCount: numberValue(row.call_count),
    firstCalledAt: row.first_called_at || null,
    lastCalledAt: row.last_called_at || null,
  };
}

export async function GET(request) {
  let connection;

  try {
    const admin = await getAdminMasterFromSession(request);
    if (!admin) return errorResponse("Master admin login required", 401);
    if (!hasAdminMasterPermission(admin, "api_usage.view")) {
      return errorResponse("API usage permission required", 403);
    }

    const searchParams = request.nextUrl.searchParams;
    const companyId = Number(searchParams.get("companyId") || 0);
    const query = String(searchParams.get("q") || "").trim();
    const fromDate = validDate(searchParams.get("fromDate"));
    const toDate = validDate(searchParams.get("toDate"));

    if (searchParams.get("companyId") && (!companyId || companyId < 1)) {
      return errorResponse("Invalid companyId");
    }

    connection = await pool.getConnection();

    const joinConditions = [];
    const joinParams = [];
    if (fromDate) {
      joinConditions.push("u.usage_date >= ?");
      joinParams.push(fromDate);
    }
    if (toDate) {
      joinConditions.push("u.usage_date <= ?");
      joinParams.push(toDate);
    }

    const whereConditions = [];
    const whereParams = [];
    if (companyId) {
      whereConditions.push("c.id = ?");
      whereParams.push(companyId);
    }
    if (query) {
      whereConditions.push("(c.company_name LIKE ? OR c.slug LIKE ?)");
      whereParams.push(`%${query}%`, `%${query}%`);
    }

    const joinClause = joinConditions.length
      ? ` AND ${joinConditions.join(" AND ")}`
      : "";
    const whereClause = whereConditions.length
      ? `WHERE ${whereConditions.join(" AND ")}`
      : "";

    const [companyRows] = await connection.query(
      `
        SELECT
          c.id,
          c.company_name,
          c.slug,
          c.status,
          COALESCE(SUM(u.call_count), 0) AS total_calls,
          COUNT(DISTINCT u.api_path, u.http_method) AS api_count,
          MAX(u.last_called_at) AS last_called_at
        FROM companies c
        LEFT JOIN company_api_usage_daily u
          ON u.company_id = c.id${joinClause}
        ${whereClause}
        GROUP BY c.id, c.company_name, c.slug, c.status
        ORDER BY total_calls DESC, c.company_name ASC
      `,
      [...joinParams, ...whereParams],
    );

    let apiRows = [];
    if (companyId) {
      const detailConditions = ["company_id = ?"];
      const detailParams = [companyId];
      if (fromDate) {
        detailConditions.push("usage_date >= ?");
        detailParams.push(fromDate);
      }
      if (toDate) {
        detailConditions.push("usage_date <= ?");
        detailParams.push(toDate);
      }

      const [rows] = await connection.query(
        `
          SELECT
            api_path,
            http_method,
            SUM(call_count) AS call_count,
            MIN(first_called_at) AS first_called_at,
            MAX(last_called_at) AS last_called_at
          FROM company_api_usage_daily
          WHERE ${detailConditions.join(" AND ")}
          GROUP BY api_path, http_method
          ORDER BY call_count DESC, api_path ASC, http_method ASC
        `,
        detailParams,
      );
      apiRows = rows.map(normalizeApi);
    }

    const companies = companyRows.map(normalizeCompany);
    return NextResponse.json({
      filters: { companyId: companyId || null, q: query, fromDate, toDate },
      summary: {
        totalCalls: companies.reduce((total, row) => total + row.totalCalls, 0),
        companiesWithUsage: companies.filter((row) => row.totalCalls > 0).length,
        apiCount: apiRows.length,
      },
      companies,
      apis: apiRows,
    });
  } catch (error) {
    console.error("Admin API usage error:", error);
    return errorResponse(
      error?.code === "ER_NO_SUCH_TABLE"
        ? "API usage migration has not been applied yet"
        : "Unable to load API usage",
      error?.code === "ER_NO_SUCH_TABLE" ? 503 : 500,
    );
  } finally {
    if (connection) connection.release();
  }
}
