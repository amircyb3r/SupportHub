import { useState } from "react";
import {
  usePhases,
  useActivePhase,
  useCreatePhase,
  useClosePhase,
} from "@/hooks/usePhases";

export default function Phases() {
  const [title, setTitle] = useState("");

  const { data: phases, isLoading } = usePhases();
  const { data: activePhase } = useActivePhase();
  const createPhase = useCreatePhase();
  const closePhase = useClosePhase();

  const handleCreate = () => {
    if (!title.trim()) return;

    createPhase.mutate(title, {
      onSuccess: () => setTitle(""),
    });
  };

  return (
    <div style={{ padding: "24px" }}>
      <h1>مدیریت فاز</h1>

      <div style={{ marginTop: "20px", marginBottom: "20px" }}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="اسم فاز را بنویس"
          style={{ padding: "8px", width: "250px", marginLeft: "10px" }}
        />
        <button onClick={handleCreate} disabled={!!activePhase || createPhase.isPending}>
          ایجاد فاز
        </button>
      </div>

      {activePhase && <p>فاز فعال: {activePhase.title}</p>}

      <hr style={{ margin: "20px 0" }} />

      {isLoading ? (
        <p>در حال بارگذاری...</p>
      ) : phases?.length ? (
        phases.map((phase) => (
          <div
            key={phase.id}
            style={{
              border: "1px solid #ccc",
              padding: "12px",
              marginBottom: "12px",
              borderRadius: "8px",
            }}
          >
            <h3>{phase.title}</h3>
            <p>وضعیت: {phase.status}</p>
            <p>تاریخ شروع: {phase.created_at}</p>

            {phase.closed_at && <p>تاریخ پایان: {phase.closed_at}</p>}

            {phase.status === "OPEN" && (
              <button onClick={() => closePhase.mutate(phase.id)} disabled={closePhase.isPending}>
                بستن فاز
              </button>
            )}

            {phase.ai_summary && (
              <p style={{ marginTop: "10px" }}>
                خلاصه: {phase.ai_summary}
              </p>
            )}
          </div>
        ))
      ) : (
        <p>هیچ فازی وجود ندارد</p>
      )}
    </div>
  );
}