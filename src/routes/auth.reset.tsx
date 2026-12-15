import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { NEW_PASSWORD_MIN_LENGTH, PASSWORD_MINIMUM_MESSAGE, newPasswordError } from "@/lib/auth/password-policy";

export const Route = createFileRoute("/auth/reset")({ ssr: false, component: ResetPage });

function ResetPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState<{ ownerId: string; factors: { id: string; friendly_name?: string }[] } | null>(null);
  const [factorId, setFactorId] = useState("");
  const [code, setCode] = useState("");
  const running = useRef(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const passwordError = newPasswordError(password);
    if (passwordError) return toast.error(passwordError);
    if (running.current) return;
    running.current = true;
    setLoading(true);
    try {
      const session = await supabase.auth.getSession();
      const ownerId = session.data.session?.user.id;
      if (session.error || !ownerId || (challenge && challenge.ownerId !== ownerId)) {
        setChallenge(null); setCode("");
        return toast.error("Sessão de recuperação inválida. Solicite um novo link.");
      }
      const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assurance.error || !assurance.data?.currentLevel) {
        return toast.error("Não foi possível verificar a segurança da sessão.");
      }
      if (assurance.data.currentLevel !== "aal2" && assurance.data.nextLevel === "aal2") {
        if (!challenge) {
          const factors = await supabase.auth.mfa.listFactors();
          if (factors.error) return toast.error("Não foi possível consultar seu autenticador.");
          const verified = factors.data.totp.filter((factor) => factor.status === "verified");
          if (!verified.length) return toast.error("Confirme sua identidade com um autenticador já cadastrado. Se não tiver acesso, procure o suporte.");
          setChallenge({ ownerId, factors: verified });
          setFactorId(verified[0].id);
          return;
        }
        if (!/^\d{6}$/.test(code) || !challenge.factors.some((factor) => factor.id === factorId)) {
          return toast.error("Informe os seis dígitos do autenticador.");
        }
        const verified = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
        setCode("");
        if (verified.error) return toast.error("Código inválido ou expirado. Tente novamente.");
        const elevated = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (elevated.error || elevated.data?.currentLevel !== "aal2") {
          return toast.error("Não foi possível confirmar a autenticação em dois fatores.");
        }
      }
      const current = await supabase.auth.getSession();
      if (current.error || current.data.session?.user.id !== ownerId) {
        setChallenge(null); setCode("");
        return toast.error("Sessão de recuperação inválida. Solicite um novo link.");
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error) return toast.error(error.message);
      toast.success("Senha atualizada com sucesso!");
      navigate({ to: "/", replace: true });
    } catch {
      toast.error("Não foi possível confirmar a alteração da senha. Tente novamente.");
    } finally {
      running.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid place-items-center bg-background p-4">
      <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-sm">
        <h1 className="text-lg font-semibold mb-1">Definir nova senha</h1>
        <p className="text-sm text-muted-foreground mb-4">{PASSWORD_MINIMUM_MESSAGE}</p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <Label htmlFor="p">Nova senha</Label>
            <Input id="p" type="password" autoComplete="new-password" minLength={NEW_PASSWORD_MIN_LENGTH} value={password}
              onChange={(e) => setPassword(e.target.value)} required />
          </div>
          {challenge && <section className="space-y-3 rounded-lg border p-3" aria-label="Autenticação em dois fatores">
            <p className="text-sm">Para proteger sua conta, confirme o código do autenticador antes de salvar a senha.</p>
            {challenge.factors.length > 1 && <label className="block text-sm">Autenticador
              <select className="block w-full rounded border bg-background p-2" value={factorId} disabled={loading} onChange={(e) => { setFactorId(e.target.value); setCode(""); }}>
                {challenge.factors.map((factor, index) => <option key={factor.id} value={factor.id}>{factor.friendly_name || "Autenticador " + (index + 1)}</option>)}
              </select>
            </label>}
            <Label htmlFor="recovery-mfa-code">Código de seis dígitos</Label>
            <Input id="recovery-mfa-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code}
              disabled={loading} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required />
          </section>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Salvando..." : challenge ? "Confirmar e salvar senha" : "Salvar senha"}
          </Button>
        </form>
      </div>
    </div>
  );
}
