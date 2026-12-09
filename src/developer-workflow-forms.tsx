import { Action, ActionPanel, Form, Icon, useNavigation } from "@raycast/api";
import { useState } from "react";
import { Page } from "./mcp";
import { runWrite, useMcpRead } from "./use-mcp";

export function BlockerForm({
  task,
  onDone,
}: {
  task: {
    id: string;
    title: string;
    version: number;
    blocked_reason?: string | null;
    blocker_owner_id?: string | null;
    blocker_review_on?: string | null;
  };
  onDone: () => void;
}) {
  const { pop } = useNavigation();
  const [saving, setSaving] = useState(false);
  const [reasonError, setReasonError] = useState<string>();
  const { data, isLoading } = useMcpRead<Page<{ id: string; name: string }>>("list_task_assignees", { limit: 100 });

  async function submit(values: { reason: string; ownerId: string; reviewOn: Date | null }) {
    if (!values.reason.trim() || values.reason.trim().length > 1000) {
      setReasonError("Indica un motivo de entre 1 y 1000 caracteres");
      return;
    }
    setSaving(true);
    const result = await runWrite(
      "set_task_blocker",
      {
        taskId: task.id,
        expectedVersion: task.version,
        reason: values.reason.trim(),
        ownerId: values.ownerId || null,
        reviewOn: values.reviewOn ? localDate(values.reviewOn) : null,
      },
      { loading: "Guardando bloqueo…", success: "Bloqueo guardado" },
    );
    setSaving(false);
    onDone();
    if (result !== undefined) pop();
  }

  return (
    <Form
      isLoading={saving || isLoading}
      navigationTitle={`Bloqueo · ${task.title}`}
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Guardar Bloqueo" icon={Icon.ExclamationMark} onSubmit={submit} />
        </ActionPanel>
      }
    >
      <Form.Description text="Bloqueo interno: no cambia el estado ni se comunica al cliente. No incluyas credenciales." />
      <Form.TextArea
        id="reason"
        title="Qué impide avanzar"
        defaultValue={task.blocked_reason ?? ""}
        error={reasonError}
        onChange={() => setReasonError(undefined)}
      />
      <Form.Dropdown id="ownerId" title="Quién puede desbloquear" defaultValue={task.blocker_owner_id ?? ""}>
        <Form.Dropdown.Item value="" title="Sin responsable (opcional)" />
        {(data?.items ?? []).map((member) => (
          <Form.Dropdown.Item key={member.id} value={member.id} title={member.name} />
        ))}
      </Form.Dropdown>
      <Form.DatePicker
        id="reviewOn"
        title="Revisar el (opcional)"
        type={Form.DatePicker.Type.Date}
        defaultValue={task.blocker_review_on ? new Date(`${task.blocker_review_on}T12:00:00`) : null}
      />
    </Form>
  );
}

export function RepositoryForm({
  project,
  onDone,
}: {
  project: { id: string; name: string; version: number; githubRepo?: string | null };
  onDone: () => void;
}) {
  const { pop } = useNavigation();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <Form
      isLoading={saving}
      navigationTitle={`GitHub · ${project.name}`}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Enlazar Repositorio"
            icon={Icon.Link}
            onSubmit={async (values: { repository: string }) => {
              if (
                !/^https:\/\/github\.com\/[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]+\/?$/.test(
                  values.repository.trim(),
                )
              ) {
                setError("Usa https://github.com/organizacion/repositorio, sin parámetros");
                return;
              }
              setSaving(true);
              const result = await runWrite(
                "link_project_repository",
                {
                  projectId: project.id,
                  expectedVersion: project.version,
                  repository: values.repository.trim(),
                },
                { loading: "Enlazando repositorio…", success: "Repositorio enlazado" },
              );
              setSaving(false);
              onDone();
              if (result !== undefined) pop();
            }}
          />
        </ActionPanel>
      }
    >
      <Form.Description text="Solo un enlace: no crea issues, ramas ni activa la sincronización con GitHub." />
      <Form.TextField
        id="repository"
        title="URL de GitHub"
        defaultValue={project.githubRepo ?? ""}
        placeholder="https://github.com/organizacion/repositorio"
        error={error}
        onChange={() => setError(undefined)}
      />
    </Form>
  );
}

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
