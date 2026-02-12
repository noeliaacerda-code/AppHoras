"use client";

import React, { useMemo, useState } from "react";

const DAYS = [
  { key: "mon", label: "Lunes" },
  { key: "tue", label: "Martes" },
  { key: "wed", label: "Miércoles" },
  { key: "thu", label: "Jueves" },
  { key: "fri", label: "Viernes" },
  { key: "sat", label: "Sábado" },
];

const WEEK_TARGET_MIN = 44 * 60;
const DAILY_TARGET_MIN = Math.round(WEEK_TARGET_MIN / 6);

const DAY_STATUS = [
  { key: "work", label: "Trabajó" },
  { key: "vac", label: "Vacaciones" },
  { key: "sick", label: "Enfermedad" },
  { key: "leave", label: "Licencia" },
  { key: "holiday", label: "Feriado" },
  { key: "absent", label: "Ausente" },
];

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function minutesToHHMM(min: number) {
  const sign = min < 0 ? "-" : "";
  const abs = Math.abs(min);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${pad2(h)}:${pad2(m)}`;
}

function parseTimeToMinutes(t: string) {
  if (!t || typeof t !== "string") return null;
  const parts = t.split(":");
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function clampNonNegative(n: number) {
  return Math.max(0, n);
}

type Break = { out: string; in: string };

type DayData = {
  status: string;
  in: string;
  out: string;
  breaks: Break[];
};

function makeEmptyDay(): DayData {
  return {
    status: "work",
    in: "",
    out: "",
    breaks: [],
  };
}

function computeDayMinutes(day: DayData) {
  if (day.status && day.status !== "work") {
    return { ok: true, minutes: 0, nonWorking: true };
  }

  const start = parseTimeToMinutes(day.in);
  const end = parseTimeToMinutes(day.out);
  if (start == null || end == null) return { ok: false, minutes: 0 };

  if (end <= start) return { ok: false, minutes: 0 };

  const gross = end - start;

  let breakTotal = 0;
  for (const b of day.breaks) {
    const bo = parseTimeToMinutes(b.out);
    const bi = parseTimeToMinutes(b.in);
    if (bo == null || bi == null) continue;
    if (bi <= bo) continue;
    breakTotal += bi - bo;
  }

  const net = clampNonNegative(gross - breakTotal);
  return { ok: true, minutes: net, nonWorking: false };
}

function DiffBadge({ diffMin }: { diffMin: number }) {
  if (diffMin === 0) {
    return (
      <span style={{ padding: 6, borderRadius: 999, background: "#222" }}>
        ✅ Correcto
      </span>
    );
  }
  if (diffMin > 0) {
    return (
      <span style={{ padding: 6, borderRadius: 999, background: "#1f3" }}>
        ➕ {minutesToHHMM(diffMin)} de más
      </span>
    );
  }
  return (
    <span style={{ padding: 6, borderRadius: 999, background: "#f33" }}>
      ➖ {minutesToHHMM(diffMin)} de menos
    </span>
  );
}

export default function Page() {
  const APP_PASSWORD = "Elementos";
  const [pass, setPass] = useState("");
  const [authed, setAuthed] = useState(false);
  const [passError, setPassError] = useState("");

  const people = ["Lorena", "Noelia", "Anabella", "Sofía"];
  const [person, setPerson] = useState(people[0]);

  const [weekLabel, setWeekLabel] = useState("");

  const [allData, setAllData] = useState(() => {
    const makeWeek = () => {
      const d: Record<string, DayData> = {};
      for (const day of DAYS) d[day.key] = makeEmptyDay();
      return d;
    };

    const obj: Record<string, Record<string, DayData>> = {};
    for (const p of people) obj[p] = makeWeek();
    return obj;
  });

  const data = allData[person];

  const computed = useMemo(() => {
    const perDay: Record<string, any> = {};
    let total = 0;
    let nonWorkingDays = 0;

    for (const day of DAYS) {
      const res = computeDayMinutes(data[day.key]);
      perDay[day.key] = res;

      if (data[day.key].status && data[day.key].status !== "work") {
        nonWorkingDays += 1;
      }

      if (res.ok) total += res.minutes;
    }

    const adjustedTarget = WEEK_TARGET_MIN - nonWorkingDays * DAILY_TARGET_MIN;
    const diff = total - adjustedTarget;

    return { perDay, total, diff, nonWorkingDays, adjustedTarget };
  }, [data]);

  function setDayField(dayKey: string, field: keyof DayData, value: any) {
    setAllData((prev) => ({
      ...prev,
      [person]: {
        ...prev[person],
        [dayKey]: {
          ...prev[person][dayKey],
          [field]: value,
        },
      },
    }));
  }

  function addBreak(dayKey: string) {
    setAllData((prev) => ({
      ...prev,
      [person]: {
        ...prev[person],
        [dayKey]: {
          ...prev[person][dayKey],
          breaks: [...prev[person][dayKey].breaks, { out: "", in: "" }],
        },
      },
    }));
  }

  function setBreakField(dayKey: string, idx: number, field: keyof Break, value: string) {
    setAllData((prev) => {
      const breaks = [...prev[person][dayKey].breaks];
      breaks[idx] = { ...breaks[idx], [field]: value };
      return {
        ...prev,
        [person]: {
          ...prev[person],
          [dayKey]: {
            ...prev[person][dayKey],
            breaks,
          },
        },
      };
    });
  }

  function removeBreak(dayKey: string, idx: number) {
    setAllData((prev) => {
      const breaks = [...prev[person][dayKey].breaks];
      breaks.splice(idx, 1);
      return {
        ...prev,
        [person]: {
          ...prev[person],
          [dayKey]: {
            ...prev[person][dayKey],
            breaks,
          },
        },
      };
    });
  }

  function login() {
    if (pass.trim() === APP_PASSWORD) {
      setAuthed(true);
      setPassError("");
    } else {
      setPassError("Contraseña incorrecta 😅");
    }
  }

  if (!authed) {
    return (
      <div style={{ minHeight: "100vh", background: "#0b0b0b", color: "white", display: "grid", placeItems: "center", padding: 24 }}>
        <div style={{ width: "100%", maxWidth: 420, background: "#151515", padding: 24, borderRadius: 18 }}>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>🔒 Control de Horas</h1>
          <p style={{ opacity: 0.8, marginBottom: 16 }}>Ingresá la contraseña para acceder.</p>

          <input
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder="Contraseña"
            type="password"
            style={{ width: "100%", padding: 12, borderRadius: 12, border: "1px solid #333", background: "#0f0f0f", color: "white" }}
          />

          {passError ? <div style={{ marginTop: 10, color: "#ff5b5b" }}>{passError}</div> : null}

          <button
            onClick={login}
            style={{ marginTop: 14, width: "100%", padding: 12, borderRadius: 12, background: "white", color: "black", fontWeight: 700 }}
          >
            Entrar
          </button>

          <div style={{ marginTop: 14, fontSize: 12, opacity: 0.6 }}>
            Contraseña: <b>Elementos</b>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0b0b0b", color: "white", padding: 18 }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <h1 style={{ fontSize: 24, fontWeight: 800 }}>Control de Horas (Lun a Sáb)</h1>
        <p style={{ opacity: 0.8, marginTop: 6 }}>
          Objetivo semanal: <b>44:00</b> • Calcula horas del día, total semanal y diferencia.
        </p>

        <div style={{ marginTop: 18, display: "grid", gap: 14, gridTemplateColumns: "1fr 1fr" }}>
          <div style={{ background: "#151515", padding: 16, borderRadius: 16 }}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Persona</div>
            <select
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              style={{ width: "100%", padding: 12, borderRadius: 12, background: "#0f0f0f", color: "white", border: "1px solid #333" }}
            >
              {people.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <div style={{ fontWeight: 700, marginTop: 14, marginBottom: 8 }}>Semana (opcional)</div>
            <input
              value={weekLabel}
              onChange={(e) => setWeekLabel(e.target.value)}
              placeholder="Ej: 05/02 al 10/02"
              style={{ width: "100%", padding: 12, borderRadius: 12, background: "#0f0f0f", color: "white", border: "1px solid #333" }}
            />

            <div style={{ marginTop: 16, padding: 14, borderRadius: 14, background: "#0f0f0f", border: "1px solid #333" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ opacity: 0.8 }}>Objetivo semanal (ajustado)</span>
                <b>{minutesToHHMM(computed.adjustedTarget)}</b>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ opacity: 0.8 }}>Total trabajado</span>
                <b>{minutesToHHMM(computed.total)}</b>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ opacity: 0.8 }}>Resultado</span>
                <DiffBadge diffMin={computed.diff} />
              </div>
            </div>
          </div>

          <div style={{ background: "#151515", padding: 16, borderRadius: 16 }}>
            <div style={{ fontWeight: 800, marginBottom: 8 }}>Carga diaria</div>
            <div style={{ opacity: 0.8, fontSize: 13 }}>
              Cargá entrada, salida final y salidas internas (almuerzo + extras).
            </div>

            <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
              {DAYS.map((d) => {
                const day = data[d.key];
                const res = computed.perDay[d.key];

                return (
                  <div key={d.key} style={{ border: "1px solid #333", borderRadius: 16, padding: 12, background: "#0f0f0f" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                      <b>{d.label}</b>
                      <span style={{ opacity: 0.85 }}>
                        {day.status !== "work"
                          ? `No trabajado: ${DAY_STATUS.find((s) => s.key === day.status)?.label}`
                          : res.ok
                          ? `Total día: ${minutesToHHMM(res.minutes)}`
                          : "Completar entrada y salida"}
                      </span>
                    </div>

                    <div style={{ marginTop: 10, display: "grid", gap: 10, gridTemplateColumns: "1fr 1fr 1fr" }}>
                      <select
                        value={day.status}
                        onChange={(e) => setDayField(d.key, "status", e.target.value)}
                        style={{ padding: 10, borderRadius: 12, background: "#111", color: "white", border: "1px solid #333" }}
                      >
                        {DAY_STATUS.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>

                      <input
                        type="time"
                        value={day.in}
                        onChange={(e) => setDayField(d.key, "in", e.target.value)}
                        disabled={day.status !== "work"}
                        style={{ padding: 10, borderRadius: 12, background: "#111", color: "white", border: "1px solid #333" }}
                      />

                      <input
                        type="time"
                        value={day.out}
                        onChange={(e) => setDayField(d.key, "out", e.target.value)}
                        disabled={day.status !== "work"}
                        style={{ padding: 10, borderRadius: 12, background: "#111", color: "white", border: "1px solid #333" }}
                      />
                    </div>

                    <div style={{ marginTop: 10 }}>
                      <button
                        onClick={() => addBreak(d.key)}
                        disabled={day.status !== "work"}
                        style={{
                          padding: "10px 12px",
                          borderRadius: 12,
                          background: day.status !== "work" ? "#333" : "white",
                          color: day.status !== "work" ? "#aaa" : "black",
                          fontWeight: 700,
                        }}
                      >
                        + Agregar salida interna
                      </button>

                      {day.breaks.length > 0 ? (
                        <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
                          {day.breaks.map((b, idx) => (
                            <div key={idx} style={{ display: "grid", gap: 10, gridTemplateColumns: "1fr 1fr auto" }}>
                              <input
                                type="time"
                                value={b.out}
                                onChange={(e) => setBreakField(d.key, idx, "out", e.target.value)}
                                style={{ padding: 10, borderRadius: 12, background: "#111", color: "white", border: "1px solid #333" }}
                              />
                              <input
                                type="time"
                                value={b.in}
                                onChange={(e) => setBreakField(d.key, idx, "in", e.target.value)}
                                style={{ padding: 10, borderRadius: 12, background: "#111", color: "white", border: "1px solid #333" }}
                              />
                              <button
                                onClick={() => removeBreak(d.key, idx)}
                                style={{ padding: "10px 12px", borderRadius: 12, background: "#ff4d4d", color: "white", fontWeight: 800 }}
                              >
                                X
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      <div style={{ marginTop: 8, fontSize: 12, opacity: 0.65 }}>
                        Tip: si una salida interna está incompleta, la app no la cuenta.
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 18, fontSize: 12, opacity: 0.6, textAlign: "center" }}>
          Hecho para Lorena, Noelia, Anabella y Sofía 💖 • Objetivo semanal 44:00
        </div>
      </div>
    </div>
  );
}
