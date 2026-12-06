"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  minLength,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          className="flex h-10 w-full rounded-md border border-border bg-card px-3 py-2 pr-10 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
        />
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            setVisible((v) => !v);
          }}
          className="absolute inset-y-0 right-0 z-10 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
          aria-label={visible ? "Skrýt heslo" : "Zobrazit heslo"}
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </div>
  );
}

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("Nové heslo musí mít aspoň 6 znaků.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Nové heslo a potvrzení se neshodují.");
      return;
    }

    setPending(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Změna hesla selhala.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Heslo bylo změněno.");
    } catch {
      toast.error("Změna hesla selhala.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mx-auto max-w-md space-y-4 rounded-xl border border-border bg-card p-6"
    >
      <div>
        <h1 className="font-display text-2xl text-foreground">Účet</h1>
        <p className="mt-1 text-sm text-muted-foreground">Změna hesla</p>
      </div>

      <PasswordField
        id="current-password"
        label="Současné heslo"
        value={currentPassword}
        onChange={setCurrentPassword}
        autoComplete="current-password"
      />
      <PasswordField
        id="new-password"
        label="Nové heslo"
        value={newPassword}
        onChange={setNewPassword}
        autoComplete="new-password"
        minLength={6}
      />
      <PasswordField
        id="confirm-password"
        label="Potvrzení nového hesla"
        value={confirmPassword}
        onChange={setConfirmPassword}
        autoComplete="new-password"
        minLength={6}
      />

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Ukládám…" : "Změnit heslo"}
      </Button>
    </form>
  );
}
