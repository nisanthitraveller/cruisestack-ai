"use client";

import { useEffect, useMemo, useState } from "react";

type CompanyUsage = {
  id: number;
  companyName: string;
  slug: string;
  status: string;
  totalCalls: number;
  apiCount: number;
  lastCalledAt: string | null;
};

type ApiUsage = {
  apiPath: string;
  httpMethod: string;
  callCount: number;
  firstCalledAt: string | null;
  lastCalledAt: string | null;
};

type UsageResponse = {
  summary: {
    totalCalls: number;
    companiesWithUsage: number;
    apiCount: number;
  };
  companies: CompanyUsage[];
  apis: ApiUsage[];
};

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-IN").format(Number(value || 0));
}

function formatDate(value: string | null) {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function ApiUsageClient() {
  const [data, setData] = useState<UsageResponse | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [query, setQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadUsage(companyId = selectedCompanyId) {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (companyId) params.set("companyId", companyId);
      if (query.trim()) params.set("q", query.trim());
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);

      const response = await fetch(`/api/adminmaster/api-usage?${params.toString()}`, {
        cache: "no-store",
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || "Unable to load API usage");
      setData(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load API usage");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsage("");
    }, 0);
    return () => window.clearTimeout(timer);
    // The initial request intentionally ignores filter state; Apply handles filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedCompany = useMemo(
    () => data?.companies.find((company) => String(company.id) === selectedCompanyId),
    [data, selectedCompanyId],
  );

  function applyFilters() {
    void loadUsage(selectedCompanyId);
  }

  function selectCompany(companyId: string) {
    setSelectedCompanyId(companyId);
    void loadUsage(companyId);
  }

  return (
    <>
      <section className="adminmaster-metrics" aria-label="API usage summary">
        <article className="adminmaster-metric-card">
          <span>Total calls</span>
          <strong>{formatNumber(data?.summary.totalCalls || 0)}</strong>
          <small>Across the selected companies and dates</small>
        </article>
        <article className="adminmaster-metric-card">
          <span>Companies using APIs</span>
          <strong>{formatNumber(data?.summary.companiesWithUsage || 0)}</strong>
          <small>Companies with at least one recorded call</small>
        </article>
        <article className="adminmaster-metric-card">
          <span>Selected APIs</span>
          <strong>{formatNumber(data?.summary.apiCount || 0)}</strong>
          <small>{selectedCompany ? selectedCompany.companyName : "Select a company to inspect"}</small>
        </article>
      </section>

      <section className="adminmaster-panel api-usage-panel">
        <div className="adminmaster-panel-header">
          <div>
            <h2>Company API usage</h2>
            <span>Only APIs documented in Swagger are counted.</span>
          </div>
          <button className="adminmaster-refresh" disabled={loading} onClick={applyFilters} type="button">
            {loading ? "Loading…" : "Refresh"}
          </button>
        </div>

        <div className="api-usage-filters">
          <select
            aria-label="Select company"
            onChange={(event) => selectCompany(event.target.value)}
            value={selectedCompanyId}
          >
            <option value="">All companies</option>
            {(data?.companies || []).map((company) => (
              <option key={company.id} value={company.id}>
                {company.companyName} ({company.slug})
              </option>
            ))}
          </select>
          <input
            aria-label="Search companies"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search company"
            value={query}
          />
          <label>
            From
            <input onChange={(event) => setFromDate(event.target.value)} type="date" value={fromDate} />
          </label>
          <label>
            To
            <input onChange={(event) => setToDate(event.target.value)} type="date" value={toDate} />
          </label>
          <button className="adminmaster-button primary" onClick={applyFilters} type="button">
            Apply
          </button>
        </div>

        {error ? <div className="adminmaster-login-error">{error}</div> : null}

        {loading && !data ? (
          <div className="adminmaster-empty">Loading API usage…</div>
        ) : (
          <div className="api-usage-layout">
            <div className="adminmaster-table-wrap">
              <table className="adminmaster-table api-usage-companies-table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Status</th>
                    <th>Total calls</th>
                    <th>APIs used</th>
                    <th>Last call</th>
                    <th>View</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.companies || []).map((company) => (
                    <tr className={String(company.id) === selectedCompanyId ? "selected" : ""} key={company.id}>
                      <td><strong>{company.companyName}</strong><small>{company.slug}</small></td>
                      <td><span className={`adminmaster-pill ${company.status === "Active" ? "active" : "blocked"}`}>{company.status}</span></td>
                      <td>{formatNumber(company.totalCalls)}</td>
                      <td>{formatNumber(company.apiCount)}</td>
                      <td>{formatDate(company.lastCalledAt)}</td>
                      <td><button className="adminmaster-button secondary" onClick={() => selectCompany(String(company.id))} type="button">View APIs</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data?.companies?.length ? <div className="adminmaster-empty">No companies found.</div> : null}
            </div>

            <div className="api-usage-detail">
              <div className="adminmaster-panel-header">
                <div>
                  <h3>{selectedCompany ? `${selectedCompany.companyName} APIs` : "Select a company"}</h3>
                  <span>{selectedCompany ? "Recorded calls by documented API" : "Choose View APIs from the company list"}</span>
                </div>
              </div>
              {selectedCompany ? (
                <div className="adminmaster-table-wrap">
                  <table className="adminmaster-table">
                    <thead><tr><th>Method</th><th>API</th><th>Calls</th><th>Last call</th></tr></thead>
                    <tbody>
                      {data?.apis.map((api) => (
                        <tr key={`${api.httpMethod}-${api.apiPath}`}>
                          <td><span className="api-method">{api.httpMethod}</span></td>
                          <td><code>{api.apiPath}</code></td>
                          <td>{formatNumber(api.callCount)}</td>
                          <td>{formatDate(api.lastCalledAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!data?.apis.length ? <div className="adminmaster-empty">No documented API calls recorded for this company.</div> : null}
                </div>
              ) : (
                <div className="adminmaster-empty">Select a company to see its API call counts.</div>
              )}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
