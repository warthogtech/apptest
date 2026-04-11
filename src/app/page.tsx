"use client";

import { useState, useEffect, useCallback } from "react";

interface HistoryEntry {
  id: number;
  value: number;
  createdAt: string;
}

function getUserId(): string {
  const key = "app_test_user_id";
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

export default function Home() {
  const [userId, setUserId] = useState<string>("");
  const [number, setNumber] = useState("");
  const [total, setTotal] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchData = useCallback(async (uid: string) => {
    const [totalRes, historyRes] = await Promise.all([
      fetch(`/api/total?userId=${uid}`),
      fetch(`/api/history?userId=${uid}`),
    ]);
    const totalData = await totalRes.json();
    const historyData = await historyRes.json();
    setTotal(totalData.total);
    setHistory(historyData.history);
  }, []);

  useEffect(() => {
    const uid = getUserId();
    setUserId(uid);
    fetchData(uid);
  }, [fetchData]);

  async function handleAdd() {
    const value = parseFloat(number);
    if (isNaN(value)) return;

    setLoading(true);
    try {
      const res = await fetch("/api/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, number: value }),
      });
      const data = await res.json();
      setTotal(data.total);
      setNumber("");
      await fetchData(userId);
    } finally {
      setLoading(false);
    }
  }

  async function handleReset() {
    setLoading(true);
    try {
      await fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      setTotal(0);
      setHistory([]);
    } finally {
      setLoading(false);
    }
  }

  if (!userId) return null;

  return (
    <main className="min-h-screen bg-gray-50 flex items-start justify-center pt-20">
      <div className="bg-white shadow rounded-lg p-8 w-full max-w-md">
        <h1 className="text-2xl font-bold mb-1">SaaS Counter</h1>
        <p className="text-sm text-gray-500 mb-6">
          User: {userId.slice(0, 8)}...
        </p>

        <div className="text-4xl font-mono font-bold text-center mb-6">
          {total}
        </div>

        <div className="flex gap-2 mb-4">
          <input
            type="number"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="Enter a number"
            className="flex-1 border rounded px-3 py-2 text-sm"
            disabled={loading}
          />
          <button
            onClick={handleAdd}
            disabled={loading || !number}
            className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            Add
          </button>
          <button
            onClick={handleReset}
            disabled={loading}
            className="bg-gray-200 text-gray-700 px-4 py-2 rounded text-sm font-medium hover:bg-gray-300 disabled:opacity-50"
          >
            Reset
          </button>
        </div>

        <h2 className="text-sm font-semibold text-gray-600 mb-2">History</h2>
        {history.length === 0 ? (
          <p className="text-sm text-gray-400">No entries yet.</p>
        ) : (
          <ul className="divide-y max-h-64 overflow-y-auto">
            {history.map((entry) => (
              <li
                key={entry.id}
                className="py-2 flex justify-between text-sm"
              >
                <span className="font-mono">
                  {entry.value >= 0 ? "+" : ""}
                  {entry.value}
                </span>
                <span className="text-gray-400">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
