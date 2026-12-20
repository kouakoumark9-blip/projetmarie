"use client";
import { Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const COLORS = ["#1E40AF", "#15803D", "#F97316", "#7C3AED", "#DC2626", "#0F1F3D", "#0891B2"];

export function RequestsChart({ data }: { data: { label: string; demandes: number; traitees: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
          <defs>
            <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#1E40AF" stopOpacity={0.35} /><stop offset="95%" stopColor="#1E40AF" stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
          <Tooltip />
          <Legend />
          <Area type="monotone" dataKey="demandes" name="Demandes reçues" stroke="#1E40AF" strokeWidth={2.5} fill="url(#g1)" />
          <Area type="monotone" dataKey="traitees" name="Traitées" stroke="#15803D" strokeWidth={2.5} fill="none" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ServiceDonut({ data }: { data: { name: string; value: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
            {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Pie>
          <Tooltip />
          <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
