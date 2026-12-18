import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export function CaseLoadDialog({ open, onOpenChange, loading, retry }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading: boolean;
  retry: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{loading ? "Carregando caso…" : "Não foi possível abrir o caso"}</DialogTitle>
        {!loading && <Button onClick={retry}>Tentar novamente</Button>}
      </DialogContent>
    </Dialog>
  );
}
