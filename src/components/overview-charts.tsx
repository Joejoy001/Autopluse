"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, TrendingUp } from "lucide-react";
import { EmptyState } from "./empty-state";
import type { OverviewData } from "@/lib/types";
import { formatSentiment } from "@/lib/utils";

interface ChartProps {
  dark: boolean;
}

export function SentimentOverTimeChart({
  data,
  dark,
}: ChartProps & { data: OverviewData["sentimentOverTime"] }) {
  if (data.length === 0) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="No scored feedback yet"
        description="Once n8n scores replies in this period, your sentiment trend will appear here."
        className="border-0 bg-transparent py-10 dark:bg-transparent"
      />
    );
  }

  const gridColor = dark ? "#1e293b" : "#e2e8f0";
  const axisColor = dark ? "#94a3b8" : "#64748b";
  const lineColor = dark ? "#3b82f6" : "#1e3a8a";
  const tooltipBg = dark ? "#0f172a" : "#ffffff";
  const tooltipBorder = dark ? "#334155" : "#e2e8f0";

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="sentimentFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={lineColor} stopOpacity={dark ? 0.32 : 0.18} />
              <stop offset="95%" stopColor={lineColor} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: axisColor }}
            axisLine={{ stroke: gridColor }}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis
            domain={[-100, 100]}
            ticks={[-100, -50, 0, 50, 100]}
            tick={{ fontSize: 11, fill: axisColor }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => (v > 0 ? `+${v}` : String(v))}
          />
          <ReferenceLine
            y={0}
            stroke={dark ? "#475569" : "#94a3b8"}
            strokeDasharray="4 4"
            strokeWidth={1}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: tooltipBg,
              borderColor: tooltipBorder,
              borderRadius: "12px",
              fontSize: "12px",
              boxShadow: "0 10px 25px -5px rgba(15,23,42,0.15)",
            }}
            labelStyle={{ fontWeight: 600, marginBottom: 4, color: dark ? "#f8fafc" : "#0f172a" }}
            formatter={(value, _name, item) => {
              const num = typeof value === "number" ? value : Number(value ?? 0);
              const payload = item?.payload as { count?: number } | undefined;
              const cnt = payload?.count ?? 1;
              return [`${formatSentiment(num)} (${cnt} ${cnt === 1 ? "reply" : "replies"})`, "Avg sentiment"];
            }}
          />
          <Area
            type="monotone"
            dataKey="avgSentiment"
            stroke={lineColor}
            strokeWidth={2.25}
            fill="url(#sentimentFill)"
            dot={{ r: 3.5, fill: lineColor, strokeWidth: 2, stroke: dark ? "#0f172a" : "#ffffff" }}
            activeDot={{ r: 5.5, fill: lineColor }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ComplaintReasonsChart({
  data,
  dark,
}: ChartProps & { data: OverviewData["complaintReasons"] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);
  if (total === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No complaints recorded"
        description="Every scored reply in this period was positive or neutral. Great work across the bays."
        tone="positive"
        className="border-0 bg-transparent py-10 dark:bg-transparent"
      />
    );
  }

  const gridColor = dark ? "#1e293b" : "#e2e8f0";
  const axisColor = dark ? "#94a3b8" : "#475569";
  const tooltipBg = dark ? "#0f172a" : "#ffffff";
  const tooltipBorder = dark ? "#334155" : "#e2e8f0";

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 11, fill: axisColor }}
            axisLine={{ stroke: gridColor }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={112}
            tick={{ fontSize: 12, fill: axisColor }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: dark ? "rgba(148,163,184,0.08)" : "rgba(15,23,42,0.04)" }}
            contentStyle={{
              backgroundColor: tooltipBg,
              borderColor: tooltipBorder,
              borderRadius: "12px",
              fontSize: "12px",
              boxShadow: "0 10px 25px -5px rgba(15,23,42,0.15)",
            }}
            formatter={(value) => {
              const num = typeof value === "number" ? value : Number(value ?? 0);
              return [`${num} ${num === 1 ? "case" : "cases"}`, "Count"];
            }}
          />
          <Bar dataKey="count" radius={[0, 8, 8, 0]} barSize={22}>
            {data.map((entry) => (
              <Cell
                key={entry.reason}
                fill={
                  entry.reason === "botched_job"
                    ? "#e11d48"
                    : dark
                    ? "#64748b"
                    : "#334155"
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BranchComparisonChart({
  data,
  dark,
}: ChartProps & { data: OverviewData["branchComparison"] }) {
  if (data.length === 0) return null;

  const gridColor = dark ? "#1e293b" : "#e2e8f0";
  const axisColor = dark ? "#94a3b8" : "#475569";
  const tooltipBg = dark ? "#0f172a" : "#ffffff";
  const tooltipBorder = dark ? "#334155" : "#e2e8f0";

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis
            dataKey="branchName"
            tick={{ fontSize: 12, fill: axisColor, fontWeight: 500 }}
            axisLine={{ stroke: gridColor }}
            tickLine={false}
          />
          <YAxis
            domain={[-100, 100]}
            ticks={[-100, -50, 0, 50, 100]}
            tick={{ fontSize: 11, fill: axisColor }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => (v > 0 ? `+${v}` : String(v))}
          />
          <ReferenceLine y={0} stroke={dark ? "#475569" : "#94a3b8"} strokeDasharray="4 4" />
          <Tooltip
            cursor={{ fill: dark ? "rgba(148,163,184,0.08)" : "rgba(15,23,42,0.04)" }}
            contentStyle={{
              backgroundColor: tooltipBg,
              borderColor: tooltipBorder,
              borderRadius: "12px",
              fontSize: "12px",
              boxShadow: "0 10px 25px -5px rgba(15,23,42,0.15)",
            }}
            formatter={(value) => {
              const num = typeof value === "number" ? value : Number(value ?? 0);
              return [formatSentiment(num), "Avg sentiment"];
            }}
          />
          <Bar dataKey="avgSentiment" radius={[8, 8, 4, 4]} barSize={46}>
            {data.map((entry) => (
              <Cell
                key={entry.branchId}
                fill={
                  entry.avgSentiment >= 30
                    ? "#059669"
                    : entry.avgSentiment >= 0
                    ? "#2563eb"
                    : "#e11d48"
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
