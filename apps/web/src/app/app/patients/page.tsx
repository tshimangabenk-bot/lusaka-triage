"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";

type Patient = {
  id: string;
  nrc: string;
  firstName: string;
  lastName: string;
  sex: string;
  ageYears: number;
  phone: string;
  address: string;
};

export default function PatientsPage() {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Patient[]>([]);

  async function load(q = "") {
    setRows(await api<Patient[]>(`/api/patients?q=${encodeURIComponent(q)}`));
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    await load(query);
  }

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-[#0f6b4c]">Master index</p>
      <h1 className="serif text-4xl">Patients</h1>
      <form onSubmit={onSearch} className="mt-4 flex gap-2">
        <input
          className="flex-1 rounded-xl border border-black/10 px-3 py-3"
          placeholder="Search NRC, name or phone"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="btn btn-primary" type="submit">Search</button>
      </form>
      <div className="mt-5 overflow-x-auto card">
        <table className="w-full text-left text-sm">
          <thead className="text-black/45">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th>NRC</th>
              <th>Age</th>
              <th>Phone</th>
              <th>Address</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-t border-black/8">
                <td className="px-4 py-3 font-medium">
                  {p.firstName} {p.lastName}
                </td>
                <td>{p.nrc}</td>
                <td>
                  {p.ageYears} · {p.sex}
                </td>
                <td>{p.phone}</td>
                <td>{p.address}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
