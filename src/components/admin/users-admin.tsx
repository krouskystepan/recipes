"use client";

import { useState } from "react";
import { Copy, Eye, EyeOff, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { Role } from "@prisma/client";
import type { AdminUserDto } from "@/lib/admin-users";
import { cn, formatCzechDate, formatRelativeCs } from "@/lib/utils";

type UserRow = AdminUserDto;

function roleLabel(role: Role) {
  if (role === "ADMIN") return "Admin";
  if (role === "EDITOR") return "Editor";
  return "Uživatel";
}

function roleBadgeClass(role: Role) {
  if (role === "ADMIN") return "bg-accent-berry/15 text-accent-berry";
  if (role === "EDITOR") return "bg-accent-herb/15 text-accent-herb";
  return "bg-accent-sky/15 text-accent-sky";
}

const PASSWORD_ALPHABET =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";

function generatePassword(length = 12) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => PASSWORD_ALPHABET[b % PASSWORD_ALPHABET.length]).join(
    "",
  );
}

function RoleToggle({
  value,
  onChange,
  size = "md",
  disabled = false,
}: {
  value: Role;
  onChange?: (role: Role) => void;
  size?: "sm" | "md";
  disabled?: boolean;
}) {
  const options: { value: Role; label: string }[] = [
    { value: "USER", label: "Uživatel" },
    { value: "EDITOR", label: "Editor" },
    { value: "ADMIN", label: "Admin" },
  ];

  return (
    <div
      role="group"
      aria-label="Role"
      className={cn(
        "inline-flex items-stretch rounded-lg border border-border bg-muted/60 p-0.5",
        size === "sm" && "h-8 text-xs",
        size === "md" && "h-10 text-sm",
        disabled && "pointer-events-none",
      )}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange?.(opt.value)}
            className={cn(
              "rounded-md px-2.5 font-medium transition",
              size === "md" && "px-3",
              active &&
                opt.value === "ADMIN" &&
                "bg-accent-berry text-white shadow-sm",
              active &&
                opt.value === "EDITOR" &&
                "bg-accent-herb text-white shadow-sm",
              active &&
                opt.value === "USER" &&
                "bg-accent-sky text-white shadow-sm",
              !active && "text-muted-foreground",
              !disabled && !active && "hover:text-foreground",
              disabled && "cursor-default",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function UsersAdmin({ initial }: { initial: UserRow[] }) {
  const [users, setUsers] = useState(initial);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<Role>("USER");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editRole, setEditRole] = useState<Role>("USER");
  const [editSaving, setEditSaving] = useState(false);

  function fillGeneratedPassword() {
    const next = generatePassword();
    setPassword(next);
    setShowPassword(true);
    void navigator.clipboard?.writeText(next).then(
      () => toast.success("Heslo vygenerováno a zkopírováno."),
      () => toast.success("Heslo vygenerováno."),
    );
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, username, password, role }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Vytvoření selhalo");
      return;
    }
    setUsers((u) => [...u, data]);
    setName("");
    setUsername("");
    setPassword("");
    setShowPassword(false);
    setRole("USER");
    toast.success("Uživatel vytvořen.");
  }

  async function patchUser(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Úprava selhala");
      return false;
    }
    setUsers((list) => list.map((u) => (u.id === id ? { ...u, ...data } : u)));
    toast.success("Uloženo.");
    return true;
  }

  async function removeUser(user: UserRow) {
    const ok = window.confirm(
      `Opravdu trvale smazat uživatele „${user.name}“ (${user.username})?\n\nRecepty zůstanou, oblíbené a návštěvy tohoto uživatele se smažou.`,
    );
    if (!ok) return;

    const res = await fetch(`/api/users/${user.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Smazání selhalo");
      return;
    }
    setUsers((list) => list.filter((u) => u.id !== user.id));
    if (editingId === user.id) cancelEdit();
    toast.success("Uživatel smazán.");
  }

  function startEdit(user: UserRow) {
    setEditingId(user.id);
    setEditName(user.name);
    setEditUsername(user.username);
    setEditRole(user.role);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
    setEditUsername("");
    setEditRole("USER");
  }

  async function saveEdit(user: UserRow) {
    const nextName = editName.trim();
    const nextUsername = editUsername.trim().toLowerCase();
    if (!nextName || !nextUsername) {
      toast.error("Jméno i username musí být vyplněné.");
      return;
    }

    const nameChanged = nextName !== user.name;
    const usernameChanged = nextUsername !== user.username;
    const roleChanged = editRole !== user.role;
    if (!nameChanged && !usernameChanged && !roleChanged) {
      cancelEdit();
      return;
    }

    if (usernameChanged) {
      const ok = window.confirm(
        `Opravdu změnit přihlašovací jméno z „${user.username}“ na „${nextUsername}“?\n\nBez nového username se uživatel nepřihlásí.`,
      );
      if (!ok) return;
    }

    setEditSaving(true);
    try {
      const body: Record<string, string> = {};
      if (nameChanged) body.name = nextName;
      if (usernameChanged) body.username = nextUsername;
      if (roleChanged) body.role = editRole;
      const saved = await patchUser(user.id, body);
      if (saved) cancelEdit();
    } finally {
      setEditSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={createUser}
        className="space-y-3 rounded-xl border border-border bg-card p-4"
      >
        <h2 className="font-display text-lg text-foreground">Nový uživatel</h2>
        <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
          <div className="flex flex-col gap-1.5">
            <div className="flex h-5 items-center">
              <Label>Zobrazované jméno</Label>
            </div>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex h-5 items-center">
              <Label>Uživatelské jméno</Label>
            </div>
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoCapitalize="none"
              spellCheck={false}
              placeholder="napr. anicka"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex h-5 items-center justify-between gap-2">
              <Label htmlFor="new-user-password">Heslo</Label>
              <button
                type="button"
                onClick={fillGeneratedPassword}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent-sky hover:underline"
              >
                <RefreshCw className="size-3" />
                Vygenerovat
              </button>
            </div>
            <div className="flex h-10 items-center gap-2">
              <div className="relative min-w-0 flex-1 self-stretch">
                <Input
                  id="new-user-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  className="h-full pr-10 font-mono"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Skrýt heslo" : "Zobrazit heslo"}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-10 shrink-0"
                disabled={!password}
                onClick={() => {
                  void navigator.clipboard.writeText(password).then(
                    () => toast.success("Heslo zkopírováno."),
                    () => toast.error("Kopírování selhalo."),
                  );
                }}
                aria-label="Zkopírovat heslo"
              >
                <Copy className="size-4" />
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex h-5 items-center">
              <Label>Role</Label>
            </div>
            <div className="flex h-10 items-center">
              <RoleToggle value={role} onChange={setRole} />
            </div>
          </div>
        </div>
        <Button type="submit">Přidat</Button>
      </form>

      <ul className="space-y-3">
        {users.map((u) => {
          const editing = editingId === u.id;
          return (
            <li
              key={u.id}
              className="rounded-xl border border-border bg-card p-4 shadow-sm"
            >
              {editing ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`edit-name-${u.id}`}>Jméno</Label>
                      <Input
                        id={`edit-name-${u.id}`}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="h-9 font-medium"
                        autoComplete="off"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`edit-username-${u.id}`}>Username</Label>
                      <Input
                        id={`edit-username-${u.id}`}
                        value={editUsername}
                        onChange={(e) => setEditUsername(e.target.value)}
                        className="h-9 font-mono"
                        autoCapitalize="none"
                        spellCheck={false}
                        autoComplete="off"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label>Role</Label>
                    <Select
                      value={editRole}
                      onChange={(next) => setEditRole(next as Role)}
                      options={[
                        { value: "USER", label: "Uživatel" },
                        { value: "ADMIN", label: "Admin" },
                      ]}
                      className="max-w-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={editSaving}
                      onClick={() => void saveEdit(u)}
                    >
                      {editSaving ? "Ukládám…" : "Uložit"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={editSaving}
                      onClick={cancelEdit}
                    >
                      Zrušit
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-base font-medium text-foreground">
                        {u.name}
                      </p>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                          roleBadgeClass(u.role),
                        )}
                      >
                        {roleLabel(u.role)}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
                          u.active
                            ? "bg-accent-herb/15 text-accent-herb"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            u.active
                              ? "bg-accent-herb"
                              : "bg-muted-foreground/50",
                          )}
                        />
                        {u.active ? "Aktivní" : "Neaktivní"}
                      </span>
                    </div>
                    <p className="font-mono text-sm text-muted-foreground">
                      {u.username}
                    </p>
                    <dl className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                      <div>
                        <dt className="inline text-muted-foreground/80">
                          Účet vytvořen:{" "}
                        </dt>
                        <dd className="inline text-foreground/90">
                          {formatCzechDate(u.createdAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-muted-foreground/80">
                          Poslední přihlášení:{" "}
                        </dt>
                        <dd
                          className="inline text-foreground/90"
                          title={u.lastLoginAt ?? undefined}
                        >
                          {formatRelativeCs(u.lastLoginAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-muted-foreground/80">
                          Naposledy aktivní:{" "}
                        </dt>
                        <dd
                          className="inline text-foreground/90"
                          title={u.lastSeenAt ?? undefined}
                        >
                          {formatRelativeCs(u.lastSeenAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-muted-foreground/80">
                          Aktivita:{" "}
                        </dt>
                        <dd className="inline text-foreground/90">
                          {u.recipesCreated} receptů · {u.favoritesCount}{" "}
                          oblíbených · {u.visitsCount} návštěv
                        </dd>
                      </div>
                    </dl>
                  </div>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => startEdit(u)}
                    >
                      <Pencil className="size-3.5" />
                      Upravit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void patchUser(u.id, { active: !u.active })
                      }
                    >
                      {u.active ? "Deaktivovat" : "Aktivovat"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const nextPassword = prompt(
                          "Nové heslo (min. 6 znaků):",
                        );
                        if (nextPassword && nextPassword.length >= 6) {
                          void patchUser(u.id, { password: nextPassword });
                        } else if (nextPassword) {
                          toast.error("Heslo musí mít aspoň 6 znaků.");
                        }
                      }}
                    >
                      Reset hesla
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => void removeUser(u)}
                    >
                      <Trash2 className="size-3.5" />
                      Smazat
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
